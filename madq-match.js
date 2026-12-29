/* مدقق — مطابقة ثلاثة ملفات: أمر شراء ↔ إيصال استلام ↔ فاتورة المورد.
   كل الحساب في المتصفح، لا يوجد رفع لأي سيرفر. البيانات في localStorage. */
(function () {
  'use strict';
  var KEY = 'madq:match:v1';

  var TXT = {
    ar: {
      title: 'مطابقة: أمر شراء ↔ استلام ↔ فاتورة', chip: 'في متصفحك فقط',
      intro: 'الصق بنود كل ملف في خانته (من Excel مباشرة: كود، كمية، سعر). الأداة تطابق بالكود وتقولك الفرق في الكمية والسعر، والبند التي في مستند وغير في التاني — من غير ما ترفع أي شيء لأي سيرفر.',
      po: 'أمر الشراء (كود · كمية · سعر)', grn: 'إيصال الاستلام (كود · كمية)', inv: 'فاتورة المورد (كود · كمية · سعر)', cur: 'العملة',
      run: 'طابق الملفات', csv: 'نزّل CSV', clear: 'امسح الخانات',
      empty: 'لا يوجد بنود. الصق بنود الملفات فوق واضغط «طابق الملفات».',
      noLines: 'لا يوجد بنود مقروءة في الخانات. كل سطر لازم يبدأ بالكود وبعده الكمية (وسعر لو موجود).',
      th: ['الكود', 'أمر الشراء', 'استلام', 'فاتورة', 'سعر الأمر', 'سعر الفاتورة', 'فرق السعر', 'الحالة'],
      poName: 'اسم أمر الشراء المحفوظ', poList: 'أوامر الشراء المحفوظة', poSave: 'احفظ أمر الشراء هذا', poLoad: 'حمّل المحدد', poDel: 'امسح المحدد',
      poSaved: 'اتحفظ. هتلاقيه في القايمة.', poEmpty: 'اكتب بنود أمر الشراء الأول، أو اختار اسم.', poLoaded: 'اتحمّل في خانة أمر الشراء.', poGone: 'اتمسح.', poNone: 'اختار أمر شراء من القايمة الأول.',
      sum: function (n, ok, bad, gap, cur) { return 'بنود: ' + n + ' · مطابق تمامًا: ' + ok + ' · فيه فرق: ' + bad + ' · إجمالي فرق السعر: ' + gap + ' ' + cur; },
      f: {
        ok: 'مطابق',
        noPO: 'غير في أمر الشراء',
        shortGRN: 'استلام أقل من الأمر',
        overGRN: 'استلام أكبر من الأمر',
        noGRN: 'فاتورة بدون استلام',
        invOverGRN: 'الفاتورة أكبر من الاستلام',
        priceDiff: 'فرق سعر',
        noInv: 'في الأمر وغير في الفاتورة'
      },
      cleared: 'الخانات اتقفلت.', saved: 'الملفات محفوظة في متصفحك.'
    },
    en: {
      title: 'Match: purchase order ↔ goods receipt ↔ invoice', chip: 'Stays in your browser',
      intro: 'Paste each document\u2019s lines into its box (straight from Excel: code, quantity, price). The tool matches on code and reports the quantity and price gaps, plus any line present in one document and missing from another — with nothing sent to a server.',
      po: 'Purchase order (code · qty · price)', grn: 'Goods receipt (code · qty)', inv: 'Supplier invoice (code · qty · price)', cur: 'Currency',
      run: 'Match the documents', csv: 'Download CSV', clear: 'Clear the boxes',
      empty: 'No lines yet. Paste the documents above and press “Match the documents”.',
      noLines: 'No readable lines in the boxes. Each line must start with the code, then the quantity (and a price if there is one).',
      th: ['Code', 'Purchase order', 'Receipt', 'Invoice', 'PO price', 'Invoice price', 'Price gap', 'Status'],
      poName: 'Saved purchase order name', poList: 'Saved purchase orders', poSave: 'Save this purchase order', poLoad: 'Load selected', poDel: 'Delete selected',
      poSaved: 'Saved. It is in the list.', poEmpty: 'Paste the purchase order lines first, or type a name.', poLoaded: 'Loaded into the purchase order box.', poGone: 'Deleted.', poNone: 'Pick a purchase order from the list first.',
      sum: function (n, ok, bad, gap, cur) { return 'Lines: ' + n + ' · exact match: ' + ok + ' · with a gap: ' + bad + ' · total price gap: ' + gap + ' ' + cur; },
      f: {
        ok: 'Match',
        noPO: 'Not on the purchase order',
        shortGRN: 'Received less than ordered',
        overGRN: 'Received more than ordered',
        noGRN: 'Invoice without a receipt',
        invOverGRN: 'Invoice exceeds the receipt',
        priceDiff: 'Price gap',
        noInv: 'Ordered, not invoiced'
      },
      cleared: 'The boxes are cleared.', saved: 'Documents saved in your browser.'
    }
  };

  function lang() { return document.documentElement.lang === 'ar' ? 'ar' : 'en'; }
  function t() { return TXT[lang()] || TXT.ar; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function num(x) { var n = parseFloat(String(x).replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : null; }
  function fmt(n) { if (n == null || !isFinite(n)) return '—'; var r = Math.round(n * 100) / 100; return String(r); }

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }

  function stripBidi(x) { return String(x || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ''); }
  function parseLines(txt) {
    var out = [];
    String(stripBidi(txt)).split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var cells = line.split('\t');
      if (cells.length < 2) cells = line.split(/\s*[,;]\s*/);
      if (cells.length < 2) cells = line.split(/\s{2,}/);
      if (cells.length < 2) cells = line.trim().split(/\s+/);
      var code = String(cells[0] || '').trim();
      if (!code) return;
      var nums = [];
      for (var i = 1; i < cells.length; i++) {
        var v = num(cells[i]);
        if (v != null) nums.push(v);
      }
      if (!nums.length) return;
      out.push({ code: code, qty: nums[0], price: nums.length > 1 ? nums[1] : null });
    });
    return out;
  }

  function index(lines) {
    var m = {};
    lines.forEach(function (l) {
      var k = l.code.toUpperCase();
      if (!m[k]) m[k] = { code: l.code, qty: 0, val: 0, priced: 0 };
      m[k].qty += l.qty;
      if (l.price != null) { m[k].val += l.price * l.qty; m[k].priced += l.qty; }
    });
    Object.keys(m).forEach(function (k) {
      var o = m[k];
      o.price = o.priced > 0 ? o.val / o.priced : null;
    });
    return m;
  }

  function compute(po, grn, inv) {
    var P = index(po), G = index(grn), I = index(inv);
    var codes = {}, rows = [];
    [P, G, I].forEach(function (m) { Object.keys(m).forEach(function (k) { codes[k] = 1; }); });
    Object.keys(codes).sort().forEach(function (k) {
      var p = P[k], g = G[k], i = I[k];
      var r = {
        code: (p || g || i).code,
        poQty: p ? p.qty : 0, grnQty: g ? g.qty : 0, invQty: i ? i.qty : 0,
        poPrice: p ? p.price : null, invPrice: i ? i.price : null,
        flags: [], gap: 0
      };
      if (!p) r.flags.push('noPO');
      if (p && !i) r.flags.push('noInv');
      if (p && g && g.qty < p.qty - 0.0001) r.flags.push('shortGRN');
      if (p && g && g.qty > p.qty + 0.0001) r.flags.push('overGRN');
      if (i && !g) r.flags.push('noGRN');
      if (i && g && i.qty > g.qty + 0.0001) r.flags.push('invOverGRN');
      if (p && i && p.price != null && i.price != null && Math.abs(i.price - p.price) > 0.005) {
        r.flags.push('priceDiff');
        r.gap = (i.price - p.price) * i.qty;
      }
      rows.push(r);
    });
    return rows;
  }

  function bad(r) { return r.flags.some(function (f) { return f === 'noPO' || f === 'noGRN' || f === 'invOverGRN' || f === 'priceDiff'; }); }
  function warn(r) { return !bad(r) && r.flags.some(function (f) { return f === 'shortGRN' || f === 'overGRN' || f === 'noInv'; }); }

  function render() {
    var T = t();
    var box = $('matOut');
    if (!box) return;
    var po = parseLines($('matPO').value), grn = parseLines($('matGRN').value), inv = parseLines($('matINV').value);
    if (!po.length && !grn.length && !inv.length) { box.innerHTML = '<p class="muted" style="font-size:12.5px">' + esc(T.empty) + '</p>'; return; }
    var rows = compute(po, grn, inv);
    if (!rows.length) { box.innerHTML = '<p class="muted" style="font-size:12.5px">' + esc(T.noLines) + '</p>'; return; }
    var cur = ($('matCur').value || 'USD').toUpperCase();
    var okN = 0, badN = 0, gapTotal = 0;
    rows.forEach(function (r) { if (!r.flags.length) okN++; else badN++; gapTotal += r.gap; });
    var h = '<div class="muted" style="font-size:12.5px;margin:10px 0 6px">' + esc(T.sum(rows.length, okN, badN, fmt(gapTotal), cur)) + '</div>';
    h += '<div style="overflow:auto"><table class="tbl"><thead><tr>';
    T.th.forEach(function (x) { h += '<th>' + esc(x) + '</th>'; });
    h += '</tr></thead><tbody>';
    rows.forEach(function (r) {
      var cls = r.flags.length === 0 ? 'ok' : (bad(r) ? 'bad' : 'warn');
      var chips = r.flags.length ? r.flags.map(function (f) { return '<span class="chip ' + (bad(r) && (f === 'noPO' || f === 'noGRN' || f === 'invOverGRN' || f === 'priceDiff') ? 'bad' : 'warn') + '">' + esc(T.f[f] || f) + '</span>'; }).join(' ') : '<span class="chip ok">' + esc(T.f.ok) + '</span>';
      h += '<tr class="row-' + cls + '"><td dir="ltr">' + esc(r.code) + '</td><td>' + fmt(r.poQty) + '</td><td>' + fmt(r.grnQty) + '</td><td>' + fmt(r.invQty) + '</td><td>' + fmt(r.poPrice) + '</td><td>' + fmt(r.invPrice) + '</td><td dir="ltr">' + (r.gap ? fmt(r.gap) : '—') + '</td><td>' + chips + '</td></tr>';
    });
    h += '</tbody></table></div>';
    box.innerHTML = h;
  }

  function csv() {
    var T = t();
    var rows = compute(parseLines($('matPO').value), parseLines($('matGRN').value), parseLines($('matINV').value));
    if (!rows.length) return;
    var head = T.th.slice(0, 7).concat(['flags']);
    var lines = [head.join(',')];
    rows.forEach(function (r) {
      lines.push([r.code, r.poQty, r.grnQty, r.invQty, r.poPrice == null ? '' : r.poPrice, r.invPrice == null ? '' : r.invPrice, r.gap || '', '"' + r.flags.join(' | ') + '"'].join(','));
    });
    var blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'match-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function labels() {
    var T = t();
    var map = { matTitle: T.title, matChip: T.chip, matIntro: T.intro, matLblPO: T.po, matLblGRN: T.grn, matLblINV: T.inv, matLblCur: T.cur, matRun: T.run, matCsv: T.csv, matClear: T.clear, matLblPoName: T.poName, matLblPoList: T.poList, poSave: T.poSave, poLoad: T.poLoad, poDel: T.poDel };
    Object.keys(map).forEach(function (id) { var e = $(id); if (e) e.textContent = map[id]; });
  }


  /* أوامر الشراء المحفوظة — على الجهاز فقط */
  var PKEY = 'madq:po:v1';
  function loadPos() { try { return JSON.parse(localStorage.getItem(PKEY) || '[]') || []; } catch (e) { return []; } }
  function savePos(a) { try { localStorage.setItem(PKEY, JSON.stringify(a)); } catch (e) {} }
  function refreshPos(sel) {
    var l = $('poList'); if (!l) return;
    var arr = loadPos();
    var cur = sel || l.value;
    l.innerHTML = '<option value="">—</option>' + arr.map(function (p, i) {
      return '<option value="' + i + '">' + esc(p.name) + ' · ' + (p.text ? String(p.text).split(/\r?\n/).filter(function (x) { return x.trim(); }).length : 0) + '</option>';
    }).join('');
    if (cur !== '' && arr[+cur]) l.value = cur;
  }

  function init() {
    var st = load();
    ['matPO', 'matGRN', 'matINV'].forEach(function (id) { if ($(id) && st[id]) $(id).value = st[id]; });
    if ($('matCur') && st.matCur) $('matCur').value = st.matCur;
    labels();
    ['matPO', 'matGRN', 'matINV'].forEach(function (id) {
      if (!$(id)) return;
      $(id).addEventListener('input', function () {
        var o = load(); o.matPO = $('matPO').value; o.matGRN = $('matGRN').value; o.matINV = $('matINV').value; o.matCur = $('matCur').value; save(o);
      });
    });
    if ($('matRun')) $('matRun').addEventListener('click', function () { render(); if ($('matMsg')) $('matMsg').textContent = t().saved; });
    if ($('matCsv')) $('matCsv').addEventListener('click', csv);
    if ($('matClear')) $('matClear').addEventListener('click', function () {
      ['matPO', 'matGRN', 'matINV'].forEach(function (id) { if ($(id)) $(id).value = ''; });
      save({ matCur: $('matCur').value });
      render();
      if ($('matMsg')) $('matMsg').textContent = t().cleared;
    });
    if ($('poSave')) $('poSave').addEventListener('click', function () {
      var txt = ($('matPO') && $('matPO').value || '').trim();
      var nm = ($('poName') && $('poName').value || '').trim();
      if (!txt) { if ($('poMsg')) $('poMsg').textContent = t().poEmpty; return; }
      if (!nm) nm = txt.split(/\r?\n/)[0].slice(0, 40).trim() || 'PO';
      var arr = loadPos();
      var at = -1;
      arr.forEach(function (p, i) { if (p.name === nm) at = i; });
      if (at >= 0) arr[at] = { name: nm, text: txt, at: new Date().toISOString() };
      else arr.push({ name: nm, text: txt, at: new Date().toISOString() });
      savePos(arr); refreshPos(); if ($('poMsg')) $('poMsg').textContent = t().poSaved;
    });
    if ($('poLoad')) $('poLoad').addEventListener('click', function () {
      var i = $('poList') ? $('poList').value : '';
      var arr = loadPos();
      if (i === '' || !arr[+i]) { if ($('poMsg')) $('poMsg').textContent = t().poNone; return; }
      if ($('matPO')) $('matPO').value = arr[+i].text;
      if ($('poName')) $('poName').value = arr[+i].name;
      var o = load(); o.matPO = arr[+i].text; save(o);
      render(); if ($('poMsg')) $('poMsg').textContent = t().poLoaded;
    });
    if ($('poDel')) $('poDel').addEventListener('click', function () {
      var i = $('poList') ? $('poList').value : '';
      var arr = loadPos();
      if (i === '' || !arr[+i]) { if ($('poMsg')) $('poMsg').textContent = t().poNone; return; }
      arr.splice(+i, 1); savePos(arr); refreshPos(''); if ($('poMsg')) $('poMsg').textContent = t().poGone;
    });
    refreshPos('');
    render();
    if (window.MutationObserver) new MutationObserver(function () { labels(); render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
