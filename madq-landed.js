/* مدقّق — التكلفة الواقعة والهامش الحقيقي لكل شحنة (ذكاء التجارة).
   التكلفة الواقعة = قيمة البضاعة + الشحن + الرسوم. الهامش = قيمة البيع − التكلفة الواقعة.
   أي شحنة ناقصة أرقامها تُقال عليها «البيانات غير كافية» مع تحديد الناقص — مفيش تقدير.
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
})();
