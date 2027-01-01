/* مدقّق: أدوات القرار: الموسمية، التقرير الشهري التنفيذي، سجل التدقيق والاعتماد.
   كل رقم محسوب من ملف الزائر. لا يوجد رقم مقدّر ولا يوجد رقم مكتوب بالإيد. */
(function () {
  'use strict';
  var STORE_LANG = 'mudaqqiq.lang';
  var STORE_LOG = 'mudaqqiq.audit.v1';
  var lang = 'ar';

  function pick() {
    /* لغة الصفحة مثبتة من المسار (/de/decision/ …) أو من طبقة اللغات المشتركة */
    try { if (window.MADQ_FIXED_LANG) return String(window.MADQ_FIXED_LANG).toLowerCase().split('-')[0]; } catch (e) {}
    try { if (window.MQ_I18N && MQ_I18N.get) { var g = MQ_I18N.get(); if (g) return g; } } catch (e) {}
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (q) return q.toLowerCase().indexOf('ar') === 0 ? 'ar' : 'en';
    } catch (e) {}
    try {
      var s = localStorage.getItem(STORE_LANG);
      if (s) return s.toLowerCase().indexOf('ar') === 0 ? 'ar' : 'en';
    } catch (e) {}
    /* الموقع عربي: لغة المتصفح لا تقلب الصفحة إنجليزية. التبديل باختيار صريح فقط. */
    return 'ar';
  }
  /* قالب بمتغيّرات: المفتاح العربي فيه {x} والكتالوج بيترجمه */
  function Tp(key, en, p) {
    var out = null;
    try { if (window.MQ_I18N && MQ_I18N.tr) out = MQ_I18N.tr(key, en); } catch (e) {}
    if (out == null) out = key;
    return String(out).replace(/\{(\w+)\}/g, function (m, k) { return (p && p[k] != null) ? p[k] : m; });
  }
  function T(ar, en) {
    try {
      if (window.MQ_I18N && MQ_I18N.tr) {
        var L = MQ_I18N.get ? MQ_I18N.get() : '';
        var r = MQ_I18N.tr(ar, en);
        if (L && L !== 'ar' && L !== 'en' && ar != null) {
          var c = (window.MQ_I18N_CATALOG || {})[L] || {};
          if (!Object.prototype.hasOwnProperty.call(c, ar)) {
            try { console.warn('[i18n] missing key in ' + L + ': ' + ar); } catch (e) {}
          }
        }
        return r;
      }
    } catch (e) {}
    return lang === 'ar' ? ar : en;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* تنسيق الأرقام بلغة الصفحة: ألماني 1.955,26 مش 1,955.26 */
  var LOC = { ar: 'en-US', en: 'en-US', de: 'de-DE', fr: 'fr-FR', es: 'es-ES', pt: 'pt-BR', ru: 'ru-RU', zh: 'zh-CN', hi: 'hi-IN', id: 'id-ID', tr: 'tr-TR', ur: 'en-US' };
  function curLang() {
    try { if (window.MQ_I18N && MQ_I18N.get) { var g = MQ_I18N.get(); if (g) return g; } } catch (e) {}
    try { if (window.MADQ_FIXED_LANG) return String(window.MADQ_FIXED_LANG).toLowerCase().split('-')[0]; } catch (e) {}
    return 'ar';
  }
  function nfmt(o) {
    var l = LOC[curLang()] || 'en-US';
    try { return new Intl.NumberFormat(l, o || {}); } catch (e) { return new Intl.NumberFormat('en-US', o || {}); }
  }
  function pctRaw(v) {
    try { return nfmt({ style: 'percent', maximumFractionDigits: 1 }).format(v / 100); }
    catch (e) { return (Math.round(v * 10) / 10) + '%'; }
  }
  function pctFmt(v) {
    try { return nfmt({ style: 'percent', maximumFractionDigits: 1 }).format(v / 100); }
    catch (e) { return (Math.round(v * 10) / 10) + '%'; }
  }
  function num(n) {
    if (n == null || !isFinite(n)) return '·';
    var s = nfmt({ maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(n);
    return s;
  }
  function pct(n) { return (n > 0 ? '+' : '') + pctFmt(Math.round(n * 10) / 10); }

  /* ---------- قراءة الملفات ---------- */
  function parseCSV(text) {
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',' || c === ';' || c === '\t') { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (c !== '\r') cur += c;
    }
    if (cur.length || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
  }

  function readFile(file, cb) {
    var name = String(file.name || '');
    if (/\.(xlsx|xls)$/i.test(name) && window.XLSX) {
      var fr = new FileReader();
      fr.onload = function () {
        try {
          var wb = XLSX.read(new Uint8Array(fr.result), { type: 'array', cellDates: true });
          var ws = wb.Sheets[wb.SheetNames[0]];
          var arr = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, blankrows: false });
          cb(arr, name);
        } catch (e) { cb(null, name, e); }
      };
      fr.readAsArrayBuffer(file);
      return;
    }
    var fr2 = new FileReader();
    fr2.onload = function () { cb(parseCSV(String(fr2.result)), name); };
    fr2.readAsText(file, 'utf-8');
  }

  function toNumber(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    var s = String(v == null ? '' : v).trim();
    if (!s) return NaN;
    var neg = /^\(.*\)$/.test(s);
    s = s.replace(/[()]/g, '').replace(/[^\d.,\-]/g, '');
    if (s.indexOf(',') > -1 && s.indexOf('.') > -1) s = s.replace(/,/g, '');
    else if ((s.match(/,/g) || []).length === 1 && /,\d{1,2}$/.test(s)) s = s.replace(',', '.');
    else s = s.replace(/,/g, '');
    var n = parseFloat(s);
    if (!isFinite(n)) return NaN;
    return neg ? -Math.abs(n) : n;
  }

  function toMonth(v) {
    if (v instanceof Date && !isNaN(v)) return v.getFullYear() + '-' + ('0' + (v.getMonth() + 1)).slice(-2);
    if (typeof v === 'number' && isFinite(v)) {
      // Excel serial date
      var d = new Date(Math.round((v - 25569) * 86400 * 1000));
      if (!isNaN(d)) return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2);
    }
    var s = String(v == null ? '' : v).trim();
    var m = s.match(/^(\d{4})[-/.](\d{1,2})/);
    if (m) return m[1] + '-' + ('0' + m[2]).slice(-2);
    m = s.match(/^(\d{1,2})[-/.](\d{4})/);
    if (m) return m[2] + '-' + ('0' + m[1]).slice(-2);
    m = s.match(/^(\d{4})(\d{2})$/);
    if (m) return m[1] + '-' + m[2];
    return null;
  }

  function headerScore(rows) {
    // find the first row that looks like a header: text cells
    for (var i = 0; i < Math.min(rows.length, 5); i++) {
      var r = rows[i] || [];
      var txt = r.filter(function (c) { return String(c || '').trim() && isNaN(toNumber(c)); }).length;
      if (txt >= Math.max(2, Math.floor(r.length / 2))) return i;
    }
    return 0;
  }

  function colsOf(rows, hi) {
    var head = rows[hi] || [];
    var out = [];
    for (var c = 0; c < head.length; c++) {
      var name = String(head[c] == null ? '' : head[c]).trim() || T('عمود ', 'Column ') + (c + 1);
      out.push({ i: c, name: name });
    }
    return out;
  }

  function detect(rows, hi) {
    var head = (rows[hi] || []).map(function (h) { return String(h || '').toLowerCase(); });
    var date = -1, amt = -1, type = -1, cat = -1;
    head.forEach(function (h, i) {
      if (date < 0 && /(تاريخ|شهر|date|month|period|day|يوم)/.test(h)) date = i;
      if (amt < 0 && /(مبلغ|قيمة|إجمالي|amount|total|value|net|صافي|قيمة الفاتورة)/.test(h)) amt = i;
      if (type < 0 && /(نوع|type|direction|kind|دخل|مصروف)/.test(h)) type = i;
      if (cat < 0 && /(بند|تصنيف|فئة|categ|item|account|حساب)/.test(h)) cat = i;
    });
    if (amt < 0) {
      // first numeric column that is not the date
      for (var c = 0; c < head.length; c++) {
        var vals = rows.slice(hi + 1, hi + 12).map(function (r) { return toNumber(r[c]); }).filter(function (n) { return isFinite(n); });
        if (vals.length >= 3 && c !== date) { amt = c; break; }
      }
    }
    return { date: date, amt: amt, type: type, cat: cat };
  }

  function fillSelect(sel, cols, chosen) {
    sel.innerHTML = '';
    cols.forEach(function (c) {
      var o = document.createElement('option');
      o.value = String(c.i);
      o.textContent = c.name;
      if (c.i === chosen) o.selected = true;
      sel.appendChild(o);
    });
  }

  /* ---------- ١) الموسمية ---------- */
  var seasonRows = null, seasonHi = 0, seasonName = '';

  function monthlyTotals(rows, hi, mi, ai) {
    var agg = {};
    for (var r = hi + 1; r < rows.length; r++) {
      var m = toMonth(rows[r][mi]);
      var v = toNumber(rows[r][ai]);
      if (!m || !isFinite(v)) continue;
      agg[m] = (agg[m] || 0) + v;
    }
    var keys = Object.keys(agg).sort();
    return keys.map(function (k) { return { m: k, v: agg[k] }; });
  }

  function seasonCompute(series) {
    var n = series.length;
    if (n < 6) return { ok: false, n: n };
    var vals = series.map(function (s) { return s.v; });
    var mean = vals.reduce(function (a, b) { return a + b; }, 0) / n;
    // linear trend on the ordered series, then seasonality on the de-trended ratios
    var sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (var i = 0; i < n; i++) { sx += i; sy += vals[i]; sxx += i * i; sxy += i * vals[i]; }
    var slope = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1);
    var inter = (sy - slope * sx) / n;
    var fit = vals.map(function (v, i) { return inter + slope * i; });
    var byCal = {}, cnt = {};
    series.forEach(function (s, i) {
      var c = +s.m.slice(5, 7);
      var base = fit[i] > 0 ? fit[i] : mean;
      var ratio = base ? s.v / base : 1;
      (byCal[c] = byCal[c] || []).push(ratio);
      cnt[c] = (cnt[c] || 0) + 1;
    });
    var idx = {}, hasSeason = n >= 12;
    if (hasSeason) {
      Object.keys(byCal).forEach(function (c) {
        var arr = byCal[c];
        idx[c] = arr.reduce(function (a, b) { return a + b; }, 0) / arr.length;
      });
    }
    var sd = Math.sqrt(vals.reduce(function (a, v, i) { return a + Math.pow(v - fit[i], 2); }, 0) / Math.max(1, n - 1));
    var lastMonth = series[n - 1].m;
    var y = +lastMonth.slice(0, 4), mo = +lastMonth.slice(5, 7);
    var fc = [];
    for (var k = 1; k <= 3; k++) {
      var cm = mo + k, cy = y;
      while (cm > 12) { cm -= 12; cy++; }
      var base = inter + slope * (n - 1 + k);
      var f = hasSeason && idx[cm] ? base * idx[cm] : base;
      fc.push({ m: cy + '-' + ('0' + cm).slice(-2), cal: cm, v: f, idx: hasSeason && idx[cm] ? idx[cm] : null });
    }
    var peak = null, trough = null;
    Object.keys(idx).forEach(function (c) {
      if (peak == null || idx[c] > idx[peak]) peak = c;
      if (trough == null || idx[c] < idx[trough]) trough = c;
    });
    return { ok: true, n: n, mean: mean, idx: idx, hasSeason: hasSeason, slope: slope, sd: sd, fc: fc, peak: peak, trough: trough, last: lastMonth, series: series };
  }

  var MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var MONTHS_DE = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
function mName(c) { return lang === 'ar' ? MONTHS_AR[c - 1] : (lang === 'de' ? MONTHS_DE[c - 1] : MONTHS_EN[c - 1]); }

  function renderSeason(miOverride, aiOverride) {
    var out = document.getElementById('seasonOut');
    if (!seasonRows) { out.innerHTML = ''; return; }
    var mi = miOverride != null ? miOverride : +document.getElementById('sMonthCol').value;
    var ai = aiOverride != null ? aiOverride : +document.getElementById('sAmtCol').value;
    var series = monthlyTotals(seasonRows, seasonHi, mi, ai);
    if (!series.length) {
      out.innerHTML = '<div class="alert bad">' + esc(T('مقدرتش أقرا شهر ومبلغ من الملف هذا. اتأكد إن عمود الشهر فيه تاريخ أو سنة-شهر، وعمود المبلغ فيه أرقام.', 'I could not read a month and an amount from this file. Check that the month column holds a date or year-month, and the amount column holds numbers.')) + '</div>';
      return;
    }
    var r = seasonCompute(series);
    if (!r.ok) {
      out.innerHTML = '<div class="alert warn">' + esc(Tp('الموسمية محتاجة ٦ شهور على الأقل، والملف فيه {n}. ارفع تاريخ أطول.', 'Seasonality needs at least 6 months and the file has {n}. Upload a longer history.', {n: series.length})) + '</div>';
      return;
    }
    var h = '';
    h += '<div class="kpis">';
    h += kpi(num(series[series.length - 1].v), T('آخر شهر في الملف', 'Last month in the file'));
    h += kpi(num(r.fc[0].v), T('توقع الشهر الجاي', 'Next month forecast'));
    h += kpi(pct((r.slope / (r.mean || 1)) * 100), T('الاتجاه الشهري', 'Monthly trend'));
    h += kpi(String(r.n), T('شهور في الحساب', 'months used'));
    h += '</div>';

    if (r.hasSeason) {
      var alerts = r.fc.map(function (f) {
        var d = f.idx == null ? 0 : Math.round((f.idx - 1) * 1000) / 10;
        var cls = d > 5 ? 'warn' : d < -5 ? 'info' : 'ok';
        var txt = f.idx == null ? T('من غير موسمية محسوبة', 'no seasonality computed')
          : d > 0 ? Tp('أعلى من المتوسط بـ {d}', '{d} above average', {d: pctRaw(d)})
            : d < 0 ? Tp('أقل من المتوسط بـ {d}', '{d} below average', {d: pctRaw(Math.abs(d))})
              : T('مثل المتوسط', 'in line with average');
        return '<li class="alert ' + cls + '"><b>' + esc(mName(f.cal) + ' ' + f.m.slice(0, 4)) + '</b>: ' + esc(txt) + ' · ' + esc(T('توقع ', 'forecast ') + num(f.v)) + '</li>';
      }).join('');
      h += '<h3>' + esc(T('التنبيه للشهور الجاية', 'Alert for the coming months')) + '</h3><ul class="alerts">' + alerts + '</ul>';
      h += '<p class="line">' + esc(Tp('أعلى شهر في السنة عندك: {peak}، بيبيع {pv} من المتوسط. وأضعف شهر: {trough}، بيبيع {tv} من المتوسط.',
        'Your strongest month is {peak}, at {pv}% of the average. The weakest is {trough}, at {tv}% of the average.',
        {peak: mName(+r.peak), pv: pctRaw(Math.round(r.idx[r.peak] * 1000) / 10), trough: mName(+r.trough), tv: pctRaw(Math.round(r.idx[r.trough] * 1000) / 10)})) + '</p>';
      var rowsHtml = '';
      for (var c = 1; c <= 12; c++) {
        var v = r.idx[c];
        rowsHtml += '<tr><td>' + esc(mName(c)) + '</td><td class="n">' + (v == null ? '·' : num(Math.round(v * 1000) / 1000)) + '</td><td class="n">' + (v == null ? '·' : num(Math.round(v * 1000) / 10) + '٪') + '</td></tr>';
      }
      h += '<details class="tbl"><summary>' + esc(T('جدول الموسمية لكل شهر', 'Seasonality table for every month')) + '</summary><table><thead><tr><th>' + esc(T('الشهر', 'Month')) + '</th><th>' + esc(T('المعامل', 'Index')) + '</th><th>' + esc(T('عن المتوسط', 'vs average')) + '</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></details>';
    } else {
      h += '<div class="alert warn">' + esc(T('الموسمية محتاجة ١٢ شهر على الأقل لكي تتحسب؛ التي عندك ' + r.n + ' شهر، فالتوقع على الاتجاه فقط.', 'Seasonality needs at least 12 months; you have ' + r.n + ', so the forecast uses the trend only.')) + '</div>';
    }
    h += '<p class="line">' + esc(Tp('المدى المتوقع للشهر الجاي (٨ من ١٠ مرات) بين {lo} و{hi}.',
      'The likely range for next month (8 times out of 10) is between {lo} and {hi}.',
      {lo: num(Math.max(0, r.fc[0].v - 1.28 * r.sd)), hi: num(r.fc[0].v + 1.28 * r.sd)})) + '</p>';
    h += '<div class="row"><button type="button" class="btn" id="sToLog">' + esc(T('سجّل النتيجة في سجل الاعتماد', 'Record this in the approval log')) + '</button></div>';
    out.innerHTML = h;
    var b = document.getElementById('sToLog');
    if (b) b.onclick = function () {
      document.getElementById('lFile').value = seasonName || T('تاريخ مبيعات', 'Sales history');
      document.getElementById('lNote').value = T('تنبيه موسمية: ' + r.n + ' شهر، توقع الشهر الجاي ' + num(r.fc[0].v), 'Seasonality alert: ' + r.n + ' months, next month forecast ' + num(r.fc[0].v));
      switchTab('log');
      document.getElementById('lWho').focus();
    };
  }

  function kpi(v, l) { return '<div class="kpi"><b>' + esc(v) + '</b><span>' + esc(l) + '</span></div>'; }

  /* ---------- ٢) التقرير الشهري ---------- */
  var repRows = null, repHi = 0, repName = '';

  function renderRep() {
    var out = document.getElementById('repOut');
    if (!repRows) { out.innerHTML = ''; return; }
    var di = +document.getElementById('rDateCol').value;
    var ai = +document.getElementById('rAmtCol').value;
    var ti = document.getElementById('rTypeCol').value === '' ? -1 : +document.getElementById('rTypeCol').value;
    var ci = document.getElementById('rCatCol').value === '' ? -1 : +document.getElementById('rCatCol').value;
    var cur = (document.getElementById('repCur').value || '').trim();
    var byM = {};
    var used = 0;
    for (var r = repHi + 1; r < repRows.length; r++) {
      var m = toMonth(repRows[r][di]);
      var a = toNumber(repRows[r][ai]);
      if (!m || !isFinite(a)) continue;
      var t = 'in';
      if (ti >= 0) {
        var tv = String(repRows[r][ti] || '').toLowerCase();
        if (/(مصروف|expense|out|debit|مدين|صادر|دفع)/.test(tv)) t = 'out';
        else if (/(دخل|income|in|credit|دائن|وارد|إيراد)/.test(tv)) t = 'in';
        else if (a < 0) t = 'out';
      } else if (a < 0) t = 'out';
      var val = Math.abs(a);
      var o = byM[m] = byM[m] || { inc: 0, exp: 0 };
      if (t === 'out') {
        o.exp += val;
        if (ci >= 0) {
          var c = String(repRows[r][ci] || '').trim() || T('بدون بند', 'Uncategorised');
          o.cats = o.cats || {};
          o.cats[c] = (o.cats[c] || 0) + val;
        }
      }
      else o.inc += val;
      used++;
    }
    var keys = Object.keys(byM).sort();
    if (!keys.length) {
      out.innerHTML = '<div class="alert bad">' + esc(T('لا يوجد صفوف فيها تاريخ ومبلغ. اتأكد من الأعمدة.', 'No rows with a date and an amount. Check the columns.')) + '</div>';
      return;
    }
    var last = keys[keys.length - 1], prev = keys[keys.length - 2];
    var L = byM[last], P = prev ? byM[prev] : null;
    var net = L.inc - L.exp, pnet = P ? P.inc - P.exp : null;
    var chg = (pnet != null && pnet !== 0) ? ((net - pnet) / Math.abs(pnet)) * 100 : null;
    var margin = L.inc ? (net / L.inc) * 100 : null;
    var lc = L.cats || {};
    var topCat = null;
    Object.keys(lc).forEach(function (c) { if (topCat == null || lc[c] > lc[topCat]) topCat = c; });

    var h = '<div class="sheet" id="repSheet">';
    h += '<div class="sh-head"><div><b>' + esc(T('تقرير شهري تنفيذي', 'Executive monthly report')) + '</b><span>' + esc(repName) + '</span></div><div class="sh-per">' + esc(last) + '</div></div>';
    h += '<div class="kpis">';
    h += kpi(cur + ' ' + num(L.inc), T('الدخل', 'Income'));
    h += kpi(cur + ' ' + num(L.exp), T('المصروفات', 'Expenses'));
    h += kpi(cur + ' ' + num(net), T('الصافي', 'Net'));
    h += kpi(chg == null ? '·' : pct(chg), T('الصافي عن الشهر الذي فات', 'Net vs previous month'));
    h += '</div>';
    h += '<p class="line">' + esc(Tp('الشهر هذا: دخل {inc}، مصروف {exp}، صافي {net}{m}.',
      'This month: income {inc}, expenses {exp}, net {net}{m}.',
      {inc: num(L.inc), exp: num(L.exp), net: num(net), m: (margin == null ? '' : Tp(' (هامش {v})', ' (margin {v})', {v: pctRaw(Math.round(margin * 10) / 10)}))})) + '</p>';
    if (topCat) h += '<p class="line">' + esc(T('أكبر بند مصروف الشهر هذا: ' + topCat + ' بـ ' + num(lc[topCat]) + '، أي ' + num(Math.round((lc[topCat] / (L.exp || 1)) * 1000) / 10) + '٪ من مصروفات الشهر.', 'The biggest expense item this month: ' + topCat + ' at ' + num(lc[topCat]) + ', which is ' + num(Math.round((lc[topCat] / (L.exp || 1)) * 1000) / 10) + '% of the month\u2019s expenses.')) + '</p>';

    h += '<table class="rep"><thead><tr><th>' + esc(T('الشهر', 'Month')) + '</th><th>' + esc(T('الدخل', 'Income')) + '</th><th>' + esc(T('المصروفات', 'Expenses')) + '</th><th>' + esc(T('الصافي', 'Net')) + '</th><th>' + esc(T('التغيّر', 'Change')) + '</th></tr></thead><tbody>';
    var maxAbs = 0;
    keys.forEach(function (k) { maxAbs = Math.max(maxAbs, Math.abs(byM[k].inc - byM[k].exp)); });
    keys.slice(-12).forEach(function (k, i, arr) {
      var o = byM[k], nn = o.inc - o.exp;
      var pk = arr[i - 1] ? byM[arr[i - 1]] : null;
      var pv = pk ? pk.inc - pk.exp : null;
      var ch = (pv != null && pv !== 0) ? ((nn - pv) / Math.abs(pv)) * 100 : null;
      var barW = maxAbs ? Math.round((Math.abs(nn) / maxAbs) * 100) : 0;
      h += '<tr><td>' + esc(k) + '</td><td class="n">' + num(o.inc) + '</td><td class="n">' + num(o.exp) + '</td><td class="n"><span class="bar ' + (nn < 0 ? 'neg' : '') + '" style="width:' + barW + '%"></span>' + num(nn) + '</td><td class="n">' + (ch == null ? '·' : pct(ch)) + '</td></tr>';
    });
    h += '</tbody></table>';
    h += '<p class="sh-note">' + esc(T('كل رقم في التقرير محسوب من الملف التي رفعته، ولا يوجد رقم مقدّر. الملف: ' + repName + ' · ' + used + ' صف.', 'Every figure is computed from the file you uploaded; nothing is estimated. File: ' + repName + ' · ' + used + ' rows.')) + '</p>';
    h += '</div>';
    h += '<div class="row noprint"><button type="button" class="btn primary" id="rPrint">' + esc(T('طباعة / PDF', 'Print / PDF')) + '</button>';
    h += '<button type="button" class="btn" id="rCsv">' + esc(T('نزّل الأرقام CSV', 'Download the numbers as CSV')) + '</button>';
    h += '<button type="button" class="btn" id="rLog">' + esc(T('سجّل التقرير في سجل الاعتماد', 'Record this report in the approval log')) + '</button></div>';
    out.innerHTML = h;
    document.getElementById('rPrint').onclick = function () { window.print(); };
    document.getElementById('rCsv').onclick = function () {
      var lines = [T('الشهر,الدخل,المصروفات,الصافي', 'Month,Income,Expenses,Net')];
      keys.forEach(function (k) { var o = byM[k]; lines.push([k, o.inc, o.exp, o.inc - o.exp].join(',')); });
      dl('monthly-report-' + last + '.csv', lines.join('\n'), 'text/csv');
    };
    document.getElementById('rLog').onclick = function () {
      document.getElementById('lFile').value = repName;
      document.getElementById('lAmt').value = String(Math.round(net * 100) / 100);
      document.getElementById('lNote').value = T('تقرير شهري ' + last + ': صافي ' + num(net), 'Monthly report ' + last + ': net ' + num(net));
      switchTab('log');
      document.getElementById('lWho').focus();
    };
  }

  function dl(name, text, mime) {
    var blob = new Blob(['\ufeff' + text], { type: (mime || 'text/plain') + ';charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
  }

  /* ---------- ٣) السجل ---------- */
  function logRead() {
    try { return JSON.parse(localStorage.getItem(STORE_LOG) || '[]'); } catch (e) { return []; }
  }
  function logWrite(list) { try { localStorage.setItem(STORE_LOG, JSON.stringify(list)); } catch (e) {} }

  function renderLog() {
    var out = document.getElementById('logOut');
    var list = logRead().slice().sort(function (a, b) { return b.ts - a.ts; });
    if (!list.length) {
      out.innerHTML = '<div class="alert info">' + esc(T('لا يوجد سجلات ما زال. كل اعتماد أو رفض بتسجله هنا يظهر في الجدول هذا، وبيطلع معاك ملف.', 'No records yet. Every approval or rejection you record here appears in this table and exports as a file.')) + '</div>';
      return;
    }
    var decName = {
      reviewed: T('مراجعة', 'Reviewed'), approved: T('اعتماد', 'Approved'), rejected: T('رفض', 'Rejected')
    };
    var h = '<table class="rep"><thead><tr><th>' + esc(T('الوقت', 'Time')) + '</th><th>' + esc(T('الملف', 'File')) + '</th><th>' + esc(T('المراجع', 'Reviewer')) + '</th><th>' + esc(T('القرار', 'Decision')) + '</th><th>' + esc(T('المبلغ', 'Amount')) + '</th><th>' + esc(T('ملاحظة', 'Note')) + '</th><th></th></tr></thead><tbody>';
    list.forEach(function (e) {
      h += '<tr><td class="nowrap">' + esc(new Date(e.ts).toLocaleString((LOC[curLang()]||'en-GB'))) + '</td><td>' + esc(e.file) + '</td><td>' + esc(e.who) + '</td><td><span class="chip ' + (e.dec === 'approved' ? 'have' : e.dec === 'rejected' ? 'big' : 'quick') + '">' + esc(decName[e.dec] || e.dec) + '</span></td><td class="n">' + (e.amt == null ? '·' : num(e.amt)) + '</td><td>' + esc(e.note || '') + '</td><td><button type="button" class="del" data-id="' + esc(e.id) + '" title="' + esc(T('حذف', 'Delete')) + '">×</button></td></tr>';
    });
    h += '</tbody></table>';
    out.innerHTML = h;
    Array.prototype.forEach.call(out.querySelectorAll('.del'), function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-id');
        logWrite(logRead().filter(function (x) { return x.id !== id; }));
        renderLog();
      };
    });
  }

  /* ---------- التبويبات ---------- */
  function switchTab(id) {
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === id);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.pane'), function (p) {
      p.classList.toggle('on', p.id === 'pane-' + id);
    });
    try { history.replaceState(null, '', '#' + id); } catch (e) {}
  }

  /* ---------- الترجمة للعناصر الثابتة ---------- */
  function paintStatic() {
    document.documentElement.lang = lang;
    document.documentElement.dir = (window.MQ_I18N && MQ_I18N.dirOf) ? MQ_I18N.dirOf(lang) : (lang === 'ar' ? 'rtl' : 'ltr');
    Array.prototype.forEach.call(document.querySelectorAll('#langSw button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-lang') === lang);
    });
    var d = document.getElementById('lDec');
    d.options[0].textContent = T('مراجعة', 'Reviewed');
    d.options[1].textContent = T('اعتماد', 'Approved');
    d.options[2].textContent = T('رفض', 'Rejected');
    document.getElementById('lFile').placeholder = T('فاتورة ٢٠٢٦-٠٣.xlsx', 'invoice-2026-03.xlsx');
    document.getElementById('lWho').placeholder = T('اسم التي راجع', 'Reviewer name');
    document.getElementById('lAmt').placeholder = T('المبلغ', 'Amount');
    document.getElementById('lNote').placeholder = T('ملاحظة قصيرة', 'A short note');
    document.title = T('أدوات القرار: الموسمية، التقرير الشهري، سجل الاعتماد | مدقّق', 'Decision tools: seasonality, monthly report, approval log | Mudaqqiq');
  }

  /* ---------- الربط ---------- */
  function boot() {
    lang = pick();
    paintStatic();
    renderLog();
    var hash = (location.hash || '').replace('#', '');
    if (hash && document.getElementById('pane-' + hash)) switchTab(hash);

    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      b.onclick = function () { switchTab(b.getAttribute('data-tab')); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('#langSw button'), function (b) {
      b.onclick = function () {
        lang = b.getAttribute('data-lang');
        try { localStorage.setItem(STORE_LANG, lang); } catch (e) {}
        try { var u = new URL(location.href); u.searchParams.set('lang', lang); history.replaceState(null, '', u.toString()); } catch (e) {}
        paintStatic();
        renderSeason();
        renderRep();
        renderLog();
      };
    });

    // 1) seasonality file
    document.getElementById('fSeason').onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      readFile(f, function (rows, name, err) {
        if (err || !rows || !rows.length) {
          document.getElementById('seasonOut').innerHTML = '<div class="alert bad">' + esc(T('مقدرتش أقرا الملف. جرّب CSV أو Excel.', 'I could not read that file. Try CSV or Excel.')) + '</div>';
          return;
        }
        seasonRows = rows; seasonHi = headerScore(rows); seasonName = name;
        document.getElementById('seasonFileName').textContent = name;
        var cols = colsOf(rows, seasonHi), det = detect(rows, seasonHi);
        document.getElementById('seasonMap').hidden = false;
        fillSelect(document.getElementById('sMonthCol'), cols, det.date >= 0 ? det.date : 0);
        fillSelect(document.getElementById('sAmtCol'), cols, det.amt >= 0 ? det.amt : Math.min(1, cols.length - 1));
        renderSeason();
      });
    };
    document.getElementById('sMonthCol').onchange = renderSeason;
    document.getElementById('sAmtCol').onchange = renderSeason;
    document.getElementById('sPasteGo').onclick = function () {
      var txt = document.getElementById('sPaste').value || '';
      var rows = txt.split(/\n/).map(function (l) { return l.split(/[,\t;]/).map(function (x) { return x.trim(); }); }).filter(function (r) { return r.length >= 2 && r[0]; });
      if (!rows.length) return;
      seasonRows = [['month', 'amount']].concat(rows);
      seasonHi = 0; seasonName = T('أرقام ملصوقة', 'Pasted numbers');
      document.getElementById('seasonFileName').textContent = seasonName;
      document.getElementById('seasonMap').hidden = true;
      renderSeason(0, 1);
    };

    // 2) report file
    document.getElementById('fRep').onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      readFile(f, function (rows, name, err) {
        if (err || !rows || !rows.length) {
          document.getElementById('repOut').innerHTML = '<div class="alert bad">' + esc(T('مقدرتش أقرا الملف. جرّب CSV أو Excel.', 'I could not read that file. Try CSV or Excel.')) + '</div>';
          return;
        }
        repRows = rows; repHi = headerScore(rows); repName = name;
        document.getElementById('repFileName').textContent = name;
        var cols = colsOf(rows, repHi), det = detect(rows, repHi);
        document.getElementById('repMap').hidden = false;
        fillSelect(document.getElementById('rDateCol'), cols, det.date >= 0 ? det.date : 0);
        fillSelect(document.getElementById('rAmtCol'), cols, det.amt >= 0 ? det.amt : Math.min(1, cols.length - 1));
        var tc = document.getElementById('rTypeCol'), cc = document.getElementById('rCatCol');
        tc.innerHTML = '<option value="">' + esc(T('لا يوجد', 'None')) + '</option>';
        cc.innerHTML = '<option value="">' + esc(T('لا يوجد', 'None')) + '</option>';
        cols.forEach(function (c) {
          var o1 = document.createElement('option'); o1.value = String(c.i); o1.textContent = c.name; tc.appendChild(o1);
          var o2 = document.createElement('option'); o2.value = String(c.i); o2.textContent = c.name; cc.appendChild(o2);
        });
        if (det.type >= 0) tc.value = String(det.type);
        if (det.cat >= 0) cc.value = String(det.cat);
        renderRep();
      });
    };
    document.getElementById('rGo').onclick = renderRep;

    // 3) log
    document.getElementById('lAdd').onclick = function () {
      var file = document.getElementById('lFile').value.trim();
      var who = document.getElementById('lWho').value.trim();
      var dec = document.getElementById('lDec').value;
      var amtRaw = document.getElementById('lAmt').value.trim();
      var amt = amtRaw === '' ? null : toNumber(amtRaw);
      if (!file || !who) {
        renderLog();
        var w = document.createElement('div');
        w.className = 'alert warn';
        w.textContent = T('اكتب اسم الملف واسم المراجع قبل ما تسجّل.', 'Enter the file name and the reviewer before recording.');
        var out = document.getElementById('logOut');
        out.insertBefore(w, out.firstChild);
        return;
      }
      var list = logRead();
      list.push({ id: 'a' + Date.now() + Math.random().toString(36).slice(2, 6), ts: Date.now(), file: file, who: who, dec: dec, amt: isFinite(amt) ? amt : null, note: document.getElementById('lNote').value.trim() });
      logWrite(list);
      document.getElementById('lFile').value = '';
      document.getElementById('lAmt').value = '';
      document.getElementById('lNote').value = '';
      renderLog();
    };
    document.getElementById('lCsv').onclick = function () {
      var list = logRead().slice().sort(function (a, b) { return a.ts - b.ts; });
      var lines = [T('الوقت,الملف,المراجع,القرار,المبلغ,ملاحظة', 'Time,File,Reviewer,Decision,Amount,Note')];
      list.forEach(function (e) {
        lines.push([new Date(e.ts).toISOString(), e.file, e.who, e.dec, e.amt == null ? '' : e.amt, e.note || ''].map(function (x) { return '"' + String(x).replace(/"/g, '""') + '"'; }).join(','));
      });
      dl('audit-log.csv', lines.join('\n'), 'text/csv');
    };
    document.getElementById('lJson').onclick = function () {
      dl('audit-log.json', JSON.stringify(logRead(), null, 2), 'application/json');
    };
    document.getElementById('lImp').onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        try {
          var inc = JSON.parse(String(fr.result));
          if (!Array.isArray(inc)) throw new Error('not an array');
          var cur = logRead(), seen = {};
          cur.forEach(function (x) { seen[x.id] = 1; });
          inc.forEach(function (x) {
            if (!x || !x.id || seen[x.id]) return;
            if (!x.ts || !x.file) return;
            cur.push({ id: String(x.id), ts: +x.ts, file: String(x.file), who: String(x.who || ''), dec: ['reviewed', 'approved', 'rejected'].indexOf(x.dec) >= 0 ? x.dec : 'reviewed', amt: isFinite(+x.amt) && x.amt !== null ? +x.amt : null, note: String(x.note || '') });
          });
          logWrite(cur);
          renderLog();
        } catch (err) {
          var out = document.getElementById('logOut');
          var w = document.createElement('div');
          w.className = 'alert bad';
          w.textContent = T('الملف هذا غير نسخة سجل صحيحة.', 'That file is not a valid log copy.');
          out.insertBefore(w, out.firstChild);
        }
      };
      fr.readAsText(f, 'utf-8');
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* للتجربة الآلية فقط: دوال الحساب مكشوفة لكي تتأكد من الأرقام */
  window.__mqTools = { toMonth: toMonth, toNumber: toNumber, parseCSV: parseCSV, monthlyTotals: monthlyTotals, seasonCompute: seasonCompute };
})();
