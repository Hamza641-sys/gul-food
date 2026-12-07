/* GUL FOODS AUTH - STANDALONE */

function gulAuthBtnClick() {
  var u = null;
  try { u = JSON.parse(localStorage.getItem('gul_auth_user') || 'null'); } catch(e) {}
  if (u && u.email) {
    showUserPanel(u);
  } else {
    showAuthModal('login');
  }
}

function showUserPanel(user) {
  var p = document.getElementById('auth-panel');
  if (!p) return;
  var n = user.name || 'Customer';
  var e = user.email;
  p.style.display = 'block';
  p.innerHTML =
    '<div style="padding:12px 15px;border-bottom:1px solid rgba(255,255,255,0.08)">' +
      '<div style="font-weight:800;color:#fff">' + n + '</div>' +
      '<div style="font-size:0.74rem;color:#94a3b8">' + e + '</div>' +
    '</div>' +
    '<div id="up-orders" style="display:flex;align-items:center;gap:10px;padding:12px 15px;color:#cbd5e1;cursor:pointer;font-size:0.86rem;font-weight:600">' +
      '<i class="fa-solid fa-box" style="color:#f59e0b"></i> My Orders' +
    '</div>' +
    '<div id="up-profile" style="display:flex;align-items:center;gap:10px;padding:12px 15px;color:#cbd5e1;cursor:pointer;font-size:0.86rem;font-weight:600">' +
      '<i class="fa-solid fa-user-gear" style="color:#3b82f6"></i> My Profile' +
    '</div>' +
    '<div id="up-out" style="display:flex;align-items:center;gap:10px;padding:12px 15px;color:#ef4444;cursor:pointer;font-size:0.86rem;font-weight:600;border-top:1px solid rgba(255,255,255,0.06)">' +
      '<i class="fa-solid fa-right-from-bracket"></i> Sign Out' +
    '</div>';

  document.getElementById('up-orders').onclick = function() { hidePanel(); if (window.openOrderHistory) window.openOrderHistory(); };
  document.getElementById('up-profile').onclick = function() { hidePanel(); if (window.openProfileModal) window.openProfileModal(); };
  document.getElementById('up-out').onclick = function() { hidePanel(); doSignOut(); };

  setTimeout(function() { document.addEventListener('click', outsideHide); }, 10);
}

function outsideHide(e) {
  var p = document.getElementById('auth-panel');
  var w = document.getElementById('auth-btn-wrap');
  if (p && w && !p.contains(e.target) && !w.contains(e.target)) { hidePanel(); }
}

function hidePanel() {
  var p = document.getElementById('auth-panel');
  if (p) p.style.display = 'none';
  document.removeEventListener('click', outsideHide);
}

function doSignOut() {
  localStorage.removeItem('gul_auth_user');
  if (window.gulAuth && window.gulAuth.logout) window.gulAuth.logout();
  var b = document.getElementById('nav-auth-btn');
  if (b) { b.innerHTML = '<i class="fa-solid fa-user"></i>'; b.style.background = ''; }
  if (window.showToast) window.showToast('Signed out.', 'normal');
}

function showAuthModal(tab) {
  var modal = document.getElementById('gul-auth-modal');
  if (!modal) return;
  var inner = modal.querySelector('div');
  if (!inner) return;
  tab = tab || 'login';
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';

  var fbOk = false;
  try {
    var c = JSON.parse(localStorage.getItem('GUL_FOODS_FIREBASE_CONFIG') || '{}');
    fbOk = !!(c.apiKey && !c.apiKey.includes('YOUR'));
  } catch(e) {}

  var warn = fbOk ? '' :
    '<div style="background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.3);border-radius:8px;padding:9px 11px;margin-bottom:11px;font-size:0.76rem;color:#fcd34d;line-height:1.5">' +
    'Firebase not configured. Set up in Admin Settings to enable login.</div>';

  var lD  = tab === 'login' ? 'block' : 'none';
  var rD  = tab === 'register' ? 'block' : 'none';
  var lBg = tab === 'login' ? 'linear-gradient(135deg,#e8192c,#ff6b35)' : 'transparent';
  var lC  = tab === 'login' ? '#fff' : '#64748b';
  var rBg = tab === 'register' ? 'linear-gradient(135deg,#e8192c,#ff6b35)' : 'transparent';
  var rC  = tab === 'register' ? '#fff' : '#64748b';

  inner.innerHTML =
    '<button id="am-close" style="position:absolute;top:12px;right:12px;width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.1);color:#94a3b8;cursor:pointer;font-size:0.95rem;display:flex;align-items:center;justify-content:center"><i class="fa-solid fa-xmark"></i></button>' +
    '<div style="padding:24px 22px">' +
      '<div style="text-align:center;margin-bottom:16px">' +
        '<div style="width:42px;height:42px;border-radius:50%;background:linear-gradient(135deg,#e8192c,#ff6b35);display:flex;align-items:center;justify-content:center;margin:0 auto 8px">' +
          '<span style="font-family:Georgia,serif;font-weight:900;color:#fff;font-size:1.2rem;font-style:italic">G</span>' +
        '</div>' +
        '<h2 style="font-size:1.3rem;font-weight:800;color:#fff;margin-bottom:2px">Gul Foods Account</h2>' +
        '<p style="color:#64748b;font-size:0.76rem">Shop, track orders and manage profile</p>' +
      '</div>' +
      '<div style="display:flex;background:rgba(255,255,255,0.05);border-radius:9px;padding:3px;margin-bottom:14px;gap:3px">' +
        '<button id="at-l" style="flex:1;padding:8px;border-radius:7px;font-weight:700;font-size:0.82rem;cursor:pointer;border:none;background:' + lBg + ';color:' + lC + ';font-family:inherit">Sign In</button>' +
        '<button id="at-r" style="flex:1;padding:8px;border-radius:7px;font-weight:700;font-size:0.82rem;cursor:pointer;border:none;background:' + rBg + ';color:' + rC + ';font-family:inherit">Register</button>' +
      '</div>' +
      warn +
      '<div id="am-msg" style="display:none;border-radius:7px;padding:9px 11px;margin-bottom:10px;font-size:0.79rem;font-weight:600"></div>' +
      '<div id="am-lf" style="display:' + lD + '">' +
        '<div style="margin-bottom:10px"><label style="display:block;font-size:0.74rem;font-weight:600;color:#94a3b8;margin-bottom:4px">Email</label>' +
        '<input id="am-em" type="email" placeholder="your@email.com" style="width:100%;background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.1);border-radius:8px;padding:10px 12px;color:#fff;font-size:0.86rem;outline:none;box-sizing:border-box;font-family:inherit"></div>' +
        '<div style="margin-bottom:4px"><label style="display:block;font-size:0.74rem;font-weight:600;color:#94a3b8;margin-bottom:4px">Password</label>' +
        '<input id="am-pw" type="password" placeholder="Enter password" style="width:100%;background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.1);border-radius:8px;padding:10px 12px;color:#fff;font-size:0.86rem;outline:none;box-sizing:border-box;font-family:inherit"></div>' +
        '<div style="text-align:right;margin-bottom:11px"><span id="am-forgot" style="font-size:0.72rem;color:#64748b;cursor:pointer">Forgot password?</span></div>' +
        '<button id="am-login-btn" style="width:100%;background:linear-gradient(135deg,#e8192c,#ff6b35);color:#fff;font-weight:800;font-size:0.88rem;padding:12px;border-radius:9999px;border:none;cursor:pointer;font-family:inherit"><i class="fa-solid fa-right-to-bracket"></i> Sign In</button>' +
      '</div>' +
      '<div id="am-rf" style="display:' + rD + '">' +
        '<div style="margin-bottom:10px"><label style="display:block;font-size:0.74rem;font-weight:600;color:#94a3b8;margin-bottom:4px">Full Name</label>' +
        '<input id="am-nm" type="text" placeholder="Muhammad Ali" style="width:100%;background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.1);border-radius:8px;padding:10px 12px;color:#fff;font-size:0.86rem;outline:none;box-sizing:border-box;font-family:inherit"></div>' +
        '<div style="margin-bottom:10px"><label style="display:block;font-size:0.74rem;font-weight:600;color:#94a3b8;margin-bottom:4px">Email</label>' +
        '<input id="am-re" type="email" placeholder="your@email.com" style="width:100%;background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.1);border-radius:8px;padding:10px 12px;color:#fff;font-size:0.86rem;outline:none;box-sizing:border-box;font-family:inherit"></div>' +
        '<div style="margin-bottom:11px"><label style="display:block;font-size:0.74rem;font-weight:600;color:#94a3b8;margin-bottom:4px">Password (min 6)</label>' +
        '<input id="am-rp" type="password" placeholder="Enter password" style="width:100%;background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.1);border-radius:8px;padding:10px 12px;color:#fff;font-size:0.86rem;outline:none;box-sizing:border-box;font-family:inherit"></div>' +
        '<button id="am-reg-btn" style="width:100%;background:linear-gradient(135deg,#e8192c,#ff6b35);color:#fff;font-weight:800;font-size:0.88rem;padding:12px;border-radius:9999px;border:none;cursor:pointer;font-family:inherit"><i class="fa-solid fa-user-plus"></i> Create Account</button>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:8px;margin:12px 0"><div style="flex:1;height:1px;background:rgba(255,255,255,0.08)"></div><span style="color:#334155;font-size:0.7rem;font-weight:600">OR</span><div style="flex:1;height:1px;background:rgba(255,255,255,0.08)"></div></div>' +
      '<button id="am-google" style="width:100%;background:rgba(255,255,255,0.07);border:1.5px solid rgba(255,255,255,0.1);border-radius:8px;padding:10px;color:#fff;font-weight:700;font-size:0.86rem;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:9px;font-family:inherit">' +
        '<svg width="16" height="16" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20H24v8h11.3C33.6 33.1 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3L37 10c-3.4-3.1-7.9-5-13-5C13.5 5 5 13.5 5 24s8.5 19 19 19c11 0 18.7-7.7 18.7-18.7 0-1.2-.1-2.2-.1-3.3z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3L37 10c-3.4-3.1-7.9-5-13-5-7.2 0-13.4 4-16.7 9.7z"/><path fill="#4CAF50" d="M24 43c5 0 9.5-1.8 12.9-4.8l-6-4.6C29.1 35.5 26.6 36 24 36c-5.3 0-9.6-2.9-11.3-7L6 33.3C9.3 39 16.1 43 24 43z"/><path fill="#1976D2" d="M43.6 20H24v8h11.3c-.9 2.4-2.6 4.4-4.9 5.8l6 4.6C40.9 35.1 44 30 44 24c0-1.3-.1-2.7-.4-4z"/></svg>' +
        'Continue with Google' +
      '</button>' +
    '</div>';

  // Attach events
  document.getElementById('am-close').onclick = function() { closeAuthModal(); };
  document.getElementById('at-l').onclick = function() { amTab('login'); };
  document.getElementById('at-r').onclick = function() { amTab('register'); };
  document.getElementById('am-login-btn').onclick = function() { amLogin(); };
  document.getElementById('am-reg-btn').onclick = function() { amRegister(); };
  document.getElementById('am-google').onclick = function() { amGoogle(); };
  document.getElementById('am-forgot').onclick = function() { amForgot(); };

  modal.onclick = function(e) { if (e.target === modal) closeAuthModal(); };
}

function amTab(t) {
  var lf = document.getElementById('am-lf');
  var rf = document.getElementById('am-rf');
  var lt = document.getElementById('at-l');
  var rt = document.getElementById('at-r');
  var msg = document.getElementById('am-msg');
  if (msg) msg.style.display = 'none';
  var on = 'linear-gradient(135deg,#e8192c,#ff6b35)', off = 'transparent';
  if (t === 'login') {
    if (lf) lf.style.display = 'block';
    if (rf) rf.style.display = 'none';
    if (lt) { lt.style.background = on; lt.style.color = '#fff'; }
    if (rt) { rt.style.background = off; rt.style.color = '#64748b'; }
  } else {
    if (lf) lf.style.display = 'none';
    if (rf) rf.style.display = 'block';
    if (lt) { lt.style.background = off; lt.style.color = '#64748b'; }
    if (rt) { rt.style.background = on; rt.style.color = '#fff'; }
  }
}

function amMsg(msg, ok) {
  var el = document.getElementById('am-msg');
  if (!el) return;
  el.style.display = 'block';
  el.style.background = ok ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)';
  el.style.border = '1px solid ' + (ok ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)');
  el.style.color = ok ? '#6ee7b7' : '#fca5a5';
  el.textContent = msg;
}

function amLogin() {
  var em = (document.getElementById('am-em') || {}).value || '';
  var pw = (document.getElementById('am-pw') || {}).value || '';
  em = em.trim();
  if (!em || !pw) { amMsg('Please enter email and password.', false); return; }
  if (window.gulAuth) {
    window.gulAuth.loginWithEmail(em, pw).then(function(r) {
      if (r && !r.success && r.error) amMsg(r.error, false);
    });
  } else { amMsg('Firebase not configured. Set up in Admin Settings.', false); }
}

function amRegister() {
  var nm = (document.getElementById('am-nm') || {}).value || '';
  var em = (document.getElementById('am-re') || {}).value || '';
  var pw = (document.getElementById('am-rp') || {}).value || '';
  nm = nm.trim(); em = em.trim();
  if (!nm) { amMsg('Please enter your name.', false); return; }
  if (!em) { amMsg('Please enter your email.', false); return; }
  if (!pw || pw.length < 6) { amMsg('Password must be at least 6 characters.', false); return; }
  if (window.gulAuth) {
    window.gulAuth.registerWithEmail(nm, em, pw).then(function(r) {
      if (r && !r.success && r.error) amMsg(r.error, false);
    });
  } else { amMsg('Firebase not configured. Set up in Admin Settings.', false); }
}

function amGoogle() {
  if (window.gulAuth) {
    window.gulAuth.loginWithGoogle().then(function(r) {
      if (r && !r.success && r.error) amMsg(r.error, false);
    });
  } else { amMsg('Firebase not configured.', false); }
}

function amForgot() {
  var em = (document.getElementById('am-em') || {}).value || '';
  em = em.trim();
  if (!em) { amMsg('Enter your email first.', false); return; }
  if (window.gulAuth) {
    window.gulAuth.resetPassword(em).then(function(r) {
      if (r && r.success) amMsg('Reset email sent! Check inbox.', true);
      else if (r && r.error) amMsg(r.error, false);
    });
  } else { amMsg('Firebase not configured.', false); }
}

function closeAuthModal() {
  var m = document.getElementById('gul-auth-modal');
  if (m) { m.style.display = 'none'; document.body.style.overflow = ''; }
}

window.openAuthModal = showAuthModal;
window.closeAuthModal = closeAuthModal;
window.renderDropdownContent = function() {};
