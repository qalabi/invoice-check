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
  function d() { return TXT[lang()] || TXT.ar; }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(rows) { try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function num(n) { return (Math.round(n * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-EG' : 'en-US').replace(/\u061c/g, ''); }

  function paint() {
    var t = d(), g = function (id) { return document.getElementById(id); };
    var set = function (id, v) { var el = g(id); if (el && v != null) el.textContent = v; };
    set('exTitle', t.title); set('exChip', t.chip); set('exIntro', t.intro);
    set('exLblDate', t.date); set('exLblKind', t.kind); set('exLblCat', t.cat);
    set('exLblDesc', t.desc); set('exLblAmount', t.amount); set('exLblCur', t.cur); set('exLblVat', t.vat);
    var add = g('exAdd'); if (add) add.textContent = t.add;
    var csv = g('exCsv'); if (csv) csv.textContent = t.csv;
    var sel = g('exKind');
    if (sel) { [].forEach.call(sel.options, function (o) { o.textContent = t[o.value] || o.value; }); }
  }

  function render() {
    var host = document.getElementById('exOut');
    if (!host) return;
    var t = d(), rows = load();
    if (!rows.length) { host.innerHTML = '<p class="muted" style="font-size:13px;margin:10px 0">' + esc(t.empty) + '</p>'; return; }
    var h = '<div class="table-scroll"><table class="mini"><thead><tr>' +
      t.th.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>';
    var totE = 0, totI = 0;
    rows.forEach(function (r, i) {
      var amt = Number(r.amount || 0);
      var t2 = amt + (amt * Number(r.vat || 0) / 100);
      if (r.kind === 'income') totI += t2; else totE += t2;
      var vp = Number(r.vat || 0), vAmt = amt * vp / 100, tot = amt + vAmt;
      h += '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td dir="ltr">' + esc(r.date) + '</td>' +
        '<td><span class="chip ' + (r.kind === 'income' ? 'info' : 'warn') + '">' + esc(t[r.kind] || r.kind) + '</span></td>' +
        '<td dir="ltr">' + esc(r.cat) + '</td>' +
        '<td>' + esc(r.desc) + '</td>' +
        '<td dir="ltr">' + num(amt) + ' ' + esc(r.cur || '') + '</td>' +
        '<td dir="ltr">' + num(vAmt) + (vp ? ' (' + num(vp) + '%)' : '') + '</td>' +
        '<td dir="ltr"><b>' + num(tot) + '</b></td>' +
        '<td><button class="btn ghost" type="button" data-del="' + i + '">' + esc(t.del) + '</button></td>' +
        '</tr>';
    });
    h += '</tbody></table></div>';
    h += '<div class="muted" style="font-size:12px;margin-top:8px">' + esc(t.totals(num(totE), num(totI), num(totE + totI))) + '</div>';
    host.innerHTML = h;
    host.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var all = load(); all.splice(+b.getAttribute('data-del'), 1); save(all); render();
      });
    });
  }

  function wire() {
    var form = document.getElementById('exForm');
    if (!form || form.dataset.wired === '1') { paint(); render(); return; }
    form.dataset.wired = '1';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
      var amt = parseFloat(g('exAmount').replace(/[^\d.\-]/g, ''));
      var desc = g('exDesc');
      var msg = document.getElementById('exMsg');
      if (!desc || isNaN(amt) || amt === 0) { if (msg) msg.textContent = d().need; return; }
      var all = load();
      var vat = parseFloat(g('exVat').replace(/[^\d.\-]/g, ''));
      all.push({ date: g('exDate') || new Date().toISOString().slice(0, 10), kind: g('exKind') || 'expense', cat: g('exCat'), desc: desc, amount: amt, cur: g('exCur'), vat: isNaN(vat) ? 0 : vat });
      save(all); form.reset();
      var k = document.getElementById('exKind'); if (k) k.value = 'expense';
      var dt = document.getElementById('exDate'); if (dt) dt.value = new Date().toISOString().slice(0, 10);
      if (msg) msg.textContent = d().saved;
      paint(); render();
    });
    var csv = document.getElementById('exCsv');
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
    var dt0 = document.getElementById('exDate');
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
