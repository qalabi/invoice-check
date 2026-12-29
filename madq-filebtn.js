/* مدقّق — أزرار الملفات: المتصفح بيرسم input[type=file] بلغة نظامه («Choose File /
   No file chosen»)، فبنخفيه ونحط مكانه label بنص مترجم للغة الصفحة + اسم الملف المختار. */
(function () {
  'use strict';
  var CSS =
    'input.mq-fb{position:absolute!important;width:1px!important;height:1px!important;margin:-1px!important;' +
    'padding:0!important;border:0!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;white-space:nowrap!important}' +
    '.mq-fbw{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;vertical-align:middle;font:inherit;max-width:100%}' +
    '.mq-fbl{display:inline-flex;align-items:center;gap:6px;cursor:pointer;border:1px solid rgba(0,0,0,.2);background:#fff;' +
    'color:inherit;border-radius:8px;padding:6px 12px;font:inherit;font-weight:600;line-height:1.2}' +
    '.mq-fbl:hover{background:#f6f3ea}' +
    '.mq-fbl:focus{outline:2px solid #0b5d4b;outline-offset:1px}' +
    '.mq-fbn{font:inherit;font-size:12.5px;opacity:.7;overflow:hidden;text-overflow:ellipsis;max-width:22em;white-space:nowrap}';

  function lang() { try { return LANG; } catch (e) { return 'ar'; } }
  function tr(ar, en) {
    try { if (window.MQ_I18N && MQ_I18N.tr) return MQ_I18N.tr(ar, en, lang()); } catch (e) {}
    return lang() === 'ar' ? ar : en;
  }
  function inject() {
    if (document.getElementById('mqfb-css')) return;
    var s = document.createElement('style');
    s.id = 'mqfb-css';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  var n = 0;
  function up(inp) {
    if (!inp || inp.type !== 'file' || inp.dataset.mqfb === '1') return;
    if (inp.hasAttribute('hidden') || inp.style.display === 'none') return;
    if (!inp.parentNode) return;
    inp.dataset.mqfb = '1';
    if (!inp.id) inp.id = 'mqfb-in' + (++n);
    var wrap = document.createElement('span');
    wrap.className = 'mq-fbw';
    inp.parentNode.insertBefore(wrap, inp);
    var lbl = document.createElement('label');
    lbl.className = 'mq-fbl';
    lbl.setAttribute('for', inp.id);
    lbl.textContent = tr('اختر ملف', 'Choose file');
    var nm = document.createElement('span');
    nm.className = 'mq-fbn';
    nm.textContent = tr('ما فيش ملف مختار', 'No file chosen');
    wrap.appendChild(inp);
    wrap.appendChild(lbl);
    wrap.appendChild(nm);
    inp.classList.add('mq-fb');
    inp.addEventListener('change', function () {
      var f = inp.files;
      if (f && f.length) {
        var names = [];
        for (var i = 0; i < f.length && i < 3; i++) names.push(f[i].name);
        if (f.length > 3) names.push('+' + (f.length - 3));
        nm.textContent = names.join(' · ');
        nm.style.opacity = '.95';
      } else {
        nm.textContent = tr('ما فيش ملف مختار', 'No file chosen');
        nm.style.opacity = '.7';
      }
    });
  }
  function scan() {
    var all = document.querySelectorAll('input[type=file]');
    for (var i = 0; i < all.length; i++) up(all[i]);
  }
  function boot() {
    inject();
    scan();
    var t = null;
    try {
      new MutationObserver(function () {
        if (t) return;
        t = setTimeout(function () { t = null; scan(); }, 80);
      }).observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
