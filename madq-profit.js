/* مدقق — تكلفة وصافي ربح لكل صنف: من سعر الشراء وسعر البيع والكمية، تعرف مكسبك الحقيقي.
   كل البيانات في متصفح المستخدم (localStorage). مفيش سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:profit:v1';

  var TXT = {
    ar: {
      title: 'تكلفة وصافي ربح لكل صنف', chip: 'في متصفحك بس',
      intro: 'اكتب الصنف وتكلفته وسعر بيعه والكمية اللي بعتها. الأداة تحسب الربح لكل قطعة ولكل صنف والهامش بالنسبة، ولو التكلفة أعلى من البيع بتقولك.',
      name: 'الصنف', cost: 'تكلفة الوحدة', price: 'سعر البيع', qty: 'الكمية المباعة', cur: 'العملة',
      add: 'أضف الصنف', csv: 'نزّل CSV', del: 'حذف',
      saved: 'اتضاف.', need: 'الصنف والتكلفة وسعر البيع مطلوبين — من غيرهم مفيش حساب.',
      empty: 'مفيش أصناف. ابدأ من الفورم فوق.',
      th: ['#', 'الصنف', 'التكلفة', 'سعر البيع', 'الكمية', 'ربح القطعة', 'الربح الكلي', 'الهامش', ''],
      loss: 'بيع تحت التكلفة',
      totals: function (rev, cost, prof) { return 'إجمالي البيع: ' + rev + ' · إجمالي التكلفة: ' + cost + ' · صافي الربح: ' + prof; }
    },
    en: {
      title: 'Cost and profit per item', chip: 'Stays in your browser',
      intro: 'Enter the item, its unit cost, its selling price and how many you sold. The tool works out the profit per unit and per item, the margin in percent, and warns you when you are selling below cost.',
      name: 'Item', cost: 'Unit cost', price: 'Selling price', qty: 'Quantity sold', cur: 'Currency',
      add: 'Add item', csv: 'Download CSV', del: 'Delete',
      saved: 'Added.', need: 'Item, cost and selling price are required — nothing can be worked out without them.',
      empty: 'No items yet. Start with the form above.',
      th: ['#', 'Item', 'Cost', 'Price', 'Qty', 'Profit / unit', 'Total profit', 'Margin', ''],
      loss: 'Selling below cost',
      totals: function (rev, cost, prof) { return 'Revenue: ' + rev + ' · Cost: ' + cost + ' · Net profit: ' + prof; }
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
    set('pfTitle', t.title); set('pfChip', t.chip); set('pfIntro', t.intro);
    set('pfLblName', t.name); set('pfLblCost', t.cost); set('pfLblPrice', t.price);
    set('pfLblQty', t.qty); set('pfLblCur', t.cur);
    var add = g('pfAdd'); if (add) add.textContent = t.add;
    var csv = g('pfCsv'); if (csv) csv.textContent = t.csv;
  }

  function render() {
    var host = document.getElementById('pfOut');
    if (!host) return;
    var t = d(), rows = load();
    if (!rows.length) { host.innerHTML = '<p class="muted" style="font-size:13px;margin:10px 0">' + esc(t.empty) + '</p>'; return; }
    var h = '<div class="table-scroll"><table class="mini"><thead><tr>' +
      t.th.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>';
    var revOf = function (r) { return Number(r.price || 0) * Number(r.qty || 0); };
    var costOf = function (r) { return Number(r.cost || 0) * Number(r.qty || 0); };
    var profOf = function (r) { return (Number(r.price || 0) - Number(r.cost || 0)) * Number(r.qty || 0); };
    rows.forEach(function (r, i) {
      var c = Number(r.cost || 0), p = Number(r.price || 0), q = Number(r.qty || 0);
      var pu = p - c, tot = pu * q;
      var margin = p > 0 ? (pu / p) * 100 : 0;
      var warn = pu < 0 ? ' <span class="chip warn">' + esc(t.loss) + '</span>' : '';
      h += '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td>' + esc(r.name) + warn + '</td>' +
        '<td dir="ltr">' + num(c) + ' ' + esc(MQMONEY.cur(r.cur)) + '</td>' +
        '<td dir="ltr">' + num(p) + ' ' + esc(MQMONEY.cur(r.cur)) + '</td>' +
        '<td dir="ltr">' + num(q) + '</td>' +
        '<td dir="ltr">' + num(pu) + ' ' + esc(MQMONEY.cur(r.cur)) + '</td>' +
        '<td dir="ltr"><b>' + num(tot) + ' ' + esc(MQMONEY.cur(r.cur)) + '</b></td>' +
        '<td dir="ltr">' + num(margin) + '%</td>' +
        '<td><button class="btn ghost" type="button" data-del="' + i + '">' + esc(t.del) + '</button></td>' +
        '</tr>';
    });
    h += '</tbody></table></div>';
    h += '<div class="muted" style="font-size:12px;margin-top:8px">' + esc(t.totals(MQMONEY.sumRows(rows, revOf), MQMONEY.sumRows(rows, costOf), MQMONEY.sumRows(rows, profOf))) + '</div>';
    host.innerHTML = h;
    host.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var all = load(); all.splice(+b.getAttribute('data-del'), 1); save(all); render();
      });
    });
  }

  function wire() {
    var form = document.getElementById('pfForm');
    if (!form || form.dataset.wired === '1') { paint(); render(); return; }
    form.dataset.wired = '1';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
      var name = g('pfName');
      var c = parseFloat(g('pfCost').replace(/[^\d.\-]/g, ''));
      var p = parseFloat(g('pfPrice').replace(/[^\d.\-]/g, ''));
      var q = parseFloat(g('pfQty').replace(/[^\d.\-]/g, ''));
      var msg = document.getElementById('pfMsg');
      if (!name || isNaN(c) || isNaN(p)) { if (msg) msg.textContent = d().need; return; }
      var all = load();
      all.push({ name: name, cost: c, price: p, qty: isNaN(q) ? 1 : q, cur: (MQMONEY.save(g('pfCur')), MQMONEY.cur(g('pfCur'))) });
      save(all); form.reset();
      if (msg) msg.textContent = d().saved;
      paint(); render();
    });
    var csv = document.getElementById('pfCsv');
    if (csv && csv.dataset.wired !== '1') {
      csv.dataset.wired = '1';
      csv.addEventListener('click', function () {
        var rows = load(); if (!rows.length) return;
        var head = 'item,unit_cost,selling_price,qty,profit_per_unit,total_profit,margin_pct,currency';
        var body = rows.map(function (r) {
          var c = Number(r.cost || 0), p = Number(r.price || 0), q = Number(r.qty || 0);
          var pu = p - c, tot = pu * q, mg = p > 0 ? (pu / p) * 100 : 0;
          return [r.name, c, p, q, pu, tot, Math.round(mg * 100) / 100, r.cur]
            .map(function (v) { var s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
        }).join('\n');
        var blob = new Blob(['\ufeff' + head + '\n' + body], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'profit-' + new Date().toISOString().slice(0, 10) + '.csv';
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
  window.MADQ_PROFIT = { render: render, load: load, paint: paint };
})();
