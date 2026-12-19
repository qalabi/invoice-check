/* ============================================================
   مدقّق — طبقة اللغات المشتركة
   بتشتغل على كل المواقع: بتكتشف لغة الزائر، بتحفظ اختياره،
   وبتعرض مبدّل لغة ظاهر. النص العربي هو المفتاح، والإنجليزي
   هو الاحتياطي لأي لغة لسه مترجمة.
   ============================================================ */
(function () {
  'use strict';

  var LANGS = [
    { c: 'ar', n: 'العربية', d: 'rtl' },
    { c: 'en', n: 'English' },
    { c: 'fr', n: 'Français' },
    { c: 'es', n: 'Español' },
    { c: 'de', n: 'Deutsch' },
    { c: 'pt', n: 'Português' },
    { c: 'ru', n: 'Русский' },
    { c: 'zh', n: '中文' },
    { c: 'hi', n: 'हिन्दी' },
    { c: 'id', n: 'Bahasa Indonesia' },
    { c: 'tr', n: 'Türkçe' },
    { c: 'ur', n: 'اردو', d: 'rtl' }
  ];
  var CODES = LANGS.map(function (l) { return l.c; });
  var STORE = 'mudaqqiq.lang';

  function norm(c) {
    var b = String(c == null ? '' : c).toLowerCase().replace('_', '-').split('-')[0];
    return CODES.indexOf(b) >= 0 ? b : null;
  }
  function dirOf(c) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].c === c) return LANGS[i].d || 'ltr';
    return 'ltr';
  }
  function nameOf(c) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].c === c) return LANGS[i].n;
    return 'English';
  }
  function fromUrl() {
    try { return norm(new URLSearchParams(location.search).get('lang')); } catch (e) { return null; }
  }
  function detect() {
    var u = fromUrl();
    if (u) return u;
    try { var s = norm(localStorage.getItem(STORE)); if (s) return s; } catch (e) {}
    var nav = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < nav.length; i++) { var n = norm(nav[i]); if (n) return n; }
    return 'ar';
  }
  function catalog(c) {
    var all = window.MQ_I18N_CATALOG || {};
    return all[c] || {};
  }
  /* نص ديناميكي: العربي هو المفتاح */
  function tr(ar, en, lang) {
    var L = lang || current;
    if (L === 'ar') return ar == null ? en : ar;
    if (L === 'en') return en == null ? ar : en;
    var c = catalog(L);
    if (ar != null && Object.prototype.hasOwnProperty.call(c, ar)) return c[ar];
    return en == null ? ar : en;
  }
  /* نص ثابت في الصفحة: لو اللغة مش عربي والإنجليزي موجود، بنستعمل الإنجليزي كاحتياطي */
  function staticText(ar, key, lang, enDict) {
    var L = lang || current;
    if (L === 'ar') return ar;
    var base = (enDict && enDict[key] != null) ? ar.replace(key, enDict[key]) : ar;
    if (L === 'en') return base;
    var c = catalog(L);
    if (Object.prototype.hasOwnProperty.call(c, key)) return ar.replace(key, c[key]);
    return base;
  }
  /* نسبة التغطية: كام نص من النصوص اللي على الصفحة متترجم فعلًا */
  function coverage(lang) {
    var c = catalog(lang), keys = Object.keys(window.MQ_I18N_EN || {}), have = 0;
    for (var i = 0; i < keys.length; i++) if (Object.prototype.hasOwnProperty.call(c, keys[i])) have++;
    return keys.length ? Math.round(have * 100 / keys.length) : 0;
  }

  var current = detect();

  window.MQ_I18N = {
    LANGS: LANGS, CODES: CODES, STORE: STORE,
    norm: norm, dirOf: dirOf, nameOf: nameOf, detect: detect,
    tr: tr, staticText: staticText, coverage: coverage,
    get: function () { return current; },
    set: function (c) { current = norm(c) || 'ar'; return current; }
  };

  document.documentElement.lang = current;
  document.documentElement.dir = dirOf(current);

  function buildSwitcher() {
    var host = document.getElementById('langSw');
    if (!host) return;
    host.innerHTML = '';
    var sel = document.createElement('select');
    sel.id = 'mqLang';
    sel.setAttribute('aria-label', 'Language / اللغة');
    for (var i = 0; i < LANGS.length; i++) {
      var o = document.createElement('option');
      o.value = LANGS[i].c;
      o.textContent = LANGS[i].n;
      if (LANGS[i].c === current) o.selected = true;
      sel.appendChild(o);
    }
    sel.addEventListener('change', function () {
      if (typeof window.setLang === 'function') window.setLang(sel.value);
    });
    host.appendChild(sel);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildSwitcher);
  else buildSwitcher();
})();
