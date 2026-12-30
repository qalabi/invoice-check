/* مدقق — العملاء والموردون: سجل أطراف واحد، رصيد كل طرف، وتصدير CSV.
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:parties:v1';

  var TXT = {
    ar: {
      title: 'العملاء والموردون', chip: 'في متصفحك فقط',
      intro: 'سجّل كل عميل ومورد مرة واحدة: النوع، الاسم، التليفون، والرصيد الافتتاحي. الرصيد هنا هو التي عليك أو التي لك في بداية التعامل — الفواتير بعد كذلك هي التي تحرّكه.',
      kind: 'النوع', name: 'الاسم', phone: 'التليفون', email: 'البريد (اختياري)', open: 'الرصيد الافتتاحي', cur: 'العملة',
      customer: 'عميل', supplier: 'مورد', add: 'أضف الطرف', csv: 'نزّل CSV',
      saved: 'تم التسجيل. يمكنك إضافة التالي.',
      empty: 'لا يوجد عملاء ولا موردين مسجلين. ابدأ من الفورم فوق.',
      th: ['#', 'النوع', 'الاسم', 'التليفون', 'الرصيد الافتتاحي', ''],
      next: 'تعديل', del: 'حذف',
      total: function (c, s) { return 'عملاء: ' + c + ' · موردون: ' + s; },
      needName: 'الاسم مطلوب — من غير اسم لا يوجد طرف.',
      editHint: 'بنعدّل الرصيد الافتتاحي فقط — الاسم والتليفون بيتغيروا من السجل نفسه.'
    },
    en: {
      title: 'Customers and suppliers', chip: 'Stays in your browser',
      intro: 'Log every customer and supplier once: type, name, phone, and opening balance. The balance is what you owe or are owed when the relationship starts — invoices move it from there.',
      kind: 'Type', name: 'Name', phone: 'Phone', email: 'Email (optional)', open: 'Opening balance', cur: 'Currency',
      customer: 'Customer', supplier: 'Supplier', add: 'Add party', csv: 'Download CSV',
      saved: 'Saved. Add the next one.',
      empty: 'No customers or suppliers yet. Start with the form above.',
      th: ['#', 'Type', 'Name', 'Phone', 'Opening balance', ''],
      next: 'Edit', del: 'Delete',
      total: function (c, s) { return 'Customers: ' + c + ' · Suppliers: ' + s; },
      needName: 'A name is required — there is no party without one.',
      editHint: 'Only the opening balance is editable — change names and phones in the record itself.'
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
  function num(n) { return (Math.round(n * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-u-nu-latn' : 'en-US').replace(/\u061c/g, ''); }

  function paint() {
    var t = d(), g = function (id) { return document.getElementById(id); };
    var set = function (id, v) { var el = g(id); if (el && v != null) el.textContent = v; };
    set('ptTitle', t.title); set('ptChip', t.chip); set('ptIntro', t.intro);
    set('ptLblKind', t.kind); set('ptLblName', t.name); set('ptLblPhone', t.phone);
    set('ptLblEmail', t.email); set('ptLblOpen', t.open); set('ptLblCur', t.cur);
    var add = g('ptAdd'); if (add) add.textContent = t.add;
    var csv = g('ptCsv'); if (csv) csv.textContent = t.csv;
    var sel = g('ptKind');
    if (sel) { [].forEach.call(sel.options, function (o) { o.textContent = t[o.value] || o.value; }); }
  }

  function render() {
    var host = document.getElementById('ptOut');
    if (!host) return;
    var t = d(), rows = load();
    if (!rows.length) {
      host.innerHTML = '<p class="muted" style="font-size:13px;margin:10px 0">' + esc(t.empty) + '</p>';
      return;
    }
    var h = '<div class="table-scroll"><table class="mini"><thead><tr>' +
      t.th.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r, i) {
      var bal = Number(r.open || 0);
      h += '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td><span class="chip ' + (r.kind === 'supplier' ? 'warn' : 'info') + '">' + esc(t[r.kind] || r.kind) + '</span></td>' +
        '<td>' + esc(r.name) + '</td>' +
        '<td dir="ltr">' + esc(r.phone) + '</td>' +
        '<td dir="ltr">' + (bal ? num(bal) + ' ' + esc(MQMONEY.cur(r.cur)) : '—') + '</td>' +
        '<td><button class="btn ghost" type="button" data-edit="' + i + '">' + esc(t.next) + '</button> ' +
        '<button class="btn ghost" type="button" data-del="' + i + '">' + esc(t.del) + '</button></td>' +
        '</tr>';
    });
    h += '</tbody></table></div>';
    var c = rows.filter(function (r) { return r.kind !== 'supplier'; }).length;
    h += '<div class="muted" style="font-size:12px;margin-top:8px">' + esc(t.total(c, rows.length - c)) + '</div>';
    host.innerHTML = h;

    host.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var all = load(); all.splice(+b.getAttribute('data-del'), 1); save(all); render();
      });
    });
    host.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-edit'), all = load();
        var v = window.prompt(d().open, String(all[i].open || 0));
        if (v === null) return;
        var n = parseFloat(String(v).replace(/[^\d.\-]/g, ''));
        all[i].open = isNaN(n) ? 0 : n;
        save(all); render();
        var msg = document.getElementById('ptMsg');
        if (msg) msg.textContent = d().editHint;
      });
    });
  }

  function wire() {
    var form = document.getElementById('ptForm');
    if (!form || form.dataset.wired === '1') { paint(); render(); return; }
    form.dataset.wired = '1';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
      var name = g('ptName');
      var msg = document.getElementById('ptMsg');
      if (!name) { if (msg) msg.textContent = d().needName; return; }
      var all = load();
      all.push({
        kind: g('ptKind') || 'customer', name: name, phone: g('ptPhone'),
        email: g('ptEmail'), open: parseFloat(g('ptOpen').replace(/[^\d.\-]/g, '')) || 0, cur: (MQMONEY.save(g('ptCur')), MQMONEY.cur(g('ptCur')))
      });
      save(all); form.reset();
      var k = document.getElementById('ptKind'); if (k) k.value = 'customer';
      if (msg) msg.textContent = d().saved;
      paint(); render();
    });
    var csv = document.getElementById('ptCsv');
    if (csv && csv.dataset.wired !== '1') {
      csv.dataset.wired = '1';
      csv.addEventListener('click', function () {
        var rows = load(); if (!rows.length) return;
        var head = 'kind,name,phone,email,opening_balance,currency';
        var body = rows.map(function (r) {
          return [r.kind, r.name, r.phone, r.email, r.open, r.cur]
            .map(function (v) { var s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
        }).join('\n');
        var blob = new Blob(['\ufeff' + head + '\n' + body], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'parties-' + new Date().toISOString().slice(0, 10) + '.csv';
        document.body.appendChild(a); a.click(); a.remove();
      });
    }
    paint(); render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
  window.addEventListener('load', wire);
  try {
    new MutationObserver(function () { paint(); render(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  } catch (e) {}
  window.MADQ_PARTIES = { render: render, load: load, paint: paint };
})();
