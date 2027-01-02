/* مدقق — ورق الكاشير: إيصال من المتصفح، والبيع بيتسجل في المخزون.
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:cashier:v1';
  var INV = 'madq:inventory:v1';

  var TXT = {
    ar: {
      title: 'ورق الكاشير', chip: 'في متصفحك فقط',
      intro: 'جهّز الإيصال من أصناف المخزون، واطبعه من المتصفح، ويُسجَّل البيع ويُخصم من المخزون.',
      lineHead: 'أضف صنف للإيصال',
      item: 'الصنف', qty: 'الكمية', price: 'السعر', addLine: 'أضف للسلة',
      customer: 'اسم العميل (اختياري)', cur: 'العملة', discount: 'خصم %', tax: 'ضريبة %',
      linesHead: 'الإيصال', empty: 'السلة فاضية. أضف صنف من فوق.',
      th: ['الصنف', 'الكمية', 'السعر', 'الإجمالي', ''],
      subtotal: 'المجموع', disc: 'الخصم', taxAmt: 'الضريبة', total: 'الإجمالي',
      print: 'اطبع الإيصال', save: 'احفظ البيع', clear: 'امسح السلة',
      saved: 'تم تسجيل البيع وخصمه من المخزون.', savedNoStock: 'تم تسجيل البيع (لا يوجد صنف مرتبط بالمخزون).',
      need: 'السلة فاضية — ضيف صنف الأول.',
      histHead: 'آخر الإيصالات', histEmpty: 'لا يوجد إيصالات محفوظة ما زال.',
      thHist: ['#', 'التاريخ', 'العميل', 'الإجمالي', ''],
      csv: 'نزّل CSV', del: 'حذف', receipt: 'إيصال', thanks: 'شكرًا لتعاملكم معنا',
      noPrint: 'المتصفح منع نافذة الطباعة. استخدم Ctrl+P.',
      free: 'حر', qtyNeed: 'اختر صنفًا وكمية أكبر من صفر.'
    },
    en: {
      title: 'Cashier receipt', chip: 'Stays in your browser',
      intro: 'Build the receipt from your inventory items, print it from the browser, and the sale is recorded and taken out of stock.',
      lineHead: 'Add an item to the receipt',
      item: 'Item', qty: 'Qty', price: 'Price', addLine: 'Add to cart',
      customer: 'Customer name (optional)', cur: 'Currency', discount: 'Discount %', tax: 'Tax %',
      linesHead: 'Receipt', empty: 'The cart is empty. Add an item above.',
      th: ['Item', 'Qty', 'Price', 'Total', ''],
      subtotal: 'Subtotal', disc: 'Discount', taxAmt: 'Tax', total: 'Total',
      print: 'Print receipt', save: 'Save the sale', clear: 'Clear cart',
      saved: 'Sale recorded and taken out of stock.', savedNoStock: 'Sale recorded (no linked inventory item).',
      need: 'The cart is empty — add an item first.',
      histHead: 'Recent receipts', histEmpty: 'No saved receipts yet.',
      thHist: ['#', 'Date', 'Customer', 'Total', ''],
      csv: 'Download CSV', del: 'Delete', receipt: 'Receipt', thanks: 'Thank you',
      noPrint: 'The browser blocked the print window. Use Ctrl+P.',
      free: 'Free line', qtyNeed: 'Pick an item and a quantity above zero.'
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
      else o[k] = v;
    });
    return o;
  }
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return (o && o.receipts) ? o : { receipts: [], cart: [], seq: 0 }; } catch (e) { return { receipts: [], cart: [], seq: 0 }; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function invLoad() { try { var o = JSON.parse(localStorage.getItem(INV) || 'null'); return (o && o.items) ? o : null; } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function n2(x) { var v = Number(x) || 0; return (Math.round(v * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-u-nu-latn' : 'en-US').replace(/\u061c/g, ''); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function nowTime() { var dt = new Date(); return ('0' + dt.getHours()).slice(-2) + ':' + ('0' + dt.getMinutes()).slice(-2); }

  function totals(st) {
    var t = d();
    var sub = st.cart.reduce(function (s, l) { return s + (Number(l.qty) || 0) * (Number(l.price) || 0); }, 0);
    var discP = Number(document.getElementById('cshDisc').value) || 0;
    var taxP = Number(document.getElementById('cshTax').value) || 0;
    var disc = sub * discP / 100;
    var afterDisc = sub - disc;
    var taxAmt = afterDisc * taxP / 100;
    return { sub: sub, disc: disc, taxAmt: taxAmt, total: afterDisc + taxAmt, discP: discP, taxP: taxP };
  }

  function paint() {
    var t = d(), g = function (id) { return document.getElementById(id); };
    var set = function (id, v) { var el = g(id); if (el && v != null) el.textContent = v; };
    set('cshTitle', t.title); set('cshChip', t.chip); set('cshIntro', t.intro); set('cshLineHead', t.lineHead);
    set('cshLblItem', t.item); set('cshLblQty', t.qty); set('cshLblPrice', t.price);
    set('cshLblCustomer', t.customer); set('cshLblCur', t.cur); set('cshLblDisc', t.discount); set('cshLblTax', t.tax);
    set('cshLinesHead', t.linesHead); set('cshHistHead', t.histHead);
    set('cshLblSub', t.subtotal); set('cshLblDiscAmt', t.disc); set('cshLblTaxAmt', t.taxAmt); set('cshLblTotal', t.total);
    var b1 = g('cshAddLine'); if (b1) b1.textContent = t.addLine;
    var b2 = g('cshPrint'); if (b2) b2.textContent = t.print;
    var b3 = g('cshSave'); if (b3) b3.textContent = t.save;
    var b4 = g('cshClear'); if (b4) b4.textContent = t.clear;
    var b5 = g('cshCsv'); if (b5) b5.textContent = t.csv;
    fillItems();
    render();
  }

  function fillItems() {
    var inv = invLoad(), sel = document.getElementById('cshItem');
    if (!sel) return;
    var cur = sel.value;
    var opts = [];
    if (inv && inv.items.length) {
      inv.items.forEach(function (i) { opts.push('<option value="' + esc(i.code) + '">' + esc(i.code + ' — ' + i.name) + '</option>'); });
    } else {
      opts.push('<option value="">' + esc(d().free) + '</option>');
    }
    sel.innerHTML = opts.join('');
    if (cur) sel.value = cur;
  }

  function priceOf(code) {
    var inv = invLoad();
    if (!inv || !code) return 0;
    var it = inv.items.filter(function (i) { return i.code === code; })[0];
    return it ? (Number(it.price) || 0) : 0;
  }
  function nameOf(code) {
    var inv = invLoad();
    if (!inv || !code) return d().free;
    var it = inv.items.filter(function (i) { return i.code === code; })[0];
    return it ? it.name : code;
  }

  function render() {
    var t = d(), st = load(), tt = totals(st);
    var out = document.getElementById('cshOut');
    if (!out) return;
    if (!st.cart.length) {
      out.innerHTML = '<div class="muted" style="font-size:12.5px;margin-top:8px">' + esc(t.empty) + '</div>';
    } else {
      var rows = st.cart.map(function (l, i) {
        return '<tr><td>' + esc((l.code ? l.code + ' — ' : '') + l.name) + '</td><td>' + n2(l.qty) + '</td>' +
          '<td>' + n2(l.price) + '</td><td><b>' + n2((Number(l.qty) || 0) * (Number(l.price) || 0)) + '</b></td>' +
          '<td><button class="btn ghost" type="button" data-csh-del-line="' + i + '">' + esc(t.del) + '</button></td></tr>';
      }).join('');
      out.innerHTML = '<div style="overflow:auto;margin-top:10px"><table class="mini"><thead><tr>' +
        t.th.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>';
    }
    var row = document.getElementById('cshTotalsRow');
    if (row) row.style.display = st.cart.length ? '' : 'none';
    var set = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
    set('cshSubVal', n2(tt.sub));
    set('cshDiscVal', n2(tt.disc));
    set('cshTaxVal', n2(tt.taxAmt));
    set('cshTotalVal', n2(tt.total));

    var hist = document.getElementById('cshHist');
    if (hist) {
      if (!st.receipts.length) {
        hist.innerHTML = '<div class="muted" style="font-size:12.5px">' + esc(t.histEmpty) + '</div>';
      } else {
        var hr = st.receipts.slice().reverse().slice(0, 30).map(function (r) {
          return '<tr><td dir="ltr">' + esc(r.no) + '</td><td dir="ltr">' + esc(r.date) + ' ' + esc(r.time) + '</td>' +
            '<td>' + esc(r.customer || '') + '</td><td><b>' + n2(r.total) + ' ' + esc(r.cur || '') + '</b></td>' +
            '<td><button class="btn ghost" type="button" data-csh-del-rec="' + esc(r.no) + '">' + esc(t.del) + '</button></td></tr>';
        }).join('');
        hist.innerHTML = '<div style="overflow:auto"><table class="mini"><thead><tr>' +
          t.thHist.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
          '</tr></thead><tbody>' + hr + '</tbody></table></div>';
      }
    }
  }

  function addLine() {
    var t = d(), st = load();
    var code = document.getElementById('cshItem').value;
    var qty = Number(document.getElementById('cshQty').value) || 0;
    var price = document.getElementById('cshPrice').value;
    var msg = document.getElementById('cshMsg');
    if (!(qty > 0)) { if (msg) msg.textContent = t.qtyNeed; return; }
    st.cart.push({
      code: code || '',
      name: nameOf(code),
      qty: qty,
      price: (price === '' ? priceOf(code) : Number(price) || 0)
    });
    save(st);
    ['cshQty', 'cshPrice'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
    paint();
    if (msg) msg.textContent = '';
  }

  function receiptHtml(st, tt) {
    var t = d();
    var rows = st.cart.map(function (l) {
      return '<tr><td>' + esc((l.code ? l.code + ' — ' : '') + l.name) + '</td><td>' + n2(l.qty) + '</td><td>' +
        n2((Number(l.qty) || 0) * (Number(l.price) || 0)) + '</td></tr>';
    }).join('');
    var cur = (document.getElementById('cshCur').value || 'USD').toUpperCase();
    var cust = (document.getElementById('cshCustomer').value || '').trim();
    return '<!doctype html><html lang="' + lang() + '" dir="' + (lang() === 'ar' ? 'rtl' : 'ltr') + '"><head><meta charset="utf-8"><title>' + esc(t.receipt) + '</title>' +
      '<style>body{font:13px/1.5 system-ui,sans-serif;margin:0;padding:14px;max-width:320px}h1{font-size:16px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:8px 0}th,td{padding:3px 2px;border-bottom:1px dashed #ccc;text-align:start}th{font-size:11px;color:#555}.tot{display:flex;justify-content:space-between;margin:2px 0}.grand{font-weight:700;font-size:15px;border-top:1px solid #000;padding-top:6px;margin-top:6px}.foot{text-align:center;font-size:11px;color:#555;margin-top:10px}</style></head><body>' +
      '<h1>' + esc(t.receipt) + '</h1>' +
      '<div>' + esc(today()) + ' ' + esc(nowTime()) + (cust ? ' · ' + esc(cust) : '') + '</div>' +
      '<table><thead><tr><th>' + esc(t.item) + '</th><th>' + esc(t.qty) + '</th><th>' + esc(t.total) + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="tot"><span>' + esc(t.subtotal) + '</span><span>' + n2(tt.sub) + ' ' + esc(cur) + '</span></div>' +
      (tt.discP ? '<div class="tot"><span>' + esc(t.disc) + ' (' + n2(tt.discP) + '%)</span><span>-' + n2(tt.disc) + ' ' + esc(cur) + '</span></div>' : '') +
      (tt.taxP ? '<div class="tot"><span>' + esc(t.taxAmt) + ' (' + n2(tt.taxP) + '%)</span><span>' + n2(tt.taxAmt) + ' ' + esc(cur) + '</span></div>' : '') +
      '<div class="tot grand"><span>' + esc(t.total) + '</span><span>' + n2(tt.total) + ' ' + esc(cur) + '</span></div>' +
      '<div class="foot">' + esc(t.thanks) + '</div></body></html>';
  }

  function printReceipt() {
    var t = d(), st = load();
    if (!st.cart.length) { var m = document.getElementById('cshMsg'); if (m) m.textContent = t.need; return; }
    var w = window.open('', '_blank');
    if (!w) { var m2 = document.getElementById('cshMsg'); if (m2) m2.textContent = t.noPrint; return; }
    w.document.write(receiptHtml(st, totals(st)));
    w.document.close();
    w.focus();
    setTimeout(function () { try { w.print(); } catch (e) {} }, 250);
  }

  function pushStock(st) {
    var inv = invLoad();
    if (!inv) return false;
    var any = false;
    st.cart.forEach(function (l) {
      if (!l.code) return;
      var hit = inv.items.some(function (i) { return i.code === l.code; });
      if (!hit) return;
      inv.moves = inv.moves || [];
      inv.moves.push({
        id: 'mv' + Date.now() + Math.floor(Math.random() * 10000),
        code: l.code, kind: 'out', qty: Number(l.qty) || 0, reason: 'sale',
        note: 'receipt', date: today(), created: new Date().toISOString()
      });
      any = true;
    });
    if (any) { try { localStorage.setItem(INV, JSON.stringify(inv)); } catch (e) { return false; } }
    return any;
  }

  function saveSale() {
    var t = d(), st = load();
    var msg = document.getElementById('cshMsg');
    if (!st.cart.length) { if (msg) msg.textContent = t.need; return; }
    var tt = totals(st);
    st.seq = (st.seq || 0) + 1;
    var rec = {
      no: String(1000 + st.seq),
      date: today(), time: nowTime(),
      customer: (document.getElementById('cshCustomer').value || '').trim(),
      cur: (document.getElementById('cshCur').value || 'USD').toUpperCase(),
      lines: st.cart.slice(),
      sub: tt.sub, disc: tt.disc, taxAmt: tt.taxAmt, total: tt.total
    };
    st.receipts.push(rec);
    st.cart = [];
    save(st);
    var stock = pushStock({ cart: rec.lines });
    paint();
    if (msg) msg.textContent = stock ? t.saved : t.savedNoStock;
  }

  function csv() {
    var t = d(), st = load();
    var rows = [t.thHist.slice(0, 4).concat([t.subtotal, t.disc, t.taxAmt])];
    st.receipts.forEach(function (r) { rows.push([r.no, r.date + ' ' + r.time, r.customer || '', r.total, r.cur || '', r.sub, r.disc, r.taxAmt]); });
    var txt = rows.map(function (r) { return r.map(function (c) { var s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(','); }).join('\n');
    var blob = new Blob(['\ufeff' + txt], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'receipts.csv'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function init() {
    var f = document.getElementById('cshLineForm');
    if (f) f.addEventListener('submit', function (e) { e.preventDefault(); addLine(); });
    var p = document.getElementById('cshPrint'); if (p) p.addEventListener('click', printReceipt);
    var s = document.getElementById('cshSave'); if (s) s.addEventListener('click', saveSale);
    var c = document.getElementById('cshClear'); if (c) c.addEventListener('click', function () { var st = load(); st.cart = []; save(st); paint(); });
    var x = document.getElementById('cshCsv'); if (x) x.addEventListener('click', csv);
    ['cshDisc', 'cshTax'].forEach(function (id) { var el = document.getElementById(id); if (el) el.addEventListener('input', function () { render(); }); });
    var sel = document.getElementById('cshItem');
    if (sel) sel.addEventListener('change', function () { var pr = document.getElementById('cshPrice'); if (pr) pr.value = priceOf(sel.value) || ''; });
    var out = document.getElementById('cshOut');
    if (out) out.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var li = b.getAttribute('data-csh-del-line');
      if (li == null) return;
      var st = load(); st.cart.splice(Number(li), 1); save(st); paint();
    });
    var hist = document.getElementById('cshHist');
    if (hist) hist.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var no = b.getAttribute('data-csh-del-rec');
      if (!no) return;
      var st = load(); st.receipts = st.receipts.filter(function (r) { return r.no !== no; }); save(st); paint();
    });
    paint();
    var host = document.getElementById('s-cashier');
    if (host && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) paint(); }); }, { threshold: 0.01 }).observe(host);
    }
    var mo = new MutationObserver(function () { if (document.documentElement.lang) paint(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
