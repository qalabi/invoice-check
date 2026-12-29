/* مدقّق — التدفق النقدي المتوقع (الذكاء المالي).
   المصدر: دفتر الديون (المستحق لك والمستحق عليك) بتواريخ استحقاقها + رصيد افتتاحي يكتبه المستخدم.
   البنود اللي بلا تاريخ استحقاق لا تُحسب في أي شريحة، وتُعرض منفصلة.
   لو مفيش بنود بتاريخ استحقاق: «البيانات غير كافية». مفيش رقم مخترع، ومفيش سيرفر. */
(function () {
  'use strict';
  var HORIZONS = [30, 60, 90];

  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function todayISO() {
    var t = new Date();
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  }
  function addDays(iso, n) {
    var p = String(iso || '').split('-');
    if (p.length !== 3) return '';
    var d = new Date(+p[0], +p[1] - 1, +p[2] + n);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dayDiff(a, b) {
    var pa = String(a || '').split('-'), pb = String(b || '').split('-');
    if (pa.length !== 3 || pb.length !== 3) return null;
    var da = new Date(+pa[0], +pa[1] - 1, +pa[2]), db = new Date(+pb[0], +pb[1] - 1, +pb[2]);
    if (isNaN(da) || isNaN(db)) return null;
    return Math.round((da - db) / 86400000);
  }

  /* rows: دفتر الديون. بيرجع شرائح ٠–٣٠ · ٣١–٦٠ · ٦١–٩٠ + المتأخر + بلا تاريخ */
  function project(rows, opts) {
    opts = opts || {};
    var today = opts.today || todayISO();
    var opening = num(opts.opening);
    var res = {
      today: today, opening: opening,
      buckets: HORIZONS.map(function (h) { return { horizon: h, in: 0, out: 0, net: 0, items: 0 }; }),
      overdueIn: 0, overdueOut: 0, overdueItems: 0,
      undatedIn: 0, undatedOut: 0, undatedItems: 0,
      currencies: {}, dated: 0
    };
    (rows || []).forEach(function (r) {
      var amt = num(r.amount);
      if (!(amt > 0)) return;
      if (r.kind === 'payment') return;   /* السداد بيتخصم في دفتر الديون نفسه */
      var isIn = r.dir === 'owed_to_me';
      if (r.cur) res.currencies[r.cur] = (res.currencies[r.cur] || 0) + 1;
      if (!r.due) {
        res.undatedItems++;
        if (isIn) res.undatedIn += amt; else res.undatedOut += amt;
        return;
      }
      var dd = dayDiff(r.due, today);
      if (dd == null) { res.undatedItems++; if (isIn) res.undatedIn += amt; else res.undatedOut += amt; return; }
      res.dated++;
      if (dd < 0) {
        res.overdueItems++;
        if (isIn) res.overdueIn += amt; else res.overdueOut += amt;
        return;
      }
      for (var i = 0; i < res.buckets.length; i++) {
        if (dd <= res.buckets[i].horizon) {
          if (isIn) res.buckets[i].in += amt; else res.buckets[i].out += amt;
          res.buckets[i].items++;
          return;
        }
      }
    });
    var runIn = 0, runOut = 0;
    res.buckets.forEach(function (b) {
      runIn += b.in; runOut += b.out;
      b.cumIn = runIn; b.cumOut = runOut; b.net = b.in - b.out;
      b.balance = opening + runIn - runOut;
    });
    res.insufficient = res.dated === 0;
    res.totalIn = runIn; res.totalOut = runOut;
    return res;
  }

  window.MQ_CASHFLOW = { project: project, HORIZONS: HORIZONS, addDays: addDays, dayDiff: dayDiff };
})();
