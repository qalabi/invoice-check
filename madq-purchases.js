/* مدقق — المشتريات: فواتير الموردين بحالتها (مدفوعة/غير مدفوعة) وضريبتها.
   كل البيانات في متصفح المستخدم (localStorage). مفيش سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:purchases:v1';

  var TXT = {
    ar: {
      title: 'المشتريات', chip: 'في متصفحك بس',
      intro: 'كل فاتورة جاية من مورد: رقمها وتاريخها وقيمتها وضريبتها، وحالتها مدفوعة ولا لسه. الإجمالي بيتحسب لوحده من القيمة + الضريبة.',
      date: 'التاريخ', kind: 'الحالة', cat: 'رقم الفاتورة', desc: 'المورد', amount: 'القيمة قبل الضريبة', cur: 'العملة', vat: 'الضريبة %',
      expense: 'غير مدفوعة', income: 'مدفوعة', add: 'أضف فاتورة', csv: 'نزّل CSV',
      saved: 'اتسجلت.', need: 'اكتب المبلغ والوصف — من غيرهم الحركة مش مفهومة.',
      empty: 'مفيش حركات مسجلة. ابدأ من الفورم فوق.',
      th: ['#', 'التاريخ', 'الحالة', 'رقم الفاتورة', 'المورد', 'قبل الضريبة', 'الضريبة', 'الإجمالي', ''],
      del: 'حذف',
      totals: function (e, i, n) { return 'غير مدفوع: ' + e + ' · مدفوع: ' + i + ' · إجمالي المشتريات: ' + n; }
    },
    en: {
      title: 'Purchases', chip: 'Stays in your browser',
      intro: 'Every invoice that arrives from a supplier: its number, date, amount and VAT, and whether it is paid yet. The total is worked out from the amount plus the VAT.',
      date: 'Date', kind: 'Status', cat: 'Invoice number', desc: 'Supplier', amount: 'Net amount', cur: 'Currency', vat: 'VAT %',
      expense: 'Unpaid', income: 'Paid', add: 'Add invoice', csv: 'Download CSV',
      saved: 'Saved.', need: 'Amount and description are required — without them the entry means nothing.',
      empty: 'No entries yet. Start with the form above.',
      th: ['#', 'Date', 'Status', 'Invoice no', 'Supplier', 'Net', 'VAT', 'Total', ''],
      del: 'Delete',
      totals: function (e, i, n) { return 'Unpaid: ' + e + ' · Paid: ' + i + ' · Total purchases: ' + n; }
    }
  };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function d() {
    var a = TXT.ar, e = TXT.en || TXT.ar, L = lang();
    if (L === 'ar') return a;
    var tr = function (x, y) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(x, y == null ? x : y) : (y == null ? x : y); };
    var o = {};
    Object.keys(a).forEach(function (k) {
      var v = a[k], ev = e[k];
      if (typeof v === 'string') o[k] = tr(v, ev);
      else if (Object.prototype.toString.call(v) === '[object Array]') o[k] = v.map(function (x, i) { return typeof x === 'string' ? tr(x, ev && ev[i]) : x; });
      else if (typeof v === 'function') o[k] = (function (fa, fe) { return function () { return tr(fa.apply(null, arguments), (fe || fa).apply(null, arguments)); }; })(v, ev);
      else o[k] = v;
    });
    return o;
  }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(rows) { try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function num(n) { return (Math.round(n * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-EG' : 'en-US').replace(/\u061c/g, ''); }

  function paint() {
    var t = d(), g = function (id) { return document.getElementById(id); };
    var set = function (id, v) { var el = g(id); if (el && v != null) el.textContent = v; };
    set('puTitle', t.title); set('puChip', t.chip); set('puIntro', t.intro);
    set('puLblDate', t.date); set('puLblKind', t.kind); set('puLblCat', t.cat);
    set('puLblDesc', t.desc); set('puLblAmount', t.amount); set('puLblCur', t.cur); set('puLblVat', t.vat);
    var add = g('puAdd'); if (add) add.textContent = t.add;
    var csv = g('puCsv'); if (csv) csv.textContent = t.csv;
    var sel = g('puKind');
    if (sel) { [].forEach.call(sel.options, function (o) { o.textContent = t[o.value] || o.value; }); }
  }

  function render() {
    var host = document.getElementById('puOut');
    if (!host) return;
    var t = d(), rows = load();
    if (!rows.length) { host.innerHTML = '<p class="muted" style="font-size:13px;margin:10px 0">' + esc(t.empty) + '</p>'; return; }
    var h = '<div class="table-scroll"><table class="mini"><thead><tr>' +
      t.th.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>';
    var gross = function (r) { var a = Number(r.amount || 0); return a + a * Number(r.vat || 0) / 100; };
    rows.forEach(function (r, i) {
      var amt = Number(r.amount || 0);
      var vp = Number(r.vat || 0), vAmt = amt * vp / 100, tot = amt + vAmt;
      h += '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td dir="ltr">' + esc(r.date) + '</td>' +
        '<td><span class="chip ' + (r.kind === 'income' ? 'info' : 'warn') + '">' + esc(t[r.kind] || r.kind) + '</span></td>' +
        '<td dir="ltr">' + esc(r.cat) + '</td>' +
        '<td>' + esc(r.desc) + '</td>' +
        '<td dir="ltr">' + num(amt) + ' ' + esc(MQMONEY.cur(r.cur)) + '</td>' +
        '<td dir="ltr">' + num(vAmt) + (vp ? ' (' + num(vp) + '%)' : '') + '</td>' +
        '<td dir="ltr"><b>' + num(tot) + ' ' + esc(MQMONEY.cur(r.cur)) + '</b></td>' +
        '<td><button class="btn ghost" type="button" data-del="' + i + '">' + esc(t.del) + '</button></td>' +
        '</tr>';
    });
    h += '</tbody></table></div>';
    var unpaid = rows.filter(function (r) { return r.kind !== 'income'; });
    var paid = rows.filter(function (r) { return r.kind === 'income'; });
    h += '<div class="muted" style="font-size:12px;margin-top:8px">' + esc(t.totals(MQMONEY.sumRows(unpaid, gross), MQMONEY.sumRows(paid, gross), MQMONEY.sumRows(rows, gross))) + '</div>';
    host.innerHTML = h;
    host.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var all = load(); all.splice(+b.getAttribute('data-del'), 1); save(all); render();
      });
    });
  }

  function wire() {
    var form = document.getElementById('puForm');
    if (!form || form.dataset.wired === '1') { paint(); render(); return; }
    form.dataset.wired = '1';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
      var amt = parseFloat(g('puAmount').replace(/[^\d.\-]/g, ''));
      var desc = g('puDesc');
      var msg = document.getElementById('puMsg');
      if (!desc || isNaN(amt) || amt === 0) { if (msg) msg.textContent = d().need; return; }
      var all = load();
      var vat = parseFloat(g('puVat').replace(/[^\d.\-]/g, ''));
      all.push({ date: g('puDate') || new Date().toISOString().slice(0, 10), kind: g('puKind') || 'expense', cat: g('puCat'), desc: desc, amount: amt, cur: (MQMONEY.save(g('puCur')), MQMONEY.cur(g('puCur'))), vat: isNaN(vat) ? 0 : vat });
      save(all); form.reset();
      var k = document.getElementById('puKind'); if (k) k.value = 'expense';
      var dt = document.getElementById('puDate'); if (dt) dt.value = new Date().toISOString().slice(0, 10);
      if (msg) msg.textContent = d().saved;
      paint(); render();
    });
    var csv = document.getElementById('puCsv');
    if (csv && csv.dataset.wired !== '1') {
      csv.dataset.wired = '1';
      csv.addEventListener('click', function () {
        var rows = load(); if (!rows.length) return;
        var head = 'date,status,invoice_no,supplier,net,vat_pct,vat_amount,total,currency';
        var body = rows.map(function (r) {
          var v = Number(r.vat || 0), va = Number(r.amount || 0) * v / 100;
          return [r.date, r.kind, r.cat, r.desc, r.amount, v, va, Number(r.amount || 0) + va, r.cur]
            .map(function (v) { var s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
        }).join('\n');
        var blob = new Blob(['\ufeff' + head + '\n' + body], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'purchases-' + new Date().toISOString().slice(0, 10) + '.csv';
        document.body.appendChild(a); a.click(); a.remove();
      });
    }
    var dt0 = document.getElementById('puDate');
    if (dt0 && !dt0.value) dt0.value = new Date().toISOString().slice(0, 10);
    paint(); render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
  window.addEventListener('load', wire);
  try {
    new MutationObserver(function () { paint(); render(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  } catch (e) {}
  window.MADQ_PUR = { render: render, load: load, paint: paint };
})();
