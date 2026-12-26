/* مدقق — المصروفات والإيرادات الأخرى: كل حركة مش فاتورة (إيجار، كهربا، شحن، إيراد متنوع).
   كل البيانات في متصفح المستخدم (localStorage). مفيش سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:expenses:v1';

  var TXT = {
    ar: {
      title: 'المصروفات والإيرادات الأخرى', chip: 'في متصفحك بس',
      intro: 'كل حركة مش فاتورة: إيجار، كهربا، شحن، مرتب، أو إيراد متنوع. من غيرها الربح بيطلع غلط لأن نص المصاريف مش مسجّل.',
      date: 'التاريخ', kind: 'النوع', cat: 'التصنيف', desc: 'الوصف', amount: 'المبلغ', cur: 'العملة',
      expense: 'مصروف', income: 'إيراد آخر', add: 'أضف الحركة', csv: 'نزّل CSV',
      saved: 'اتسجلت.', need: 'اكتب المبلغ والوصف — من غيرهم الحركة مش مفهومة.',
      empty: 'مفيش حركات مسجلة. ابدأ من الفورم فوق.',
      th: ['#', 'التاريخ', 'النوع', 'التصنيف', 'الوصف', 'المبلغ', ''],
      del: 'حذف',
      totals: function (e, i, n) { return 'مصروفات: ' + e + ' · إيرادات أخرى: ' + i + ' · الصافي: ' + n; }
    },
    en: {
      title: 'Expenses and other income', chip: 'Stays in your browser',
      intro: 'Every movement that is not an invoice: rent, utilities, freight, wages, or sundry income. Without these the profit number is wrong because half the spending is missing.',
      date: 'Date', kind: 'Type', cat: 'Category', desc: 'Description', amount: 'Amount', cur: 'Currency',
      expense: 'Expense', income: 'Other income', add: 'Add entry', csv: 'Download CSV',
      saved: 'Saved.', need: 'Amount and description are required — without them the entry means nothing.',
      empty: 'No entries yet. Start with the form above.',
      th: ['#', 'Date', 'Type', 'Category', 'Description', 'Amount', ''],
      del: 'Delete',
      totals: function (e, i, n) { return 'Expenses: ' + e + ' · Other income: ' + i + ' · Net: ' + n; }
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
    set('exTitle', t.title); set('exChip', t.chip); set('exIntro', t.intro);
    set('exLblDate', t.date); set('exLblKind', t.kind); set('exLblCat', t.cat);
    set('exLblDesc', t.desc); set('exLblAmount', t.amount); set('exLblCur', t.cur);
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
    var amtOf = function (r) { return Number(r.amount || 0); };
    rows.forEach(function (r, i) {
      var amt = Number(r.amount || 0);
      h += '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td dir="ltr">' + esc(r.date) + '</td>' +
        '<td><span class="chip ' + (r.kind === 'income' ? 'info' : 'warn') + '">' + esc(t[r.kind] || r.kind) + '</span></td>' +
        '<td>' + esc(r.cat) + '</td>' +
        '<td>' + esc(r.desc) + '</td>' +
        '<td dir="ltr">' + num(amt) + ' ' + esc(MQMONEY.cur(r.cur)) + '</td>' +
        '<td><button class="btn ghost" type="button" data-del="' + i + '">' + esc(t.del) + '</button></td>' +
        '</tr>';
    });
    h += '</tbody></table></div>';
    var exp = rows.filter(function (r) { return r.kind !== 'income'; });
    var inc = rows.filter(function (r) { return r.kind === 'income'; });
    var netText = (function () {
      var m = {}, order = [];
      rows.forEach(function (r) {
        var c = MQMONEY.cur(r.cur), v = Number(r.amount || 0);
        if (order.indexOf(c) < 0) { m[c] = 0; order.push(c); }
        m[c] += (r.kind === 'income' ? v : -v);
      });
      if (!order.length) return MQMONEY.num(0) + ' ' + MQMONEY.def();
      if (order.length === 1) return MQMONEY.num(m[order[0]]) + ' ' + order[0];
      return MQMONEY.label() + ': ' + order.map(function (c) { return MQMONEY.num(m[c]) + ' ' + c; }).join(' · ');
    })();
    h += '<div class="muted" style="font-size:12px;margin-top:8px">' + esc(t.totals(MQMONEY.sumRows(exp, amtOf), MQMONEY.sumRows(inc, amtOf), netText)) + '</div>';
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
      all.push({ date: g('exDate') || new Date().toISOString().slice(0, 10), kind: g('exKind') || 'expense', cat: g('exCat'), desc: desc, amount: amt, cur: (MQMONEY.save(g('exCur')), MQMONEY.cur(g('exCur'))) });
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
        var head = 'date,kind,category,description,amount,currency';
        var body = rows.map(function (r) {
          return [r.date, r.kind, r.cat, r.desc, r.amount, r.cur]
            .map(function (v) { var s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
        }).join('\n');
        var blob = new Blob(['\ufeff' + head + '\n' + body], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'expenses-' + new Date().toISOString().slice(0, 10) + '.csv';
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
  window.MADQ_EXP = { render: render, load: load, paint: paint };
})();
