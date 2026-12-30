/* مدقق — المخزون والأصناف وحركة المخزون.
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:inventory:v1';

  var TXT = {
    ar: {
      title: 'المخزون والأصناف', chip: 'في متصفحك فقط',
      intro: 'سجّل كل صنف مرة واحدة، وبعدها كل حركة داخلة أو خارجة. الرصيد يُحسب من الحركة نفسها، غير من رقم بتكتبه بإيدك.',
      itemHead: 'صنف جديد',
      code: 'الكود', name: 'الاسم', unit: 'الوحدة', openQty: 'رصيد افتتاحي', cost: 'سعر التكلفة', price: 'سعر البيع',
      addItem: 'أضف الصنف', itemSaved: 'تم تسجيل الصنف.', itemNeed: 'الكود والاسم مطلوبين.', itemDup: 'الكود هذا موجود قبل كذلك.',
      moveHead: 'حركة مخزون',
      date: 'التاريخ', kind: 'الاتجاه', qty: 'الكمية', reason: 'السبب', note: 'ملاحظة', item: 'الصنف',
      inK: 'داخل', outK: 'خارج',
      rPurchase: 'شراء', rSale: 'بيع', rReturnIn: 'مرتجع من عميل', rReturnOut: 'مرتجع لمورد', rAdjust: 'تسوية جرد',
      addMove: 'أضف الحركة', moveSaved: 'الحركة تم التسجيل.', moveNeed: 'اختار الصنف واكتب كمية أكبر من صفر.',
      noItems: 'لا يوجد أصناف ما زال. ابدأ بصنف من الفورم الأول.',
      emptyMoves: 'لا يوجد حركات على الصنف هذا.',
      csv: 'نزّل CSV', del: 'حذف',
      thItems: ['الكود', 'الصنف', 'الوحدة', 'افتتاحي', 'داخل', 'خارج', 'الرصيد', 'قيمة التكلفة', ''],
      thMoves: ['التاريخ', 'الصنف', 'الاتجاه', 'السبب', 'الكمية', 'ملاحظة', ''],
      totals: function (n, v) { return 'أصناف: ' + n + ' · قيمة المخزون بالتكلفة: ' + v; },
      lowStock: 'تحت الحد — راجع الرصيد',
      neg: 'الرصيد بالسالب — فيه حركة خارج أكتر من المتاح'
    },
    en: {
      title: 'Inventory and items', chip: 'Stays in your browser',
      intro: 'Record each item once, then every movement in or out. The balance is computed from the movements, not from a number you type by hand.',
      itemHead: 'New item',
      code: 'Code', name: 'Name', unit: 'Unit', openQty: 'Opening qty', cost: 'Cost price', price: 'Sale price',
      addItem: 'Add item', itemSaved: 'Item saved.', itemNeed: 'Code and name are required.', itemDup: 'That code already exists.',
      moveHead: 'Stock movement',
      date: 'Date', kind: 'Direction', qty: 'Qty', reason: 'Reason', note: 'Note', item: 'Item',
      inK: 'In', outK: 'Out',
      rPurchase: 'Purchase', rSale: 'Sale', rReturnIn: 'Return from customer', rReturnOut: 'Return to supplier', rAdjust: 'Stock adjustment',
      addMove: 'Add movement', moveSaved: 'Movement saved.', moveNeed: 'Pick an item and enter a quantity above zero.',
      noItems: 'No items yet. Start with an item in the form above.',
      emptyMoves: 'No movements for this item yet.',
      csv: 'Download CSV', del: 'Delete',
      thItems: ['Code', 'Item', 'Unit', 'Opening', 'In', 'Out', 'Balance', 'Cost value', ''],
      thMoves: ['Date', 'Item', 'Direction', 'Reason', 'Qty', 'Note', ''],
      totals: function (n, v) { return 'Items: ' + n + ' · Stock value at cost: ' + v; },
      lowStock: 'Below zero — check the balance',
      neg: 'Negative balance — more went out than was available'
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
      else if (typeof v === 'function') o[k] = (function (fa, fe) { return function () { return tr(fa.apply(null, arguments), (fe || fa).apply(null, arguments)); }; })(v, e[k]);
      else o[k] = v;
    });
    return o;
  }
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return (o && o.items) ? o : { items: [], moves: [] }; } catch (e) { return { items: [], moves: [] }; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function n2(x) { var v = Number(x) || 0; return (Math.round(v * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-u-nu-latn' : 'en-US').replace(/\u061c/g, ''); }
  function today() { var dt = new Date(); return dt.toISOString().slice(0, 10); }

  function balances(st) {
    var map = {};
    st.items.forEach(function (it) {
      map[it.code] = { item: it, open: Number(it.openQty) || 0, inQ: 0, outQ: 0 };
    });
    st.moves.forEach(function (m) {
      var r = map[m.code];
      if (!r) return;
      if (m.kind === 'in') r.inQ += Number(m.qty) || 0; else r.outQ += Number(m.qty) || 0;
    });
    return map;
  }

  function paint() {
    var t = d(), g = function (id) { return document.getElementById(id); };
    var set = function (id, v) { var el = g(id); if (el && v != null) el.textContent = v; };
    set('invTitle', t.title); set('invChip', t.chip); set('invIntro', t.intro);
    set('invItemHead', t.itemHead); set('invMoveHead', t.moveHead);
    set('invLblCode', t.code); set('invLblName', t.name); set('invLblUnit', t.unit);
    set('invLblOpen', t.openQty); set('invLblCost', t.cost); set('invLblPrice', t.price);
    set('invLblDate', t.date); set('invLblKind', t.kind); set('invLblQty', t.qty);
    set('invLblReason', t.reason); set('invLblNote', t.note); set('invLblItem', t.item);
    var b = g('invAddItem'); if (b) b.textContent = t.addItem;
    var b2 = g('invAddMove'); if (b2) b2.textContent = t.addMove;
    var c = g('invCsv'); if (c) c.textContent = t.csv;
    var c2 = g('invCsvMoves'); if (c2) c2.textContent = t.csv;
    var k = g('invKind');
    if (k) { k.options[0].text = t.inK; k.options[1].text = t.outK; }
    var r = g('invReason');
    if (r) {
      var vals = ['purchase', 'sale', 'return_in', 'return_out', 'adjust'];
      var labs = [t.rPurchase, t.rSale, t.rReturnIn, t.rReturnOut, t.rAdjust];
      vals.forEach(function (v, i) { if (r.options[i]) r.options[i].text = labs[i]; });
    }
    fillItems();
    render();
  }

  function render() {
    var t = d(), st = load(), map = balances(st);
    var out = document.getElementById('invOut');
    var msg = document.getElementById('invMsg');
    if (!out) return;

    if (!st.items.length) {
      out.innerHTML = '<div class="muted" style="font-size:12.5px;margin-top:10px">' + esc(t.noItems) + '</div>';
      if (msg) msg.textContent = '';
      var tot = document.getElementById('invTotals'); if (tot) tot.textContent = '';
      return;
    }

    var codes = Object.keys(map);
    var rows = '', totalVal = 0, neg = 0;
    codes.forEach(function (code) {
      var r = map[code], bal = r.open + r.inQ - r.outQ;
      var val = bal * (Number(r.item.cost) || 0);
      totalVal += val;
      if (bal < 0) neg++;
      rows += '<tr><td dir="ltr">' + esc(code) + '</td><td>' + esc(r.item.name) + '</td><td>' + esc(r.item.unit || '') + '</td>' +
        '<td>' + n2(r.open) + '</td><td>' + n2(r.inQ) + '</td><td>' + n2(r.outQ) + '</td>' +
        '<td><b>' + n2(bal) + '</b>' + (bal < 0 ? ' <span class="chip warn">' + esc(t.neg) + '</span>' : '') + '</td>' +
        '<td>' + n2(val) + '</td>' +
        '<td><button class="btn ghost" type="button" data-inv-del-item="' + esc(code) + '">' + esc(t.del) + '</button></td></tr>';
    });
    var mv = st.moves.slice().reverse().slice(0, 50).map(function (m) {
      var it = map[m.code] ? map[m.code].item.name : m.code;
      var dir = m.kind === 'in' ? t.inK : t.outK;
      return '<tr><td dir="ltr">' + esc(m.date || '') + '</td><td>' + esc(it) + '</td><td>' + esc(dir) + '</td>' +
        '<td>' + esc(reasonLabel(t, m.reason)) + '</td><td>' + n2(m.qty) + '</td><td>' + esc(m.note || '') + '</td>' +
        '<td><button class="btn ghost" type="button" data-inv-del-move="' + esc(m.id) + '">' + esc(t.del) + '</button></td></tr>';
    }).join('');

    out.innerHTML =
      '<div style="overflow:auto;margin-top:14px"><table class="mini"><thead><tr>' +
      t.thItems.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<h3 class="sec" style="font-size:14px;margin:18px 0 8px">' + esc(t.moveHead) + '</h3>' +
      (mv ? '<div style="overflow:auto"><table class="mini"><thead><tr>' +
        t.thMoves.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
        '</tr></thead><tbody>' + mv + '</tbody></table></div>'
        : '<div class="muted" style="font-size:12.5px">' + esc(t.emptyMoves) + '</div>');

    var tot = document.getElementById('invTotals');
    if (tot) tot.textContent = t.totals(codes.length, n2(totalVal));
    if (msg) msg.textContent = '';
  }

  function reasonLabel(t, key) {
    var m = { purchase: t.rPurchase, sale: t.rSale, return_in: t.rReturnIn, return_out: t.rReturnOut, adjust: t.rAdjust };
    return m[key] || key || '';
  }

  function addItem() {
    var t = d(), st = load();
    var code = (document.getElementById('invCode').value || '').trim();
    var name = (document.getElementById('invName').value || '').trim();
    var unit = (document.getElementById('invUnit').value || '').trim();
    var openQty = Number(document.getElementById('invOpen').value) || 0;
    var cost = Number(document.getElementById('invCost').value) || 0;
    var price = Number(document.getElementById('invPrice').value) || 0;
    var msg = document.getElementById('invMsg');
    if (!code || !name) { if (msg) msg.textContent = t.itemNeed; return; }
    if (st.items.some(function (i) { return i.code === code; })) { if (msg) msg.textContent = t.itemDup; return; }
    st.items.push({ code: code, name: name, unit: unit, openQty: openQty, cost: cost, price: price, created: new Date().toISOString() });
    save(st);
    ['invCode', 'invName', 'invUnit', 'invOpen', 'invCost', 'invPrice'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
    paint();
    if (msg) msg.textContent = t.itemSaved;
  }

  function addMove() {
    var t = d(), st = load();
    fillItems();
    var sel = document.getElementById('invItem');
    var code = sel.value || (st.items[0] ? st.items[0].code : '');
    var kind = document.getElementById('invKind').value;
    var qty = Number(document.getElementById('invQty').value) || 0;
    var reason = document.getElementById('invReason').value;
    var note = (document.getElementById('invNote').value || '').trim();
    var date = document.getElementById('invDate').value || today();
    var msg = document.getElementById('invMsg');
    if (!code || !(qty > 0)) { if (msg) msg.textContent = t.moveNeed; return; }
    st.moves.push({ id: 'mv' + Date.now() + Math.floor(Math.random() * 1000), code: code, kind: kind, qty: qty, reason: reason, note: note, date: date, created: new Date().toISOString() });
    save(st);
    ['invQty', 'invNote'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
    paint();
    if (msg) msg.textContent = t.moveSaved;
  }

  function fillItems() {
    var st = load(), sel = document.getElementById('invItem');
    if (!sel) return;
    var cur = sel.value;
    sel.innerHTML = st.items.map(function (i) {
      return '<option value="' + esc(i.code) + '">' + esc(i.code + ' — ' + i.name) + '</option>';
    }).join('');
    if (cur && st.items.some(function (i) { return i.code === cur; })) sel.value = cur;
    else if (st.items.length) sel.selectedIndex = 0;
  }

  function csvItems() {
    var t = d(), st = load(), map = balances(st);
    var rows = [t.thItems.slice(0, 8)];
    Object.keys(map).forEach(function (code) {
      var r = map[code], bal = r.open + r.inQ - r.outQ;
      rows.push([code, r.item.name, r.item.unit || '', r.open, r.inQ, r.outQ, bal, (bal * (Number(r.item.cost) || 0))]);
    });
    download(rows, 'inventory-items.csv');
  }
  function csvMoves() {
    var t = d(), st = load(), map = balances(st);
    var rows = [t.thMoves.slice(0, 6)];
    st.moves.forEach(function (m) {
      rows.push([m.date || '', map[m.code] ? map[m.code].item.name : m.code, m.kind === 'in' ? t.inK : t.outK, reasonLabel(t, m.reason), m.qty, m.note || '']);
    });
    download(rows, 'inventory-movements.csv');
  }
  function download(rows, name) {
    var csv = rows.map(function (r) {
      return r.map(function (c) { var s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
    }).join('\n');
    var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function init() {
    var f1 = document.getElementById('invItemForm');
    if (f1) f1.addEventListener('submit', function (e) { e.preventDefault(); addItem(); });
    var f2 = document.getElementById('invMoveForm');
    if (f2) f2.addEventListener('submit', function (e) { e.preventDefault(); addMove(); });
    var c1 = document.getElementById('invCsv'); if (c1) c1.addEventListener('click', csvItems);
    var c2 = document.getElementById('invCsvMoves'); if (c2) c2.addEventListener('click', csvMoves);
    var out = document.getElementById('invOut');
    if (out) out.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var delItem = b.getAttribute('data-inv-del-item');
      var delMove = b.getAttribute('data-inv-del-move');
      var st = load();
      if (delItem) {
        st.items = st.items.filter(function (i) { return i.code !== delItem; });
        st.moves = st.moves.filter(function (m) { return m.code !== delItem; });
        save(st); paint(); fillItems();
      } else if (delMove) {
        st.moves = st.moves.filter(function (m) { return m.id !== delMove; });
        save(st); paint();
      }
    });
    var dateEl = document.getElementById('invDate'); if (dateEl && !dateEl.value) dateEl.value = today();
    fillItems();
    paint();
    var host = document.getElementById('s-inventory');
    if (host && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) paint(); }); }, { threshold: 0.01 }).observe(host);
    }
    var mo = new MutationObserver(function () { if (document.documentElement.lang) { fillItems(); paint(); } });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
