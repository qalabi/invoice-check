/* مدقق — أرشيف الفحص على حساب المستخدم.
   الأرشيف يُحفَظ في قاعدة البيانات، وبيفضل موجود لو المستخدم مسح المتصفح أو فتح من جهاز تاني.
   من غير تسجيل دخول، الأرشيف مثل الأول في المتصفح هذا فقط. */
(function () {
  'use strict';
  var SB = 'https://looepytttvyowhtenmnp.supabase.co';
  var KEY = 'sb_publishable_plh7kOsXIUyhygzfOLwrGA_udznt6Df';
  var SS = 'madq.cloud.session';
  var LS = 'invoiceCheck.archive.v1';

  var s = readSession(), busy = false, lastPush = null, lastErr = '', pending = [];
  var dead = false;
  /* هل الجلسة المخزّنة ما زال شغالة؟ التوكن بيفضل شكله سليم بعد ما الحساب يتقفل أو يتشال،
     فلازم نسأل السيرفر نفسه قبل ما نكتب «متزامن». */
  function verifySession() {
    if (!s) { dead = false; return Promise.resolve(); }
    if (s.exp && s.exp * 1000 < Date.now() + 60000) { dead = true; return Promise.resolve(); }
    return fetch(SB + '/auth/v1/user', { headers: { apikey: KEY, Authorization: 'Bearer ' + s.at } })
      .then(function (r) { dead = (r.status === 401 || r.status === 403 || r.status === 400); })
      .catch(function () { dead = true; });
  }


  function readSession() { try { return JSON.parse(localStorage.getItem(SS) || 'null'); } catch (e) { return null; } }
  function writeSession(v) { try { if (v) localStorage.setItem(SS, JSON.stringify(v)); else localStorage.removeItem(SS); } catch (e) {} }
  function isAr() { return (document.documentElement.getAttribute('lang') || 'ar') !== 'en'; }
  function t(ar, en) { return isAr() ? ar : en; }

  function recKey(r) {
    var str = [r.ts || '', r.fileName || '', r.sheetName || '', r.invoiceNo || '', r.findings || 0, r.customer || ''].join('|');
    var h = 5381, i;
    for (i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
    return 'r' + h.toString(36) + '_' + String(r.ts || '').replace(/[^0-9]/g, '');
  }

  function authReq(path, body) {
    return fetch(SB + '/auth/v1/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) throw new Error(j.msg || j.error_description || j.message || ('HTTP ' + r.status));
        return j;
      });
    });
  }

  function adopt(j, email) {
    if (!j || !j.access_token) throw new Error(t('أُنشئ الحساب، ويحتاج فقط تأكيد البريد أولًا.', 'Account created, but the email needs confirming first.'));
    s = {
      at: j.access_token, rt: j.refresh_token,
      exp: Math.floor(Date.now() / 1000) + (j.expires_in || 3600),
      uid: (j.user && j.user.id) || '', email: (j.user && j.user.email) || email || ''
    };
    writeSession(s);
  }

  function fresh() {
    if (!s) return Promise.reject(new Error('no session'));
    if (s.exp && s.exp - Math.floor(Date.now() / 1000) > 90) return Promise.resolve();
    return authReq('token?grant_type=refresh_token', { refresh_token: s.rt }).then(function (j) { adopt(j, s.email); })
      .catch(function (e) { s = null; writeSession(null); paint(); throw e; });
  }

  function api(path, opt) {
    opt = opt || {};
    return fresh().then(function () {
      return fetch(SB + '/rest/v1/' + path, {
        method: opt.method || 'GET',
        headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + s.at, Prefer: opt.prefer || '' },
        body: opt.body
      }).then(function (r) {
        if (!r.ok) return r.text().then(function (x) { throw new Error('HTTP ' + r.status + ' ' + x.slice(0, 140)); });
        return r.status === 204 ? null : r.json().catch(function () { return null; });
      });
    });
  }

  function loadArchive() {
    try { var a = JSON.parse(localStorage.getItem(LS) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function saveArchiveLocal(a) {
    try { localStorage.setItem(LS, JSON.stringify(a.slice(-800))); } catch (e) {}
  }

  function hasFig(r) { return r && typeof r.findings === 'number' && typeof r.lines === 'number'; }

  function pushRecords(recs) {
    if (recs && recs.length) recs = recs.filter(hasFig);
    if (!s || dead || !recs || !recs.length) return Promise.resolve();
    pending = pending.concat(recs);
    if (busy) return Promise.resolve();
    busy = true;
    paint('sync');
    var batch = pending.splice(0, pending.length);
    var rows = batch.map(function (r) {
      return {
        user_id: s.uid, rec_key: recKey(r), file_name: r.fileName || null,
        mode: r.profile ? 'profile' : 'invoice', record: r
      };
    });
    return api('madq_audits?on_conflict=user_id,rec_key', {
      method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: JSON.stringify(rows)
    }).then(function () {
      lastPush = new Date(); lastErr = ''; paint('ok');
    }).catch(function (e) {
      lastErr = e.message || 'error'; paint('err');
    }).then(function () {
      busy = false;
      if (pending.length) return pushRecords([]);
    });
  }

  function pull() {
    if (!s || dead) return Promise.resolve(0);
    return api('madq_audits?select=rec_key,record&order=created_at.desc&limit=800').then(function (rows) {
      if (!rows || !rows.length) return 0;
      var local = loadArchive(), seen = {}, out = [], i;
      for (i = 0; i < local.length; i++) { seen[recKey(local[i])] = 1; out.push(local[i]); }
      var added = 0;
      for (i = 0; i < rows.length; i++) {
        var rec = rows[i].record;
        if (!rec || seen[recKey(rec)]) continue;
        seen[recKey(rec)] = 1; out.push(rec); added++;
      }
      if (added) {
        out.sort(function (a, b) { return String(a.ts || '').localeCompare(String(b.ts || '')); });
        saveArchiveLocal(out);
        if (typeof window.renderArchive === 'function') { try { window.renderArchive(); } catch (e) {} }
      }
      return added;
    });
  }

  /* ---------- الواجهة ---------- */
  var CSS = '#madqCloud{margin:0 0 12px;padding:14px 16px;border:1px solid #dfe4ea;border-radius:14px;background:#fbfcfd;font:14px/1.6 system-ui,Segoe UI,Tahoma,sans-serif;color:#1d2b36}'
    + '#madqCloud h3{margin:0 0 2px;font-size:15px;font-weight:700}'
    + '#madqCloud p{margin:0 0 10px;font-size:12.5px;color:#5d6c7a}'
    + '#madqCloud .f{display:flex;flex-wrap:wrap;gap:8px;align-items:center}'
    + '#madqCloud input{flex:1 1 160px;min-width:0;padding:9px 11px;border:1px solid #cfd8e0;border-radius:9px;font:inherit;background:#fff}'
    + '#madqCloud button{padding:9px 14px;border-radius:9px;border:1px solid #1d6b4f;background:#1d6b4f;color:#fff;font:600 13.5px system-ui,sans-serif;cursor:pointer}'
    + '#madqCloud button.ghost{background:#fff;color:#1d2b36;border-color:#cfd8e0}'
    + '#madqCloud .m{margin-top:8px;font-size:12.5px;min-height:16px}'
    + '#madqCloud .m.bad{color:#c0392b}#madqCloud .m.ok{color:#1d6b4f}'
    + '#madqCloud .who{direction:ltr;text-align:start;font-weight:600}'
    + 'html.madq-cloud-in [data-cloud-hide]{display:none!important}';

  function host() { return document.getElementById('s-archive'); }

  function paint(state) {
    try { document.documentElement.classList.toggle('madq-cloud-in', !!s && !dead); } catch (e) {}
    var h = host();
    if (!h) return;
    var note = h.querySelector('.note');
    if (note) note.style.display = (s && !dead) ? 'none' : '';
    var box = document.getElementById('madqCloud');
    if (!box) {
      if (!document.getElementById('madqCloudStyle')) {
        var st = document.createElement('style'); st.id = 'madqCloudStyle'; st.textContent = CSS;
        document.head.appendChild(st);
      }
      box = document.createElement('div');
      box.id = 'madqCloud';
      var note = h.querySelector('.note');
      if (note && note.parentNode) note.parentNode.insertBefore(box, note);
      else h.insertBefore(box, h.children[1] || null);
    }
    var head, body, foot;
    if (!s || dead) {
      head = dead ? t('سجّل دخولك مرة أخرى', 'Sign in again') : t('احفظ الأرشيف على حسابك', 'Keep the archive on your account');
      body = '<p>' + t('سجّل دخولك بالبريد وكلمة السر، وكل فحص يُحفَظ في حسابك ويلاقيك على أي جهاز. من غير حساب، الأرشيف فضل في المتصفح هذا فقط.',
        'Sign in with an email and password and every check is saved to your account and follows you to any device. Without an account the archive stays in this browser only.') + '</p>';
      foot = '<div class="f"><input id="mq-email" type="email" dir="ltr" placeholder="' + t('البريد', 'Email') + '">'
        + '<input id="mq-pass" type="password" dir="ltr" placeholder="' + t('كلمة السر', 'Password') + '">'
        + '<button type="button" id="mq-in">' + t('دخول', 'Sign in') + '</button>'
        + '<button type="button" class="ghost" id="mq-up">' + t('حساب جديد', 'Create account') + '</button></div>';
    } else {
      head = t('أرشيفك متزامن', 'Your archive is synced');
      body = '<p class="who">' + (s.email || '') + ' · ' + t('آخر رفع: ', 'last upload: ')
        + (lastPush ? lastPush.toLocaleString() : t('الآن', 'just now')) + '</p>';
      foot = '<div class="f"><button type="button" id="mq-now">' + t('زامن الآن', 'Sync now') + '</button>'
        + '<button type="button" class="ghost" id="mq-out">' + t('خروج', 'Sign out') + '</button></div>';
    }
    box.innerHTML = '<h3>' + head + '</h3>' + body + foot + '<div class="m' + (state === 'err' ? ' bad' : state === 'ok' ? ' ok' : '') + '" id="mq-msg">'
      + (state === 'sync' ? t('بيزامن…', 'Syncing…') : state === 'err' ? (lastErr || t('مشكلة', 'Problem')) : '') + '</div>';
    wire();
  }

  function msg(text, kind) {
    var m = document.getElementById('mq-msg');
    if (m) { m.textContent = text; m.className = 'm ' + (kind || ''); }
  }

  function wire() {
    var box = document.getElementById('madqCloud');
    if (!box) return;
    var inB = box.querySelector('#mq-in'), upB = box.querySelector('#mq-up');
    var nowB = box.querySelector('#mq-now'), outB = box.querySelector('#mq-out');
    function creds() {
      return {
        email: ((box.querySelector('#mq-email') || {}).value || '').trim(),
        password: (box.querySelector('#mq-pass') || {}).value || ''
      };
    }
    if (inB) inB.addEventListener('click', function () {
      var c = creds();
      if (!c.email || !c.password) { msg(t('اكتب البريد وكلمة السر', 'Enter the email and password'), 'bad'); return; }
      msg(t('جارٍ الدخول…', 'Signing in…'), '');
      authReq('token?grant_type=password', c).then(function (j) {
        adopt(j, c.email);
        return pull().then(function (n) { return pushRecords(loadArchive().slice(-40)).then(function () { return n; }); });
      }).then(function () { paint('ok'); }).catch(function (e) {
        msg(e.message === 'Invalid login credentials' ? t('البريد أو كلمة السر غلط', 'Wrong email or password') : e.message, 'bad');
      });
    });
    if (upB) upB.addEventListener('click', function () {
      var c = creds();
      if (!c.email || c.password.length < 6) { msg(t('اكتب بريد وكلمة سر ٦ حروف على الأقل', 'Enter an email and a password of 6 characters or more'), 'bad'); return; }
      msg(t('يفعل الحساب…', 'Creating the account…'), '');
      authReq('signup', c).then(function (j) {
        adopt(j, c.email);
        return pull().then(function (n) { return pushRecords(loadArchive().slice(-40)).then(function () { return n; }); });
      }).then(function () { paint('ok'); }).catch(function (e) { msg(e.message, 'bad'); });
    });
    if (nowB) nowB.addEventListener('click', function () {
      msg(t('بيزامن…', 'Syncing…'), '');
      pull().then(function () { return pushRecords(loadArchive().slice(-40)); })
        .then(function () { msg(lastErr ? lastErr : t('تم', 'Done'), lastErr ? 'bad' : 'ok'); })
        .catch(function (e) { msg(e.message, 'bad'); });
    });
    if (outB) outB.addEventListener('click', function () { s = null; writeSession(null); paint(); });
  }

  /* ---------- واجهة صغيرة لباقي الوحدات ----------
     تجعل شاشة الفواتير تستخدم نفس الجلسة ونفس الطلبات المصدّقة،
     من غير ما تفتح جلسة تانية وتلخبط التجديد. */
  window.madqCloud = {
    hasSession: function () { return !!s; },
    email: function () { return s ? s.email : ''; },
    uid: function () { return s ? s.uid : ''; },
    api: function (path, opt) { return api(path, opt); }
  };

  /* ---------- التشغيل ---------- */
  function boot() {
    var origAdd = window.addArchive, origSave = window.saveArchive;
    if (typeof origAdd === 'function') {
      window.addArchive = function (invs) {
        var before = loadArchive().length, r = origAdd.apply(window, arguments), after = loadArchive();
        if (s && after.length > before) pushRecords(after.slice(before));
        return r;
      };
    } else if (typeof origSave === 'function') {
      var seenKeys = {};
      window.saveArchive = function (a) {
        var r = origSave.apply(window, arguments);
        if (s && Array.isArray(a)) {
          var fresh = a.filter(function (x) { var k = recKey(x); if (seenKeys[k]) return false; seenKeys[k] = 1; return true; });
          if (fresh.length) pushRecords(fresh);
        }
        return r;
      };
    }
    paint();
    if (s) verifySession().then(function () {
      paint();
      if (dead) return;
      pull().then(function () { paint('ok'); }).catch(function (e) { lastErr = e.message; paint('err'); });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
