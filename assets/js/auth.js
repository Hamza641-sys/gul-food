/**
 * GUL FOODS - FIREBASE AUTHENTICATION ENGINE v2.0
 * Email/Password + Google Sign-In
 * Works with or without Firebase config
 * All functions exposed as window globals for HTML onclick compatibility
 */

// ── State ─────────────────────────────────────────────────────────────────────
let _firebaseAuth    = null;
let _googleProvider  = null;
let _firebaseReady   = false;

const AUTH_USER_KEY = 'gul_auth_user';

// ── Expose openAuthModal IMMEDIATELY on module load (before Firebase init) ────
window.openAuthModal  = openAuthModal;
window.closeAuthModal = closeAuthModal;

// ── INIT ──────────────────────────────────────────────────────────────────────
export async function initAuth() {
  // Always set up UI first (regardless of Firebase config)
  _setupAuthButton();
  _setupDropdownClose();

  // Try Firebase init
  try {
    const savedRaw = localStorage.getItem('GUL_FOODS_FIREBASE_CONFIG') || '{}';
    const saved    = JSON.parse(savedRaw);
    const { getActiveFirebaseConfig } = await import('./firebase-config.js');
    const config = (saved.apiKey && !saved.apiKey.includes('YOUR_API_KEY'))
      ? saved : getActiveFirebaseConfig();

    if (!config?.apiKey || config.apiKey.includes('YOUR_API_KEY')) {
      console.info('[Gul Foods] Auth: no Firebase config — using local mode');
      _updateUILoggedOut();
      return false;
    }

    const { initializeApp, getApps } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js');
    const {
      getAuth, onAuthStateChanged,
      signInWithEmailAndPassword, createUserWithEmailAndPassword,
      signInWithPopup, GoogleAuthProvider,
      signOut, updateProfile, sendPasswordResetEmail
    } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js');

    const apps = getApps();
    const app  = apps.length ? apps[0] : initializeApp(config);

    _firebaseAuth    = getAuth(app);
    _googleProvider  = new GoogleAuthProvider();
    _googleProvider.addScope('email');
    _googleProvider.addScope('profile');
    _firebaseReady   = true;

    onAuthStateChanged(_firebaseAuth, (user) => {
      if (user) {
        const data = {
          uid:      user.uid,
          name:     user.displayName || user.email.split('@')[0],
          email:    user.email,
          photo:    user.photoURL || null,
          provider: user.providerData[0]?.providerId || 'email',
        };
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(data));
        _saveUserToDB(data);
        _updateUILoggedIn(data);
      } else {
        localStorage.removeItem(AUTH_USER_KEY);
        _updateUILoggedOut();
      }
    });

    // Expose Firebase-powered methods
    window.gulAuth = {
      loginWithEmail:    (e, p) => _loginEmail(e, p, signInWithEmailAndPassword),
      registerWithEmail: (n, e, p) => _registerEmail(n, e, p, createUserWithEmailAndPassword, updateProfile),
      loginWithGoogle:   () => _loginGoogle(signInWithPopup),
      logout:            () => _logout(signOut),
      resetPassword:     (e) => _resetPassword(e, sendPasswordResetEmail),
      isLoggedIn:        () => !!_firebaseAuth?.currentUser,
    };

    return true;
  } catch (err) {
    console.warn('[Gul Foods] Auth init failed:', err);
    _updateUILoggedOut();
    return false;
  }
}

// ── Set up nav button ─────────────────────────────────────────────────────────
function _setupAuthButton() {
  const btn = document.getElementById('nav-auth-btn');
  if (!btn) return;
  btn.onclick = (e) => {
    e.stopPropagation();
    _toggleDropdown();
  };
  _updateUILoggedOut(); // default state
}

function _setupDropdownClose() {
  document.addEventListener('click', (e) => {
    const dropdown = document.getElementById('account-dropdown');
    const btn      = document.getElementById('nav-auth-btn');
    if (!dropdown) return;
    if (!dropdown.contains(e.target) && e.target !== btn && !btn?.contains(e.target)) {
      dropdown.style.display = 'none';
    }
  });
}

function _toggleDropdown() {
  const dropdown = document.getElementById('account-dropdown');
  if (!dropdown) return;
  const isOpen = dropdown.style.display === 'block';
  dropdown.style.display = isOpen ? 'none' : 'block';
}

// ── UI: Logged In ─────────────────────────────────────────────────────────────
function _updateUILoggedIn(user) {
  const btn = document.getElementById('nav-auth-btn');
  if (btn) {
    const initial = (user.name || user.email || 'U')[0].toUpperCase();
    if (user.photo) {
      btn.innerHTML = `<img src="${user.photo}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;" onerror="this.parentElement.innerHTML='<span style=font-weight:800;font-size:0.9rem;>${initial}</span>'">`;
    } else {
      btn.innerHTML = `<span style="font-weight:800;font-size:0.9rem;">${initial}</span>`;
    }
    btn.style.background = 'linear-gradient(135deg,#e8192c,#ff6b35)';
    btn.style.color = '#fff';
  }

  const dropdown = document.getElementById('account-dropdown');
  if (dropdown) {
    dropdown.innerHTML = `
      <div style="padding:14px 16px;border-bottom:1px solid rgba(255,255,255,0.08);">
        <div style="font-weight:800;color:#fff;">${user.name || 'Customer'}</div>
        <div style="font-size:0.76rem;color:#64748b;margin-top:1px;">${user.email}</div>
      </div>
      <a href="javascript:void(0)" onclick="window.openOrderHistory();document.getElementById('account-dropdown').style.display='none';"
        style="display:flex;align-items:center;gap:10px;padding:12px 16px;color:#cbd5e1;font-size:0.86rem;font-weight:600;text-decoration:none;">
        <i class="fa-solid fa-box" style="color:#f59e0b;"></i> My Orders
      </a>
      <a href="javascript:void(0)" onclick="window.openProfileModal();document.getElementById('account-dropdown').style.display='none';"
        style="display:flex;align-items:center;gap:10px;padding:12px 16px;color:#cbd5e1;font-size:0.86rem;font-weight:600;text-decoration:none;">
        <i class="fa-solid fa-user-gear" style="color:#3b82f6;"></i> My Profile
      </a>
      <a href="javascript:void(0)" onclick="window.gulAuth&&window.gulAuth.logout();document.getElementById('account-dropdown').style.display='none';"
        style="display:flex;align-items:center;gap:10px;padding:12px 16px;color:#ef4444;font-size:0.86rem;font-weight:600;text-decoration:none;border-top:1px solid rgba(255,255,255,0.06);">
        <i class="fa-solid fa-right-from-bracket"></i> Sign Out
      </a>
    `;
  }
}

// ── UI: Logged Out ────────────────────────────────────────────────────────────
function _updateUILoggedOut() {
  const btn = document.getElementById('nav-auth-btn');
  if (btn) {
    btn.innerHTML = `<i class="fa-solid fa-user"></i>`;
    btn.style.background = '';
    btn.style.color = '';
  }

  const dropdown = document.getElementById('account-dropdown');
  if (dropdown) {
    dropdown.innerHTML = `
      <div style="padding:16px;">
        <div style="font-weight:800;color:#fff;margin-bottom:3px;font-size:0.95rem;">Welcome!</div>
        <div style="font-size:0.8rem;color:#64748b;margin-bottom:14px;">Sign in to track orders & manage your account.</div>
        <button onclick="document.getElementById('account-dropdown').style.display='none';window.openAuthModal('login');"
          style="width:100%;background:linear-gradient(135deg,#e8192c,#ff6b35);color:#fff;font-weight:800;font-size:0.88rem;padding:11px;border-radius:9999px;cursor:pointer;border:none;display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:8px;">
          <i class="fa-solid fa-right-to-bracket"></i> Sign In
        </button>
        <button onclick="document.getElementById('account-dropdown').style.display='none';window.openAuthModal('register');"
          style="width:100%;background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.14);color:#fff;font-weight:700;font-size:0.88rem;padding:11px;border-radius:9999px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;">
          <i class="fa-solid fa-user-plus"></i> Create Account
        </button>
      </div>
    `;
  }
}

// ── Auth Modal ────────────────────────────────────────────────────────────────
export function openAuthModal(tab = 'login') {
  // Close dropdown
  const dd = document.getElementById('account-dropdown');
  if (dd) dd.style.display = 'none';

  let modal = document.getElementById('gul-auth-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'gul-auth-modal';
    modal.className = 'modal-backdrop';
    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) { modal.classList.remove('active'); document.body.style.overflow = ''; }
    });
  }

  modal.innerHTML = `
    <div class="modal-dialog" style="max-width:420px;">
      <button class="modal-close-btn" onclick="document.getElementById('gul-auth-modal').classList.remove('active');document.body.style.overflow='';">
        <i class="fa-solid fa-xmark"></i>
      </button>

      <div style="padding:28px 32px;">

        <!-- Header -->
        <div style="text-align:center;margin-bottom:22px;">
          <div style="width:50px;height:50px;border-radius:50%;background:linear-gradient(135deg,#e8192c,#ff6b35);display:flex;align-items:center;justify-content:center;margin:0 auto 10px;box-shadow:0 0 20px rgba(232,25,44,0.4);">
            <span style="font-family:Georgia,serif;font-weight:900;font-style:italic;color:#fff;font-size:1.3rem;">G</span>
          </div>
          <h2 style="font-family:var(--font-serif);font-size:1.5rem;font-weight:800;color:#fff;margin-bottom:3px;">Gul Foods Account</h2>
          <p style="color:#64748b;font-size:0.82rem;">Shop, track orders & manage your profile</p>
        </div>

        <!-- Tabs -->
        <div style="display:flex;background:rgba(255,255,255,0.05);border-radius:10px;padding:3px;margin-bottom:22px;gap:3px;">
          <button id="auth-tab-login" onclick="window._switchAuthTab('login')"
            style="flex:1;padding:9px;border-radius:8px;font-weight:700;font-size:0.86rem;cursor:pointer;border:none;transition:all 0.2s;background:${tab==='login'?'linear-gradient(135deg,#e8192c,#ff6b35)':'transparent'};color:${tab==='login'?'#fff':'#64748b'};">
            Sign In
          </button>
          <button id="auth-tab-register" onclick="window._switchAuthTab('register')"
            style="flex:1;padding:9px;border-radius:8px;font-weight:700;font-size:0.86rem;cursor:pointer;border:none;transition:all 0.2s;background:${tab==='register'?'linear-gradient(135deg,#e8192c,#ff6b35)':'transparent'};color:${tab==='register'?'#fff':'#64748b'};">
            Register
          </button>
        </div>

        <!-- Error / Success Message -->
        <div id="auth-error-box" style="display:none;border-radius:8px;padding:10px 13px;margin-bottom:14px;font-size:0.83rem;font-weight:600;"></div>

        <!-- Firebase Not Configured Warning -->
        ${!_firebaseReady ? `
          <div style="background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.3);border-radius:8px;padding:12px;margin-bottom:16px;font-size:0.82rem;color:#fcd34d;display:flex;gap:10px;align-items:flex-start;">
            <i class="fa-solid fa-triangle-exclamation" style="margin-top:1px;flex-shrink:0;"></i>
            <div>Firebase is not configured yet. <strong>Go to Admin Panel → Firebase tab</strong> to add your project credentials, then authentication will work.</div>
          </div>
        ` : ''}

        <!-- Sign In Form -->
        <div id="auth-login-form" style="display:${tab==='login'?'block':'none'};">
          <div style="margin-bottom:14px;">
            <label style="display:block;font-size:0.79rem;font-weight:600;color:#94a3b8;margin-bottom:5px;">Email Address</label>
            <input type="email" id="auth-login-email" placeholder="your@email.com"
              style="width:100%;background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.12);border-radius:9px;padding:11px 13px;color:#fff;font-size:0.88rem;outline:none;transition:border 0.2s;"
              onfocus="this.style.borderColor='#e8192c'" onblur="this.style.borderColor='rgba(255,255,255,0.12)'">
          </div>
          <div style="margin-bottom:6px;">
            <label style="display:block;font-size:0.79rem;font-weight:600;color:#94a3b8;margin-bottom:5px;">Password</label>
            <input type="password" id="auth-login-password" placeholder="••••••••"
              style="width:100%;background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.12);border-radius:9px;padding:11px 13px;color:#fff;font-size:0.88rem;outline:none;transition:border 0.2s;"
              onfocus="this.style.borderColor='#e8192c'" onblur="this.style.borderColor='rgba(255,255,255,0.12)'"
              onkeypress="if(event.key==='Enter')window._submitLogin()">
          </div>
          <div style="text-align:right;margin-bottom:16px;">
            <a href="javascript:void(0)" onclick="window._forgotPassword()" style="font-size:0.76rem;color:#64748b;">Forgot password?</a>
          </div>
          <button onclick="window._submitLogin()" id="auth-login-btn"
            style="width:100%;background:linear-gradient(135deg,#e8192c,#ff6b35);color:#fff;font-weight:800;font-size:0.92rem;padding:13px;border-radius:9999px;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 4px 16px rgba(232,25,44,0.4);">
            <i class="fa-solid fa-right-to-bracket"></i> Sign In
          </button>
        </div>

        <!-- Register Form -->
        <div id="auth-register-form" style="display:${tab==='register'?'block':'none'};">
          <div style="margin-bottom:13px;">
            <label style="display:block;font-size:0.79rem;font-weight:600;color:#94a3b8;margin-bottom:5px;">Full Name</label>
            <input type="text" id="auth-reg-name" placeholder="Muhammad Ali"
              style="width:100%;background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.12);border-radius:9px;padding:11px 13px;color:#fff;font-size:0.88rem;outline:none;transition:border 0.2s;"
              onfocus="this.style.borderColor='#e8192c'" onblur="this.style.borderColor='rgba(255,255,255,0.12)'">
          </div>
          <div style="margin-bottom:13px;">
            <label style="display:block;font-size:0.79rem;font-weight:600;color:#94a3b8;margin-bottom:5px;">Email Address</label>
            <input type="email" id="auth-reg-email" placeholder="your@email.com"
              style="width:100%;background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.12);border-radius:9px;padding:11px 13px;color:#fff;font-size:0.88rem;outline:none;transition:border 0.2s;"
              onfocus="this.style.borderColor='#e8192c'" onblur="this.style.borderColor='rgba(255,255,255,0.12)'">
          </div>
          <div style="margin-bottom:16px;">
            <label style="display:block;font-size:0.79rem;font-weight:600;color:#94a3b8;margin-bottom:5px;">Password (min 6 chars)</label>
            <input type="password" id="auth-reg-password" placeholder="••••••••" minlength="6"
              style="width:100%;background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.12);border-radius:9px;padding:11px 13px;color:#fff;font-size:0.88rem;outline:none;transition:border 0.2s;"
              onfocus="this.style.borderColor='#e8192c'" onblur="this.style.borderColor='rgba(255,255,255,0.12)'"
              onkeypress="if(event.key==='Enter')window._submitRegister()">
          </div>
          <button onclick="window._submitRegister()" id="auth-reg-btn"
            style="width:100%;background:linear-gradient(135deg,#e8192c,#ff6b35);color:#fff;font-weight:800;font-size:0.92rem;padding:13px;border-radius:9999px;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 4px 16px rgba(232,25,44,0.4);">
            <i class="fa-solid fa-user-plus"></i> Create My Account
          </button>
        </div>

        <!-- Divider -->
        <div style="display:flex;align-items:center;gap:10px;margin:16px 0;">
          <div style="flex:1;height:1px;background:rgba(255,255,255,0.08);"></div>
          <span style="color:#334155;font-size:0.74rem;font-weight:600;white-space:nowrap;">OR CONTINUE WITH</span>
          <div style="flex:1;height:1px;background:rgba(255,255,255,0.08);"></div>
        </div>

        <!-- Google Button -->
        <button onclick="window._submitGoogle()"
          style="width:100%;background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.12);border-radius:9px;padding:12px;color:#fff;font-weight:700;font-size:0.88rem;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;transition:all 0.2s;"
          onmouseover="this.style.background='rgba(255,255,255,0.12)'" onmouseout="this.style.background='rgba(255,255,255,0.07)'">
          <svg width="18" height="18" viewBox="0 0 48 48" style="flex-shrink:0;">
            <path fill="#FFC107" d="M43.6 20H24v8h11.3C33.6 33.1 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3L37 10c-3.4-3.1-7.9-5-13-5C13.5 5 5 13.5 5 24s8.5 19 19 19c11 0 18.7-7.7 18.7-18.7 0-1.2-.1-2.2-.1-3.3z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3L37 10c-3.4-3.1-7.9-5-13-5-7.2 0-13.4 4-16.7 9.7z"/>
            <path fill="#4CAF50" d="M24 43c5 0 9.5-1.8 12.9-4.8l-6-4.6C29.1 35.5 26.6 36 24 36c-5.3 0-9.6-2.9-11.3-7L6 33.3C9.3 39 16.1 43 24 43z"/>
            <path fill="#1976D2" d="M43.6 20H24v8h11.3c-.9 2.4-2.6 4.4-4.9 5.8l6 4.6C40.9 35.1 44 30 44 24c0-1.3-.1-2.7-.4-4z"/>
          </svg>
          Continue with Google
        </button>

        <p style="text-align:center;font-size:0.72rem;color:#334155;margin-top:14px;">
          By continuing, you agree to our <a href="javascript:void(0)" style="color:#475569;">Terms & Privacy Policy</a>
        </p>
      </div>
    </div>
  `;

  modal.classList.add('active');
  document.body.style.overflow = 'hidden';

  // Auto-focus first field
  setTimeout(() => {
    const firstInput = modal.querySelector('input');
    if (firstInput) firstInput.focus();
  }, 100);
}

export function closeAuthModal() {
  const modal = document.getElementById('gul-auth-modal');
  if (modal) { modal.classList.remove('active'); document.body.style.overflow = ''; }
}

// ── Tab switch (global) ───────────────────────────────────────────────────────
window._switchAuthTab = function(tab) {
  const loginForm = document.getElementById('auth-login-form');
  const regForm   = document.getElementById('auth-register-form');
  const loginBtn  = document.getElementById('auth-tab-login');
  const regBtn    = document.getElementById('auth-tab-register');
  const errBox    = document.getElementById('auth-error-box');
  if (errBox) errBox.style.display = 'none';

  const on  = 'linear-gradient(135deg,#e8192c,#ff6b35)';
  const off = 'transparent';
  if (tab === 'login') {
    if (loginForm) loginForm.style.display = 'block';
    if (regForm)   regForm.style.display   = 'none';
    if (loginBtn)  { loginBtn.style.background = on;  loginBtn.style.color = '#fff'; }
    if (regBtn)    { regBtn.style.background   = off; regBtn.style.color   = '#64748b'; }
    setTimeout(() => document.getElementById('auth-login-email')?.focus(), 50);
  } else {
    if (loginForm) loginForm.style.display = 'none';
    if (regForm)   regForm.style.display   = 'block';
    if (loginBtn)  { loginBtn.style.background = off; loginBtn.style.color = '#64748b'; }
    if (regBtn)    { regBtn.style.background   = on;  regBtn.style.color   = '#fff'; }
    setTimeout(() => document.getElementById('auth-reg-name')?.focus(), 50);
  }
};

// ── Submit handlers (all global) ──────────────────────────────────────────────
window._submitLogin = async function() {
  const email = document.getElementById('auth-login-email')?.value.trim();
  const pw    = document.getElementById('auth-login-password')?.value;
  const btn   = document.getElementById('auth-login-btn');

  if (!email || !pw) { _showAuthMsg('Please fill in email and password.', false); return; }

  if (!_firebaseReady) {
    _showAuthMsg('Firebase is not configured. Please add credentials in Admin Panel → Firebase tab.', false);
    return;
  }

  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Signing in...'; }
  const result = await window.gulAuth.loginWithEmail(email, pw);
  if (!result.success && result.error) {
    _showAuthMsg(result.error, false);
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Sign In'; }
  }
};

window._submitRegister = async function() {
  const name  = document.getElementById('auth-reg-name')?.value.trim();
  const email = document.getElementById('auth-reg-email')?.value.trim();
  const pw    = document.getElementById('auth-reg-password')?.value;
  const btn   = document.getElementById('auth-reg-btn');

  if (!name)  { _showAuthMsg('Please enter your full name.', false); return; }
  if (!email) { _showAuthMsg('Please enter your email address.', false); return; }
  if (!pw || pw.length < 6) { _showAuthMsg('Password must be at least 6 characters.', false); return; }

  if (!_firebaseReady) {
    _showAuthMsg('Firebase is not configured. Please add credentials in Admin Panel → Firebase tab.', false);
    return;
  }

  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Creating account...'; }
  const result = await window.gulAuth.registerWithEmail(name, email, pw);
  if (!result.success && result.error) {
    _showAuthMsg(result.error, false);
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-user-plus"></i> Create My Account'; }
  }
};

window._submitGoogle = async function() {
  if (!_firebaseReady) {
    _showAuthMsg('Firebase is not configured. Please add credentials in Admin Panel → Firebase tab.', false);
    return;
  }
  const result = await window.gulAuth.loginWithGoogle();
  if (!result.success && result.error) {
    _showAuthMsg(result.error, false);
  }
};

window._forgotPassword = async function() {
  const email = document.getElementById('auth-login-email')?.value.trim();
  if (!email) { _showAuthMsg('Enter your email above first.', false); return; }
  if (!_firebaseReady) { _showAuthMsg('Firebase not configured.', false); return; }
  const result = await window.gulAuth.resetPassword(email);
  if (result.success) {
    _showAuthMsg('✅ Reset email sent! Check your inbox.', true);
  } else {
    _showAuthMsg(result.error, false);
  }
};

// ── Firebase functions ────────────────────────────────────────────────────────
async function _loginEmail(email, pw, signInFn) {
  try {
    await signInFn(_firebaseAuth, email, pw);
    closeAuthModal();
    _toast('Welcome back!', 'success');
    return { success: true };
  } catch (err) {
    return { success: false, error: _errMsg(err.code) };
  }
}

async function _registerEmail(name, email, pw, createFn, updateFn) {
  try {
    const cred = await createFn(_firebaseAuth, email, pw);
    await updateFn(cred.user, { displayName: name });
    closeAuthModal();
    _toast(`Welcome, ${name}! Account created.`, 'success');
    return { success: true };
  } catch (err) {
    return { success: false, error: _errMsg(err.code) };
  }
}

async function _loginGoogle(signInFn) {
  try {
    await signInFn(_firebaseAuth, _googleProvider);
    closeAuthModal();
    _toast('Signed in with Google!', 'success');
    return { success: true };
  } catch (err) {
    if (err.code === 'auth/popup-closed-by-user') return { success: false, error: null };
    return { success: false, error: _errMsg(err.code) };
  }
}

async function _logout(signOutFn) {
  try {
    if (_firebaseAuth) await signOutFn(_firebaseAuth);
  } catch (err) {}
  // Always clear local user data
  localStorage.removeItem('gul_auth_user');
  _updateUILoggedOut();
  // Re-render dropdown if open
  if (typeof window.renderDropdownContent === 'function') {
    window.renderDropdownContent();
  }
  _toast('Signed out successfully.', 'normal');
}

async function _resetPassword(email, resetFn) {
  try {
    await resetFn(_firebaseAuth, email);
    return { success: true };
  } catch (err) {
    return { success: false, error: _errMsg(err.code) };
  }
}

// ── Save user to localStorage DB ──────────────────────────────────────────────
function _saveUserToDB(user) {
  try {
    const list = JSON.parse(localStorage.getItem('gul_foods_customers_v1') || '[]');
    const idx  = list.findIndex(c => c.uid === user.uid || c.email === user.email);
    const record = { ...user, lastLogin: new Date().toISOString() };
    if (idx > -1) { list[idx] = { ...list[idx], ...record }; }
    else { list.unshift({ ...record, id: 'CUS-' + Math.floor(1000 + Math.random()*9000), createdAt: new Date().toISOString() }); }
    localStorage.setItem('gul_foods_customers_v1', JSON.stringify(list));
    // Push to Firestore cloud so admin sees customers from any browser
    if (window.dbService && typeof window.dbService.saveCustomerToCloud === 'function') {
      window.dbService.saveCustomerToCloud(record).catch(() => {});
    }
  } catch(e) {}
}

// ── Error messages ────────────────────────────────────────────────────────────
function _errMsg(code) {
  const m = {
    'auth/user-not-found':       'No account found. Please register first.',
    'auth/wrong-password':       'Incorrect password. Please try again.',
    'auth/invalid-credential':   'Invalid email or password.',
    'auth/email-already-in-use': 'Email already registered. Try signing in.',
    'auth/weak-password':        'Password must be at least 6 characters.',
    'auth/invalid-email':        'Please enter a valid email.',
    'auth/too-many-requests':    'Too many attempts. Please try again later.',
    'auth/network-request-failed':'Network error. Check your connection.',
    'auth/popup-blocked':        'Popup blocked. Allow popups for this site.',
  };
  return m[code] || 'Something went wrong. Please try again.';
}

function _showAuthMsg(msg, isSuccess) {
  const box = document.getElementById('auth-error-box');
  if (!box) return;
  box.style.display  = 'block';
  box.style.background = isSuccess ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)';
  box.style.borderColor = isSuccess ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)';
  box.style.border   = `1px solid ${isSuccess ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`;
  box.style.color    = isSuccess ? '#6ee7b7' : '#fca5a5';
  box.textContent    = msg;
}

function _toast(msg, type = 'normal') {
  if (typeof window.showToast === 'function') { window.showToast(msg, type); return; }
  let c = document.getElementById('toast-notification-container');
  if (!c) { c = document.createElement('div'); c.id='toast-notification-container'; c.className='toast-container'; document.body.appendChild(c); }
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<i class="fa-solid fa-circle-check"></i><span>${msg}</span>`;
  c.appendChild(t);
  setTimeout(() => { t.style.opacity='0'; setTimeout(() => t.remove(), 300); }, 3800);
}

// ── Order History Modal ───────────────────────────────────────────────────────
window.openOrderHistory = function() {
  const user      = JSON.parse(localStorage.getItem(AUTH_USER_KEY) || 'null');
  const allOrders = JSON.parse(localStorage.getItem('gul_foods_orders_v1') || '[]');
  const myOrders  = user ? allOrders.filter(o => o.email === user.email) : [];

  let modal = document.getElementById('gul-orders-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'gul-orders-modal';
    modal.className = 'modal-backdrop';
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if(e.target===modal){modal.classList.remove('active');document.body.style.overflow='';} });
  }

  modal.innerHTML = `
    <div class="modal-dialog" style="max-width:650px;">
      <button class="modal-close-btn" onclick="document.getElementById('gul-orders-modal').classList.remove('active');document.body.style.overflow='';">
        <i class="fa-solid fa-xmark"></i>
      </button>
      <div style="padding:26px;">
        <h2 style="font-family:var(--font-serif);font-size:1.4rem;font-weight:800;color:#fff;margin-bottom:4px;">
          <i class="fa-solid fa-box" style="color:#f59e0b;margin-right:8px;"></i>My Orders
        </h2>
        <p style="color:#64748b;font-size:0.82rem;margin-bottom:20px;">Complete order history with Gul Foods.</p>
        ${myOrders.length === 0 ? `
          <div style="text-align:center;padding:40px;">
            <i class="fa-solid fa-box-open" style="font-size:3rem;color:rgba(255,255,255,0.1);margin-bottom:14px;"></i>
            <div style="color:#fff;font-weight:700;margin-bottom:5px;">No orders yet</div>
            <div style="color:#64748b;font-size:0.84rem;">Start shopping to see your orders here!</div>
          </div>
        ` : myOrders.map(o => `
          <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:14px;margin-bottom:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
              <div>
                <div style="font-family:monospace;font-weight:800;color:#ff4d6d;font-size:0.88rem;">${o.id}</div>
                <div style="font-size:0.74rem;color:#64748b;">${new Date(o.date).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})}</div>
              </div>
              <span style="padding:3px 10px;border-radius:9999px;font-size:0.7rem;font-weight:800;background:${o.status==='Delivered'?'rgba(16,185,129,0.15)':o.status==='Cancelled'?'rgba(239,68,68,0.15)':'rgba(245,158,11,0.15)'};color:${o.status==='Delivered'?'#10b981':o.status==='Cancelled'?'#ef4444':'#f59e0b'};">${o.status}</span>
            </div>
            <div style="font-size:0.8rem;color:#94a3b8;margin-bottom:8px;">${o.items.map(i=>`${i.quantity}× ${i.name}`).join(', ')}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(255,255,255,0.06);padding-top:8px;">
              <strong style="color:#fff;">Rs. ${o.total.toLocaleString()}</strong>
              <button onclick="window.trackExistingOrder('${o.id}')" style="background:rgba(232,25,44,0.15);border:1px solid rgba(232,25,44,0.3);color:#ff4d6d;font-size:0.76rem;font-weight:700;padding:5px 11px;border-radius:6px;cursor:pointer;">
                Track
              </button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
};

// ── Profile Modal ─────────────────────────────────────────────────────────────
window.openProfileModal = function() {
  const user = JSON.parse(localStorage.getItem(AUTH_USER_KEY) || 'null');
  if (!user) { openAuthModal('login'); return; }

  const allOrders = JSON.parse(localStorage.getItem('gul_foods_orders_v1') || '[]');
  const myOrders  = allOrders.filter(o => o.email === user.email);
  const spent     = myOrders.reduce((s,o) => s+(o.total||0), 0);

  let modal = document.getElementById('gul-profile-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'gul-profile-modal';
    modal.className = 'modal-backdrop';
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if(e.target===modal){modal.classList.remove('active');document.body.style.overflow='';} });
  }

  const initial = (user.name||'U')[0].toUpperCase();
  modal.innerHTML = `
    <div class="modal-dialog" style="max-width:420px;">
      <button class="modal-close-btn" onclick="document.getElementById('gul-profile-modal').classList.remove('active');document.body.style.overflow='';">
        <i class="fa-solid fa-xmark"></i>
      </button>
      <div style="padding:28px;text-align:center;">
        <div style="width:70px;height:70px;border-radius:50%;background:linear-gradient(135deg,#e8192c,#ff6b35);display:flex;align-items:center;justify-content:center;margin:0 auto 12px;font-size:1.8rem;font-weight:900;color:#fff;box-shadow:0 0 24px rgba(232,25,44,0.4);">
          ${user.photo ? `<img src="${user.photo}" style="width:70px;height:70px;border-radius:50%;object-fit:cover;" onerror="this.style.display='none'">` : initial}
        </div>
        <h3 style="font-weight:800;color:#fff;font-size:1.15rem;margin-bottom:3px;">${user.name||'Customer'}</h3>
        <p style="color:#64748b;font-size:0.82rem;margin-bottom:3px;">${user.email}</p>
        <p style="color:#475569;font-size:0.74rem;margin-bottom:20px;">
          <i class="fa-${user.provider==='google.com'?'brands fa-google':'solid fa-envelope'}" style="margin-right:4px;"></i>
          ${user.provider==='google.com'?'Google Account':'Email Account'}
        </p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px;">
          <div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:14px;">
            <div style="font-size:1.5rem;font-weight:800;background:linear-gradient(135deg,#e8192c,#ff6b35);-webkit-background-clip:text;-webkit-text-fill-color:transparent;">${myOrders.length}</div>
            <div style="font-size:0.74rem;color:#64748b;margin-top:2px;">Orders</div>
          </div>
          <div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:14px;">
            <div style="font-size:1.3rem;font-weight:800;color:#10b981;">Rs.${spent.toLocaleString()}</div>
            <div style="font-size:0.74rem;color:#64748b;margin-top:2px;">Total Spent</div>
          </div>
        </div>
        <button onclick="window.openOrderHistory()" class="btn-primary" style="width:100%;justify-content:center;margin-bottom:10px;padding:12px;">
          <i class="fa-solid fa-box"></i> My Orders
        </button>
        <button onclick="window.gulAuth&&window.gulAuth.logout()" style="width:100%;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);color:#ef4444;font-weight:700;font-size:0.88rem;padding:12px;border-radius:9999px;cursor:pointer;">
          <i class="fa-solid fa-right-from-bracket"></i> Sign Out
        </button>
      </div>
    </div>
  `;
  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
};

// ── Helper ────────────────────────────────────────────────────────────────────
export function getLoggedInUser() {
  try { return JSON.parse(localStorage.getItem(AUTH_USER_KEY) || 'null'); } catch(e) { return null; }
}
