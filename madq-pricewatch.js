/* مدقّق — مراقبة الأسعار (ذكاء الفواتير): يقارن سعر السطر بسعر متفق عليه من ملف،
   وبآخر سعر لنفس الصنف من نفس المورد. كل رقم مرجعه ملف المستخدم أو سجله هو.
   وإذا لم يوجد مرجع، يُكتب أمام السطر «لا يوجد سعر مرجعي» — لا تقدير ولا رقم مخترع.
   كله في المتصفح: لا يوجد رفع ولا سيرفر. */
(function () {
  'use strict';
  var HIST_KEY = 'madq:prices:v1';
  var TOL_AGREED = 0.005;   /* نصف بالمئة: أقل من ذلك تقريب/كسور */
  var TOL_HISTORY = 0.02;   /* ٢٪ فوق آخر سعر = تنبيه */

  function num(v) {
    if (v == null) return null;
    var s = String(v).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .replace(/[\s\u00a0]/g, '').replace(/[^\d.,\-]/g, '');
    /* فاصلة عشرية (44,5) مقابل فاصلة آلاف (1,234.50) */
    if (/^-?\d+,\d{1,2}$/.test(s) && s.indexOf('.') < 0) s = s.replace(',', '.');
    else s = s.replace(/,/g, '');
    if (!s || !/\d/.test(s)) return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }
  function norm(s) { return String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' '); }
  function keyOf(code, name) { return norm(code) || norm(name); }

  /* CSV: أول سطر فيه عناوين، وبنعرف الأعمدة من الكلمات المفتاحية */
  function parseCsv(text) {
    var out = { items: [], skipped: [], hasHeader: false };
    var lines = String(text || '').replace(/^\ufeff/, '').split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (!lines.length) return out;
    var delim = ',';
    if (lines[0].split(';').length > lines[0].split(',').length) delim = ';';
    if (lines[0].split('\t').length > lines[0].split(delim).length) delim = '\t';

    function cells(line) {
      var out = [], cur = '', q = false;
      for (var i = 0; i < line.length; i++) {
        var ch = line[i];
        if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
        else if (ch === delim && !q) { out.push(cur); cur = ''; }
        else cur += ch;
      }
      out.push(cur);
      return out.map(function (c) { return c.trim(); });
    }

    var head = cells(lines[0]).map(norm);
    var ci = { code: -1, name: -1, price: -1, cur: -1 };
    head.forEach(function (h, i) {
      if (ci.code < 0 && /(كود|رمز|code|sku|item\s*no|part)/.test(h)) ci.code = i;
      else if (ci.name < 0 && /(اسم|صنف|وصف|بيان|name|item|desc)/.test(h)) ci.name = i;
      else if (ci.price < 0 && /(سعر|price|rate|cost)/.test(h)) ci.price = i;
      else if (ci.cur < 0 && /(عملة|currency|cur)/.test(h)) ci.cur = i;
    });
    out.hasHeader = ci.price >= 0 && (ci.code >= 0 || ci.name >= 0);
    var start = out.hasHeader ? 1 : 0;
    if (!out.hasHeader) { ci.code = 0; ci.name = 1; ci.price = 2; }

    for (var r = start; r < lines.length; r++) {
      var c = cells(lines[r]);
      var price = num(ci.price >= 0 ? c[ci.price] : null);
      var code = ci.code >= 0 ? (c[ci.code] || '') : '';
      var name = ci.name >= 0 ? (c[ci.name] || '') : '';
      if (price == null) { out.skipped.push({ line: r + 1, why: 'no-price' }); continue; }
      if (!code && !name) { out.skipped.push({ line: r + 1, why: 'no-item' }); continue; }
      out.items.push({ code: code, name: name, price: price, cur: ci.cur >= 0 ? (c[ci.cur] || '') : '' });
    }
    return out;
  }

  function agreedMap(items) {
    var m = {};
    (items || []).forEach(function (it) {
      var k = keyOf(it.code, it.name);
      if (k && m[k] == null) m[k] = it;
    });
    return m;
  }

  /* lines: أسطر الفاتورة [{code,desc,price,rowNo}] · agreed: خريطة الملف · hist: سجل المورد */
  function compare(lines, agreed, hist) {
    var res = { rows: [], checked: 0, high: 0, up: 0, noRef: 0, insufficient: false };
    agreed = agreed || {};
    hist = hist || {};
    (lines || []).forEach(function (l) {
      var price = num(l.price);
      if (price == null || price <= 0) return;
      var k = keyOf(l.code, l.desc);
      if (!k) return;
      res.checked++;
      var a = agreed[k];
      if (a && a.price > 0) {
        var diff = price - a.price;
        var pct = diff / a.price * 100;
        var high = diff > 0 && (diff / a.price) > TOL_AGREED;
        if (high) res.high++;
        res.rows.push({
          rowNo: l.rowNo, name: l.desc || l.code || '', code: l.code || '', price: price,
          refKind: 'agreed', ref: a.price, diff: diff, pct: pct,
          level: high ? 'high' : (diff < 0 ? 'below' : 'ok')
        });
        return;
      }
      var h = hist[k];
      if (h && h.price > 0) {
        var d2 = price - h.price;
        var p2 = d2 / h.price * 100;
        var up = d2 > 0 && (d2 / h.price) > TOL_HISTORY;
        if (up) res.up++;
        res.rows.push({
          rowNo: l.rowNo, name: l.desc || l.code || '', code: l.code || '', price: price,
          refKind: 'history', ref: h.price, diff: d2, pct: p2,
          level: up ? 'up' : (d2 < 0 ? 'below' : 'ok')
        });
        return;
      }
      res.noRef++;
      res.rows.push({ rowNo: l.rowNo, name: l.desc || l.code || '', code: l.code || '', price: price, refKind: 'none', ref: null, diff: null, pct: null, level: 'none' });
    });
    res.insufficient = res.checked === 0;
    return res;
  }

  /* سجل الأسعار: آخر سعر لكل (مورد، صنف) */
  function loadHist() {
    try { var h = JSON.parse(localStorage.getItem(HIST_KEY) || '{}'); return (h && typeof h === 'object') ? h : {}; } catch (e) { return {}; }
  }
  function saveHist(h) { try { localStorage.setItem(HIST_KEY, JSON.stringify(h)); } catch (e) {} }
  function supplierKey(s) { return norm(s) || '—'; }
  function remember(hist, supplier, lines, dateISO) {
    var s = supplierKey(supplier);
    (lines || []).forEach(function (l) {
      var price = num(l.price);
      if (price == null || price <= 0) return;
      var k = keyOf(l.code, l.desc);
      if (!k) return;
      hist[s + '|' + k] = { price: price, date: dateISO || '', name: l.desc || l.code || '' };
    });
    return hist;
  }
  function histFor(hist, supplier) {
    var s = supplierKey(supplier), out = {};
    Object.keys(hist || {}).forEach(function (k) {
      if (k.indexOf(s + '|') === 0) out[k.slice(s.length + 1)] = hist[k];
    });
    return out;
  }


  /* ---------- الواجهة ---------- */
  function isEN() { return document.documentElement.lang === 'en'; }
  function t(a, e) { return isEN() ? e : a; }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function g(id) { return document.getElementById(id); }
  function money(n) { return (Math.round((+n || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  function currentInv() {
    try {
      /* S معرّفة كـconst في app.js: موجودة كاسم عام، وليست خاصية على window */
      var st = (typeof window.S !== 'undefined' && window.S) ? window.S : (typeof S !== 'undefined' ? S : null);
      if (!st || !st.invoices || !st.invoices.length) return null;
      if (st.invoices.length === 1) return st.invoices[0];
      return st.invoices.filter(function (i) { return i.checked; })[0] || st.invoices[0];
    } catch (e) { return null; }
  }

  var AGREED = null;   /* نتيجة آخر ملف أسعار */

  function render() {
    var out = g('prcOut'), sum = g('prcSum');
    if (!out) return;
    var inv = currentInv();
    var lines = (inv && inv.lines) || [];
    var hist = inv ? histFor(loadHist(), (inv.hdr && inv.hdr.seller) || inv.fileName || '') : {};
    var agreed = AGREED ? agreedMap(AGREED.items) : {};
    var r = compare(lines, agreed, hist);

    if (sum) {
      sum.textContent = r.insufficient
        ? t('البيانات غير كافية: لا توجد أسطر بأسعار في فاتورة مفحوصة.', 'Not enough data: no priced lines in a checked invoice.')
        : t('أسطر مقارنة: ' + r.checked + ' · أعلى من المتفق: ' + r.high + ' · أعلى من آخر سعر: ' + r.up + ' · بلا سعر مرجعي: ' + r.noRef,
            'Lines compared: ' + r.checked + ' · above agreed: ' + r.high + ' · above last price: ' + r.up + ' · no reference: ' + r.noRef);
    }
    if (r.insufficient) { out.innerHTML = ''; return; }
    if (!AGREED && !Object.keys(hist).length) {
      out.innerHTML = '<div class="muted" style="font-size:12.5px;margin-top:8px">' +
        esc(t('لا يوجد مرجع للمقارنة بعد: حمّل ملف الأسعار المتفق عليها، أو احفظ أسعار هذه الفاتورة لتكون مرجعًا للمرة القادمة.',
              'No reference yet: load the agreed price file, or save this invoice prices to use as a reference next time.')) + '</div>';
    }
    var LBL = {
      high: [t('أعلى من المتفق', 'Above agreed'), 'warn'],
      up: [t('أعلى من آخر سعر', 'Above last price'), 'warn'],
      below: [t('أقل من المرجع', 'Below reference'), 'ok'],
      ok: [t('مطابق', 'Matches'), 'ok'],
      none: [t('بلا مرجع', 'No reference'), 'info']
    };
    var head = '<tr>' + [t('السطر', 'Line'), t('الصنف', 'Item'), t('السعر', 'Price'), t('المرجع', 'Reference'), t('الفرق', 'Difference'), t('النسبة', 'Percent'), t('الحالة', 'Status')]
      .map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>';
    var body = r.rows.map(function (x) {
      var l = LBL[x.level] || LBL.none;
      return '<tr><td dir="ltr">' + esc(x.rowNo == null ? '—' : x.rowNo) + '</td><td>' + esc(x.name) + '</td>' +
        '<td dir="ltr">' + money(x.price) + '</td>' +
        '<td dir="ltr">' + (x.ref == null ? '—' : money(x.ref)) + '</td>' +
        '<td dir="ltr">' + (x.diff == null ? '—' : money(x.diff)) + '</td>' +
        '<td dir="ltr">' + (x.pct == null ? '—' : (Math.round(x.pct * 10) / 10) + '%') + '</td>' +
        '<td><span class="chip ' + l[1] + '">' + esc(l[0]) + '</span></td></tr>';
    }).join('');
    out.innerHTML = '<div style="overflow:auto;margin-top:10px"><table class="tbl"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
  }

  function loadAgreed() {
    var inp = g('prcFile'), msg = g('prcMsg');
    if (!inp || !inp.files || !inp.files.length) { if (msg) msg.textContent = t('اختَر ملف الأسعار أولًا.', 'Choose the price file first.'); return; }
    var f = inp.files[0];
    f.text().then(function (txt) {
      AGREED = parseCsv(txt);
      if (msg) msg.textContent = AGREED.items.length
        ? t('أسعار محمّلة: ' + AGREED.items.length + (AGREED.skipped.length ? ' · سطور متخطاة: ' + AGREED.skipped.length : ''),
            'Prices loaded: ' + AGREED.items.length + (AGREED.skipped.length ? ' · skipped rows: ' + AGREED.skipped.length : ''))
        : t('الملف مفيهوش أسعار مفهومة. يلزم عمود سعر، وعمود كود أو اسم.', 'No readable prices in the file. A price column plus a code or name column is required.');
      render();
    });
    inp.value = '';
  }

  function saveCurrent() {
    var inv = currentInv(), msg = g('prcMsg');
    if (!inv || !(inv.lines || []).length) { if (msg) msg.textContent = t('لا توجد فاتورة مفحوصة بأسطر.', 'No checked invoice with lines.'); return; }
    var h = loadHist();
    h = remember(h, (inv.hdr && inv.hdr.seller) || inv.fileName || '', inv.lines, (inv.hdr && inv.hdr.date) || '');
    saveHist(h);
    if (msg) msg.textContent = t('اتحفظت أسعار الفاتورة كمرجع للمرة القادمة.', 'This invoice prices are saved as the reference for next time.');
    render();
  }

  function mount() {
    if (!g('prcOut')) return;
    var b = g('prcLoad'); if (b) b.addEventListener('click', function (e) { e.preventDefault(); loadAgreed(); });
    var sv = g('prcSave'); if (sv) sv.addEventListener('click', function (e) { e.preventDefault(); saveCurrent(); });
    render();
    var lb = g('mqLang');
    if (lb) lb.addEventListener('change', function () { setTimeout(render, 60); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { try { mount(); } catch (e) {} });
  else { try { mount(); } catch (e) {} }

  window.MQ_PRICE = {
    parseCsv: parseCsv, agreedMap: agreedMap, compare: compare,
    loadHist: loadHist, saveHist: saveHist, remember: remember, histFor: histFor,
    num: num, keyOf: keyOf, TOL_AGREED: TOL_AGREED, TOL_HISTORY: TOL_HISTORY
  };
  window.MQ_PRICE.render = render;
  window.MQ_PRICE.mount = mount;
})();
