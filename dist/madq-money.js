/* مدقّق — العملة في مكان واحد.
   القاعدة: العملة مبتفضلش فاضية أبدًا (EGP في الواجهة العربية، USD في غيرها، أو آخر عملة استخدمها),
   وكل صف بيوري عملته، والتجميع بيوري عملته، ولو الصفوف بعملات مختلفة مفيش رقم واحد — «مختلط» ومجموع لكل عملة. */
window.MQMONEY = (function () {
  'use strict';
  var KEY = 'mudaqqiq.currency';

  function lang() {
    try { if (window.MQ_I18N && typeof MQ_I18N.get === 'function') return MQ_I18N.get() || 'ar'; } catch (e) {}
    try { if (typeof LANG !== 'undefined' && LANG) return LANG; } catch (e) {}
    return document.documentElement.getAttribute('lang') || 'ar';
  }
  function T(a, b) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(a, b) : (lang() === 'ar' ? a : b); }
  function last() { try { return String(localStorage.getItem(KEY) || '').trim(); } catch (e) { return ''; } }
  function save(c) { c = String(c == null ? '' : c).trim(); if (c) { try { localStorage.setItem(KEY, c.toUpperCase()); } catch (e) {} } }
  /* العملة الأساسية: العربي EGP وغيره USD — دي اللي بتتفسر بيها الصفوف القديمة اللي ملهاش عملة،
     ومبتتغيّرش لما المستخدم يختار عملة تانية، عشان أرقامه القديمة ما تتغيّرش معناها لوحدها. */
  function base() { return lang() === 'ar' ? 'EGP' : 'USD'; }
  function def() { return last() || base(); }
  function cur(v) { var c = String(v == null ? '' : v).trim(); return c ? c.toUpperCase() : base(); }
  function num(n) {
    if (n == null || n === '' || isNaN(n)) return '0';
    return Number(n).toLocaleString(lang() === 'ar' ? 'ar-EG' : 'en-US', { maximumFractionDigits: 2 })
      .replace(/\u061c/g, '');
  }
  function fmt(n, c) { return num(n) + ' ' + cur(c); }
  function label() { return T('مختلط', 'Mixed'); }

  /* يجمع صفوف بأكتر من عملة: عملة واحدة → رقم واحد، أكتر من عملة → «مختلط» ومجموع لكل عملة. */
  function sumRows(rows, valFn) {
    var m = {}, order = [];
    (rows || []).forEach(function (r) {
      var c = cur(r && r.cur);
      var v = valFn ? valFn(r) : Number(r && r.amount || 0);
      if (!isFinite(v)) v = 0;
      if (!m[c]) { m[c] = 0; order.push(c); }
      m[c] += v;
    });
    if (!order.length) return num(0) + ' ' + def();
    if (order.length === 1) return num(m[order[0]]) + ' ' + order[0];
    return label() + ': ' + order.map(function (c) { return num(m[c]) + ' ' + c; }).join(' · ');
  }
  function mixed(rows) {
    var seen = {};
    (rows || []).forEach(function (r) { seen[cur(r && r.cur)] = 1; });
    return Object.keys(seen).length > 1;
  }
  /* بيكتب العملة الافتراضية في خانة فاضية من غير ما يلمس اختيار المستخدم */
  function fillInput(el) {
    if (!el || el.value) return;
    el.value = def();
    try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
  }

  var IDS = ['puCur', 'exCur', 'ptCur', 'pfCur', 'shipCur'];
  function fillAll() { IDS.forEach(function (id) { fillInput(document.getElementById(id)); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fillAll); else setTimeout(fillAll, 0);
  window.addEventListener('load', fillAll);
  document.addEventListener('reset', function () { setTimeout(fillAll, 0); }, true);

  return { lang: lang, base: base, def: def, cur: cur, save: save, num: num, fmt: fmt, label: label, sumRows: sumRows, mixed: mixed, fillInput: fillInput, fillAll: fillAll };
})();
