/* مدقق — سجل الشحنات: بحري/جوي/بري، بوليصة، ناقل، حالة تتبع، ورديات المناديب.
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر ولا يوجد API. */
(function () {
  'use strict';
  var KEY = 'madq:ship:v1';
  var STATUS = ['booked', 'loaded', 'in_transit', 'customs', 'delivered'];
  var LBL = {
    ar: { booked: 'محجوز', loaded: 'اتحمّل', in_transit: 'في الطريق', customs: 'تخليص جمركي', delivered: 'اتسلّم' },
    en: { booked: 'Booked', loaded: 'Loaded', in_transit: 'In transit', customs: 'Customs', delivered: 'Delivered' }
  };
  var MODES = { ar: { sea: 'بحري', air: 'جوي', land: 'بري' }, en: { sea: 'Sea', air: 'Air', land: 'Land' } };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function T(a, b) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(a, b) : (lang() === 'ar' ? a : b); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(rows) { try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function money(n) { return (Math.round(n * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-u-nu-latn' : 'en-US').replace(/\u061c/g, ''); }


  var TXT = {
    ar: { title: 'سجل الشحنات', chip: 'في متصفحك فقط',
      intro: 'سجّل الشحنة مرة واحدة: النوع، البوليصة، الناقل، ومن أين لفين. الحالة بتتقدم بزرار «التالي» لحد التسليم. البيانات تبقى على جهازك ولا يوجد شيء تُخرج لأي سيرفر.',
      mode: 'النوع', bl: 'رقم البوليصة', carrier: 'الناقل', from: 'من', to: 'إلى', etd: 'ETD', eta: 'ETA', cost: 'تكلفة', cur: 'العملة',
      add: 'أضف الشحنة', csv: 'نزّل CSV', sea: 'بحري', air: 'جوي', land: 'بري',
      saved: 'تم التسجيل. الحالة الابتدائية: محجوز.' },
    en: { title: 'Shipment register', chip: 'Stays in your browser',
      intro: 'Log a shipment once: mode, bill of lading, carrier, and where it goes. Advance the status with Next until it is delivered. Everything stays on your device and nothing goes to a server.',
      mode: 'Mode', bl: 'B/L number', carrier: 'Carrier', from: 'From', to: 'To', etd: 'ETD', eta: 'ETA', cost: 'Cost', cur: 'Currency',
      add: 'Add shipment', csv: 'Download CSV', sea: 'Sea', air: 'Air', land: 'Land',
      saved: 'Saved. Starting status: Booked.' }
  };
  function setText(id, v) { var el = document.getElementById(id); if (el && v != null) el.textContent = v; }
  function paint() {
    var L = lang(), d = TXT[L] || TXT.ar;
    setText('shipTitle', d.title); setText('shipChip', d.chip); setText('shipIntro', d.intro);
    setText('lblMode', d.mode); setText('lblBL', d.bl); setText('lblCarrier', d.carrier);
    setText('lblFrom', d.from); setText('lblTo', d.to); setText('lblETD', d.etd); setText('lblETA', d.eta);
    setText('lblCost', d.cost); setText('lblCur', d.cur);
    var add = document.getElementById('shipAdd'); if (add) add.textContent = d.add;
    var csv = document.getElementById('shipCsv'); if (csv) csv.textContent = d.csv;
    var sel = document.getElementById('shipMode');
    if (sel) { [].forEach.call(sel.options, function (o) { o.textContent = d[o.value] || o.value; }); }
  }

  function render() {
    var host = document.getElementById('shipOut');
    if (!host) return;
    var rows = load();
    var L = lang();
    if (!rows.length) {
      host.innerHTML = '<p class="muted" style="font-size:13px;margin:10px 0">' +
        T('لا يوجد شحنات مسجلة. سجّل أول شحنة من الفورم فوق.', 'No shipments yet. Add the first one above.') + '</p>';
      return;
    }
    var head = L === 'ar'
      ? ['#', 'النوع', 'البوليصة', 'الناقل', 'من', 'إلى', 'الحالة', 'ETD', 'ETA', 'تكلفة', '']
      : ['#', 'Mode', 'B/L', 'Carrier', 'From', 'To', 'Status', 'ETD', 'ETA', 'Cost', ''];
    var h = '<div class="table-scroll"><table class="mini"><thead><tr>' +
      head.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r, i) {
      var si = STATUS.indexOf(r.status);
      h += '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td>' + esc((MODES[L] || MODES.ar)[r.mode] || r.mode) + '</td>' +
        '<td dir="ltr">' + esc(r.bl) + '</td>' +
        '<td>' + esc(r.carrier) + '</td>' +
        '<td>' + esc(r.from) + '</td>' +
        '<td>' + esc(r.to) + '</td>' +
        '<td><span class="chip info" data-st="' + esc(r.status) + '">' + esc((LBL[L] || LBL.ar)[r.status] || r.status) + '</span></td>' +
        '<td dir="ltr">' + esc(r.etd) + '</td>' +
        '<td dir="ltr">' + esc(r.eta) + '</td>' +
        '<td dir="ltr">' + (r.cost ? money(Number(r.cost)) + ' ' + esc(MQMONEY.cur(r.cur)) : '') + '</td>' +
        '<td><button class="btn ghost" type="button" data-next="' + i + '">' + T('التالي', 'Next') + '</button> ' +
        '<button class="btn ghost" type="button" data-del="' + i + '">' + T('حذف', 'Delete') + '</button></td>' +
        '</tr>';
    });
    h += '</tbody></table></div>';
    h += '<div class="muted" style="font-size:12px;margin-top:8px">' +
      T('الإجمالي: ' + rows.length + ' شحنة · ' + rows.filter(function (r) { return r.status !== 'delivered'; }).length + ' ما زال في الطريق',
        rows.length + ' shipments · ' + rows.filter(function (r) { return r.status !== 'delivered'; }).length + ' still moving') +
      (rows.some(function (r) { return r.cost; }) ? ' · ' + T('تكلفة الشحنات: ', 'Shipment cost: ') + MQMONEY.sumRows(rows.filter(function (r) { return r.cost; }), function (r) { return Number(r.cost || 0); }) : '') + '</div>';
    host.innerHTML = h;

    host.querySelectorAll('[data-next]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-next'), all = load();
        var si = STATUS.indexOf(all[i].status);
        all[i].status = STATUS[Math.min(si + 1, STATUS.length - 1)];
        save(all); render();
      });
    });
    host.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-del'), all = load();
        all.splice(i, 1); save(all); render();
      });
    });
  }

  function wire() {
    var form = document.getElementById('shipForm');
    if (!form || form.dataset.wired === '1') return;
    form.dataset.wired = '1';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
      var row = {
        mode: g('shipMode') || 'sea', bl: g('shipBL'), carrier: g('shipCarrier'),
        from: g('shipFrom'), to: g('shipTo'), status: 'booked',
        etd: g('shipETD'), eta: g('shipETA'), cost: g('shipCost'), cur: (MQMONEY.save(g('shipCur')), MQMONEY.cur(g('shipCur')))
      };
      if (!row.bl && !row.carrier) { return; }
      var all = load(); all.push(row); save(all);
      form.reset();
      render();
      var msg = document.getElementById('shipMsg');
      if (msg) msg.textContent = (TXT[lang()] || TXT.ar).saved;
    });
    var exp = document.getElementById('shipCsv');
    if (exp && exp.dataset.wired !== '1') {
      exp.dataset.wired = '1';
      exp.addEventListener('click', function () {
        var rows = load();
        if (!rows.length) return;
        var head = 'mode,bl,carrier,from,to,status,etd,eta,cost,currency';
        var body = rows.map(function (r) {
          return [r.mode, r.bl, r.carrier, r.from, r.to, r.status, r.etd, r.eta, r.cost, r.cur]
            .map(function (v) { var s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
        }).join('\n');
        var blob = new Blob(['\ufeff' + head + '\n' + body], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'shipments-' + new Date().toISOString().slice(0, 10) + '.csv';
        document.body.appendChild(a); a.click(); a.remove();
      });
    }
    paint();
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
  window.addEventListener('load', wire);
  try {
    new MutationObserver(function () { paint(); render(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  } catch (e) {}
  document.addEventListener('madq:lang', function () { paint(); render(); });
  window.MADQ_SHIP = { render: render, load: load, paint: paint };
})();
