/* مدقّق — التكلفة الواقعة والهامش الحقيقي لكل شحنة (ذكاء التجارة).
   التكلفة الواقعة = قيمة البضاعة + الشحن + الرسوم. الهامش = قيمة البيع − التكلفة الواقعة.
   أي شحنة ناقصة أرقامها تُقال عليها «البيانات غير كافية» مع تحديد الناقص — لا تقدير.
   كل الحساب في المتصفح. */
(function () {
  'use strict';
  function num(v) { var n = Number(v); return isFinite(n) ? n : null; }
  function r2(v) { return Math.round((+v || 0) * 100) / 100; }

  /* shipment: {bl, carrier, cur, cost (شحن), goods, fees, sale} */
  function landed(s) {
    s = s || {};
    var freight = num(s.cost), goods = num(s.goods), fees = num(s.fees), sale = num(s.sale);
    var missing = [];
    if (!(goods > 0)) missing.push('goods');
    if (!(freight > 0)) missing.push('freight');
    var total = r2((goods || 0) + (freight || 0) + (fees || 0));
    var out = {
      bl: s.bl || '', carrier: s.carrier || '', cur: s.cur || '',
      goods: goods, freight: freight, fees: fees || 0, sale: sale,
      total: total, missing: missing, status: 'ok', margin: null, marginPct: null
    };
    if (missing.length) { out.status = 'nodata'; return out; }
    if (!(sale > 0)) { out.status = 'nosale'; return out; }
    out.margin = r2(sale - total);
    out.marginPct = total > 0 ? r2((sale - total) / total * 100) : null;
    out.status = out.margin < 0 ? 'loss' : 'ok';
    return out;
  }

  function analyse(shipments) {
    var rows = (shipments || []).map(landed);
    var out = { rows: rows, count: rows.length, nodata: 0, nosale: 0, loss: 0, ok: 0, totalCost: 0, totalMargin: 0, currencies: {} };
    rows.forEach(function (r) {
      out[r.status] = (out[r.status] || 0) + 1;
      if (r.cur) out.currencies[r.cur] = (out.currencies[r.cur] || 0) + 1;
      if (r.status !== 'nodata') out.totalCost += r.total;
      if (r.margin != null) out.totalMargin += r.margin;
    });
    out.totalCost = r2(out.totalCost);
    out.totalMargin = r2(out.totalMargin);
    out.insufficient = rows.length === 0 || rows.every(function (r) { return r.status === 'nodata'; });
    return out;
  }

  window.MQ_LANDED = { landed: landed, analyse: analyse };

  /* ---------- الواجهة ---------- */
  var SHIP_KEY = 'madq:ship:v1';
  var EXTRA_KEY = 'madq:landed:v1';
  function isEN() { return document.documentElement.lang === 'en'; }
  function t(a, e) { return isEN() ? e : a; }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function g(id) { return document.getElementById(id); }
  function n2(v) { return (Math.round((+v || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function loadShips() { try { var o = JSON.parse(localStorage.getItem(SHIP_KEY) || '[]'); return Array.isArray(o) ? o : []; } catch (e) { return []; } }
  function loadExtra() { try { var o = JSON.parse(localStorage.getItem(EXTRA_KEY) || '{}'); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; } }
  function saveExtra(o) { try { localStorage.setItem(EXTRA_KEY, JSON.stringify(o)); } catch (e) {} }

  function merged() {
    var ex = loadExtra();
    return loadShips().map(function (s, i) {
      var k = s.bl || ('#' + (i + 1));
      var e = ex[k] || {};
      return { bl: k, carrier: s.carrier || '', cur: s.cur || '', cost: s.cost || 0, goods: e.goods || '', fees: e.fees || '', sale: e.sale || '' };
    });
  }

  function render() {
    var out = g('lndOut'), sum = g('lndSum');
    if (!out) return;
    var rows = merged();
    var a = analyse(rows);
    if (sum) {
      sum.textContent = a.insufficient
        ? t('البيانات غير كافية: لا توجد شحنات بأرقامها. اكتب قيمة البضاعة وقيمة البيع لكل شحنة في الجدول تحت.',
            'Not enough data: no shipments with their figures. Enter the goods value and the sale value for each shipment in the table below.')
        : t('شحنات: ' + a.count + ' · مكتملة الأرقام: ' + (a.ok || 0) + ' · بخسارة: ' + (a.loss || 0) + ' · بلا قيمة بيع: ' + (a.nosale || 0) + ' · بيانات ناقصة: ' + (a.nodata || 0) +
            ' · إجمالي التكلفة الواقعة: ' + n2(a.totalCost) + ' · إجمالي الهامش: ' + n2(a.totalMargin),
            'Shipments: ' + a.count + ' · complete: ' + (a.ok || 0) + ' · at a loss: ' + (a.loss || 0) + ' · no sale value: ' + (a.nosale || 0) + ' · missing data: ' + (a.nodata || 0) +
            ' · total landed cost: ' + n2(a.totalCost) + ' · total margin: ' + n2(a.totalMargin));
    }
    if (!rows.length) { out.innerHTML = ''; return; }
    var head = '<tr>' + [t('الشحنة', 'Shipment'), t('الناقل', 'Carrier'), t('قيمة البضاعة', 'Goods'), t('الشحن', 'Freight'), t('رسوم', 'Fees'), t('قيمة البيع', 'Sale'), t('التكلفة الواقعة', 'Landed cost'), t('الهامش', 'Margin'), t('الهامش %', 'Margin %'), t('الحالة', 'Status')]
      .map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>';
    var body = a.rows.map(function (r) {
      var st = r.status === 'nodata' ? [t('بيانات ناقصة', 'Missing data'), 'info']
        : r.status === 'nosale' ? [t('بلا قيمة بيع', 'No sale value'), 'info']
        : r.status === 'loss' ? [t('خسارة', 'Loss'), 'warn'] : [t('مكتملة', 'Complete'), 'ok'];
      return '<tr><td dir="ltr">' + esc(r.bl) + '</td><td>' + esc(r.carrier) + '</td>' +
        '<td><input class="lnd-in" data-bl="' + esc(r.bl) + '" data-f="goods" inputmode="decimal" value="' + esc(r.goods) + '" style="width:90px" dir="ltr"></td>' +
        '<td dir="ltr">' + (r.freight == null ? '—' : n2(r.freight)) + '</td>' +
        '<td><input class="lnd-in" data-bl="' + esc(r.bl) + '" data-f="fees" inputmode="decimal" value="' + esc(r.fees) + '" style="width:80px" dir="ltr"></td>' +
        '<td><input class="lnd-in" data-bl="' + esc(r.bl) + '" data-f="sale" inputmode="decimal" value="' + esc(r.sale) + '" style="width:90px" dir="ltr"></td>' +
        '<td dir="ltr">' + n2(r.total) + '</td>' +
        '<td dir="ltr">' + (r.margin == null ? '—' : n2(r.margin)) + '</td>' +
        '<td dir="ltr">' + (r.marginPct == null ? '—' : n2(r.marginPct) + '%') + '</td>' +
        '<td><span class="chip ' + st[1] + '">' + esc(st[0]) + '</span></td></tr>';
    }).join('');
    out.innerHTML = '<div style="overflow:auto;margin-top:10px"><table class="tbl"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
      '<div class="muted" style="font-size:11.5px;margin-top:8px">' +
      esc(t('قيمة البضاعة والرسوم وقيمة البيع تكتبها أنت — تكلفة الشحن بتيجي من سجل الشحنات. الأرقام بتتحفظ على جهازك.',
            'Goods value, fees and sale value are yours to enter — the freight cost comes from the shipment log. Everything is saved on your device.')) + '</div>';
    out.querySelectorAll('.lnd-in').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var ex = loadExtra(), k = inp.getAttribute('data-bl'), f = inp.getAttribute('data-f');
        ex[k] = ex[k] || {};
        ex[k][f] = inp.value;
        saveExtra(ex);
        render();
      });
    });
  }

  function mount() {
    if (typeof document === 'undefined') return;
    if (!g('lndOut')) return;
    var b = g('lndRefresh'); if (b) b.addEventListener('click', function (e) { e.preventDefault(); render(); });
    render();
    var lb = g('mqLang'); if (lb) lb.addEventListener('change', function () { setTimeout(render, 60); });
  }
  window.MQ_LANDED = window.MQ_LANDED || {};
  window.MQ_LANDED.render = render;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { try { mount(); } catch (e) {} });
    else { try { mount(); } catch (e) {} }
  }

})();
