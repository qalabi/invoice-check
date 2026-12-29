/* مدقّق — التدفق النقدي المتوقع (الذكاء المالي).
   المصدر: دفتر الديون (المستحق لك والمستحق عليك) بتواريخ استحقاقها + رصيد افتتاحي يكتبه المستخدم.
   البنود التي بلا تاريخ استحقاق لا تُحسب في أي شريحة، وتُعرض منفصلة.
   وإذا لم توجد بنود بتاريخ استحقاق: «البيانات غير كافية». لا رقم مخترع، ولا سيرفر. */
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

  /* ---------- الواجهة ---------- */
  var DEBTS_KEY = 'madq:debts:v1';
  var OPT_KEY = 'madq:cash:v1';
  function isEN() { return document.documentElement.lang === 'en'; }
  function t(a, e) { return isEN() ? e : a; }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function g(id) { return document.getElementById(id); }
  function n2(v) { return (Math.round((+v || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function loadDebts() { try { var o = JSON.parse(localStorage.getItem(DEBTS_KEY) || '{"rows":[]}'); return (o && o.rows) ? o.rows : []; } catch (e) { return []; } }
  function loadOpt() { try { return JSON.parse(localStorage.getItem(OPT_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function saveOpt(o) { try { localStorage.setItem(OPT_KEY, JSON.stringify(o)); } catch (e) {} }

  function render() {
    var out = g('cashOut'), sum = g('cashSum');
    if (!out) return;
    var opening = Number((g('cashOpening') || {}).value) || 0;
    var r = project(loadDebts(), { opening: opening });
    saveOpt({ opening: opening });
    if (sum) {
      sum.textContent = r.insufficient
        ? t('البيانات غير كافية: لا توجد بنود بتاريخ استحقاق في دفتر الديون. سجّل المستحق لك والمستحق عليك بتواريخها في قسم ضبط الأعمال.',
            'Not enough data: no entries with a due date in the debt ledger. Record what is owed to you and by you, with dates, in the business control section.')
        : t('بنود بتاريخ استحقاق: ' + r.dated + ' · متأخر: ' + r.overdueItems + ' · بلا تاريخ: ' + r.undatedItems,
            'Entries with a due date: ' + r.dated + ' · overdue: ' + r.overdueItems + ' · undated: ' + r.undatedItems);
    }
    if (r.insufficient) { out.innerHTML = ''; return; }
    var head = '<tr>' + [t('الفترة', 'Period'), t('داخل', 'In'), t('خارج', 'Out'), t('الصافي', 'Net'), t('الرصيد المتوقع', 'Projected balance')]
      .map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>';
    var body = r.buckets.map(function (b) {
      return '<tr><td>' + esc(t('خلال ' + b.horizon + ' يوم', 'Within ' + b.horizon + ' days')) + '</td>' +
        '<td dir="ltr">' + n2(b.cumIn) + '</td><td dir="ltr">' + n2(b.cumOut) + '</td>' +
        '<td dir="ltr">' + n2(b.cumIn - b.cumOut) + '</td><td dir="ltr"><b>' + n2(b.balance) + '</b></td></tr>';
    }).join('');
    var extra = '';
    if (r.overdueItems) extra += '<div class="muted" style="font-size:12px;margin-top:8px">' +
      esc(t('متأخر (قبل اليوم): لك ' + n2(r.overdueIn) + ' · عليك ' + n2(r.overdueOut), 'Overdue (before today): owed to you ' + n2(r.overdueIn) + ' · you owe ' + n2(r.overdueOut))) + '</div>';
    if (r.undatedItems) extra += '<div class="muted" style="font-size:12px;margin-top:4px">' +
      esc(t('بلا تاريخ استحقاق (غير محسوب في الشرائح): لك ' + n2(r.undatedIn) + ' · عليك ' + n2(r.undatedOut), 'No due date (not counted above): owed to you ' + n2(r.undatedIn) + ' · you owe ' + n2(r.undatedOut))) + '</div>';
    var cur = Object.keys(r.currencies);
    if (cur.length > 1) extra += '<div class="muted" style="font-size:12px;margin-top:4px">' +
      esc(t('تحذير: العملات مختلفة (' + cur.join(' · ') + ') والأرقام بتتجمع مع بعض. راجع العملات في دفتر الديون.', 'Warning: mixed currencies (' + cur.join(' · ') + ') and the figures are added together. Check the currencies in the debt ledger.')) + '</div>';
    out.innerHTML = '<div style="overflow:auto;margin-top:10px"><table class="tbl"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' + extra;
  }

  function mount() {
    if (typeof document === 'undefined') return;
    if (!g('cashOut')) return;
    var o = loadOpt();
    if (g('cashOpening') && o.opening != null) g('cashOpening').value = o.opening;
    var b = g('cashCalc'); if (b) b.addEventListener('click', function (e) { e.preventDefault(); render(); });
    var inp = g('cashOpening'); if (inp) inp.addEventListener('input', render);
    render();
    var lb = g('mqLang'); if (lb) lb.addEventListener('change', function () { setTimeout(render, 60); });
  }
  window.MQ_CASHFLOW = window.MQ_CASHFLOW || {};
  window.MQ_CASHFLOW.render = render;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { try { mount(); } catch (e) {} });
    else { try { mount(); } catch (e) {} }
  }

})();
