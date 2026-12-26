/* مدقّق — إمكانية الوصول: رابط «تخطّي للمحتوى»، حالة أزرار اللغة، وتنبيه رسائل الخطأ لقارئات الشاشة. */
(function () {
  'use strict';
  function en() { return document.documentElement.getAttribute('lang') === 'en'; }
  function init() {
    if (document.getElementById('madqSkip')) return;
    var a = document.createElement('a');
    a.id = 'madqSkip'; a.className = 'madq-skip'; a.href = '#';
    a.textContent = (window.MQ_I18N && MQ_I18N.tr) ? MQ_I18N.tr('تخطّي للمحتوى', 'Skip to content') : (en() ? 'Skip to content' : 'تخطّي للمحتوى');
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var s = document.querySelector('.screen.on') || document.querySelector('.screen');
      if (!s) return;
      s.setAttribute('tabindex', '-1'); s.focus(); s.scrollIntoView();
    });
    document.body.insertBefore(a, document.body.firstChild);
    ['loadErr', 'autoNotice'].forEach(function (id) { var el = document.getElementById(id); if (el) el.setAttribute('role', 'alert'); });
    var btns = document.querySelectorAll('#langSw .lbtn');
    function sync() { btns.forEach(function (b) { b.setAttribute('aria-pressed', b.classList.contains('on') ? 'true' : 'false'); }); a.textContent = (window.MQ_I18N && MQ_I18N.tr) ? MQ_I18N.tr('تخطّي للمحتوى', 'Skip to content') : (en() ? 'Skip to content' : 'تخطّي للمحتوى'); }
    var mo = new MutationObserver(sync);
    btns.forEach(function (b) { mo.observe(b, { attributes: true, attributeFilter: ['class'] }); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
