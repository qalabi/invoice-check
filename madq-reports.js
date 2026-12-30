/* مدقق — تقارير متقدمة: كل الأرقام من بياناتك أنت، مجمّعة في صفحة واحدة.
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر. */
(function () {
  'use strict';

  var TXT = {
    ar: {
      title: 'تقارير متقدمة', chip: 'من بياناتك أنت',
      intro: 'كل رقم هنا محسوب من الحركات التي سجلتها في المخزون ودفتر الديون والمرتجعات والكاشير والمصروفات. لا يوجد رقم مُقدّر ولا مُولّد.',
      from: 'من تاريخ', to: 'إلى تاريخ', all: 'الكل', refresh: 'حدّث', csv: 'نزّل CSV',
      stockHead: 'المخزون', items: 'أصناف', stockValue: 'قيمة المخزون بالتكلفة', negStock: 'أصناف برصيد سالب',
      debtsHead: 'الديون', owedMe: 'لماذا عندي', iOwe: 'عليّا', net: 'الصافي', topParties: 'أكبر ٥ أطراف',
      retHead: 'المرتجعات', salesRet: 'مرتجعات بيع', purchRet: 'مرتجعات شراء', retNet: 'صافي المرتجعات',
      cashHead: 'الكاشير', receipts: 'إيصالات', salesTotal: 'إجمالي المبيعات', avgReceipt: 'متوسط الإيصال',
      expHead: 'المصروفات والإيرادات الأخرى', exp: 'مصروفات', inc: 'إيرادات أخرى', expNet: 'الصافي',
      sumHead: 'الملخص', grossSales: 'المبيعات', minusReturns: 'ناقص المرتجعات', minusExpenses: 'ناقص المصروفات', result: 'الناتج',
      party: 'الطرف', amount: 'المبلغ', count: 'العدد', empty: 'لا يوجد بيانات في الفترة هذه.',
      note: 'الفترة تُحسب بتاريخ الحركة نفسها. العملات مثل ما هي — لا يوجد تحويل بين عملات.'
    },
    en: {
      title: 'Advanced reports', chip: 'From your own data',
      intro: 'Every number here is computed from the movements you recorded in inventory, the debt ledger, returns, cashier and expenses. Nothing is estimated or generated.',
      from: 'From', to: 'To', all: 'All', refresh: 'Refresh', csv: 'Download CSV',
      stockHead: 'Inventory', items: 'Items', stockValue: 'Stock value at cost', negStock: 'Items with negative balance',
      debtsHead: 'Debts', owedMe: 'Owed to me', iOwe: 'I owe', net: 'Net', topParties: 'Top 5 parties',
      retHead: 'Returns', salesRet: 'Sales returns', purchRet: 'Purchase returns', retNet: 'Net returns',
      cashHead: 'Cashier', receipts: 'Receipts', salesTotal: 'Sales total', avgReceipt: 'Average receipt',
      expHead: 'Expenses and other income', exp: 'Expenses', inc: 'Other income', expNet: 'Net',
      sumHead: 'Summary', grossSales: 'Sales', minusReturns: 'Less returns', minusExpenses: 'Less expenses', result: 'Result',
      party: 'Party', amount: 'Amount', count: 'Count', empty: 'No data in this period.',
      note: 'The period uses each movement own date. Currencies stay as they are — no conversion between currencies.'
    }
  };

  var K = { inv: 'madq:inventory:v1', debts: 'madq:debts:v1', ret: 'madq:returns:v1', cash: 'madq:cashier:v1', exp: 'madq:expenses:v1' };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function d() {
    var a = TXT.ar, e = TXT.en || TXT.ar;
    if (lang() === 'ar') return a;
    var tr = function (x, y) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(x, y == null ? x : y) : (y == null ? x : y); };
    var o = {};
    Object.keys(a).forEach(function (k) { o[k] = tr(a[k], e[k]); });
    return o;
  }
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function n2(x) { var v = Number(x) || 0; return (Math.round(v * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-u-nu-latn' : 'en-US').replace(/\u061c/g, ''); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function inRange(dateStr, from, to) {
    if (!dateStr) return !from && !to;
    if (from && dateStr < from) return false;
    if (to && dateStr > to) return false;
    return true;
  }

  function collect() {
    var from = (document.getElementById('repFrom').value || '');
    var to = (document.getElementById('repTo').value || '');
    var out = { from: from, to: to, stock: { items: 0, value: 0, neg: 0 }, debts: { me: 0, them: 0, parties: [] }, ret: { s: 0, p: 0 }, cash: { n: 0, total: 0 }, exp: { e: 0, i: 0 } };

    var inv = get(K.inv);
    if (inv && inv.items) {
      var bal = {};
      inv.items.forEach(function (i) { bal[i.code] = { open: Number(i.openQty) || 0, inQ: 0, outQ: 0, cost: Number(i.cost) || 0 }; });
      (inv.moves || []).forEach(function (m) {
        if (!bal[m.code] || !inRange(m.date, from, to)) return;
        if (m.kind === 'in') bal[m.code].inQ += Number(m.qty) || 0; else bal[m.code].outQ += Number(m.qty) || 0;
      });
      Object.keys(bal).forEach(function (c) {
        var r = bal[c], b = r.open + r.inQ - r.outQ;
        out.stock.items++;
        out.stock.value += b * r.cost;
        if (b < 0) out.stock.neg++;
      });
    }

    var db = get(K.debts);
    if (db && db.rows) {
      var per = {};
      db.rows.forEach(function (r) {
        if (!inRange(r.date, from, to)) return;
        var sign = r.kind === 'payment' ? -1 : 1;
        var amt = (Number(r.amount) || 0) * sign;
        if (r.dir === 'owed_to_me') { out.debts.me += amt; per[r.party] = (per[r.party] || 0) + amt; }
        else { out.debts.them += amt; per[r.party] = (per[r.party] || 0) - amt; }
      });
      out.debts.parties = Object.keys(per).map(function (p) { return { party: p, net: per[p] }; })
        .sort(function (a, b) { return Math.abs(b.net) - Math.abs(a.net); }).slice(0, 5);
    }

    var rt = get(K.ret);
    if (rt && rt.rows) {
      rt.rows.forEach(function (r) {
        if (!inRange(r.date, from, to)) return;
        var v = (Number(r.qty) || 0) * (Number(r.price) || 0);
        if (r.kind === 'sale_return') out.ret.s += v; else out.ret.p += v;
      });
    }

    var cs = get(K.cash);
    if (cs && cs.receipts) {
      cs.receipts.forEach(function (r) {
        if (!inRange(r.date, from, to)) return;
        out.cash.n++; out.cash.total += Number(r.total) || 0;
      });
    }

    var ex = get(K.exp);
    var rows = ex && ex.rows ? ex.rows : (Array.isArray(ex) ? ex : null);
    if (rows) {
      rows.forEach(function (r) {
        if (!inRange(r.date, from, to)) return;
        var a = Number(r.amount) || 0;
        if (r.kind === 'income') out.exp.i += a; else out.exp.e += a;
      });
    }
    return out;
  }

  function paint() {
    var t = d(), set = function (id, v) { var el = document.getElementById(id); if (el && v != null) el.textContent = v; };
    set('repTitle', t.title); set('repChip', t.chip); set('repIntro', t.intro);
    set('repLblFrom', t.from); set('repLblTo', t.to);
    set('repRefresh', t.refresh); set('repCsv', t.csv); set('repNote', t.note);
    set('repStockHead', t.stockHead); set('repDebtsHead', t.debtsHead); set('repRetHead', t.retHead);
    set('repCashHead', t.cashHead); set('repExpHead', t.expHead); set('repSumHead', t.sumHead);
    set('repLblItems', t.items); set('repLblStockValue', t.stockValue); set('repLblNeg', t.negStock);
    set('repLblOwedMe', t.owedMe); set('repLblIOwe', t.iOwe); set('repLblTop', t.topParties);
    set('repLblSalesRet', t.salesRet); set('repLblPurchRet', t.purchRet); set('repLblRetNet', t.retNet);
    set('repLblReceipts', t.receipts); set('repLblSalesTotal', t.salesTotal); set('repLblAvg', t.avgReceipt);
    set('repLblExp', t.exp); set('repLblInc', t.inc); set('repLblExpNet', t.expNet);
    set('repLblGross', t.grossSales); set('repLblMinusRet', t.minusReturns); set('repLblMinusExp', t.minusExpenses); set('repLblResult', t.result);
    render(t);
  }

  function render(t) {
    var v = collect();
    var set = function (id, val) { var el = document.getElementById(id); if (el) el.textContent = val; };
    set('repItems', n2(v.stock.items));
    set('repStockValue', n2(v.stock.value));
    set('repNeg', n2(v.stock.neg));
    set('repOwedMe', n2(v.debts.me));
    set('repIOwe', n2(v.debts.them));
    set('repRetS', n2(v.ret.s));
    set('repRetP', n2(v.ret.p));
    set('repRetNet', n2(v.ret.s - v.ret.p));
    set('repCashN', n2(v.cash.n));
    set('repCashTotal', n2(v.cash.total));
    set('repCashAvg', n2(v.cash.n ? v.cash.total / v.cash.n : 0));
    set('repExp', n2(v.exp.e));
    set('repInc', n2(v.exp.i));
    set('repExpNet', n2(v.exp.i - v.exp.e));

    var gross = v.cash.total;
    var retNet = v.ret.s - v.ret.p;
    var result = gross - retNet - (v.exp.e - v.exp.i);
    set('repGross', n2(gross));
    set('repMinusRet', n2(retNet));
    set('repMinusExp', n2(v.exp.e - v.exp.i));
    set('repResult', n2(result));

    var host = document.getElementById('repTop');
    if (host) {
      if (!v.debts.parties.length) host.innerHTML = '<div class="muted" style="font-size:12.5px">' + esc(t.empty) + '</div>';
      else host.innerHTML = '<table class="mini"><thead><tr><th>' + esc(t.party) + '</th><th>' + esc(t.net) + '</th></tr></thead><tbody>' +
        v.debts.parties.map(function (p) { return '<tr><td>' + esc(p.party) + '</td><td><b>' + n2(p.net) + '</b></td></tr>'; }).join('') +
        '</tbody></table>';
    }
    window.__repLast = v;
  }

  function csv() {
    var v = window.__repLast || collect();
    var rows = [
      ['report', 'from', v.from || '', 'to', v.to || ''],
      ['inventory items', v.stock.items, 'stock value', v.stock.value, 'negative', v.stock.neg],
      ['debts owed to me', v.debts.me, 'i owe', v.debts.them],
      ['returns sales', v.ret.s, 'returns purchase', v.ret.p],
      ['receipts', v.cash.n, 'sales total', v.cash.total],
      ['expenses', v.exp.e, 'other income', v.exp.i]
    ];
    var txt = rows.map(function (r) { return r.join(','); }).join('\n');
    var blob = new Blob(['\ufeff' + txt], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'report.csv'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function init() {
    var r = document.getElementById('repRefresh'); if (r) r.addEventListener('click', paint);
    var c = document.getElementById('repCsv'); if (c) c.addEventListener('click', csv);
    ['repFrom', 'repTo'].forEach(function (id) { var el = document.getElementById(id); if (el) el.addEventListener('change', function () { render(d()); }); });
    paint();
    var host = document.getElementById('s-reports');
    if (host && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) paint(); }); }, { threshold: 0.01 }).observe(host);
    }
    var mo = new MutationObserver(function () { if (document.documentElement.lang) paint(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
