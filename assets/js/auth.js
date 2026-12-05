/**
 * GUL FOODS - FIREBASE AUTHENTICATION ENGINE
 * Email/Password + Google Sign-In
 * Customer Account Management
 */

// ── Auth State ──────────────────────────────────────────────────────────────
let firebaseAuth = null;
let googleProvider = null;
let currentUser = null;

const AUTH_USER_KEY = 'gul_auth_user';

// ── Initialize Firebase Auth ─────────────────────────────────────────────────
export async function initAuth() {
  try {
    const savedConfig = (() => {
      try { return JSON.parse(localStorage.getItem('GUL_FOODS_FIREBASE_CONFIG') || '{}'); } catch(e) { return {}; }
    })();

    const { getActiveFirebaseConfig } = await import('./firebase-config.js');
    const config = savedConfig.apiKey && !savedConfig.apiKey.includes('YOUR_API_KEY')
      ? savedConfig
      : getActiveFirebaseConfig();

    if (!config || !config.apiKey || config.apiKey.includes('YOUR_API_KEY')) {
      console.info('[Gul Foods Auth] Firebase not configured — auth disabled');
      return false;
    }

    const { initializeApp, getApps } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js');
    const { getAuth, onAuthStateChanged, signInWithEmailAndPassword,
            createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider,
            signOut, updateProfile, sendPasswordResetEmail } =
      await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js');

    // Reuse existing app if already initialized
    const existingApps = getApps();
    const app = existingApps.length > 0
      ? existingApps[0]
      : initializeApp(config);

    firebaseAuth   = getAuth(app);
    googleProvider = new GoogleAuthProvider();
    googleProvider.addScope('email');
    googleProvider.addScope('profile');

    // ── Auth state listener ──────────────────────────────────────────────────
    onAuthStateChanged(firebaseAuth, (user) => {
      currentUser = user;
      if (user) {
        const userData = {
          uid:         user.uid,
          name:        user.displayName || user.email.split('@')[0],
          email:       user.email,
          photo:       user.photoURL || null,
          provider:    user.providerData[0]?.providerId || 'email',
          lastLogin:   new Date().toISOString()
        };
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(userData));
        updateUILoggedIn(userData);
        saveUserToLocalDB(userData);
      } else {
        localStorage.removeItem(AUTH_USER_KEY);
        updateUILoggedOut();
      }
    });

    // ── Expose global methods ────────────────────────────────────────────────
    window.gulAuth = {
      loginWithEmail:    (email, pw)   => loginWithEmail(email, pw, signInWithEmailAndPassword),
      registerWithEmail: (name, email, pw) => registerWithEmail(name, email, pw, createUserWithEmailAndPassword, updateProfile),
      loginWithGoogle:   ()            => loginWithGoogle(signInWithPopup),
      logout:            ()            => logoutUser(signOut),
      resetPassword:     (email)       => resetPassword(email, sendPasswordResetEmail),
      getCurrentUser:    ()            => currentUser,
      isLoggedIn:        ()            => !!currentUser,
    };

    return true;
  } catch (err) {
    console.warn('[Gul Foods Auth] Init failed:', err);
    return false;
  }
}

// ── Email Login ──────────────────────────────────────────────────────────────
async function loginWithEmail(email, password, signInFn) {
  if (!firebaseAuth) return { success: false, error: 'Firebase not configured' };
  try {
    await signInFn(firebaseAuth, email, password);
    closeAuthModal();
    showAuthToast('Welcome back! You are now signed in.', 'success');
    return { success: true };
  } catch (err) {
    const msg = getAuthErrorMessage(err.code);
    return { success: false, error: msg };
  }
}

// ── Email Register ───────────────────────────────────────────────────────────
async function registerWithEmail(name, email, password, createFn, updateFn) {
  if (!firebaseAuth) return { success: false, error: 'Firebase not configured' };
  try {
    const cred = await createFn(firebaseAuth, email, password);
    await updateFn(cred.user, { displayName: name });
    closeAuthModal();
    showAuthToast(`Welcome to Gul Foods, ${name}! Account created.`, 'success');
    return { success: true };
  } catch (err) {
    return { success: false, error: getAuthErrorMessage(err.code) };
  }
}

// ── Google Sign-In ───────────────────────────────────────────────────────────
async function loginWithGoogle(signInPopupFn) {
  if (!firebaseAuth || !googleProvider) return { success: false, error: 'Firebase not configured' };
  try {
    await signInPopupFn(firebaseAuth, googleProvider);
    closeAuthModal();
    showAuthToast('Signed in with Google successfully!', 'success');
    return { success: true };
  } catch (err) {
    if (err.code === 'auth/popup-closed-by-user') return { success: false, error: null };
    return { success: false, error: getAuthErrorMessage(err.code) };
  }
}

// ── Logout ───────────────────────────────────────────────────────────────────
async function logoutUser(signOutFn) {
  if (!firebaseAuth) return;
  try {
    await signOutFn(firebaseAuth);
    showAuthToast('You have been signed out.', 'normal');
    // Close account dropdown if open
    document.getElementById('account-dropdown')?.classList.remove('active');
  } catch (err) {
    console.error('Logout error:', err);
  }
}

// ── Password Reset ───────────────────────────────────────────────────────────
async function resetPassword(email, resetFn) {
  if (!firebaseAuth) return { success: false, error: 'Firebase not configured' };
  try {
    await resetFn(firebaseAuth, email);
    return { success: true };
  } catch (err) {
    return { success: false, error: getAuthErrorMessage(err.code) };
  }
}

// ── Save user to localStorage DB ─────────────────────────────────────────────
function saveUserToLocalDB(userData) {
  try {
    const customers = JSON.parse(localStorage.getItem('gul_foods_customers_v1') || '[]');
    const idx = customers.findIndex(c => c.uid === userData.uid || c.email === userData.email);
    if (idx > -1) {
      customers[idx] = { ...customers[idx], ...userData, lastLogin: userData.lastLogin };
    } else {
      customers.unshift({
        ...userData,
        id: 'CUS-' + Math.floor(1000 + Math.random() * 9000),
        createdAt: new Date().toISOString(),
        totalOrders: 0,
        totalSpent: 0
      });
    }
    localStorage.setItem('gul_foods_customers_v1', JSON.stringify(customers));
  } catch(e) {}
}

// ── UI: Logged In State ───────────────────────────────────────────────────────
function updateUILoggedIn(user) {
  // Nav auth button
  const authBtn = document.getElementById('nav-auth-btn');
  if (authBtn) {
    const initial = (user.name || user.email || 'U')[0].toUpperCase();
    authBtn.innerHTML = `
      <div style="width:32px;height:32px;border-radius:50%;background:linear-gradient(135deg,#e8192c,#ff6b35);
        display:flex;align-items:center;justify-content:center;font-weight:800;font-size:0.85rem;color:#fff;flex-shrink:0;">
        ${user.photo
          ? `<img src="${user.photo}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;" onerror="this.style.display='none'">`
          : initial}
      </div>
    `;
    authBtn.title = user.name || user.email;
  }

  // Account dropdown
  const dropdown = document.getElementById('account-dropdown');
  if (dropdown) {
    dropdown.innerHTML = `
      <div style="padding:14px 16px;border-bottom:1px solid rgba(255,255,255,0.08);">
        <div style="font-weight:800;color:#fff;font-size:0.95rem;">${user.name || 'Customer'}</div>
        <div style="font-size:0.76rem;color:#64748b;margin-top:1px;">${user.email}</div>
      </div>
      <a href="#" onclick="window.openOrderHistory()" style="display:flex;align-items:center;gap:10px;padding:11px 16px;color:#cbd5e1;font-size:0.86rem;font-weight:600;text-decoration:none;transition:background 0.15s;" onmouseover="this.style.background='rgba(255,255,255,0.05)'" onmouseout="this.style.background='none'">
        <i class="fa-solid fa-box" style="color:#f59e0b;width:16px;"></i> My Orders
      </a>
      <a href="#" onclick="window.openProfileModal()" style="display:flex;align-items:center;gap:10px;padding:11px 16px;color:#cbd5e1;font-size:0.86rem;font-weight:600;text-decoration:none;transition:background 0.15s;" onmouseover="this.style.background='rgba(255,255,255,0.05)'" onmouseout="this.style.background='none'">
        <i class="fa-solid fa-user-gear" style="color:#3b82f6;width:16px;"></i> My Profile
      </a>
      <a href="#" onclick="window.gulAuth.logout()" style="display:flex;align-items:center;gap:10px;padding:11px 16px;color:#ef4444;font-size:0.86rem;font-weight:600;text-decoration:none;border-top:1px solid rgba(255,255,255,0.06);transition:background 0.15s;" onmouseover="this.style.background='rgba(239,68,68,0.08)'" onmouseout="this.style.background='none'">
        <i class="fa-solid fa-right-from-bracket" style="width:16px;"></i> Sign Out
      </a>
    `;
  }
}

// ── UI: Logged Out State ──────────────────────────────────────────────────────
function updateUILoggedOut() {
  const authBtn = document.getElementById('nav-auth-btn');
  if (authBtn) {
    authBtn.innerHTML = `<i class="fa-solid fa-user"></i>`;
    authBtn.title = 'Sign In / Register';
  }
  const dropdown = document.getElementById('account-dropdown');
  if (dropdown) {
    dropdown.innerHTML = `
      <div style="padding:16px;text-align:center;">
        <div style="font-weight:800;color:#fff;margin-bottom:4px;">Welcome!</div>
        <div style="font-size:0.8rem;color:#64748b;margin-bottom:14px;">Sign in to track orders & save wishlist</div>
        <button onclick="openAuthModal('login')" class="btn-primary" style="width:100%;justify-content:center;padding:11px;">
          <i class="fa-solid fa-right-to-bracket"></i> Sign In
        </button>
        <button onclick="openAuthModal('register')" style="width:100%;margin-top:8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);color:#fff;font-weight:700;font-size:0.88rem;padding:11px;border-radius:9999px;cursor:pointer;transition:all 0.2s;" onmouseover="this.style.background='rgba(255,255,255,0.1)'" onmouseout="this.style.background='rgba(255,255,255,0.06)'">
          <i class="fa-solid fa-user-plus"></i> Create Account
        </button>
      </div>
    `;
  }
}

// ── Auth Modal ────────────────────────────────────────────────────────────────
export function openAuthModal(tab = 'login') {
  let modal = document.getElementById('gul-auth-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'gul-auth-modal';
    modal.className = 'modal-backdrop';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="modal-dialog" style="max-width:440px;">
      <button class="modal-close-btn" onclick="document.getElementById('gul-auth-modal').classList.remove('active');document.body.style.overflow='';">
        <i class="fa-solid fa-xmark"></i>
      </button>

      <div style="padding:32px;">
        <!-- Logo -->
        <div style="text-align:center;margin-bottom:24px;">
          <div style="width:52px;height:52px;border-radius:50%;background:linear-gradient(135deg,#e8192c,#ff6b35);display:flex;align-items:center;justify-content:center;margin:0 auto 10px;box-shadow:0 0 20px rgba(232,25,44,0.4);">
            <span style="font-family:Georgia,serif;font-weight:900;font-style:italic;color:#fff;font-size:1.4rem;">G</span>
          </div>
          <h2 style="font-family:var(--font-serif);font-size:1.6rem;font-weight:800;color:#fff;">Gul Foods</h2>
          <p style="color:#64748b;font-size:0.85rem;margin-top:3px;">Your Pure Culinary Account</p>
        </div>

        <!-- Tabs -->
        <div style="display:flex;background:rgba(255,255,255,0.05);border-radius:10px;padding:4px;margin-bottom:24px;">
          <button id="auth-tab-login" onclick="switchAuthTab('login')"
            style="flex:1;padding:9px;border-radius:7px;font-weight:700;font-size:0.88rem;cursor:pointer;transition:all 0.2s;border:none;background:${tab==='login'?'linear-gradient(135deg,#e8192c,#ff6b35)':'transparent'};color:${tab==='login'?'#fff':'#64748b'};">
            Sign In
          </button>
          <button id="auth-tab-register" onclick="switchAuthTab('register')"
            style="flex:1;padding:9px;border-radius:7px;font-weight:700;font-size:0.88rem;cursor:pointer;transition:all 0.2s;border:none;background:${tab==='register'?'linear-gradient(135deg,#e8192c,#ff6b35)':'transparent'};color:${tab==='register'?'#fff':'#64748b'};">
            Create Account
          </button>
        </div>

        <!-- Error Box -->
        <div id="auth-error-box" style="display:none;background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.3);color:#fca5a5;font-size:0.84rem;padding:10px 14px;border-radius:8px;margin-bottom:16px;"></div>

        <!-- Login Form -->
        <form id="auth-login-form" style="display:${tab==='login'?'block':'none'};" onsubmit="handleEmailLogin(event)">
          <div style="margin-bottom:14px;">
            <label style="display:block;font-size:0.8rem;font-weight:600;color:#94a3b8;margin-bottom:6px;">Email Address</label>
            <input type="email" id="auth-login-email" required placeholder="your@email.com"
              style="width:100%;background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.14);border-radius:9px;padding:12px 14px;color:#fff;font-size:0.9rem;outline:none;"
              onfocus="this.style.borderColor='#e8192c'" onblur="this.style.borderColor='rgba(255,255,255,0.14)'">
          </div>
          <div style="margin-bottom:8px;">
            <label style="display:block;font-size:0.8rem;font-weight:600;color:#94a3b8;margin-bottom:6px;">Password</label>
            <input type="password" id="auth-login-password" required placeholder="••••••••"
              style="width:100%;background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.14);border-radius:9px;padding:12px 14px;color:#fff;font-size:0.9rem;outline:none;"
              onfocus="this.style.borderColor='#e8192c'" onblur="this.style.borderColor='rgba(255,255,255,0.14)'">
          </div>
          <div style="text-align:right;margin-bottom:18px;">
            <a href="#" onclick="handleForgotPassword(event)" style="font-size:0.78rem;color:#64748b;text-decoration:none;" onmouseover="this.style.color='#e8192c'" onmouseout="this.style.color='#64748b'">Forgot password?</a>
          </div>
          <button type="submit" id="auth-login-btn" class="btn-primary" style="width:100%;justify-content:center;padding:13px;font-size:0.95rem;">
            <i class="fa-solid fa-right-to-bracket"></i> Sign In
          </button>
        </form>

        <!-- Register Form -->
        <form id="auth-register-form" style="display:${tab==='register'?'block':'none'};" onsubmit="handleEmailRegister(event)">
          <div style="margin-bottom:14px;">
            <label style="display:block;font-size:0.8rem;font-weight:600;color:#94a3b8;margin-bottom:6px;">Full Name</label>
            <input type="text" id="auth-reg-name" required placeholder="Muhammad Ali"
              style="width:100%;background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.14);border-radius:9px;padding:12px 14px;color:#fff;font-size:0.9rem;outline:none;"
              onfocus="this.style.borderColor='#e8192c'" onblur="this.style.borderColor='rgba(255,255,255,0.14)'">
          </div>
          <div style="margin-bottom:14px;">
            <label style="display:block;font-size:0.8rem;font-weight:600;color:#94a3b8;margin-bottom:6px;">Email Address</label>
            <input type="email" id="auth-reg-email" required placeholder="your@email.com"
              style="width:100%;background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.14);border-radius:9px;padding:12px 14px;color:#fff;font-size:0.9rem;outline:none;"
              onfocus="this.style.borderColor='#e8192c'" onblur="this.style.borderColor='rgba(255,255,255,0.14)'">
          </div>
          <div style="margin-bottom:18px;">
            <label style="display:block;font-size:0.8rem;font-weight:600;color:#94a3b8;margin-bottom:6px;">Password (min 6 characters)</label>
            <input type="password" id="auth-reg-password" required placeholder="••••••••" minlength="6"
              style="width:100%;background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.14);border-radius:9px;padding:12px 14px;color:#fff;font-size:0.9rem;outline:none;"
              onfocus="this.style.borderColor='#e8192c'" onblur="this.style.borderColor='rgba(255,255,255,0.14)'">
          </div>
          <button type="submit" id="auth-reg-btn" class="btn-primary" style="width:100%;justify-content:center;padding:13px;font-size:0.95rem;">
            <i class="fa-solid fa-user-plus"></i> Create My Account
          </button>
        </form>

        <!-- Divider -->
        <div style="display:flex;align-items:center;gap:12px;margin:18px 0;">
          <div style="flex:1;height:1px;background:rgba(255,255,255,0.08);"></div>
          <span style="color:#475569;font-size:0.78rem;font-weight:600;">OR CONTINUE WITH</span>
          <div style="flex:1;height:1px;background:rgba(255,255,255,0.08);"></div>
        </div>

        <!-- Google Button -->
        <button onclick="handleGoogleLogin()" id="auth-google-btn"
          style="width:100%;display:flex;align-items:center;justify-content:center;gap:10px;background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.14);border-radius:9px;padding:12px;color:#fff;font-weight:700;font-size:0.9rem;cursor:pointer;transition:all 0.2s;"
          onmouseover="this.style.background='rgba(255,255,255,0.12)'" onmouseout="this.style.background='rgba(255,255,255,0.07)'">
          <svg width="18" height="18" viewBox="0 0 48 48">
            <path fill="#FFC107" d="M43.6 20H24v8h11.3C33.6 33.1 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3L37 10c-3.4-3.1-7.9-5-13-5C13.5 5 5 13.5 5 24s8.5 19 19 19c11 0 18.7-7.7 18.7-18.7 0-1.2-.1-2.2-.1-3.3z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3L37 10c-3.4-3.1-7.9-5-13-5-7.2 0-13.4 4-16.7 9.7z"/>
            <path fill="#4CAF50" d="M24 43c5 0 9.5-1.8 12.9-4.8l-6-4.6C29.1 35.5 26.6 36 24 36c-5.3 0-9.6-2.9-11.3-7L6 33.3C9.3 39 16.1 43 24 43z"/>
            <path fill="#1976D2" d="M43.6 20H24v8h11.3c-.9 2.4-2.6 4.4-4.9 5.8l6 4.6C40.9 35.1 44 30 44 24c0-1.3-.1-2.7-.4-4z"/>
          </svg>
          Continue with Google
        </button>

        <p style="text-align:center;font-size:0.74rem;color:#334155;margin-top:16px;">
          By signing in, you agree to our <a href="#" style="color:#64748b;">Terms</a> & <a href="#" style="color:#64748b;">Privacy Policy</a>
        </p>
      </div>
    </div>
  `;

  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
  modal.addEventListener('click', (e) => {
    if (e.target === modal) { modal.classList.remove('active'); document.body.style.overflow = ''; }
  });
}

export function closeAuthModal() {
  const modal = document.getElementById('gul-auth-modal');
  if (modal) { modal.classList.remove('active'); document.body.style.overflow = ''; }
}

// ── Tab switch ────────────────────────────────────────────────────────────────
window.switchAuthTab = function(tab) {
  const loginForm = document.getElementById('auth-login-form');
  const regForm   = document.getElementById('auth-register-form');
  const loginTab  = document.getElementById('auth-tab-login');
  const regTab    = document.getElementById('auth-tab-register');
  const errBox    = document.getElementById('auth-error-box');
  if (errBox) errBox.style.display = 'none';

  const activeStyle   = 'linear-gradient(135deg,#e8192c,#ff6b35)';
  const inactiveStyle = 'transparent';

  if (tab === 'login') {
    if (loginForm)  loginForm.style.display  = 'block';
    if (regForm)    regForm.style.display    = 'none';
    if (loginTab) { loginTab.style.background = activeStyle;   loginTab.style.color = '#fff'; }
    if (regTab)   { regTab.style.background   = inactiveStyle; regTab.style.color   = '#64748b'; }
  } else {
    if (loginForm)  loginForm.style.display  = 'none';
    if (regForm)    regForm.style.display    = 'block';
    if (loginTab) { loginTab.style.background = inactiveStyle; loginTab.style.color = '#64748b'; }
    if (regTab)   { regTab.style.background   = activeStyle;   regTab.style.color   = '#fff'; }
  }
};

// ── Form handlers ─────────────────────────────────────────────────────────────
window.handleEmailLogin = async function(e) {
  e.preventDefault();
  if (!window.gulAuth) { showAuthError('Firebase not configured. Please set up Firebase credentials in Admin Panel.'); return; }
  const email = document.getElementById('auth-login-email')?.value.trim();
  const pw    = document.getElementById('auth-login-password')?.value;
  const btn   = document.getElementById('auth-login-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Signing in...'; }
  const result = await window.gulAuth.loginWithEmail(email, pw);
  if (!result.success && result.error) {
    showAuthError(result.error);
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Sign In'; }
  }
};

window.handleEmailRegister = async function(e) {
  e.preventDefault();
  if (!window.gulAuth) { showAuthError('Firebase not configured. Please set up Firebase credentials in Admin Panel.'); return; }
  const name  = document.getElementById('auth-reg-name')?.value.trim();
  const email = document.getElementById('auth-reg-email')?.value.trim();
  const pw    = document.getElementById('auth-reg-password')?.value;
  const btn   = document.getElementById('auth-reg-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Creating account...'; }
  const result = await window.gulAuth.registerWithEmail(name, email, pw);
  if (!result.success && result.error) {
    showAuthError(result.error);
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-user-plus"></i> Create My Account'; }
  }
};

window.handleGoogleLogin = async function() {
  if (!window.gulAuth) { showAuthError('Firebase not configured. Please set up Firebase credentials in Admin Panel.'); return; }
  const btn = document.getElementById('auth-google-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Opening Google...'; }
  const result = await window.gulAuth.loginWithGoogle();
  if (!result.success && result.error) {
    showAuthError(result.error);
    if (btn) { btn.disabled = false; }
  }
};

window.handleForgotPassword = async function(e) {
  e.preventDefault();
  const email = document.getElementById('auth-login-email')?.value.trim();
  if (!email) { showAuthError('Please enter your email address first.'); return; }
  if (!window.gulAuth) { showAuthError('Firebase not configured.'); return; }
  const result = await window.gulAuth.resetPassword(email);
  if (result.success) {
    showAuthError('✅ Password reset email sent! Check your inbox.', true);
  } else {
    showAuthError(result.error);
  }
};

window.openAuthModal = openAuthModal;

function showAuthError(msg, isSuccess = false) {
  const box = document.getElementById('auth-error-box');
  if (!box) return;
  box.style.display = 'block';
  box.style.background = isSuccess ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)';
  box.style.borderColor = isSuccess ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)';
  box.style.color = isSuccess ? '#6ee7b7' : '#fca5a5';
  box.textContent = msg;
}

// ── Order History Modal ───────────────────────────────────────────────────────
window.openOrderHistory = function() {
  const user = JSON.parse(localStorage.getItem('gul_auth_user') || 'null');
  const allOrders = JSON.parse(localStorage.getItem('gul_foods_orders_v1') || '[]');
  const userOrders = user
    ? allOrders.filter(o => o.email === user.email || o.phone === user.phone)
    : [];

  let modal = document.getElementById('gul-orders-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'gul-orders-modal';
    modal.className = 'modal-backdrop';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="modal-dialog" style="max-width:680px;">
      <button class="modal-close-btn" onclick="document.getElementById('gul-orders-modal').classList.remove('active');document.body.style.overflow='';">
        <i class="fa-solid fa-xmark"></i>
      </button>
      <div style="padding:28px;">
        <h2 style="font-family:var(--font-serif);font-size:1.5rem;font-weight:800;color:#fff;margin-bottom:5px;">
          <i class="fa-solid fa-box" style="color:#f59e0b;margin-right:8px;"></i>My Orders
        </h2>
        <p style="color:#64748b;font-size:0.85rem;margin-bottom:22px;">Your complete order history with Gul Foods.</p>

        ${userOrders.length === 0 ? `
          <div style="text-align:center;padding:40px 20px;">
            <i class="fa-solid fa-box-open" style="font-size:3rem;color:rgba(255,255,255,0.1);margin-bottom:14px;"></i>
            <div style="color:#fff;font-weight:700;margin-bottom:6px;">No orders yet</div>
            <div style="color:#64748b;font-size:0.85rem;">Start shopping to see your orders here!</div>
          </div>
        ` : userOrders.map(order => `
          <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:16px;margin-bottom:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
              <div>
                <div style="font-family:monospace;font-weight:800;color:#ff4d6d;font-size:0.9rem;">${order.id}</div>
                <div style="font-size:0.76rem;color:#64748b;">${new Date(order.date).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})}</div>
              </div>
              <span style="padding:4px 12px;border-radius:9999px;font-size:0.72rem;font-weight:800;background:${
                order.status==='Delivered'?'rgba(16,185,129,0.15)':
                order.status==='Cancelled'?'rgba(239,68,68,0.15)':'rgba(245,158,11,0.15)'};color:${
                order.status==='Delivered'?'#10b981':
                order.status==='Cancelled'?'#ef4444':'#f59e0b'};">
                ${order.status}
              </span>
            </div>
            <div style="font-size:0.82rem;color:#94a3b8;margin-bottom:8px;">${order.items.map(i=>`${i.quantity}x ${i.name}`).join(', ')}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(255,255,255,0.06);padding-top:10px;">
              <span style="font-weight:800;color:#fff;font-size:0.95rem;">Rs. ${order.total.toLocaleString()}</span>
              <button onclick="window.trackExistingOrder('${order.id}')" style="background:rgba(232,25,44,0.15);border:1px solid rgba(232,25,44,0.3);color:#ff4d6d;font-size:0.78rem;font-weight:700;padding:5px 12px;border-radius:6px;cursor:pointer;">
                Track Order
              </button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById('gul-orders-modal').classList.add('active');
  document.body.style.overflow = 'hidden';
  modal.addEventListener('click', (e) => {
    if (e.target === modal) { modal.classList.remove('active'); document.body.style.overflow = ''; }
  });
};

// ── Profile Modal ─────────────────────────────────────────────────────────────
window.openProfileModal = function() {
  const user = JSON.parse(localStorage.getItem('gul_auth_user') || 'null');
  if (!user) return;

  let modal = document.getElementById('gul-profile-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'gul-profile-modal';
    modal.className = 'modal-backdrop';
    document.body.appendChild(modal);
  }

  const allOrders = JSON.parse(localStorage.getItem('gul_foods_orders_v1') || '[]');
  const userOrders = allOrders.filter(o => o.email === user.email);
  const totalSpent = userOrders.reduce((s,o) => s + (o.total||0), 0);

  modal.innerHTML = `
    <div class="modal-dialog" style="max-width:480px;">
      <button class="modal-close-btn" onclick="document.getElementById('gul-profile-modal').classList.remove('active');document.body.style.overflow='';">
        <i class="fa-solid fa-xmark"></i>
      </button>
      <div style="padding:28px;">
        <div style="text-align:center;margin-bottom:24px;">
          <div style="width:72px;height:72px;border-radius:50%;background:linear-gradient(135deg,#e8192c,#ff6b35);display:flex;align-items:center;justify-content:center;margin:0 auto 12px;font-size:2rem;font-weight:900;color:#fff;box-shadow:0 0 24px rgba(232,25,44,0.4);">
            ${user.photo
              ? `<img src="${user.photo}" style="width:72px;height:72px;border-radius:50%;object-fit:cover;" onerror="this.style.display='none'">`
              : (user.name||'U')[0].toUpperCase()}
          </div>
          <h3 style="font-weight:800;color:#fff;font-size:1.2rem;">${user.name || 'Customer'}</h3>
          <p style="color:#64748b;font-size:0.82rem;">${user.email}</p>
          <p style="color:#94a3b8;font-size:0.76rem;margin-top:3px;">
            <i class="fa-solid fa-${user.provider==='google.com'?'google':'envelope'}" style="margin-right:4px;"></i>
            Signed in via ${user.provider==='google.com'?'Google':'Email'}
          </p>
        </div>

        <!-- Stats -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:22px;">
          <div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:14px;text-align:center;">
            <div style="font-size:1.5rem;font-weight:800;background:linear-gradient(135deg,#e8192c,#ff6b35);-webkit-background-clip:text;-webkit-text-fill-color:transparent;">${userOrders.length}</div>
            <div style="font-size:0.76rem;color:#64748b;margin-top:2px;">Total Orders</div>
          </div>
          <div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:14px;text-align:center;">
            <div style="font-size:1.5rem;font-weight:800;color:#10b981;">Rs. ${totalSpent.toLocaleString()}</div>
            <div style="font-size:0.76rem;color:#64748b;margin-top:2px;">Total Spent</div>
          </div>
        </div>

        <button onclick="window.openOrderHistory()" class="btn-primary" style="width:100%;justify-content:center;margin-bottom:10px;padding:12px;">
          <i class="fa-solid fa-box"></i> View My Orders
        </button>
        <button onclick="window.gulAuth.logout()" style="width:100%;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);color:#ef4444;font-weight:700;font-size:0.9rem;padding:12px;border-radius:9999px;cursor:pointer;transition:all 0.2s;">
          <i class="fa-solid fa-right-from-bracket"></i> Sign Out
        </button>
      </div>
    </div>
  `;

  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
  modal.addEventListener('click', (e) => {
    if (e.target === modal) { modal.classList.remove('active'); document.body.style.overflow = ''; }
  });
};

// ── Toast ─────────────────────────────────────────────────────────────────────
function showAuthToast(message, type = 'normal') {
  // Reuse the existing showToast if available
  if (typeof window.showToast === 'function') {
    window.showToast(message, type);
    return;
  }
  // Fallback
  let container = document.getElementById('toast-notification-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-notification-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fa-solid fa-circle-check"></i><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity='0'; setTimeout(() => toast.remove(), 300); }, 3800);
}

// ── Error messages ────────────────────────────────────────────────────────────
function getAuthErrorMessage(code) {
  const messages = {
    'auth/user-not-found':        'No account found with this email. Please register first.',
    'auth/wrong-password':        'Incorrect password. Please try again.',
    'auth/email-already-in-use':  'An account with this email already exists. Try signing in.',
    'auth/weak-password':         'Password must be at least 6 characters.',
    'auth/invalid-email':         'Please enter a valid email address.',
    'auth/too-many-requests':     'Too many failed attempts. Please try again later.',
    'auth/network-request-failed':'Network error. Please check your connection.',
    'auth/popup-blocked':         'Popup was blocked. Please allow popups for this site.',
    'auth/invalid-credential':    'Invalid email or password. Please check and try again.',
  };
  return messages[code] || 'Something went wrong. Please try again.';
}

// ── Get current logged-in user (safe) ─────────────────────────────────────────
export function getLoggedInUser() {
  try { return JSON.parse(localStorage.getItem('gul_auth_user') || 'null'); } catch(e) { return null; }
}
