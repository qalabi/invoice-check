/* مدقّق — نقطة إعادة الطلب والأصناف الراكدة (ذكاء المخزون).
   كل رقم محسوب من حركة المخزون التي سجّلها المستخدم + مدخلاته (مهلة التوريد، أيام الأمان).
   وإذا لم تكن الحركة كافية، يُكتب أمام الصنف «البيانات غير كافية» — لا تقدير مخترع.
   كله في المتصفح: بلا سيرفر. */
(function () {
  'use strict';
  var WINDOW_DAYS = 90;   /* نافذة حساب متوسط الاستهلاك */
  var MIN_DAYS = 14;      /* أقل من ذلك: البيانات غير كافية */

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

      /* الأيام التي نحسب عليها المتوسط: من بداية النافذة أو أول حركة، أيهما أقرب */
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

  /* ---------- الواجهة ---------- */
  var INV_KEY = 'madq:inventory:v1';
  var OPT_KEY = 'madq:reorder:v1';
  function isEN() { return document.documentElement.lang === 'en'; }
  function t(a, e) { return isEN() ? e : a; }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function g(id) { return document.getElementById(id); }
  function n2(v, d) { if (v == null) return '—'; var p = d == null ? 1 : d; return (Math.round(v * Math.pow(10, p)) / Math.pow(10, p)).toLocaleString('en-US', { maximumFractionDigits: p }); }
  function loadInv() { try { var o = JSON.parse(localStorage.getItem(INV_KEY) || 'null'); return (o && o.items) ? o : { items: [], moves: [] }; } catch (e) { return { items: [], moves: [] }; } }
  function loadOpts() { try { return JSON.parse(localStorage.getItem(OPT_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function saveOpts(o) { try { localStorage.setItem(OPT_KEY, JSON.stringify(o)); } catch (e) {} }

  var LBL = {
    order: ['اطلب الآن', 'Order now', 'warn'],
    low: ['قريب ينتهي', 'Running low', 'warn'],
    dead: ['راكد', 'Dead stock', 'info'],
    ok: ['كافي', 'Covered', 'ok'],
    nodata: ['البيانات غير كافية', 'Not enough data', 'info']
  };

  function render() {
    var out = g('rdrOut'), sum = g('rdrSum');
    if (!out) return;
    var lead = Number((g('rdrLead') || {}).value) || 0;
    var safety = Number((g('rdrSafety') || {}).value) || 0;
    var dead = Number((g('rdrDead') || {}).value) || 90;
    var data = loadInv();
    var r = analyse(data, { leadDays: lead, safetyDays: safety, deadDays: dead });
    saveOpts({ leadDays: lead, safetyDays: safety, deadDays: dead });

    if (sum) {
      sum.textContent = r.insufficient
        ? t('البيانات غير كافية: لا توجد أصناف وحركة مخزون كافية. سجّل الأصناف والحركة في قسم المخزون أولًا.',
            'Not enough data: no items with enough movement. Record items and movements in the inventory section first.')
        : t('أصناف: ' + r.rows.length + ' · اطلب الآن: ' + (r.counts.order || 0) + ' · قريب ينتهي: ' + (r.counts.low || 0) + ' · راكد: ' + (r.counts.dead || 0) + ' · كافي: ' + (r.counts.ok || 0) + ' · بلا بيانات: ' + (r.counts.nodata || 0),
            'Items: ' + r.rows.length + ' · order now: ' + (r.counts.order || 0) + ' · running low: ' + (r.counts.low || 0) + ' · dead: ' + (r.counts.dead || 0) + ' · covered: ' + (r.counts.ok || 0) + ' · no data: ' + (r.counts.nodata || 0));
    }
    if (r.insufficient) { out.innerHTML = ''; return; }
    var head = '<tr>' + [t('الصنف', 'Item'), t('الرصيد', 'Balance'), t('متوسط الاستهلاك اليومي', 'Average daily use'), t('تغطية (يوم)', 'Days of cover'), t('نقطة إعادة الطلب', 'Reorder point'), t('آخر خروج', 'Last out'), t('الحالة', 'Status')]
      .map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>';
    var order = { order: 0, low: 1, dead: 2, ok: 3, nodata: 4 };
    var rows = r.rows.slice().sort(function (a, b) { return (order[a.status] - order[b.status]) || (a.coverDays == null ? 9999 : a.coverDays) - (b.coverDays == null ? 9999 : b.coverDays); });
    var body = rows.map(function (x) {
      var l = LBL[x.status] || LBL.nodata;
      return '<tr><td>' + esc(x.name) + (x.code ? ' <span class="muted" dir="ltr">' + esc(x.code) + '</span>' : '') + '</td>' +
        '<td dir="ltr">' + n2(x.balance, 2) + '</td>' +
        '<td dir="ltr">' + (x.avgDaily == null ? '—' : n2(x.avgDaily, 2)) + '</td>' +
        '<td dir="ltr">' + (x.coverDays == null ? '—' : n2(x.coverDays, 0)) + '</td>' +
        '<td dir="ltr">' + (x.reorderPoint == null ? '—' : n2(x.reorderPoint, 2)) + '</td>' +
        '<td dir="ltr">' + esc(x.lastOut || '—') + '</td>' +
        '<td><span class="chip ' + l[2] + '">' + esc(isEN() ? l[1] : l[0]) + '</span></td></tr>';
    }).join('');
    out.innerHTML = '<div style="overflow:auto;margin-top:10px"><table class="tbl"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
      '<div class="muted" style="font-size:11.5px;margin-top:8px">' +
      esc(t('المتوسط محسوب من آخر ' + r.windowDays + ' يوم من الحركة المسجلة. أقل من 14 يوم حركة = «البيانات غير كافية».',
            'The average uses the last ' + r.windowDays + ' days of recorded movement. Less than 14 days of movement means not enough data.')) + '</div>';
  }

  function mount() {
    if (typeof document === 'undefined') return;
    if (!g('rdrOut')) return;
    var o = loadOpts();
    if (g('rdrLead') && o.leadDays != null) g('rdrLead').value = o.leadDays;
    if (g('rdrSafety') && o.safetyDays != null) g('rdrSafety').value = o.safetyDays;
    if (g('rdrDead') && o.deadDays != null) g('rdrDead').value = o.deadDays;
    ['rdrLead', 'rdrSafety', 'rdrDead'].forEach(function (id) { var e = g(id); if (e) e.addEventListener('input', render); });
    var b = g('rdrCalc'); if (b) b.addEventListener('click', function (e) { e.preventDefault(); render(); });
    render();
    var lb = g('mqLang'); if (lb) lb.addEventListener('change', function () { setTimeout(render, 60); });
  }
  window.MQ_REORDER = window.MQ_REORDER || {};
  window.MQ_REORDER.render = render;
  window.MQ_REORDER.mount = mount;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { try { mount(); } catch (e) {} });
    else { try { mount(); } catch (e) {} }
  }

})();
