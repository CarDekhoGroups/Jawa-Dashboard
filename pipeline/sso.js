/* Google sign-in mode (JAWA_AUTH=sso). The site is served by Vercel behind site/middleware.js, so whoever sees this page
   already has a session. This only reads who they are from /api/session, hands the role to the New view (same
   sessionStorage key auth.js uses) and draws the bottom-right chip: email, Excel Dump (admin / full), Manage access
   (admin), Sign out. */
(function () {
  'use strict';
  var css = '.jw-chip{position:fixed;bottom:8px;right:8px;z-index:9000;display:flex;gap:6px;align-items:center;font-family:Inter,system-ui,sans-serif}' +
    '.jw-pill{background:rgba(20,20,22,.88);color:#f1e3c8;border:1px solid #5a4528;border-radius:20px;padding:4px 10px;font-size:11px;font-weight:600;cursor:pointer;font-family:inherit;text-decoration:none}' +
    '.jw-pill:hover{background:#3a2a14}.jw-pill.static{cursor:default}.jw-pill.static:hover{background:rgba(20,20,22,.88)}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function pill(tag, text, attrs) {
    var e = document.createElement(tag); e.className = 'jw-pill'; e.textContent = text;
    for (var k in (attrs || {})) e.setAttribute(k, attrs[k]);
    return e;
  }

  window.jawaSession = fetch('/api/session', {   // toggle.js waits for this, so the New view opens knowing the role
     credentials: 'same-origin', cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (s) {
      if (!s || !s.email) return;
      try { sessionStorage.setItem('jawa_amj_auth', JSON.stringify({ email: s.email, name: '', role: s.role })); } catch (e) {}
      var c = document.createElement('div'); c.className = 'jw-chip'; c.id = 'jw-chip';
      var who = pill('span', s.email); who.className += ' static'; c.appendChild(who);
      if (s.role === 'admin' || s.role === 'full') {
        var b = pill('button', '↓ Excel Dump');
        b.onclick = function () {
          b.disabled = true; b.textContent = 'Preparing…';
          setTimeout(function () { try { window.jawaExcelDump(); } finally { b.disabled = false; b.textContent = '↓ Excel Dump'; } }, 50);
        };
        c.appendChild(b);
      }
      if (s.role === 'admin') c.appendChild(pill('a', '⚙ Manage access', { href: '/login?admin=1' }));
      c.appendChild(pill('a', 'Sign out', { href: '/login?signout=1' }));
      document.body.appendChild(c);
    })
    .catch(function () {});
})();
