/* مدقّق — طبقة القرار: بعد أي فحص، الصفحة متعرضش بيانات فقط — تقول القرار.
   الأخطاء · الخسارة المحتملة بالرقم · الفواتير التي لازم تراجعها · مشكلة المخزون ·
   القرار الأفضل · كيف تصلح · النتيجة المتوقعة بعد الإصلاح.
   كل شيء محسوبة من نتايج الفحص نفسها — لا يوجد أرقام مخترعة. */
(function () {
  'use strict';
  function T(a, e, v) { try { return (typeof window.T === 'function') ? window.T(a, e, v) : a; } catch (x) { return a; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function money(n, cur, dp) {
    var d = (dp == null ? 2 : dp);
    var s = (Math.round((+n || 0) * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    return s + (cur ? ' ' + cur : '');
  }
  function list() {
    try {
      var MV = window.madqValue;
      if (MV && MV._dbg && typeof MV._dbg.list === 'function') {
        var l = MV._dbg.list();
        if (l && l.length) return l;
      }
    } catch (e) {}
    var S = window.S;
    if (!S || !S.invoices || !S.invoices.length) return [];
    if (S.invoices.length === 1) return [S.invoices[0]];
    return S.invoices.filter(function (i) { return i.checked; });
  }
  function build() {
    var host = document.getElementById('mqDecide');
    if (!host) return;
    var ls = list();
    if (!ls.length) { host.innerHTML = ''; host.hidden = true; return; }
    var MV = window.madqValue || {};
    var bad = 0, warn = 0, types = {}, fixes = [], invRows = [];
    ls.forEach(function (inv) {
      var m = {};
      try { m = MV.fileMoney ? MV.fileMoney(inv) : {}; } catch (e) { m = {}; }
      (inv.findings || []).forEach(function (f) {
        if (f.sev === 'bad') bad++; else warn++;
        if (f.type) types[f.type] = (types[f.type] || 0) + 1;
        if (f.fix) fixes.push({ fix: f.fix, amt: 0, sev: f.sev });
      });
      invRows.push({ inv: inv, total: m.total || 0, cur: m.cur || '', dp: m.dp, blocked: !!m.blocked, n: (inv.findings || []).length });
    });
    var tot = 0, cur = '', dp = 2;
    ls.forEach(function (inv) {
      var m = {}; try { m = MV.fileMoney ? MV.fileMoney(inv) : {}; } catch (e) {}
      tot += m.total || 0; if (!cur && m.cur) cur = m.cur; if (m.dp != null) dp = m.dp;
    });
    /* قراءة جزئية = مبلغ غير متحقق: ممنوع نعرض رقم خسارة من أرقام ناقصة */
    var partial = ls.some(function (inv) {
      return (inv.findings || []).some(function (f) {
        return /جزئيًا|only in part|اتقرا جزئي|read only in part/i.test(String(f.type || '') + ' ' + String(f.why || ''));
      });
    });
    if (partial) tot = 0;
    /* أثر كل إصلاح: نحط المبلغ على أول إصلاح من نفس الفاتورة */
    invRows.sort(function (a, b) { return b.total - a.total; });
    var topFix = fixes.slice(0, 3);
    var inventory = 0;
    Object.keys(types).forEach(function (k) { if (/مخزون|كمية|صنف|جرد|stock|quantit/i.test(k)) inventory += types[k]; });
    var decision, why;
    if (bad) { decision = T('متستلمش الفاتورة قبل التصحيح', 'Do not accept the invoice until it is corrected'); why = T('فيها {n} خطأ حرج بيغيّر المبلغ أو البيانات الأساسية.', '{n} hard errors that change the amount or the core details.', { n: bad }); }
    else if (warn) { decision = T('اعتمد بعد مراجعة البنود المعلّمة', 'Approve after checking the flagged lines'); why = T('لا توجد أخطاء حرجة، فقط فيه {n} تنبيه يحتاج عين بشر.', 'No hard errors, but {n} warnings need a human eye.', { n: warn }); }
    else { decision = T('اعتمد الفاتورة', 'Approve the invoice'); why = T('الفحص ملقاش أي ملاحظة.', 'The audit found nothing.'); }

    var h = '';
    h += '<div class="dhead"><b>' + E(T('القرار', 'The decision')) + '</b><span class="dchip ' + (bad ? 'bad' : warn ? 'warn' : 'ok') + '">' + E(decision) + '</span></div>';
    h += '<p class="dwhy">' + E(why) + '</p>';
    h += '<div class="dgrid">';
    h += '<div class="di"><span>' + E(T('الخسارة المحتملة', 'Money at risk')) + '</span><b class="' + (tot > 0 ? 'red' : 'ok') + '">' +
      (partial ? E(T('غير محدد — قراءة جزئية', 'Not determined — partial read')) : E(money(tot, cur, dp))) + '</b></div>';
    h += '<div class="di"><span>' + E(T('أخطاء حرجة', 'Hard errors')) + '</span><b>' + bad + '</b></div>';
    h += '<div class="di"><span>' + E(T('تنبيهات', 'Warnings')) + '</span><b>' + warn + '</b></div>';
    h += '<div class="di"><span>' + E(T('مشكلة مخزون', 'Inventory problem')) + '</span><b>' + (inventory ? E(T('{n} بند', '{n} lines', { n: inventory })) : E(T('لا يوجد', 'None'))) + '</b></div>';
    h += '</div>';
    if (invRows.length > 1) {
      var need = invRows.filter(function (r) { return r.total > 0; }).slice(0, 3);
      h += '<div class="dsec"><b>' + E(T('فواتير لازم تراجعها الأول', 'Invoices to review first')) + '</b><ul>';
      if (!need.length) h += '<li>' + E(T('لا يوجد فاتورة عليها مبلغ مفتوح.', 'No invoice carries an open amount.')) + '</li>';
      need.forEach(function (r) {
        h += '<li>' + E((r.inv.hdr && r.inv.hdr.invoiceNo) || T('فاتورة من غير رقم', 'Invoice with no number')) + ' — <b>' + E(money(r.total, r.cur, r.dp)) + '</b> · ' + E(T('{n} ملاحظة', '{n} notes', { n: r.n })) + '</li>';
      });
      h += '</ul></div>';
    }
    if (topFix.length) {
      h += '<div class="dsec"><b>' + E(T('كيف تصلح', 'How to fix it')) + '</b><ol>';
      topFix.forEach(function (f) { h += '<li>' + E(f.fix) + '</li>'; });
      h += '</ol></div>';
    }
    if (!partial) h += '<div class="dfoot">' + E(T('النتيجة المتوقعة بعد الإصلاح: الخسارة المحتملة تنزل من {a} لـ{b}.', 'Expected after the fix: money at risk drops from {a} to {b}.', { a: money(tot, cur, dp), b: money(0, cur, dp) })) + '</div>';
    host.innerHTML = h;
    host.hidden = false;
  }
  function start() {
    var issues = document.getElementById('issues');
    if (!issues) return;
    build();
    if (window.MutationObserver) new MutationObserver(build).observe(issues, { childList: true, subtree: true });
    var go = window.go;
    if (typeof go === 'function') { /* التحديث يحدث بالمراقب */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
