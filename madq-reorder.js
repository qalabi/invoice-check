/* مدقّق — نقطة إعادة الطلب والأصناف الراكدة (ذكاء المخزون).
   كل رقم محسوب من حركة المخزون اللي سجّلها المستخدم + مدخلاته (مهلة التوريد، أيام الأمان).
   لو الحركة مش كفاية، الصنف يتقال عليه «البيانات غير كافية» — مفيش تقدير مخترع.
   كله في المتصفح: مفيش سيرفر. */
(function () {
  'use strict';
  var WINDOW_DAYS = 90;   /* نافذة حساب متوسط الاستهلاك */
  var MIN_DAYS = 14;      /* أقل من كده: البيانات غير كافية */

  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function dayDiff(a, b) { /* a - b بالأيام */
    var pa = String(a || '').split('-'), pb = String(b || '').split('-');
    if (pa.length !== 3 || pb.length !== 3) return null;
    var da = new Date(+pa[0], +pa[1] - 1, +pa[2]), db = new Date(+pb[0], +pb[1] - 1, +pb[2]);
    if (isNaN(da) || isNaN(db)) return null;
    return Math.round((da - db) / 86400000);
  }
  function todayISO() {
    var t = new Date();
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  }

  function analyse(data, opts) {
    var items = (data && data.items) || [];
    var moves = (data && data.moves) || [];
    opts = opts || {};
    var lead = num(opts.leadDays), safety = num(opts.safetyDays), deadDays = num(opts.deadDays) || 90;
    var today = opts.today || todayISO();
    var from = (function () {
      var p = today.split('-');
      var d = new Date(+p[0], +p[1] - 1, +p[2] - WINDOW_DAYS);
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    })();

    var byItem = {};
    moves.forEach(function (m) {
      var k = m.item || m.code || '';
      if (!k) return;
      (byItem[k] = byItem[k] || []).push(m);
    });

    var rows = [];
    items.forEach(function (it) {
      var k = it.code || it.name || '';
      var ms = byItem[k] || [];
      var inQ = 0, outQ = 0, outWindow = 0, lastOut = null, firstMove = null, lastMove = null;
      ms.forEach(function (m) {
        var q = num(m.qty);
        if (m.date && (!firstMove || m.date < firstMove)) firstMove = m.date;
        if (m.date && (!lastMove || m.date > lastMove)) lastMove = m.date;
        if (m.kind === 'in') inQ += q;
        else { outQ += q; if (!lastOut || (m.date && m.date > lastOut)) lastOut = m.date || lastOut; if (!m.date || m.date >= from) outWindow += q; }
      });
      var balance = num(it.openQty) + inQ - outQ;

      /* الأيام اللي بنحسب عليها المتوسط: من بداية النافذة أو أول حركة، أيهما أقرب */
      var spanFrom = (firstMove && firstMove > from) ? firstMove : from;
      var span = dayDiff(today, spanFrom);
      var enough = ms.length > 0 && span != null && span >= MIN_DAYS;
      var avgDaily = enough ? outWindow / span : null;
      var coverDays = (avgDaily != null && avgDaily > 0) ? balance / avgDaily : null;
      var reorderPoint = (avgDaily != null) ? avgDaily * (lead + safety) : null;

      var status = 'ok', why = '';
      if (!ms.length) { status = 'nodata'; why = 'nodata'; }
      else if (!enough) { status = 'nodata'; why = 'short'; }
      else {
        var daysSinceOut = lastOut ? dayDiff(today, lastOut) : null;
        if (daysSinceOut == null || daysSinceOut >= deadDays) { status = 'dead'; why = 'dead'; }
        else if (reorderPoint != null && balance <= reorderPoint) { status = 'order'; why = 'reorder'; }
        else if (coverDays != null && lead > 0 && coverDays < lead) { status = 'low'; why = 'cover'; }
        else status = 'ok';
      }

      rows.push({
        code: it.code || '', name: it.name || it.code || '', unit: it.unit || '',
        balance: balance, avgDaily: avgDaily, coverDays: coverDays, reorderPoint: reorderPoint,
        lastOut: lastOut, status: status, why: why, moves: ms.length,
        lead: lead, safety: safety
      });
    });

    var counts = { order: 0, low: 0, dead: 0, ok: 0, nodata: 0 };
    rows.forEach(function (r) { counts[r.status] = (counts[r.status] || 0) + 1; });
    return {
      rows: rows, counts: counts, lead: lead, safety: safety, deadDays: deadDays,
      windowDays: WINDOW_DAYS, insufficient: rows.length === 0 || rows.every(function (r) { return r.status === 'nodata'; })
    };
  }

  window.MQ_REORDER = { analyse: analyse, WINDOW_DAYS: WINDOW_DAYS, MIN_DAYS: MIN_DAYS, dayDiff: dayDiff };
})();
