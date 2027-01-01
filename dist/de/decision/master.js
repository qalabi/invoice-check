/* مدقّق: دليل الأصناف. يطابق فاتورة على دليل أصناف العميل نفسه.
   لا يوجد دليل عالمي هنا، والمطابقة بالكود والوصف والسعر التي في ملف العميل. */
(function () {
  'use strict';
  function langNow() { return (document.documentElement.lang || 'ar').indexOf('ar') === 0 ? 'ar' : 'en'; }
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
    return langNow() === 'ar' ? ar : en;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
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
    return nfmt({ maximumFractionDigits: 2 }).format(n);
  }
  function parseCSV(text) {
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === ',' || c === ';' || c === '\t') { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (c !== '\r') cur += c;
    }
    if (cur.length || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
  }
  function n(v) {
    var s = String(v == null ? '' : v).replace(/[^\d.,\-]/g, '');
    if (s.indexOf(',') > -1 && s.indexOf('.') > -1) s = s.replace(/,/g, '');
    else if ((s.match(/,/g) || []).length === 1 && /,\d{1,2}$/.test(s)) s = s.replace(',', '.');
    else s = s.replace(/,/g, '');
    var x = parseFloat(s);
    return isFinite(x) ? x : NaN;
  }
  function readFile(file, cb) {
    var name = String(file.name || '');
    if (/\.(xlsx|xls)$/i.test(name) && window.XLSX) {
      var fr = new FileReader();
      fr.onload = function () {
        try {
          var wb = XLSX.read(new Uint8Array(fr.result), { type: 'array', cellDates: true });
          var arr = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, blankrows: false });
          cb(arr, name);
        } catch (e) { cb(null, name, e); }
      };
      fr.readAsArrayBuffer(file);
      return;
    }
    var f2 = new FileReader();
    f2.onload = function () { cb(parseCSV(String(f2.result)), name); };
    f2.readAsText(file, 'utf-8');
  }
  function headerRow(rows) {
    for (var i = 0; i < Math.min(rows.length, 5); i++) {
      var r = rows[i] || [];
      var txt = r.filter(function (c) { return String(c || '').trim() && isNaN(n(c)); }).length;
      if (txt >= Math.max(2, Math.floor(r.length / 2))) return i;
    }
    return 0;
  }
  function cols(rows, hi) {
    var h = rows[hi] || [], out = [];
    for (var i = 0; i < h.length; i++) out.push({ i: i, name: String(h[i] == null ? '' : h[i]).trim() || T('عمود ', 'Column ') + (i + 1) });
    return out;
  }
  function pickCol(rows, hi, res, fallback) {
    var head = (rows[hi] || []).map(function (h) { return String(h || '').toLowerCase(); });
    for (var i = 0; i < head.length; i++) if (res.test(head[i])) return i;
    return fallback;
  }
  function fill(sel, list, chosen) {
    sel.innerHTML = '';
    list.forEach(function (c) {
      var o = document.createElement('option');
      o.value = String(c.i); o.textContent = c.name;
      if (c.i === chosen) o.selected = true;
      sel.appendChild(o);
    });
  }
  function normCode(v) {
    var s = String(v == null ? '' : v).trim().toUpperCase().replace(/\s+/g, '');
    return s;
  }
  function codeKey(v) {
    var s = normCode(v);
    if (/^\d+$/.test(s)) { var t = s.replace(/^0+/, ''); return t === '' ? '0' : t; }
    return s;
  }
  function tokens(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter(function (w) { return w && ['ال', 'في', 'من', 'على', 'the', 'of', 'and', 'for'].indexOf(w) < 0; });
  }
  function numsDiffer(a, b) {
    var A = String(a == null ? '' : a).match(/\d+(?:[.,]\d+)?/g) || [];
    var B = String(b == null ? '' : b).match(/\d+(?:[.,]\d+)?/g) || [];
    if (!A.length || !B.length) return false;
    return A.sort().join('|') !== B.sort().join('|');
  }
  function overlap(a, b) {
    var A = tokens(a), B = tokens(b);
    if (!A.length || !B.length) return 0;
    var set = {}; B.forEach(function (w) { set[w] = 1; });
    var hit = A.filter(function (w) { return set[w]; }).length;
    return hit / Math.min(A.length, B.length);
  }

  var master = null, masterHi = 0, masterName = '';
  var inv = null, invHi = 0, invName = '';

  function compute(masterRows, mHi, mc, invRows, iHi, ic) {
    var mCode = mc.code, mDesc = mc.desc, mUnit = mc.unit, mPrice = mc.price;
    var iCode = ic.code, iDesc = ic.desc, iQty = ic.qty, iPrice = ic.price;
    var map = {}, byKey = {};
    for (var r = mHi + 1; r < masterRows.length; r++) {
      var row = masterRows[r] || [];
      var code = normCode(row[mCode]);
      if (!code) continue;
      var item = {
        code: code, key: codeKey(code),
        desc: mDesc >= 0 ? String(row[mDesc] || '').trim() : '',
        unit: mUnit >= 0 ? String(row[mUnit] || '').trim() : '',
        price: mPrice >= 0 ? n(row[mPrice]) : NaN
      };
      map[code] = item;
      byKey[item.key] = item;
    }
    var results = [], kpi = { lines: 0, ok: 0, format: 0, desc: 0, price: 0, missing: 0, badValue: 0 };
    for (var i = iHi + 1; i < invRows.length; i++) {
      var row2 = invRows[i] || [];
      var code2 = normCode(row2[iCode]);
      if (!code2) continue;
      var qty = iQty >= 0 ? n(row2[iQty]) : NaN;
      var price2 = iPrice >= 0 ? n(row2[iPrice]) : NaN;
      var desc2 = iDesc >= 0 ? String(row2[iDesc] || '').trim() : '';
      var value = (isFinite(qty) ? qty : 1) * (isFinite(price2) ? price2 : 0);
      var it = map[code2], status = 'ok', note = '', keyMatch = false;
      if (!it && byKey[codeKey(code2)]) { it = byKey[codeKey(code2)]; keyMatch = true; }
      if (!it) { status = 'missing'; note = T('الكود غير في الدليل', 'code not in the catalogue'); }
      else {
        if (keyMatch) { status = 'format'; note = T('الكود مكتوب بصيغة مختلفة عن الدليل', 'code written in a different format from the catalogue'); }
        var ov = (it.desc && desc2) ? overlap(it.desc, desc2) : 1;
        if (ov < 0.6 || numsDiffer(it.desc, desc2)) { status = status === 'ok' ? 'desc' : status; note = (note ? note + ' · ' : '') + T('الوصف مختلف عن الدليل', 'description differs from the catalogue'); }
        if (isFinite(it.price) && isFinite(price2) && it.price > 0) {
          var d = Math.abs(price2 - it.price) / it.price;
          if (d > 0.005) {
            status = status === 'ok' ? 'price' : status;
            note = (note ? note + ' · ' : '') + Tp('السعر مختلف بـ {d}', 'price differs by {d}', {d: pctRaw(Math.round(d * 1000) / 10)});
          }
        }
      }
      kpi.lines++;
      if (status === 'ok') kpi.ok++; else { kpi[status] = (kpi[status] || 0) + 1; kpi.badValue += value; }
      results.push({ code: code2, desc: desc2, status: status, note: note, unit: it ? it.unit : '', mDesc: it ? it.desc : '', price: price2, mPrice: it ? it.price : NaN, qty: qty, value: value });
    }
    return { results: results, kpi: kpi };
  }

  function match() {
    var mc = {
      code: +document.getElementById('mcCode').value,
      desc: +document.getElementById('mcDesc').value,
      unit: document.getElementById('mcUnit').value === '' ? -1 : +document.getElementById('mcUnit').value,
      price: document.getElementById('mcPrice').value === '' ? -1 : +document.getElementById('mcPrice').value
    };
    var ic = {
      code: +document.getElementById('icCode').value,
      desc: +document.getElementById('icDesc').value,
      qty: document.getElementById('icQty').value === '' ? -1 : +document.getElementById('icQty').value,
      price: document.getElementById('icPrice').value === '' ? -1 : +document.getElementById('icPrice').value
    };
    var r = compute(master, masterHi, mc, inv, invHi, ic);
    render(r.results, r.kpi);
  }

  var ST = {
    ok: ['have', null], format: ['quick', null], desc: ['quick', null], price: ['big', null], missing: ['big', null]
  };
  function statusLabel(s) {
    return { ok: T('مطابق', 'matches'), format: T('كود بصيغة مختلفة', 'code format differs'), desc: T('وصف مختلف', 'description differs'), price: T('سعر مختلف', 'price differs'), missing: T('غير موجود', 'not found') }[s] || s;
  }

  function render(results, kpi) {
    var out = document.getElementById('mtOut');
    var h = '<div class="kpis">' + kpiBox(num(kpi.lines), T('سطور', 'lines')) + kpiBox(num(kpi.ok), T('مطابق', 'matching')) + kpiBox(num(kpi.missing || 0), T('كود غير موجود', 'code not found')) + kpiBox(num(kpi.badValue), T('قيمة السطور التي فيها مشكلة', 'value on lines with an issue')) + '</div>';
    var sub = [];
    if (kpi.price) sub.push(T(kpi.price + ' سطر سعره مختلف', kpi.price + ' lines with a different price'));
    if (kpi.desc) sub.push(T(kpi.desc + ' سطر وصفه مختلف', kpi.desc + ' lines with a different description'));
    if (kpi.format) sub.push(T(kpi.format + ' كود بصيغة مختلفة', kpi.format + ' codes in a different format'));
    if (sub.length) h += '<div class="alert warn">' + esc(sub.join(' · ')) + '</div>';
    if (!results.length) { out.innerHTML = h + '<div class="alert bad">' + esc(T('لا توجد سطور اتقريت من ملف الفاتورة. راجع عمود الكود.', 'No lines were read from the invoice file. Check the code column.')) + '</div>'; return; }
    var bad = results.filter(function (x) { return x.status !== 'ok'; });
    h += '<table><thead><tr><th>' + esc(T('الكود', 'Code')) + '</th><th>' + esc(T('الوصف في الفاتورة', 'Invoice description')) + '</th><th>' + esc(T('الحالة', 'Status')) + '</th><th>' + esc(T('وصف الدليل', 'Catalogue description')) + '</th><th>' + esc(T('سعر الفاتورة', 'Invoice price')) + '</th><th>' + esc(T('سعر الدليل', 'Catalogue price')) + '</th><th>' + esc(T('الكمية', 'Qty')) + '</th><th>' + esc(T('القيمة', 'Value')) + '</th></tr></thead><tbody>';
    bad.forEach(function (x) {
      h += '<tr><td>' + esc(x.code) + '</td><td>' + esc(x.desc) + '</td><td><span class="chip ' + ST[x.status][0] + '">' + esc(statusLabel(x.status)) + '</span><div class="muted" style="font-size:11px">' + esc(x.note) + '</div></td><td>' + esc(x.mDesc) + '</td><td class="n">' + (isFinite(x.price) ? num(x.price) : '·') + '</td><td class="n">' + (isFinite(x.mPrice) ? num(x.mPrice) : '·') + '</td><td class="n">' + (isFinite(x.qty) ? num(x.qty) : '·') + '</td><td class="n">' + num(x.value) + '</td></tr>';
    });
    h += '</tbody></table>';
    if (!bad.length) h += '<div class="alert ok">' + esc(T('كل السطور مطابقة للدليل: الكود موجود، والوصف والسعر مثل الدليل.', 'Every line matches the catalogue: the code exists and the description and price agree.')) + '</div>';
    h += '<div class="row noprint"><button type="button" class="btn" id="mtCsv">' + esc(T('نزّل نتيجة المطابقة CSV', 'Download the match result as CSV')) + '</button></div>';
    h += '<p class="line">' + esc(T('المطابقة بالكود والوصف والسعر التي في ملفاتك إنت. الأداة لا تتحقق إن الكود هذا بيخص الصنف هذا عالميًا، ولا إن السعر هو سعر السوق.',
      'Matching uses the code, description and price in your own files. The tool does not verify that the code is the right product globally, and does not know the market price.')) + '</p>';
    out.innerHTML = h;
    document.getElementById('mtCsv').onclick = function () {
      var lines = [T('الكود,الوصف,الحالة,وصف الدليل,سعر الفاتورة,سعر الدليل,الكمية,القيمة,ملاحظة', 'Code,Description,Status,Catalogue description,Invoice price,Catalogue price,Qty,Value,Note')];
      results.forEach(function (x) {
        lines.push([x.code, x.desc, statusLabel(x.status), x.mDesc, x.price, x.mPrice, x.qty, x.value, x.note].map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(','));
      });
      var blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'item-master-match.csv';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
    };
  }
  function kpiBox(v, l) { return '<div class="kpi"><b>' + esc(v) + '</b><span>' + esc(l) + '</span></div>'; }

  function boot() {
    var fm = document.getElementById('fMaster');
    if (!fm) return;
    fm.onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      readFile(f, function (rows, name, err) {
        if (err || !rows || !rows.length) { document.getElementById('mtOut').innerHTML = '<div class="alert bad">' + esc(T('مقدرتش أقرا ملف الدليل.', 'I could not read the catalogue file.')) + '</div>'; return; }
        master = rows; masterHi = headerRow(rows); masterName = name;
        document.getElementById('masterName').textContent = name;
        var list = cols(rows, masterHi);
        document.getElementById('masterMap').hidden = false;
        fill(document.getElementById('mcCode'), list, pickCol(rows, masterHi, /(كود|code|sku|item no|رمز)/, 0));
        fill(document.getElementById('mcDesc'), list, pickCol(rows, masterHi, /(وصف|desc|name|اسم|بيان)/, Math.min(1, list.length - 1)));
        fill(document.getElementById('mcUnit'), list, pickCol(rows, masterHi, /(وحدة|unit|uom|وحده)/, list.length > 2 ? 2 : 0));
        fill(document.getElementById('mcPrice'), list, pickCol(rows, masterHi, /(سعر|price|cost|تكلفة|قيمة)/, Math.min(3, list.length - 1)));
      });
    };
    document.getElementById('fInv').onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      readFile(f, function (rows, name, err) {
        if (err || !rows || !rows.length) { document.getElementById('mtOut').innerHTML = '<div class="alert bad">' + esc(T('مقدرتش أقرا ملف الفاتورة.', 'I could not read the invoice file.')) + '</div>'; return; }
        inv = rows; invHi = headerRow(rows); invName = name;
        document.getElementById('invName').textContent = name;
        var list = cols(rows, invHi);
        document.getElementById('invMap').hidden = false;
        fill(document.getElementById('icCode'), list, pickCol(rows, invHi, /(كود|code|sku|item no|رمز)/, 0));
        fill(document.getElementById('icDesc'), list, pickCol(rows, invHi, /(وصف|desc|name|اسم|بيان)/, Math.min(1, list.length - 1)));
        fill(document.getElementById('icQty'), list, pickCol(rows, invHi, /(كمية|qty|quantity|عدد)/, Math.min(2, list.length - 1)));
        fill(document.getElementById('icPrice'), list, pickCol(rows, invHi, /(سعر|price|cost|قيمة)/, Math.min(3, list.length - 1)));
      });
    };
    document.getElementById('mtGo').onclick = function () {
      if (!master || !inv) {
        document.getElementById('mtOut').innerHTML = '<div class="alert bad">' + esc(T('ارفع ملف الدليل وملف الفاتورة الأول.', 'Upload the catalogue and the invoice file first.')) + '</div>';
        return;
      }
      match();
    };
    document.getElementById('mtTpl').onclick = function () {
      var csv = 'code,description,unit,price\nSKU-1001,Item A,piece,12.5\nSKU-1002,Item B,box,40\nSKU-1003,Item C,kg,7.25';
      var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'item-master-template.csv';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
    };
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('#langSw button') : null;
      if (!b) return;
      setTimeout(function () { if (master && inv && document.getElementById('mtOut').innerHTML) match(); }, 60);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.__mqMaster = { compute: compute, overlap: overlap, codeKey: codeKey, normCode: normCode };
})();
