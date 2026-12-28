/* مدقق — المرتجعات: مرتجع من عميل (بيدخل المخزون) ومرتجع لمورد (بيخرج من المخزون).
   كل البيانات في متصفح المستخدم (localStorage). مفيش سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:returns:v1';
  var INV = 'madq:inventory:v1';

  var TXT = {
    ar: {
      title: 'مرتجعات البيع والشراء', chip: 'في متصفحك بس',
      intro: 'مرتجع من عميل بيرجّع الكمية للمخزون، ومرتجع لمورد بيطلّعها منه. لو كتبت كود صنف موجود في المخزون، الحركة بتتسجل فيه تلقائي.',
      formHead: 'مرتجع جديد',
      date: 'التاريخ', kind: 'النوع', party: 'الطرف', itemCode: 'كود الصنف (اختياري)', desc: 'وصف الصنف',
      qty: 'الكمية', price: 'سعر الوحدة', cur: 'العملة', reason: 'السبب', note: 'ملاحظة',
      saleReturn: 'مرتجع من عميل', purchaseReturn: 'مرتجع لمورد',
      r1: 'عيب في الصنف', r2: 'طلب غلط', r3: 'تأخير', r4: 'اتفاق', r5: 'تاني',
      add: 'أضف المرتجع', saved: 'المرتجع اتسجل.', savedStock: 'المرتجع اتسجل، والمخزون اتحدّث.',
      need: 'اكتب وصف الصنف، والكمية أكبر من صفر.',
      empty: 'مفيش مرتجعات لسه. ابدأ من الفورم فوق.',
      csv: 'نزّل CSV', del: 'حذف',
      th: ['التاريخ', 'النوع', 'الطرف', 'الصنف', 'الكمية', 'سعر الوحدة', 'القيمة', 'السبب', ''],
      totals: function (s, p, n) { return 'مرتجعات بيع: ' + s + ' · مرتجعات شراء: ' + p + ' · الصافي: ' + n; },
      stockNote: 'حركة المخزون: '
    },
    en: {
      title: 'Sales and purchase returns', chip: 'Stays in your browser',
      intro: 'A return from a customer puts the quantity back into stock, and a return to a supplier takes it out. If you type an item code that exists in inventory, the movement is recorded there automatically.',
      formHead: 'New return',
      date: 'Date', kind: 'Type', party: 'Party', itemCode: 'Item code (optional)', desc: 'Item description',
      qty: 'Qty', price: 'Unit price', cur: 'Currency', reason: 'Reason', note: 'Note',
      saleReturn: 'Return from customer', purchaseReturn: 'Return to supplier',
      r1: 'Faulty item', r2: 'Wrong order', r3: 'Late delivery', r4: 'Agreed', r5: 'Other',
      add: 'Add return', saved: 'Return saved.', savedStock: 'Return saved, and stock was updated.',
      need: 'Enter the item description and a quantity above zero.',
      empty: 'No returns yet. Start with the form above.',
      csv: 'Download CSV', del: 'Delete',
      th: ['Date', 'Type', 'Party', 'Item', 'Qty', 'Unit price', 'Value', 'Reason', ''],
      totals: function (s, p, n) { return 'Sales returns: ' + s + ' · Purchase returns: ' + p + ' · Net: ' + n; },
      stockNote: 'Stock movement: '
    }
  };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function d() {
    var a = TXT.ar, e = TXT.en || TXT.ar, L = lang();
    if (L === 'ar') return a;
    var tr = function (x, y) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(x, y == null ? x : y) : (y == null ? x : y); };
    var o = {};
    Object.keys(a).forEach(function (k) {
      var v = a[k], ev = e[k];
      if (typeof v === 'string') o[k] = tr(v, ev);
      else if (Object.prototype.toString.call(v) === '[object Array]') o[k] = v.map(function (x, i) { return typeof x === 'string' ? tr(x, ev && ev[i]) : x; });
      else if (typeof v === 'function') o[k] = (function (fa, fe) { return function () { return tr(fa.apply(null, arguments), (fe || fa).apply(null, arguments)); }; })(a[k], e[k]);
      else o[k] = v;
    });
    return o;
  }
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return (o && o.rows) ? o : { rows: [] }; } catch (e) { return { rows: [] }; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function invLoad() { try { var o = JSON.parse(localStorage.getItem(INV) || 'null'); return (o && o.items) ? o : null; } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function n2(x) { var v = Number(x) || 0; return (Math.round(v * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-EG' : 'en-US').replace(/\u061c/g, ''); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function money(v, cur) { return n2(v) + (cur ? ' ' + cur : ''); }

  function pushStock(r) {
    var inv = invLoad();
    if (!inv || !r.itemCode) return false;
    var hit = inv.items.some(function (i) { return i.code === r.itemCode; });
    if (!hit) return false;
    inv.moves = inv.moves || [];
    inv.moves.push({
      id: 'mv' + Date.now() + Math.floor(Math.random() * 1000),
      code: r.itemCode,
      kind: (r.kind === 'sale_return') ? 'in' : 'out',
      qty: Number(r.qty) || 0,
      reason: (r.kind === 'sale_return') ? 'return_in' : 'return_out',
      note: (r.party ? r.party + ' · ' : '') + (r.note || ''),
      date: r.date || today(),
      created: new Date().toISOString()
    });
    try { localStorage.setItem(INV, JSON.stringify(inv)); } catch (e) { return false; }
    return true;
  }

  function paint() {
    var t = d(), g = function (id) { return document.getElementById(id); };
    var set = function (id, v) { var el = g(id); if (el && v != null) el.textContent = v; };
    set('retTitle', t.title); set('retChip', t.chip); set('retIntro', t.intro); set('retFormHead', t.formHead);
    set('retLblDate', t.date); set('retLblKind', t.kind); set('retLblParty', t.party);
    set('retLblItemCode', t.itemCode); set('retLblDesc', t.desc); set('retLblQty', t.qty);
    set('retLblPrice', t.price); set('retLblCur', t.cur); set('retLblReason', t.reason); set('retLblNote', t.note);
    var add = g('retAdd'); if (add) add.textContent = t.add;
    var csv = g('retCsv'); if (csv) csv.textContent = t.csv;
    var kind = g('retKind');
    if (kind) { kind.options[0].text = t.saleReturn; kind.options[1].text = t.purchaseReturn; }
    var reason = g('retReason');
    if (reason) {
      var labs = [t.r1, t.r2, t.r3, t.r4, t.r5];
      labs.forEach(function (x, i) { if (reason.options[i]) reason.options[i].text = x; });
    }
    fillCodes();
    render();
  }

  function fillCodes() {
    var inv = invLoad(), sel = document.getElementById('retItemCode');
    if (!sel) return;
    var cur = sel.value;
    var opts = ['<option value=""></option>'];
    if (inv) {
      inv.items.forEach(function (i) { opts.push('<option value="' + esc(i.code) + '">' + esc(i.code + ' — ' + i.name) + '</option>'); });
    }
    sel.innerHTML = opts.join('');
    if (cur) sel.value = cur;
  }

  function render() {
    var t = d(), st = load();
    var out = document.getElementById('retOut');
    if (!out) return;
    if (!st.rows.length) {
      out.innerHTML = '<div class="muted" style="font-size:12.5px;margin-top:10px">' + esc(t.empty) + '</div>';
      var tot0 = document.getElementById('retTotals'); if (tot0) tot0.textContent = '';
      return;
    }
    var sSum = 0, pSum = 0;
    st.rows.forEach(function (r) {
      var v = (Number(r.qty) || 0) * (Number(r.price) || 0);
      if (r.kind === 'sale_return') sSum += v; else pSum += v;
    });
    var rows = st.rows.slice().reverse().slice(0, 60).map(function (r) {
      var v = (Number(r.qty) || 0) * (Number(r.price) || 0);
      return '<tr><td dir="ltr">' + esc(r.date || '') + '</td>' +
        '<td>' + esc(r.kind === 'sale_return' ? t.saleReturn : t.purchaseReturn) + '</td>' +
        '<td>' + esc(r.party || '') + '</td>' +
        '<td>' + esc((r.itemCode ? r.itemCode + ' — ' : '') + (r.desc || '')) + '</td>' +
        '<td>' + n2(r.qty) + '</td><td>' + money(r.price, r.cur) + '</td><td><b>' + money(v, r.cur) + '</b></td>' +
        '<td>' + esc(reasonLabel(t, r.reason)) + '</td>' +
        '<td><button class="btn ghost" type="button" data-ret-del="' + esc(r.id) + '">' + esc(t.del) + '</button></td></tr>';
    }).join('');
    out.innerHTML = '<div style="overflow:auto;margin-top:14px"><table class="mini"><thead><tr>' +
      t.th.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>';
    var tot = document.getElementById('retTotals');
    if (tot) tot.textContent = t.totals(n2(sSum), n2(pSum), n2(sSum - pSum));
  }

  function reasonLabel(t, k) {
    var m = { faulty: t.r1, wrong: t.r2, late: t.r3, agreed: t.r4, other: t.r5 };
    return m[k] || k || '';
  }

  function add() {
    var t = d(), st = load();
    var desc = (document.getElementById('retDesc').value || '').trim();
    var qty = Number(document.getElementById('retQty').value) || 0;
    var msg = document.getElementById('retMsg');
    if (!desc || !(qty > 0)) { if (msg) msg.textContent = t.need; return; }
    var row = {
      id: 'r' + Date.now() + Math.floor(Math.random() * 1000),
      date: document.getElementById('retDate').value || today(),
      kind: document.getElementById('retKind').value,
      party: (document.getElementById('retParty').value || '').trim(),
      itemCode: (document.getElementById('retItemCode').value || '').trim(),
      desc: desc,
      qty: qty,
      price: Number(document.getElementById('retPrice').value) || 0,
      cur: (document.getElementById('retCur').value || '').trim().toUpperCase(),
      reason: document.getElementById('retReason').value,
      note: (document.getElementById('retNote').value || '').trim()
    };
    st.rows.push(row);
    save(st);
    var stock = pushStock(row);
    ['retDesc', 'retQty', 'retPrice', 'retNote'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
    paint();
    if (msg) msg.textContent = stock ? t.savedStock : t.saved;
  }

  function csv() {
    var t = d(), st = load();
    var rows = [t.th.slice(0, 8)];
    st.rows.forEach(function (r) {
      rows.push([r.date || '', r.kind === 'sale_return' ? t.saleReturn : t.purchaseReturn, r.party || '', (r.itemCode ? r.itemCode + ' ' : '') + (r.desc || ''), r.qty, r.price, (Number(r.qty) || 0) * (Number(r.price) || 0), r.cur || '', reasonLabel(t, r.reason), r.note || '']);
    });
    var txt = rows.map(function (r) {
      return r.map(function (c) { var s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
    }).join('\n');
    var blob = new Blob(['\ufeff' + txt], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'returns.csv'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function init() {
    var f = document.getElementById('retForm');
    if (f) f.addEventListener('submit', function (e) { e.preventDefault(); add(); });
    var c = document.getElementById('retCsv'); if (c) c.addEventListener('click', csv);
    var out = document.getElementById('retOut');
    if (out) out.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var id = b.getAttribute('data-ret-del');
      if (!id) return;
      var st = load();
      st.rows = st.rows.filter(function (r) { return r.id !== id; });
      save(st); paint();
    });
    var dt = document.getElementById('retDate'); if (dt && !dt.value) dt.value = today();
    paint();
    var host = document.getElementById('s-returns');
    if (host && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) paint(); }); }, { threshold: 0.01 }).observe(host);
    }
    var mo = new MutationObserver(function () { if (document.documentElement.lang) paint(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
