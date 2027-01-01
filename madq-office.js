/* مدقّق — حلقة المكتب: تقرير العميل + معايير المكتب + سجل التقارير.
   كل شيء في المتصفح: لا حساب، ولا رفع، ولا خادم. الملفات لا تغادر الجهاز. */
(function () {
  'use strict';
  var OC_VER = "31";
  if (window.__mqOfficeStarted === OC_VER) return;
  window.__mqOfficeStarted = OC_VER;
  /* نسخة أقدم كانت محمّلة: نشيل واجهتها القديمة قبل ما نبني الجديدة */
  try {
    var oldSec = document.getElementById('s-client'); if (oldSec) oldSec.remove();
    var oldStep = document.querySelector('.step[data-go="client"]'); if (oldStep) oldStep.remove();
    var oldB1 = document.getElementById('ocBatchBtn'); if (oldB1) oldB1.remove();
    var oldB2 = document.getElementById('ocRevBtn'); if (oldB2) oldB2.remove();
  } catch (e) {}

  var LS_OFFICE = 'madq:office:v1';
  var LS_REPORTS = 'madq:clientreports:v1';
  var LS_CLIENTS = 'madq:clients:v1';
  var G = null;           /* الدوال من app.js بعد التأكد أنها موجودة */
  var sel = '';           /* العميل المفتوح */
  var LAST_ERR = '';      /* ملفات تعذّرت قراءتها في آخر رفع */
  var UP_FILES = [];      /* أسماء الملفات في آخر رفع */
  var MISSING = [];       /* ملفات في الرفع لم تصبح فاتورة */
  var EXTRAS = [];        /* كشوف حساب ومصروفات مقروءة من الملفات نفسها */
  var UP_OBJ = [];        /* كائنات الملفات في آخر رفع */
  var SAVED = null;       /* نسخة محفوظة مفتوحة من السجل */
  var SEL_BRANCH = null;  /* هوية الفرع المختارة الآن */
  var booted = false;

  /* ---------- نص ---------- */
  /* كتالوج مدقّق الخاص (cat.madq.js) يُقدَّم على الكتالوج المشترك.
     أي مفتاح مش موجود فيه يمرّ للكتالوج المشترك كما كان. */
  function myLang() {
    try {
      var l = String(document.documentElement.getAttribute('lang') || '').slice(0, 2).toLowerCase();
      if (l) return l;
    } catch (e) {}
    try { if (G.lang) return String(G.lang()).slice(0, 2).toLowerCase(); } catch (e) {}
    return 'ar';
  }
  function tr(ar, en) {
    try {
      var l = myLang();
      if (l && l !== 'ar') {
        var c = window.MADQ_CAT && window.MADQ_CAT[l];
        if (c && typeof c[ar] === 'string') return c[ar];
      }
    } catch (e) {}
    try { return G.T(ar, en); } catch (e) { return ar; }
  }
  function h(s) {
    try { return G.esc(s); } catch (e) { return String(s == null ? '' : s); }
  }
  function fm(n, d) {
    try { return G.money(n, d); } catch (e) { return n == null ? '—' : String(n); }
  }

  function cntNote(n){ try { return G.noteCount(n); } catch (e) { return String(n); } }
  function cntInv(n){ try { return G.invCount(n); } catch (e) { return String(n); } }
  function cntRow(n){ try { return G.rowCount(n); } catch (e) { return String(n); } }
  /* صيغة العدد بلا اختراع: ١ · ٢ · ٣–١٠ · ١١+ */
  function plCount(n, one, two, few, many) {
    n = Number(n) || 0;
    if (n === 1) return one;
    if (n === 2) return two;
    return String(n) + ' ' + ((n >= 3 && n <= 10) ? few : many);
  }

  /* نص الإجراء بلغة العميل: فصحى، بلا مصطلحات الفحص */
  var CLIENT_FIX = {
    'كود ناقص': ['أضف كود الصنف في هذا السطر.', 'Add the item code on this line.'],
    'كود مكرر': ['كود الصنف مكرر في الفاتورة. اجمع الكميات في سطر واحد إن كان الصنف واحدًا، وإلا فصحّح الكود.', 'The item code repeats in the invoice. Merge the quantities into one line if it is the same item; otherwise correct the code.'],
    'سطر مكرر': ['السطر مكرر حرفيًا. احذف التكرار إن لم يكن مقصودًا.', 'The line repeats exactly. Remove the duplicate unless it is intended.'],
    'طول الكود غلط': ['اجعل كود الصنف بعدد الخانات المتفق عليه.', 'Make the item code the agreed number of digits.'],
    'رقم التحقق غلط': ['راجع كود الصنف: رقم التحقق الأخير لا يطابق باقي الأرقام.', 'Check the item code: its last check digit does not match the other digits.'],
    'حرف O بدل صفر': ['اكتب كود الصنف أرقامًا فقط.', 'Write the item code in digits only.'],
    'كود فيه حروف': ['احذف الحروف والرموز من كود الصنف.', 'Remove letters and symbols from the item code.'],
    'حروف أو مسافات غير طبيعية': ['احذف المسافات والحروف الخفية من الخانة.', 'Remove spaces and hidden characters from the cell.'],
    'وصف الصنف ناقص': ['اكتب وصف الصنف.', 'Write the item description.'],
    'الوحدة ناقصة': ['اكتب وحدة القياس.', 'Write the unit of measure.'],
    'الكمية ناقصة': ['اكتب الكمية.', 'Write the quantity.'],
    'الكمية صفر أو سالبة': ['صحّح الكمية: لا تكون صفرًا ولا سالبة.', 'Correct the quantity: it must not be zero or negative.'],
    'سعر الوحدة ناقص': ['اكتب سعر الوحدة.', 'Write the unit price.'],
    'سعر سالب': ['صحّح السعر: لا يكون سالبًا.', 'Correct the price: it must not be negative.'],
    'السعر صفر': ['صحّح السعر: الصفر غير مقبول.', 'Correct the price: zero is not accepted.'],
    'إجمالي السطر فاضي': ['اكتب إجمالي السطر.', 'Write the line total.'],
    'إجمالي السطر غلط': ['صحّح إجمالي السطر ليطابق الكمية × السعر − الخصم.', 'Correct the line total so it equals quantity × price − discount.'],
    'فرق بين الكمية × السعر والإجمالي': ['صحّح إجمالي السطر، أو اكتب الخصم في عموده.', 'Correct the line total, or write the discount in its own column.'],
    'ضريبة السطر فاضية': ['اكتب ضريبة السطر.', 'Write the line VAT.'],
    'ضريبة الفاتورة غير مطابقة': ['صحّح ضريبة الفاتورة لتطابق مجموع ضريبة السطور.', 'Correct the invoice VAT so it matches the sum of the line VAT.'],
    'إجمالي الفاتورة غير مطابق': ['صحّح إجمالي الفاتورة ليطابق مجموع السطور.', 'Correct the invoice total so it matches the sum of the lines.'],
    'الإجمالي المستحق غير مطابق': ['صحّح الإجمالي المستحق.', 'Correct the amount due.'],
    'رقم الفاتورة ناقص': ['اكتب رقم الفاتورة.', 'Write the invoice number.'],
    'رقم الفاتورة فيه حروف مخفية': ['احذف الحروف الخفية من رقم الفاتورة.', 'Remove the hidden characters from the invoice number.'],
    'تاريخ الفاتورة ناقص': ['اكتب تاريخ الفاتورة.', 'Write the invoice date.'],
    'اسم العميل ناقص': ['اكتب اسم العميل.', 'Write the customer name.'],
    'اسم العميل فيه حروف مخفية': ['احذف الحروف الخفية من اسم العميل.', 'Remove the hidden characters from the customer name.'],
    'الرقم الضريبي ناقص': ['اكتب الرقم الضريبي للعميل.', 'Write the customer tax number.'],
    'الرقم الضريبي غلط': ['صحّح الرقم الضريبي: أرقام فقط وبعدد الخانات الصحيح.', 'Correct the tax number: digits only, with the right number of digits.'],
    'الرقم الضريبي غير مثل المتوقع': ['صحّح الرقم الضريبي: أرقام فقط وبعدد الخانات الصحيح.', 'Correct the tax number: digits only, with the right number of digits.'],
    'شكل الرقم الضريبي غير مطابق': ['صحّح شكل الرقم الضريبي.', 'Correct the tax number format.'],
    'الرقم الضريبي فيه حروف': ['احذف الحروف من الرقم الضريبي.', 'Remove letters from the tax number.'],
    'لا يوجد عمود سعر وحدة': ['أضف عمود سعر الوحدة إلى الملف.', 'Add a unit price column to the file.'],
    'الملف اتقرا جزئيًا': ['أعد تصدير الملف كاملًا؛ قرأت الأداة جزءًا منه فقط.', 'Export the whole file again; only part of it was read.']
  };
  function clientFix(f) {
    var t = String(f.type || '');
    var m = CLIENT_FIX[t] || (t.indexOf('الضريبة غير') === 0 ? ['صحّح مبلغ الضريبة ليطابق النسبة المتفق عليها.', 'Correct the VAT amount so it matches the agreed rate.'] : null);
    if (!m) return f.fix || '';
    var base = tr(m[0], m[1]);
    var v = /:\s*([0-9A-Za-z][0-9A-Za-z\-]{3,})/.exec(String(f.fix || ''));
    if (v) base += ' ' + tr('القيمة الصحيحة:', 'Correct value:') + ' ' + v[1];
    return base;
  }

  /* ---------- تخزين ---------- */
  function read(key, dflt) {
    try { var v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? dflt : v; }
    catch (e) { return dflt; }
  }
  function write(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; }
  }
  function office() { var o = read(LS_OFFICE, {}); return (o && typeof o === 'object') ? o : {}; }
  /* فروع المكتب: كل سطر «اسم الفرع | المسؤول | العنوان» */
  function branches(o) {
    var b = (o || office()).branches;
    return Array.isArray(b) ? b.filter(function (x) { return x && String(x.name || '').trim(); }) : [];
  }
  function branchById(id) {
    var bs = branches();
    for (var i = 0; i < bs.length; i++) if (bs[i].id === id) return bs[i];
    return null;
  }
  function branchFor(g) {
    var id = SEL_BRANCH;
    if (id == null) {
      var c = g ? (clients()[g.key] || {}) : {};
      id = c.branch || office().lastBranch || '';
    }
    return id ? branchById(id) : null;
  }
  function saveOffice(o) { write(LS_OFFICE, o); }
  var LS_REFS = 'madq:refs:v1';
  function refs() { var r = read(LS_REFS, {}); return (r && typeof r === 'object') ? r : {}; }
  function sigOf(g) {
    var st = groupStats(g);
    var b = branchFor(g);
    return g.key + '|' + todayISO() + '|' + (b ? b.id : '') + '|' + st.checked.map(function (i) { return i.hdr.invoiceNo || i.fileName; }).join(',');
  }
  /* مرجع ثابت لنفس التقرير (نفس العميل ونفس الملفات ونفس اليوم ونفس الفرع).
     يُخصَّص فعليًا وقت الإصدار فقط؛ العرض على الشاشة يعرض الرقم التالي بلا حجز،
     حتى لا تستهلك المراجعةُ أرقامًا لم تُطبع. */
  function refFor(g, allocate) {
    var all = refs(), sig = sigOf(g);
    if (all[sig] && all[sig].ref) return all[sig];
    var day = 'OC-' + todayISO().replace(/-/g, '');
    var seq = 0;
    Object.keys(all).forEach(function (k) { if (String(all[k].ref || '').indexOf(day + '-') === 0) seq++; });
    var next = { ref: day + '-' + String(seq + 1).padStart(2, '0'), copies: 0 };
    if (!allocate) return next;
    all[sig] = next;
    write(LS_REFS, all);
    return all[sig];
  }
  function bumpCopy(g) {
    var all = refs(), sig = sigOf(g);
    if (!all[sig]) refFor(g, true);
    all = refs();
    all[sig] = all[sig] || { ref: '', copies: 0 };
    all[sig].copies = (all[sig].copies || 0) + 1;
    write(LS_REFS, all);
    return all[sig];
  }
  function clients() { var c = read(LS_CLIENTS, {}); return (c && typeof c === 'object') ? c : {}; }
  function reports() { var r = read(LS_REPORTS, []); return Array.isArray(r) ? r : []; }

  function todayISO() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function todayHuman() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  /* ---------- تجميع الفواتير بالعميل ---------- */
  function keyOf(name) {
    var s = String(name == null ? '' : name).trim().toLowerCase();
    s = s.replace(/[\u0623\u0625\u0622]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647');
    s = s.replace(/[\u064B-\u0652\u0640]/g, '').replace(/\s+/g, ' ');
    return s;
  }
  function groups() {
    var S = G.S, map = {}, order = [];
    (S.invoices || []).forEach(function (inv, i) {
      var nm = String(inv.hdr && inv.hdr.customer || '').trim();
      var k = nm ? keyOf(nm) : '__none__';
      if (!map[k]) { map[k] = { key: k, name: nm, idx: [] }; order.push(k); }
      map[k].idx.push(i);
    });
    return order.map(function (k) { return map[k]; });
  }
  function groupOf(k) {
    var gs = groups();
    for (var i = 0; i < gs.length; i++) if (gs[i].key === k) return gs[i];
    return null;
  }
  function curGroup() {
    var gs = groups();
    if (!gs.length) return null;
    var g = groupOf(sel);
    if (g) return g;
    sel = gs[0].key;
    return gs[0];
  }

  /* ---------- حساب رقم الفاتورة في التقرير ---------- */
  function invTotals(inv) {
    var s = inv.sums || {};
    var vat = (s.expVat != null) ? s.expVat : (s.vat != null ? s.vat : null);
    var net = (s.net != null) ? s.net : null;
    var gross = (net != null && vat != null) ? G.round2(net + vat) : (net != null ? net : null);
    var cur = '';
    try { cur = G.curOf(inv) || ''; } catch (e) { cur = ''; }
    return { net: net, vat: vat, gross: gross, cur: cur, dp: (function () { try { return G.dpOf(inv); } catch (e) { return 2; } })() };
  }

  /* ---------- معايير المكتب الافتراضية ---------- */
  function officeProfileBlank(o) {
    o = o || office();
    var p = o.profile || {};
    return !(Number(p.vatRate) > 0) && !Number(p.taxNoLen) && !Number(p.codeLen) && (!p.checkScheme || p.checkScheme === 'none') && !p.currency;
  }
  function applyOfficeProfileTo(inv) {
    var o = office();
    if (officeProfileBlank(o) || !inv) return false;
    var p = inv.profile || {};
    var d = o.profile || {};
    var changed = false;
    if (!(Number(p.vatRate) > 0) && Number(d.vatRate) > 0) { p.vatRate = Number(d.vatRate); changed = true; }
    if (!Number(p.taxNoLen) && Number(d.taxNoLen)) { p.taxNoLen = Number(d.taxNoLen); changed = true; }
    if (!Number(p.codeLen) && Number(d.codeLen)) { p.codeLen = Number(d.codeLen); changed = true; }
    if ((!p.checkScheme || p.checkScheme === 'none') && d.checkScheme && d.checkScheme !== 'none') { p.checkScheme = d.checkScheme; changed = true; }
    if (!p.currency && d.currency) { p.currency = d.currency; changed = true; }
    if (changed) {
      inv.profile = p;
      if (!String(inv.hdr.vatRate || '').trim() && Number(p.vatRate) > 0) inv.hdr.vatRate = p.vatRate;
      try { G.buildLines(inv); } catch (e) {}
    }
    return changed;
  }
  function applyOfficeToOpen() {
    var n = 0;
    (G.S.invoices || []).forEach(function (inv) {
      if (inv.needsMap) return;
      if (applyOfficeProfileTo(inv)) {
        try { if (inv.checked) { G.runChecks(inv); inv.checkedAt = G.nowStr ? G.nowStr() : inv.checkedAt; } } catch (e) {}
        n++;
      }
    });
    return n;
  }

  /* ---------- نص التقرير ---------- */
  function skippedLabels(inv) {
    var p = inv.profile || {}, out = [];
    if (!(Number(p.vatRate) > 0)) out.push(tr('فحص نسبة الضريبة (النسبة غير محددة)', 'the VAT rate check (no rate set)'));
    if (!Number(p.codeLen)) out.push(tr('فحص طول كود الصنف', 'the item code length check'));
    if (!p.checkScheme || p.checkScheme === 'none') out.push(tr('فحص رقم التحقق في الكود', 'the code check digit'));
    if (!Number(p.taxNoLen)) out.push(tr('فحص طول الرقم الضريبي', 'the tax number length check'));
    return out;
  }

  function typeSummary(invs) {
    var map = {}, order = [];
    invs.forEach(function (inv) {
      (inv.findings || []).forEach(function (f) {
        var k = String(f.type || '');
        if (!k) return;
        if (!map[k]) { map[k] = { type: k, n: 0, fix: clientFix(f), bad: 0 }; order.push(k); }
        map[k].n++;
        if (f.sev === 'bad') map[k].bad++;
      });
    });
    return order.map(function (k) { return map[k]; }).sort(function (a, b) { return b.n - a.n; });
  }

  function groupStats(g) {
    var S = G.S, checked = [], unchecked = [], notes = 0, bad = 0, byCur = {}, files = {};
    g.idx.forEach(function (i) {
      var inv = S.invoices[i];
      files[inv.fileName] = 1;
      if (!inv.checked) { unchecked.push(inv); return; }
      checked.push(inv);
      notes += (inv.findings || []).length;
      bad += (inv.findings || []).filter(function (f) { return f.sev === 'bad'; }).length;
      var t = invTotals(inv);
      if (t.gross != null) {
        var c = t.cur || '—';
        byCur[c] = G.round2((byCur[c] || 0) + t.gross);
      }
    });
    return { checked: checked, unchecked: unchecked, notes: notes, bad: bad, byCur: byCur, files: Object.keys(files).length };
  }

  function moneyByCur(byCur) {
    var keys = Object.keys(byCur);
    if (!keys.length) return '—';
    return keys.map(function (c) {
      return (c ? h(c) + ' ' : '') + fm(byCur[c], 2);
    }).join(' · ');
  }


  /* ============================================================
     كشوف الحساب وشيتات المصروفات — تُقرأ في المتصفح من الملف نفسه
     ============================================================ */
  var HEAD_BANK = {
    date: ['تاريخ', 'التاريخ', 'date', 'value date'],
    desc: ['البيان', 'الوصف', 'التفاصيل', 'description', 'details', 'narrative', 'particulars'],
    debit: ['مدين', 'خصم', 'مسحوب', 'debit', 'withdrawal', 'paid out'],
    credit: ['دائن', 'إيداع', 'وارد', 'credit', 'deposit', 'paid in'],
    balance: ['رصيد', 'الرصيد', 'balance'],
    cur: ['العملة', 'عملة', 'currency', 'curr', 'ccy']
  };
  var HEAD_EXP = {
    date: ['تاريخ', 'التاريخ', 'date'],
    desc: ['البيان', 'الوصف', 'البند', 'التفاصيل', 'description', 'item', 'details', 'category'],
    amount: ['المبلغ', 'مبلغ', 'القيمة', 'amount', 'value', 'total'],
    cur: ['العملة', 'عملة', 'currency', 'curr', 'ccy']
  };
  function normCell(v) {
    return String(v == null ? '' : v).toLowerCase().replace(/[\u0623\u0625\u0622]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647').replace(/[\u064B-\u0652\u0640]/g, '').replace(/\s+/g, ' ').trim();
  }
  function findHead(rows, spec) {
    var best = null;
    for (var r = 0; r < Math.min(rows.length, 20); r++) {
      var cells = (rows[r] || []).map(normCell);
      var idx = {}, hits = 0;
      Object.keys(spec).forEach(function (k) {
        for (var i = 0; i < cells.length; i++) {
          if (!cells[i]) continue;
          if (spec[k].some(function (w) { return cells[i] === normCell(w) || cells[i].indexOf(normCell(w)) > -1; })) { if (idx[k] == null) { idx[k] = i; hits++; } break; }
        }
      });
      var need = Object.keys(spec).filter(function (k) { return k !== 'date'; }).length;
      if (hits >= Math.min(need, 2) && (!best || hits > best.hits)) best = { row: r, idx: idx, hits: hits };
    }
    return best;
  }
  function isTotalRow(cells) {
    var t = normCell((cells || []).join(' '));
    return /(^|\s)(الاجمالي|اجمالي|المجموع|مجموع|total)(\s|$)/.test(t);
  }
  function num(v) {
    try { return G.toNum ? G.toNum(v) : Number(String(v).replace(/[^0-9.\-]/g, '')); } catch (e) { return null; }
  }
  function isoDate(v) {
    var s = String(v == null ? '' : v).trim();
    var m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(s);
    if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/.exec(s);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    return '';
  }
  function classify(rows) {
    var bank = findHead(rows, HEAD_BANK);
    if (bank && bank.idx.debit != null && bank.idx.credit != null) return { kind: 'bank', head: bank };
    if (bank && bank.idx.balance != null && bank.idx.desc != null && bank.hits >= 3) return { kind: 'bank', head: bank };
    var exp = findHead(rows, HEAD_EXP);
    if (exp && exp.idx.amount != null && exp.idx.desc != null) return { kind: 'expense', head: exp };
    return null;
  }
  var CUR_RE = /\b(USD|EUR|SAR|EGP|AED|GBP|QAR|KWD|BHD|OMR|JOD|TRY|INR|PKR|IDR|MYR|CNY|RMB|JPY|CHF|CAD|AUD|MAD|DZD|TND|LYD|SDG|IQD|SYP|LBP|YER)\b/i;
  var CUR_SYM = [['ر.س', 'SAR'], ['ج.م', 'EGP'], ['د.إ', 'AED'], ['$', 'USD'], ['€', 'EUR'], ['£', 'GBP'], ['¥', 'JPY']];
  function curOfCells(cells, idx) {
    if (idx != null && cells[idx] != null) {
      var v = String(cells[idx]).trim().toUpperCase();
      if (v && v.length <= 6) return v;
    }
    for (var i = 0; i < cells.length; i++) {
      var t = String(cells[i] == null ? '' : cells[i]);
      var m = CUR_RE.exec(t);
      if (m) return m[1].toUpperCase();
      for (var k = 0; k < CUR_SYM.length; k++) if (t.indexOf(CUR_SYM[k][0]) > -1) return CUR_SYM[k][1];
    }
    return '';
  }
  function addTo(map, cur, n) { if (n == null) return; map[cur || ''] = (map[cur || ''] || 0) + n; }
  function parseBank(rows, head) {
    var out = { count: 0, debitBy: {}, creditBy: {}, openBy: {}, closeBy: {}, curs: [], dates: [], top: [] };
    for (var r = head.row + 1; r < rows.length; r++) {
      var c = rows[r] || [];
      if (!c.length) continue;
      if (isTotalRow(c)) continue;
      var d = head.idx.date != null ? isoDate(c[head.idx.date]) : '';
      var desc = head.idx.desc != null ? String(c[head.idx.desc] == null ? '' : c[head.idx.desc]).trim() : '';
      var dr = head.idx.debit != null ? num(c[head.idx.debit]) : null;
      var cr = head.idx.credit != null ? num(c[head.idx.credit]) : null;
      var bal = head.idx.balance != null ? num(c[head.idx.balance]) : null;
      if (dr == null && cr == null && bal == null) continue;
      var cur = curOfCells(c, head.idx.cur);
      if (cur && out.curs.indexOf(cur) < 0) out.curs.push(cur);
      if (out.count === 0 && bal != null && (dr == null || dr === 0) && (cr == null || cr === 0)) { addTo(out.openBy, cur, bal); if (d) out.dates.push(d); continue; }
      out.count++;
      if (dr) addTo(out.debitBy, cur, dr);
      if (cr) addTo(out.creditBy, cur, cr);
      if (bal != null) { out.closeBy = {}; addTo(out.closeBy, cur, bal); }
      if (d) out.dates.push(d);
      if (desc) out.top.push({ desc: desc, amount: Math.abs((dr || 0) - (cr || 0)) || Math.abs(cr || dr || 0), d: d, cur: cur });
    }
    out.top.sort(function (a, b) { return b.amount - a.amount; });
    out.top = out.top.slice(0, 5);
    out.dates.sort();
    return out;
  }
  function parseExpense(rows, head) {
    var out = { count: 0, totalBy: {}, curs: [], dates: [], top: [] };
    for (var r = head.row + 1; r < rows.length; r++) {
      var c = rows[r] || [];
      if (!c.length || isTotalRow(c)) continue;
      var amt = num(c[head.idx.amount]);
      var desc = String(c[head.idx.desc] == null ? '' : c[head.idx.desc]).trim();
      if (amt == null && !desc) continue;
      if (amt == null) continue;
      var cur = curOfCells(c, head.idx.cur);
      if (cur && out.curs.indexOf(cur) < 0) out.curs.push(cur);
      out.count++; addTo(out.totalBy, cur, amt);
      var d = head.idx.date != null ? isoDate(c[head.idx.date]) : '';
      if (d) out.dates.push(d);
      out.top.push({ desc: desc || '—', amount: amt, d: d, cur: cur });
    }
    out.top.sort(function (a, b) { return b.amount - a.amount; });
    out.top = out.top.slice(0, 5);
    out.dates.sort();
    return out;
  }
  function readExtras() {
    EXTRAS = [];
    var todo = UP_OBJ.filter(function (f) { return MISSING.indexOf(String(f && f.name || '')) > -1; });
    if (!todo.length || typeof G.readWorkbook !== 'function') return Promise.resolve();
    var jobs = todo.map(function (f) {
      return G.readWorkbook(f).then(function (wb) {
        if (!wb || wb.error) return null;
        for (var i = 0; i < (wb.sheets || []).length; i++) {
          var sh = wb.sheets[i];
          var cls = classify(sh.rows || []);
          if (!cls) continue;
          var rec = { file: String(f.name || wb.name || ''), sheet: sh.name || '', kind: cls.kind };
          if (cls.kind === 'bank') { var b = parseBank(sh.rows, cls.head); rec = Object.assign(rec, b); }
          else { var e = parseExpense(sh.rows, cls.head); rec = Object.assign(rec, e); }
          if (rec.count > 0) return rec;
        }
        return null;
      }).catch(function () { return null; });
    });
    return Promise.all(jobs).then(function (res) {
      EXTRAS = res.filter(Boolean);
      if (EXTRAS.length) {
        var named = {};
        EXTRAS.forEach(function (x) { named[x.file] = 1; });
        MISSING = MISSING.filter(function (n) { return !named[n]; });
      }
    }).catch(function () {});
  }
  function money0(n) { return fm(n == null ? 0 : n, 2); }
  function extrasHTML() {
    if (!EXTRAS.length) return '';
    var banks = EXTRAS.filter(function (x) { return x.kind === 'bank'; });
    var exps = EXTRAS.filter(function (x) { return x.kind === 'expense'; });
    var out = '';
    if (banks.length) {
      out += '<h3 class="pt">' + h(tr('كشوف حساب', 'Bank statements')) + '</h3>'
        + '<div class="muted" style="font-size:11.5px;margin:-2px 0 6px">' + h(tr('الكشف ليس فيه اسم عميل، فأُلحق بتقرير العميل المفتوح. لو يخص عميلًا آخر فبدّل العميل من القائمة.', 'A statement carries no client name, so it is attached to the open client report. If it belongs to another client, switch the client from the list.')) + '</div>';
      out += banks.map(function (b) {
        var per = (b.dates && b.dates.length) ? (b.dates[0] + ' → ' + b.dates[b.dates.length - 1]) : '';
        var keys = [];
        [b.debitBy, b.creditBy, b.openBy, b.closeBy].forEach(function (m) { Object.keys(m || {}).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); }); });
        if (!keys.length) keys.push('');
        var rows = keys.map(function (k) {
          return '<tr><td>' + (k ? h(k) : '—') + '</td>'
            + '<td class="num">' + money0(b.debitBy[k] || 0) + '</td><td class="num">' + money0(b.creditBy[k] || 0) + '</td>'
            + '<td class="num">' + (b.openBy[k] == null ? '—' : money0(b.openBy[k])) + '</td>'
            + '<td class="num">' + (b.closeBy[k] == null ? '—' : money0(b.closeBy[k])) + '</td></tr>';
        }).join('');
        var top = (b.top || []).length ? '<div class="muted" style="font-size:11.5px;margin-top:4px">' + h(tr('أكبر الحركات:', 'Largest movements:')) + ' '
          + b.top.map(function (t) { return h(t.desc) + ' (' + money0(t.amount) + (t.cur ? ' ' + h(t.cur) : '') + ')'; }).join(' · ') + '</div>' : '';
        return '<div class="oc-inv"><div class="oc-invh"><b>' + h(tr('كشف حساب', 'Bank statement')) + ' — ' + h(b.file) + '</b>'
          + '<span class="muted">' + h(tr(b.count === 1 ? 'حركة واحدة' : (b.count === 2 ? 'حركتان' : (b.count <= 10 ? b.count + ' حركات' : b.count + ' حركة')), b.count + (b.count === 1 ? ' movement' : ' movements'))) + (per ? ' · ' + h(per) : '') + '</span></div>'
          + (keys.length > 1 ? '<div class="muted" style="font-size:11.5px;margin-bottom:4px">' + h(tr('الملف فيه أكثر من عملة — كل عملة في سطر مستقل، ولا يوجد مجموع بينها.', 'The file holds more than one currency: each currency is on its own row and there is no total across them.')) + '</div>' : '')
          + '<div class="table-wrap"><table class="mini oc-t"><thead><tr>'
          + '<th>' + h(tr('العملة', 'Currency')) + '</th>'
          + '<th>' + h(tr('مدين', 'Debit')) + '</th><th>' + h(tr('دائن', 'Credit')) + '</th>'
          + '<th>' + h(tr('الرصيد الافتتاحي', 'Opening balance')) + '</th><th>' + h(tr('الرصيد الختامي', 'Closing balance')) + '</th>'
          + '</tr></thead><tbody>' + rows + '</tbody></table></div>' + top + '</div>';
      }).join('');
    }
    if (exps.length) {
      out += '<h3 class="pt">' + h(tr('المصروفات', 'Expenses')) + '</h3>';
      out += exps.map(function (e) {
        var per = (e.dates && e.dates.length) ? (e.dates[0] + ' → ' + e.dates[e.dates.length - 1]) : '';
        var top = (e.top || []).map(function (t) {
          return '<tr><td>' + h(t.desc) + '</td><td class="num">' + (t.d ? h(t.d) : '—') + '</td><td class="num">' + money0(t.amount) + (t.cur ? ' ' + h(t.cur) : '') + '</td></tr>';
        }).join('');
        return '<div class="oc-inv"><div class="oc-invh"><b>' + h(tr('مصروفات', 'Expenses')) + ' — ' + h(e.file) + '</b>'
          + '<span class="muted">' + h(tr('الإجمالي', 'Total')) + ' ' + moneyByCur(e.totalBy) + ' · ' + h(plCount(e.count, tr('بند واحد', '1 item'), tr('بندان', '2 items'), tr('بنود', 'items'), tr('بندًا', 'items')))
          + (per ? ' · ' + h(per) : '') + '</span></div>'
          + (top ? '<table class="mini oc-t"><thead><tr><th>' + h(tr('أكبر البنود', 'Largest items')) + '</th><th>' + h(tr('التاريخ', 'Date')) + '</th><th>' + h(tr('المبلغ', 'Amount')) + '</th></tr></thead><tbody>' + top + '</tbody></table>' : '')
          + '</div>';
      }).join('');
    }
    return out;
  }

  /* تاريخ التقرير بلغة القارئ: «١ يناير ٢٠٢٧ — ١٢:١٨» في العربي */
  function reportDate() {
    var d = new Date();
    try {
      var l = String(document.documentElement.getAttribute('lang') || 'ar').slice(0, 2).toLowerCase();
      var loc = (l === 'ar') ? 'ar-EG' : l;
      var day = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
      var tm = new Intl.DateTimeFormat(loc, { hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
      return day + ' — ' + tm;
    } catch (e) { return todayHuman(); }
  }

  function reportHTML(g, withExtras, allocate) {
    var S = G.S, o = office(), st = groupStats(g);
    var cname = (clients()[g.key] && clients()[g.key].label) || g.name || tr('بدون اسم عميل في الملف', 'No customer name in the file');
    var refObj = refFor(g, !!allocate);
    var repNo = refObj.ref;
    var copyNote = refObj.copies > 0 ? tr(' · نسخة {n}', ' · copy {n}').replace('{n}', String(refObj.copies + 1)) : '';
    var verdict = st.checked.length === 0
      ? tr('لا توجد فاتورة مفحوصة بعد لهذا العميل.', 'No checked invoice for this client yet.')
      : (st.notes === 0
        ? tr('كل الفواتير سليمة: لا شيء مطلوب من العميل.', 'Every invoice is clean: nothing is required from the client.')
        : tr('الملفات تحتاج مراجعة قبل الإرسال: {n} في {m}.', 'The files need review before sending: {n} in {m}.').replace('{n}', cntNote(st.notes)).replace('{m}', cntInv(st.checked.filter(function (i) { return (i.findings || []).length; }).length)));

    var invRows = st.checked.map(function (inv) {
      var f = inv.findings || [], b = f.filter(function (x) { return x.sev === 'bad'; }).length;
      var chip = f.length
        ? '<span class="chip ' + (b ? 'bad' : 'warn') + '">' + h(cntNote(f.length)) + '</span>'
        : '<span class="chip ok">' + h(tr('سليمة', 'Clean')) + '</span>';
      return '<tr><td class="num">' + h(inv.hdr.invoiceNo || '—') + '</td>'
        + '<td class="num">' + h(inv.hdr.date == null ? '—' : String(inv.hdr.date)) + '</td>'
        + '<td class="num">' + inv.lines.length + '</td>'
        + '<td>' + chip + '</td>'
        + '<td class="num">' + (function () { var t = invTotals(inv); return t.gross == null ? '—' : fm(t.gross, Math.max(2, Number(t.dp) || 2)) + (t.cur ? ' ' + h(t.cur) : ''); })() + '</td></tr>';
    }).join('') || '<tr><td colspan="5" style="text-align:center;padding:10px">' + h(tr('لا توجد فواتير مفحوصة.', 'No checked invoices.')) + '</td></tr>';

    var perInv = st.checked.map(function (inv) {
      var f = inv.findings || [];
      var head = '<div class="oc-inv"><div class="oc-invh"><b>' + h(tr('فاتورة', 'Invoice')) + ' ' + h(inv.hdr.invoiceNo || '—') + '</b>'
        + '<span class="muted">' + h(inv.fileName) + (inv.sheetName ? ' / ' + h(inv.sheetName) : '') + ' · ' + cntRow(inv.lines.length) + '</span></div>';
      if (!f.length) return head + '<div class="oc-ok">' + h(tr('لا ملاحظات على هذه الفاتورة.', 'No notes on this invoice.')) + '</div></div>';
      var rows = f.map(function (x) {
        var isH = x.scope === 'header';
        return '<tr><td class="c">' + h(x.row ? x.row : (isH ? tr('الترويسة', 'Header') : '—')) + '</td>'
          + '<td>' + h(isH ? tr('بيانات الفاتورة', 'Invoice details') : (x.desc || '—')) + '</td>'
          + '<td>' + h(x.type || '') + (x.why ? '<div class="oc-why" style="font-size:10.5px;color:#5b6678;margin-top:3px">' + h(x.why) + '</div>' : '') + '</td>'
          + '<td>' + h(clientFix(x) || '') + '</td></tr>';
      }).join('');
      return head + '<table class="mini oc-t"><thead><tr><th style="width:8%">' + h(tr('السطر في الملف', 'Row in the file')) + '</th>'
        + '<th style="width:30%">' + h(tr('الصنف', 'Item')) + '</th>'
        + '<th style="width:26%">' + h(tr('الملاحظة', 'Note')) + '</th>'
        + '<th>' + h(tr('المطلوب', 'What to do')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    }).join('') || '<div class="oc-ok">' + h(tr('لا شيء بعد.', 'Nothing yet.')) + '</div>';

    var types = typeSummary(st.checked).slice(0, 6);
    var typeBlock = types.length
      ? '<table class="mini oc-t"><thead><tr><th style="width:44%">' + h(tr('الملاحظة', 'Note')) + '</th><th style="width:12%">' + h(tr('العدد', 'Count')) + '</th><th>' + h(tr('المطلوب', 'What to do')) + '</th></tr></thead><tbody>'
        + types.map(function (t) { return '<tr><td>' + h(t.type) + '</td><td class="num">' + t.n + '</td><td>' + h(t.fix || '—') + '</td></tr>'; }).join('')
        + '</tbody></table>'
      : '<div class="oc-ok">' + h(tr('لا ملاحظات متكررة.', 'No repeated notes.')) + '</div>';

    var skipped = {};
    st.checked.forEach(function (inv) { skippedLabels(inv).forEach(function (s) { skipped[s] = 1; }); });
    var skippedList = Object.keys(skipped);
    var uncheckedBlock = st.unchecked.length
      ? '<div class="oc-box warn"><b>' + h(tr('ملفات في المجموعة لم تُفحص بعد:', 'Files in this set not checked yet:')) + '</b> '
        + st.unchecked.map(function (inv) { return h(inv.fileName + (inv.sheetName ? ' / ' + inv.sheetName : '')); }).join(' · ')
        + '<div class="muted">' + h(tr('لا تدخل في هذا التقرير حتى تُفحص.', 'They are not part of this report until they are checked.')) + '</div></div>'
      : '';

    var logo = o.logo ? '<img src="' + o.logo + '" alt="" class="oc-logo-img">' : '';
    var br = branchFor(g);
    var officeName = (br && br.name) ? br.name : (o.name || tr('مكتب المحاسبة', 'Accounting office'));
    var contact = [o.phone, o.email].filter(function (x) { return String(x || '').trim(); }).join(' · ');
    var brLines = '';
    if (br) {
      if (br.signer) brLines += '<div class="oc-office-c">' + h(tr('المسؤول: ', 'Signer: ')) + h(br.signer) + '</div>';
      if (br.address) brLines += '<div class="oc-office-c">' + h(br.address) + '</div>';
      if (o.name && br.name !== o.name) brLines += '<div class="oc-office-c">' + h(o.name) + '</div>';
    }

    return ''
      + '<div class="ph oc-ph">'
      + '  <div><h1>' + h(tr('تقرير فحص ملفات', 'File check report')) + '</h1>'
      + '    <div class="ref">' + h(tr('مرجع التقرير', 'Report reference')) + ' <span class="num">' + h(repNo) + '</span>' + h(copyNote) + ' · ' + h(tr('تاريخ التقرير', 'Report date')) + ' ' + h(reportDate()) + '</div></div>'
      + '  <div class="oc-office">' + logo + '<div class="oc-office-n">' + h(officeName) + '</div>'
      + (contact ? '<div class="oc-office-c">' + h(contact) + '</div>' : '') + brLines + '</div>'
      + '</div>'
      + '<div class="pgrid">'
      + '  <div><div class="k">' + h(tr('العميل', 'Client')) + '</div><div class="v">' + h(cname) + '</div></div>'
      + '  <div><div class="k">' + h(tr('الملفات', 'Files')) + '</div><div class="v num">' + st.files + '</div></div>'
      + '  <div><div class="k">' + h(tr('الفواتير المفحوصة', 'Checked invoices')) + '</div><div class="v num">' + st.checked.length + '</div></div>'
      + '  <div><div class="k">' + h(tr('الملاحظات', 'Notes')) + '</div><div class="v num">' + st.notes + '</div></div>'
      + '  <div><div class="k">' + h(tr('الإجمالي المحسوب من السطور', 'Total computed from the lines')) + '</div><div class="v num">' + moneyByCur(st.byCur) + '</div></div>'
      + '</div>'
      + '<h3 class="pt">' + h(tr('الخلاصة', 'Summary')) + '</h3>'
      + '<p class="oc-lead">' + h(verdict) + '</p>'
      + '<h3 class="pt">' + h(tr('الفاتورة بالفاتورة', 'Invoice by invoice')) + '</h3>'
      + '<div class="table-wrap"><table class="mini"><thead><tr>'
      + '<th>' + h(tr('رقم الفاتورة', 'Invoice number')) + '</th><th>' + h(tr('التاريخ', 'Date')) + '</th><th>' + h(tr('السطور', 'Rows')) + '</th><th>' + h(tr('الحالة', 'Status')) + '</th><th>' + h(tr('الإجمالي', 'Total')) + '</th>'
      + '</tr></thead><tbody>' + invRows + '</tbody></table></div>'
      + (types.length ? '<h3 class="pt">' + h(types[0].n > 1 ? tr('أكثر الملاحظات تكرارًا', 'Most repeated notes') : tr('ملخص الملاحظات', 'Notes summary')) + '</h3>' + typeBlock : '')
      + '<h3 class="pt">' + h(tr('التفصيل', 'Detail')) + '</h3>'
      + perInv
      + uncheckedBlock
      + ((MISSING.length || (LAST_ERR && !EXTRAS.length)) ? '<div class="oc-box warn"><b>' + h(tr('ملفات في الرفع لم تصبح فاتورة:', 'Files in the upload that did not become an invoice:')) + '</b> '
          + (MISSING.length ? h(MISSING.join(' · ')) + ' — ' + h(tr('لم تُقرأ كجدول سطور، فلا تدخل في هذا التقرير.', 'they were not read as a line table, so they are not part of this report.')) : '')
          + (!MISSING.length && LAST_ERR ? h(LAST_ERR) : '') + '</div>' : '')
      + (withExtras ? extrasHTML() : '')
      + '<h3 class="pt">' + h(tr('ما لم يُفحص', 'What was not checked')) + '</h3>'
      + '<div class="oc-box"><ul class="oc-ul">'
      + '<li>' + h(tr('الفحص يغطي شكل البيانات والحسابات فقط. لا يتحقق من أن كود الصنف يطابق الصنف نفسه، ولا من أن الرقم الضريبي مسجل فعلًا.', 'The check covers the shape of the data and the arithmetic only. It does not verify that an item code matches the item itself, nor that the tax number is actually registered.')) + '</li>'
      + (skippedList.length ? '<li>' + h(tr('لم تُنفَّذ هذه الفحوص لأن معايير الفحص لم تحددها: ', 'These checks did not run because the check settings do not define them: ')) + h(skippedList.join('، ')) + '</li>' : '')
      + '<li>' + h(tr('اعتماد الفاتورة وإرسالها مسؤولية المكتب، وليست نتيجة هذا التقرير.', 'Approving and sending the invoice is the office responsibility, not a result of this report.')) + '</li>'
      + '</ul></div>'
      + '<div class="pfoot"><div>' + h(tr('أُنشئ بواسطة مدقّق داخل متصفح ' + (o.name || tr('المكتب', 'the office')) + ' — لم تُرفع أي ملفات إلى أي خادم.',
        'Produced by Mudaqqiq inside the ' + (o.name || 'office') + ' browser — no files were uploaded to any server.')) + '</div>'
      + ((br && br.signer) ? '<div>' + h(tr('أُعدّ بواسطة: ', 'Prepared by: ')) + h(br.signer) + (br.name ? ' — ' + h(br.name) : '') + '</div>'
        : (o.name ? '<div>' + h(tr('أُعدّ بواسطة: ', 'Prepared by: ')) + h(o.name) + '</div>' : ''))
      + '<div class="oc-qr">'
      + '<div>' + h(tr('افحص ملفك في ٣٠ ثانية — ', 'Check your file in 30 seconds — ')) + 'qalabi.github.io/invoice-check</div>'
      + '<img src="madq-qr.png" alt="qalabi.github.io/invoice-check" width="86" height="86">'
      + '</div>'
      + '</div>';
  }

  /* فوتر الورقة: سطران تحت خالص + QR. لو شكلها إعلان، اللي يستلمها بيرميها. */
  function injectCss() {
    if (document.getElementById('ocQrCss')) return;
    var st = document.createElement('style');
    st.id = 'ocQrCss';
    st.textContent = '.oc-qr{margin-top:10px;padding-top:8px;border-top:1px solid #e3e6ee;font-size:10.5px;color:#5b6678;'
      + 'display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px}'
      + '.oc-qr img{width:86px;height:86px;display:block;margin:10px 0 6px}'
      + '@media print{.oc-qr{page-break-inside:avoid;break-inside:avoid}}';
    document.head.appendChild(st);
  }

  /* ---------- الشاشة ---------- */
  function ui() {
    return ''
      + '<div class="toolbar noprint bar-card">'
      + '  <h2 class="sec">' + h(tr('تقرير العميل', 'Client report')) + '</h2>'
      + '  <span class="chip info" id="ocChip">—</span>'
      + '  <div class="grow"></div>'
      + '  <select id="ocSel" style="padding:6px 10px;min-width:190px"></select>'
      + '  <select id="ocBranch" style="padding:6px 10px;min-width:150px"></select>'
      + '  <button class="btn" id="ocSettings" type="button">' + h(tr('إعدادات المكتب', 'Office')) + '</button>'
      + '  <button class="btn" id="ocPdf" type="button">' + h(tr('حفظ PDF', 'Save PDF')) + '</button>'
      + '  <button class="btn" id="ocPdfAll" type="button">' + h(tr('PDF لكل العملاء', 'PDF for every client')) + '</button>'
      + '  <button class="btn primary" id="ocMail" type="button">' + h(tr('بريد للعميل', 'Email the client')) + '</button>'
      + '  <button class="btn ghost" id="ocCopy" type="button">' + h(tr('نسخ الرسالة', 'Copy message')) + '</button>'
      + '</div>'
      + '<div class="card noprint" id="ocBar" style="margin-bottom:12px;padding:12px 14px">'
      + '  <div class="frmuted" style="margin-bottom:8px">' + h(tr('البريد لا يحمل ملفات: احفظ PDF وأرفقه في الرسالة قبل الإرسال.', 'Email carries no files: save the PDF and attach it to the message before sending.')) + '</div>'
      + '  <div id="ocNote" class="frmuted" style="display:none;margin-bottom:8px;color:#a33"></div>'
      + '  <div class="frgrid">'
      + '    <div class="frfield"><label for="ocClientName">' + h(tr('اسم العميل في التقرير', 'Client name on the report')) + '</label><input type="text" id="ocClientName"></div>'
      + '    <div class="frfield"><label for="ocClientMail">' + h(tr('بريد العميل', 'Client email')) + '</label><input type="text" id="ocClientMail" inputmode="email" placeholder="name@example.com"></div>'
      + '  </div>'
      + '  <div class="frmuted" style="font-size:12px;margin-top:8px">' + h(tr('احفظ التقرير PDF أولًا، ثم أرفقه برسالة البريد. الأداة لا ترسل الملف عنك، ولا ترفعه.', 'Save the report as a PDF first, then attach it to the email. The tool does not send the file for you and does not upload it.')) + '</div>'
      + '</div>'
      + '<div class="card noprint hidden" id="ocSetCard" style="margin-bottom:12px;padding:14px 16px">'
      + '  <div class="frgrid">'
      + '    <div class="frfield"><label for="ocName">' + h(tr('اسم المكتب', 'Office name')) + '</label><input type="text" id="ocName"></div>'
      + '    <div class="frfield"><label for="ocPhone">' + h(tr('الهاتف', 'Phone')) + '</label><input type="text" id="ocPhone"></div>'
      + '    <div class="frfield"><label for="ocMail">' + h(tr('البريد', 'Email')) + '</label><input type="text" id="ocMail" inputmode="email"></div>'
      + '    <div class="frfield" style="flex:1 1 100%"><label for="ocBranches">' + h(tr('فروع المكتب — كل سطر: اسم الفرع | المسؤول | العنوان', 'Office branches — one per line: branch name | signer | address')) + '</label><textarea id="ocBranches" rows="3" style="width:100%;padding:9px 10px;border:1px solid var(--line);border-radius:8px;font:inherit;font-size:13px"></textarea></div>'
      + '    <div class="frfield"><label for="ocLogo">' + h(tr('شعار المكتب (اختياري)', 'Office logo (optional)')) + '</label><input type="file" id="ocLogo" accept="image/png,image/jpeg,image/webp,image/svg+xml"></div>'
      + '  </div>'
      + '  <h3 class="sec" style="margin-top:14px">' + h(tr('معايير الفحص الافتراضية', 'Default check settings')) + '</h3>'
      + '  <div class="frmuted" style="font-size:12px">' + h(tr('تُطبَّق على كل ملف جديد لا توجد له معايير محفوظة، حتى لا يتخطى الفحص قواعد مكتبك بصمت.', 'Applied to every new file that has no saved settings, so the check does not silently skip your office rules.')) + '</div>'
      + '  <div class="frgrid" style="margin-top:8px">'
      + '    <div class="frfield"><label for="ocVat">' + h(tr('نسبة الضريبة %', 'VAT rate %')) + '</label><input type="text" id="ocVat" inputmode="decimal"></div>'
      + '    <div class="frfield"><label for="ocTaxLen">' + h(tr('طول الرقم الضريبي', 'Tax number length')) + '</label><input type="text" id="ocTaxLen" inputmode="numeric"></div>'
      + '    <div class="frfield"><label for="ocCodeLen">' + h(tr('طول كود الصنف', 'Item code length')) + '</label><input type="text" id="ocCodeLen" inputmode="numeric"></div>'
      + '    <div class="frfield"><label for="ocScheme">' + h(tr('رقم التحقق', 'Check digit')) + '</label><select id="ocScheme"><option value="none">' + h(tr('لا يوجد', 'None')) + '</option><option value="gs1">GS1</option><option value="luhn">Luhn</option></select></div>'
      + '    <div class="frfield"><label for="ocCur">' + h(tr('العملة', 'Currency')) + '</label><input type="text" id="ocCur" placeholder="USD"></div>'
      + '  </div>'
      + '  <div class="frrow" style="margin-top:10px">'
      + '    <button class="btn primary" id="ocSaveSet" type="button">' + h(tr('حفظ', 'Save')) + '</button>'
      + '    <button class="btn ghost" id="ocApplyNow" type="button">' + h(tr('طبّق على الملفات المفتوحة الآن', 'Apply to the open files now')) + '</button>'
      + '    <span class="muted" id="ocSetMsg" style="font-size:12.5px"></span>'
      + '  </div>'
      + '</div>'
      + '<div class="note noprint"><div class="ni">ℹ</div><div>' + h(tr('التقرير يُبنى من الفواتير المفحوصة في الدفعة، مجمّعة باسم العميل. الملفات التي لم تُفحص تُذكر في التقرير ولا تُحسب فيه.', 'The report is built from the checked invoices in the batch, grouped by client name. Files that were not checked are named in the report and left out of its figures.')) + '</div></div>'
      + '<div class="review-wrap"><div class="paper" id="ocPaper"></div></div>'
      + '<div class="card noprint" id="ocRegCard" style="margin-top:14px;padding:14px 16px">'
      + '  <div class="toolbar" style="padding:0 0 8px"><h2 class="sec">' + h(tr('سجل تقارير العملاء', 'Client report register')) + '</h2><div class="grow"></div><button class="btn ghost sm" id="ocRegClear" type="button">' + h(tr('امسح السجل', 'Clear the register')) + '</button></div>'
      + '  <div class="frtable" id="ocReg"></div>'
      + '</div>';
  }

  function open() {
    if (!document.getElementById('s-client')) return;
    SAVED = null; SEL_BRANCH = null;
    var S = G.S;
    if (!S.invoices || !S.invoices.length) {
      var ok = confirm(tr('لا توجد فواتير بعد. ارفع ملفات العميل أولًا ثم اضغط «افحص الكل». هل تريد الانتقال إلى الرفع؟', 'There are no invoices yet. Upload the client files and press “Check all”. Go to the upload screen?'));
      if (ok) { try { G.go('upload'); } catch (e) {} }
      return;
    }
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('on'); });
    document.getElementById('s-client').classList.add('on');
    document.querySelectorAll('.step').forEach(function (s) { s.classList.remove('active'); });
    var st = document.getElementById('ocStep');
    if (st) st.classList.add('active');
    try { S.lastView = 'client'; } catch (e) {}
    render();
    window.scrollTo(0, 0);
  }

  function render() {
    var S = G.S, gs = groups();
    var g = curGroup();
    var selEl = document.getElementById('ocSel');
    if (!selEl) return;
    if (!gs.length) {
      selEl.innerHTML = '<option>' + h(tr('لا يوجد عميل', 'No client')) + '</option>';
      document.getElementById('ocPaper').innerHTML = '<div class="ph"><h1>' + h(tr('تقرير فحص ملفات', 'File check report')) + '</h1></div><p class="oc-lead">' + h(tr('لا توجد فواتير في الدفعة.', 'There are no invoices in the batch.')) + '</p>';
      document.getElementById('ocChip').textContent = '—';
      renderReg();
      return;
    }
    selEl.innerHTML = gs.map(function (x) {
      var st = groupStats(x);
      var nm = (clients()[x.key] && clients()[x.key].label) || x.name || tr('بدون اسم عميل', 'No customer name');
      return '<option value="' + h(x.key) + '"' + (x.key === g.key ? ' selected' : '') + '>' + h(nm) + ' — ' + h(plCount(st.checked.length, tr('فاتورة واحدة', '1 invoice'), tr('فاتورتان', '2 invoices'), tr('فواتير', 'invoices'), tr('فاتورة', 'invoices'))) + '</option>';
    }).join('');
    var bEl = document.getElementById('ocBranch');
    if (bEl) {
      var bs = branches();
      bEl.style.display = bs.length ? '' : 'none';
      if (bs.length) {
        var c0 = clients()[g.key] || {};
        if (SEL_BRANCH == null) SEL_BRANCH = c0.branch || office().lastBranch || '';
        if (SEL_BRANCH && !branchById(SEL_BRANCH)) SEL_BRANCH = '';
        bEl.innerHTML = '<option value="">' + h(tr('هوية المكتب', 'Office identity')) + '</option>'
          + bs.map(function (b) { return '<option value="' + h(b.id) + '"' + (b.id === SEL_BRANCH ? ' selected' : '') + '>' + h(b.name) + '</option>'; }).join('');
      }
    }
    var st = groupStats(g);
    var chip = document.getElementById('ocChip');
    if (chip) {
      chip.textContent = st.notes ? cntNote(st.notes) : tr('لا ملاحظات', 'No notes');
      chip.className = 'chip ' + (st.notes ? 'warn' : 'ok');
    }
    var bSel = document.getElementById('ocBranch');
    if (bSel) bSel.addEventListener('change', function () {
      SEL_BRANCH = bSel.value;
      var g2 = curGroup();
      if (g2) { var all = clients(); all[g2.key] = all[g2.key] || {}; all[g2.key].branch = SEL_BRANCH; write(LS_CLIENTS, all); }
      var o = office(); o.lastBranch = SEL_BRANCH; saveOffice(o);
      render();
    });
    var cn = document.getElementById('ocClientName');
    var cm = document.getElementById('ocClientMail');
    var c = clients()[g.key] || {};
    if (cn && document.activeElement !== cn) cn.value = c.label || g.name || '';
    if (cm && document.activeElement !== cm) cm.value = c.email || '';
    if (SAVED && SAVED.html) {
      document.getElementById('ocPaper').innerHTML =
        '<div class="oc-saved noprint">' + h(tr('نسخة محفوظة من السجل — ', 'Saved copy from the register — ')) + h(SAVED.client || '') + ' · ' + h(SAVED.ts)
        + ' <button class="btn ghost sm" id="ocSavedBack" type="button">' + h(tr('ارجع للتقرير الحالي', 'Back to the current report')) + '</button></div>'
        + SAVED.html;
      var bar = document.getElementById('ocBar'); if (bar) bar.style.display = 'none';
      var bk = document.getElementById('ocSavedBack');
      if (bk) bk.onclick = function () { SAVED = null; var b2 = document.getElementById('ocBar'); if (b2) b2.style.display = ''; render(); };
      fillSettings(); renderReg();
      return;
    }
    var bar2 = document.getElementById('ocBar'); if (bar2) bar2.style.display = '';
    document.getElementById('ocPaper').innerHTML = reportHTML(g, true);
    var allBtn = document.getElementById('ocPdfAll');
    if (allBtn) allBtn.style.display = gs.length > 1 ? '' : 'none';
    fillSettings();
    renderReg();
  }

  /* ---------- إعدادات المكتب ---------- */
  function fillSettings() {
    var o = office(), p = o.profile || {};
    var v = function (id, val) { var el = document.getElementById(id); if (el && document.activeElement !== el) el.value = val == null ? '' : val; };
    v('ocName', o.name); v('ocPhone', o.phone); v('ocMail', o.email);
    v('ocBranches', branches(o).map(function (b) { return [b.name, b.signer || '', b.address || ''].join(' | '); }).join('\n'));
    v('ocVat', p.vatRate); v('ocTaxLen', p.taxNoLen); v('ocCodeLen', p.codeLen); v('ocCur', p.currency);
    var sc = document.getElementById('ocScheme');
    if (sc && document.activeElement !== sc) sc.value = p.checkScheme || 'none';
  }
  function saveSettings() {
    var o = office();
    var val = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
    o.name = val('ocName'); o.phone = val('ocPhone'); o.email = val('ocMail');
    var bl = val('ocBranches');
    o.branches = bl ? bl.split('\n').map(function (line, i) {
      var parts = line.split('|').map(function (x) { return x.trim(); });
      if (!parts[0]) return null;
      return { id: 'b' + (i + 1) + '-' + parts[0].replace(/\s+/g, '').slice(0, 12), name: parts[0], signer: parts[1] || '', address: parts[2] || '' };
    }).filter(Boolean) : [];
    var p = o.profile || {};
    var num = function (x) { var n = Number(String(x).replace(/[^0-9.]/g, '')); return isFinite(n) ? n : 0; };
    p.vatRate = num(val('ocVat')); p.taxNoLen = num(val('ocTaxLen')); p.codeLen = num(val('ocCodeLen'));
    p.checkScheme = val('ocScheme') || 'none';
    p.currency = val('ocCur').toUpperCase().slice(0, 6);
    o.profile = p;
    saveOffice(o);
    var msg = document.getElementById('ocSetMsg');
    if (msg) msg.textContent = tr('حُفظ.', 'Saved.');
    render();
  }
  function setLogo(file) {
    if (!file) return;
    var r = new FileReader();
    r.onload = function () {
      var img = new Image();
      img.onload = function () {
        var maxW = 360, maxH = 120;
        var k = Math.min(maxW / img.width, maxH / img.height, 1);
        var w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
        var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        var cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, w, h);
        var out = '';
        try { out = cv.toDataURL('image/png'); } catch (e) { out = ''; }
        if (!out || out.length > 140000) {
          var msg = document.getElementById('ocSetMsg');
          if (msg) msg.textContent = tr('الشعار كبير. استخدم صورة أصغر.', 'The logo is too large. Use a smaller image.');
          return;
        }
        var o = office(); o.logo = out; saveOffice(o);
        var msg2 = document.getElementById('ocSetMsg');
        if (msg2) msg2.textContent = tr('حُفظ الشعار.', 'Logo saved.');
        render();
      };
      img.onerror = function () {
        var msg = document.getElementById('ocSetMsg');
        if (msg) msg.textContent = tr('تعذّرت قراءة الصورة.', 'Could not read the image.');
      };
      img.src = String(r.result || '');
    };
    r.readAsDataURL(file);
  }

  /* ---------- رسالة العميل ---------- */
  function messageText(g) {
    var o = office(), st = groupStats(g);
    var c = clients()[g.key] || {};
    var cname = c.label || g.name || tr('عميلنا', 'our client');
    var lines = [];
    lines.push(tr('تحية طيبة،', 'Hello,'));
    lines.push('');
    lines.push(tr('مرفق تقرير فحص ملفاتكم بتاريخ {d}.', 'Attached is the check report for your files dated {d}.').replace('{d}', todayISO()));
    if (st.checked.length) {
      lines.push(st.notes
        ? tr('عدد الفواتير: {n}، وعدد الملاحظات: {m}. التفصيل وما هو مطلوب منكم في التقرير.', 'Invoices: {n}. Notes: {m}. The detail and what is needed from you are in the report.').replace('{n}', st.checked.length).replace('{m}', st.notes)
        : tr('عدد الفواتير: {n}، ولا توجد ملاحظات.', 'Invoices: {n}. No notes.').replace('{n}', st.checked.length));
    }
    lines.push('');
    lines.push(tr('لأي استفسار، نرجو الرد على هذه الرسالة.', 'For any question, please reply to this message.'));
    lines.push(o.name || '');
    if (o.phone) lines.push(o.phone);
    return { subject: tr('تقرير فحص ملفات — {c} — {d}', 'File check report — {c} — {d}').replace('{c}', cname).replace('{d}', todayISO()), body: lines.join('\n'), email: c.email || '' };
  }
  /* البريد ما بيحملش ملفات: لا نفتح رسالة تقول «مرفق» قبل أن يكون هناك PDF محفوظ.
     فلو التقرير لم يُصدر بعد، نحفظ الـPDF أولًا ثم نفتح الرسالة. */
  var pendingMail = false;
  function openMail(m) {
    var url = 'mailto:' + String(m.email || '').trim() + '?subject=' + encodeURIComponent(m.subject) + '&body=' + encodeURIComponent(m.body);
    window.location.href = url;
  }
  function mailto(g) {
    var m = messageText(g);
    if (!String(m.email || '').trim()) {
      note(tr('لا يوجد بريد محفوظ لهذا العميل. اكتبه في خانة «بريد العميل» أولًا.', 'No email saved for this client. Type it in the "Client email" field first.'));
      var f = document.getElementById('ocClientMail');
      if (f) { f.focus(); }
      return;
    }
    if (!refs()[sigOf(g)]) { pendingMail = true; printClient(); return; }
    record(g, 'mail');
    openMail(m);
  }
  function note(msg) {
    var el = document.getElementById('ocNote');
    if (!el) return;
    el.textContent = msg || '';
    el.style.display = msg ? '' : 'none';
    if (msg) setTimeout(function () { if (el.textContent === msg) { el.textContent = ''; el.style.display = 'none'; } }, 7000);
  }
  function copyText(g) {
    var m = messageText(g);
    var txt = m.subject + '\n\n' + m.body;
    var done = function () {
      record(g, 'copy');
      var b = document.getElementById('ocCopy');
      if (b) { var old = b.textContent; b.textContent = tr('نُسخ', 'Copied'); setTimeout(function () { b.textContent = old; }, 1600); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, function () { fallbackCopy(txt, done); });
    } else fallbackCopy(txt, done);
  }
  function fallbackCopy(txt, done) {
    var ta = document.createElement('textarea');
    ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) {}
    ta.remove();
  }


  /* الطباعة: نخفي كل شيء غير ورقة التقرير — لا أدوات، ولا تذييل الموقع، ولا أقسام أخرى. */
  function hideForPrint(target) {
    var paper = target || document.getElementById('ocPaper');
    if (!paper) return function () {};
    var hidden = [];
    function hide(sib) {
      if (!sib || sib === paper || sib.contains(paper)) return;
      if (sib.tagName === 'SCRIPT' || sib.tagName === 'STYLE' || sib.tagName === 'LINK') return;
      hidden.push([sib, sib.style.display]);
      sib.style.display = 'none';
    }
    var node = paper;
    while (node && node.parentNode && node.parentNode !== document.body) {
      Array.prototype.forEach.call(node.parentNode.children, function (sib) { hide(sib); });
      node = node.parentNode;
    }
    Array.prototype.forEach.call(document.body.children, function (sib) { hide(sib); });
    var restore = function () {
      hidden.forEach(function (h) { h[0].style.display = h[1]; });
      hidden = [];
      window.removeEventListener('afterprint', restore);
    };
    return restore;
  }
  /* كل العملاء في ملف واحد: تقرير لكل عميل، وكل واحد يبدأ في صفحة جديدة. */
  function buildAll() {
    var gs = groups();
    if (!gs.length) return null;
    var host = document.getElementById('ocAll');
    if (host) host.remove();
    host = document.createElement('div');
    host.id = 'ocAll';
    host.className = 'paper';
    host.setAttribute('style', 'background:#fff');
    host.innerHTML = gs.map(function (g, i) {
      return '<div class="oc-one"' + (i ? ' style="page-break-before:always;break-before:page"' : '') + '>' + reportHTML(g, g.key === sel, true) + '</div>';
    }).join('');
    document.body.appendChild(host);
    gs.forEach(function (g) { record(g, 'pdf'); });
    return { host: host, restore: hideForPrint(host) };
  }
  function printAllClients() {
    var built = buildAll();
    if (!built) return;
    var host = built.host, restore = built.restore;
    window.addEventListener('afterprint', restore);
    setTimeout(function () {
      try { window.print(); } catch (e) {}
      setTimeout(function () { restore(); host.remove(); try { render(); } catch (e) {} }, 1800);
    }, 60);
  }

  function printClient() {
    var restore = hideForPrint();
    window.addEventListener('afterprint', restore);
    setTimeout(function () {
      try { window.print(); } catch (e) {}
      setTimeout(function () {
        restore(); try { render(); } catch (e) {}
        if (pendingMail) {
          pendingMail = false;
          var g2 = curGroup();
          if (g2) { record(g2, 'mail'); openMail(messageText(g2)); }
        }
      }, 1500);
    }, 50);
  }

  /* ---------- سجل التقارير ---------- */
  function record(g, how) {
    var st = groupStats(g);
    if (!st.checked.length) return;
    var c = clients()[g.key] || {};
    var all = reports();
    var sig = sigOf(g);
    var htmlNow = reportHTML(g, true);
    var refObj = bumpCopy(g);
    var found = null;
    for (var i = all.length - 1; i >= 0; i--) if (all[i].sig === sig) { found = all[i]; break; }
    if (!found) {
      all.push({
        sig: sig, ts: todayHuman(), client: c.label || g.name || tr('بدون اسم عميل', 'No customer name'),
        email: c.email || '', invoices: st.checked.length, notes: st.notes, files: st.files,
        status: 'pending',
        branch: (branchFor(g) || {}).name || '', ref: refObj.ref,
        html: htmlNow
      });
      /* نحفظ آخر ٤٠ نسخة بنصّها؛ الأقدم يفضل سطره بلا نص حتى لا تمتلئ ذاكرة المتصفح */
      all.forEach(function (r, idx) { if (idx < all.length - 40) delete r.html; });
      write(LS_REPORTS, all.slice(-100));
    } else if (how === 'mail') {
      found.mailOpened = todayHuman();
      write(LS_REPORTS, all.slice(-100));
    }
    renderReg();
  }
  function renderReg() {
    var box = document.getElementById('ocReg');
    if (!box) return;
    var all = reports().slice().reverse();
    if (!all.length) { box.innerHTML = '<div class="frmuted">' + h(tr('لم يُسجّل تقرير بعد.', 'No report recorded yet.')) + '</div>'; return; }
    box.innerHTML = '<table><thead><tr><th>' + h(tr('العميل', 'Client')) + '</th><th>' + h(tr('التاريخ', 'Date')) + '</th>'
      + '<th>' + h(tr('الفواتير', 'Invoices')) + '</th><th>' + h(tr('الملاحظات', 'Notes')) + '</th>'
      + '<th>' + h(tr('الحالة', 'Status')) + '</th><th></th></tr></thead><tbody>'
      + all.slice(0, 20).map(function (r, i) {
        return '<tr><td>' + h(r.client) + '</td><td class="frnum">' + h(r.ts) + '</td><td class="frnum">' + r.invoices + '</td><td class="frnum">' + r.notes + '</td>'
          + '<td>' + (r.status === 'sent' ? '<span class="chip ok">' + h(tr('أُرسل', 'Sent')) + '</span>'
            : (r.mailOpened ? '<span class="chip info">' + h(tr('فُتح البريد', 'Mail opened')) + '</span>' : '<span class="chip warn">' + h(tr('لم يُرسل', 'Not sent')) + '</span>')) + '</td>'
          + '<td><button class="btn ghost sm" data-reg="' + h(r.sig) + '" type="button">' + (r.status === 'sent' ? h(tr('رجّعه', 'Mark unsent')) : h(tr('تم الإرسال', 'Mark sent'))) + '</button> '
          + (r.html ? '<button class="btn sm" data-open="' + h(r.sig) + '" type="button">' + h(tr('افتح النسخة', 'Open the copy')) + '</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table>';
    box.querySelectorAll('button[data-open]').forEach(function (b) {
      b.addEventListener('click', function () {
        var sig = b.getAttribute('data-open'), all2 = reports();
        for (var i = 0; i < all2.length; i++) if (all2[i].sig === sig && all2[i].html) { SAVED = all2[i]; break; }
        render();
      });
    });
    box.querySelectorAll('button[data-reg]').forEach(function (b) {
      b.addEventListener('click', function () {
        var all2 = reports(), s = b.getAttribute('data-reg');
        all2.forEach(function (r) { if (r.sig === s) { r.status = r.status === 'sent' ? 'pending' : 'sent'; r.sentAt = r.status === 'sent' ? todayHuman() : ''; } });
        write(LS_REPORTS, all2);
        renderReg();
      });
    });
  }

  /* ---------- التركيب ---------- */
  function inject() {
    if (document.getElementById('s-client')) return true;
    var review = document.getElementById('s-review');
    if (!review || !review.parentNode) return false;
    var sec = document.createElement('section');
    sec.id = 's-client'; sec.className = 'screen';
    sec.innerHTML = ui();
    review.parentNode.insertBefore(sec, review.nextSibling);

    var steps = document.querySelector('.steps');
    var revStep = steps && steps.querySelector('.step[data-go="review"]');
    if (steps) {
      var st = document.createElement('div');
      st.className = 'step'; st.id = 'ocStep'; st.setAttribute('data-mode', 'invoice');
      st.textContent = tr('تقرير العميل', 'Client report');
      if (revStep) revStep.parentNode.insertBefore(st, revStep.nextSibling); else steps.appendChild(st);
      st.onclick = function (e) { e.preventDefault(); e.stopPropagation(); open(); };
    }
    /* زر في شاشة الدفعة */
    var checkAll = document.getElementById('btnCheckAll');
    if (checkAll && checkAll.parentNode) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn'; b.id = 'ocBatchBtn';
      b.textContent = tr('تقرير العميل', 'Client report');
      b.addEventListener('click', function (e) { e.preventDefault(); open(); });
      checkAll.parentNode.insertBefore(b, checkAll);
    }
    /* زر في شاشة المراجعة */
    var revBar = document.querySelector('#s-review .toolbar');
    if (revBar) {
      var b2 = document.createElement('button');
      b2.type = 'button'; b2.className = 'btn ghost'; b2.id = 'ocRevBtn';
      b2.textContent = tr('تقرير العميل', 'Client report');
      b2.addEventListener('click', function (e) { e.preventDefault(); open(); });
      revBar.appendChild(b2);
    }
    /* CSS */
    if (!document.getElementById('oc-css')) {
      var css = document.createElement('style'); css.id = 'oc-css';
      css.textContent = [
        '.oc-ph{align-items:center}',
        '.oc-office{text-align:end;font-size:12px;line-height:1.5}',
        '.oc-office-n{font-weight:700;font-size:15px}',
        '.oc-office-c{color:var(--ink2)}',
        '.oc-logo-img{max-height:54px;max-width:180px;display:block;margin:0 0 6px auto;object-fit:contain}',
        '.oc-lead{font-size:14px;margin:4px 0 10px;padding:10px 12px;border-radius:8px;background:#F5F8F6;border-inline-start:3px solid var(--brand,#0A5C43)}',
        '.oc-inv{margin:10px 0 14px;break-inside:avoid}',
        '.oc-invh{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;margin-bottom:5px;font-size:13px}',
        '.oc-invh .muted{font-size:11.5px}',
        '.oc-ok{font-size:12.5px;color:var(--green,#1f7a4d);background:#EEF7F1;border-radius:7px;padding:6px 10px}',
        '.oc-box{font-size:12px;background:#FBF7EE;border:1px solid #EADFC6;border-radius:8px;padding:9px 12px;margin:6px 0}',
        '.oc-box.warn{background:#FDF3EC;border-color:#EFD4C2}',
        '.oc-ul{margin:0;padding-inline-start:18px}',
        '.oc-ul li{margin:2px 0}',
        '.oc-t td{font-size:12px}',
        '#ocPaper .mini td{vertical-align:top}',
        '.oc-saved{display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:12.5px;background:#FBF7EE;border:1px solid #EADFC6;border-radius:8px;padding:8px 12px;margin:0 0 10px}',
        '@media print{.oc-saved{display:none!important}}',
        '@media print{.oc-inv{page-break-inside:avoid;break-inside:avoid;margin:6px 0 10px}',
        '@media print{.oc-t td{padding:3px 6px;font-size:11.5px}.oc-t th{padding:3px 6px}}',
        '@media print{#ocPaper h3.pt{margin:10px 0 4px}.oc-lead{margin:2px 0 8px}.oc-ok{padding:4px 8px}}'
      ].join('\n');
      document.head.appendChild(css);
    }
    /* الأحداث */
    var selEl = document.getElementById('ocSel');
    if (selEl) selEl.addEventListener('change', function () { sel = selEl.value; SAVED = null; SEL_BRANCH = null; render(); });
    var cn = document.getElementById('ocClientName');
    if (cn) cn.addEventListener('change', function () {
      var g = curGroup(); if (!g) return;
      var all = clients(); all[g.key] = all[g.key] || {};
      all[g.key].label = String(cn.value || '').trim();
      write(LS_CLIENTS, all); render();
    });
    var cm = document.getElementById('ocClientMail');
    if (cm) cm.addEventListener('change', function () {
      var g = curGroup(); if (!g) return;
      var all = clients(); all[g.key] = all[g.key] || {};
      all[g.key].email = String(cm.value || '').trim();
      write(LS_CLIENTS, all); render();
    });
    var stBtn = document.getElementById('ocSettings');
    if (stBtn) stBtn.addEventListener('click', function () {
      var c = document.getElementById('ocSetCard');
      if (c) c.classList.toggle('hidden');
      fillSettings();
    });
    var saveBtn = document.getElementById('ocSaveSet');
    if (saveBtn) saveBtn.addEventListener('click', saveSettings);
    var logoIn = document.getElementById('ocLogo');
    if (logoIn) logoIn.addEventListener('change', function () { setLogo(logoIn.files && logoIn.files[0]); });
    var applyBtn = document.getElementById('ocApplyNow');
    if (applyBtn) applyBtn.addEventListener('click', function () {
      saveSettings();
      var n = applyOfficeToOpen();
      var msg = document.getElementById('ocSetMsg');
      if (msg) msg.textContent = tr('طُبّقت على {n} فاتورة.', 'Applied to {n} invoice(s).').replace('{n}', n);
      render();
    });
    var pdfAll = document.getElementById('ocPdfAll');
    if (pdfAll) pdfAll.addEventListener('click', function () { printAllClients(); });
    var pdf = document.getElementById('ocPdf');
    if (pdf) pdf.addEventListener('click', function () {
      var g = curGroup(); if (!g) return;
      record(g, 'pdf');
      setTimeout(printClient, 60);
    });
    var mail = document.getElementById('ocMail');
    if (mail) mail.addEventListener('click', function () { var g = curGroup(); if (g) mailto(g); });
    var cp = document.getElementById('ocCopy');
    if (cp) cp.addEventListener('click', function () { var g = curGroup(); if (g) copyText(g); });
    var rc = document.getElementById('ocRegClear');
    if (rc) rc.addEventListener('click', function () {
      if (confirm(tr('مسح سجل التقارير من هذا الجهاز؟', 'Clear the report register on this device?'))) { write(LS_REPORTS, []); renderReg(); }
    });
    return true;
  }

  /* ---------- تحميل الملفات بمعايير المكتب ---------- */
  /* ملف ما اتفهمش (صورة، PDF، ملف تالف): ممنوع نسيب نتيجة قديمة على الشاشة
     ونمنع أي رسالة. لو مفيش ولا فاتورة من الرفعة دي، بنفضّي النتيجة ونقول السبب. */
  function loadNote(msg) {
    var host = document.getElementById('ocLoadNote');
    if (!host) {
      host = document.createElement('div');
      host.id = 'ocLoadNote';
      host.setAttribute('style', 'margin:10px auto;max-width:820px;padding:12px 14px;border-radius:10px;'
        + 'background:#fdecec;border:1px solid #f3c7c7;color:#8a2020;font-size:14px;line-height:1.7');
      var box = document.getElementById('s-upload') || document.getElementById('s-review') || document.body;
      if (box && box.insertBefore) box.insertBefore(host, box.firstChild); else document.body.appendChild(host);
    }
    host.textContent = msg || '';
    host.style.display = msg ? '' : 'none';
  }
  function guardUnreadable() {
    var S = G.S;
    var names = UP_FILES.slice();
    if (!names.length) return;
    var parsed = (S.invoices || []).filter(function (i) { return names.indexOf(i.fileName) > -1; });
    if (parsed.length) {
      if (MISSING.length) loadNote(tr('هذه الملفات لم تُقرأ كفواتير: ', 'These files were not read as invoices: ') + MISSING.join('، ')
        + tr(' — بقيّة الملفات فُحصت.', ' — the other files were checked.'));
      else loadNote('');
      return;
    }
    /* مفيش ولا فاتورة من الرفعة دي: نفضّي النتيجة القديمة */
    try {
      S.invoices = [];
      S.mode = S.mode || 'invoice';
    } catch (e) {}
    LAST_ERR = '';
    var names2 = names.length > 3 ? names.slice(0, 3).join('، ') + tr(' وغيره', ' and others') : names.join('، ');
    loadNote(tr('هذا الملف ليس فواتير — استخدم CSV أو Excel. لم يُفحص أي شيء، وأُزيلت النتيجة السابقة. (' + names2 + ')',
      'This file is not an invoice — try CSV or Excel. Nothing was checked, and the previous result was cleared. (' + names2 + ')'));
    try { render(); } catch (e) {}
  }

  function wrapLoader() {
    if (window.__ocLoadWrapped) return;
    try {
      var orig = window.loadFiles;
      if (typeof orig !== 'function') return;
      window.loadFiles = function (list) {
        LAST_ERR = '';
        MISSING = [];
        try {
          var names = Array.prototype.slice.call(list || []).map(function (f) { return String(f && f.name || ''); }).filter(Boolean);
          if (names.length) { UP_FILES = names; UP_OBJ = Array.prototype.slice.call(list || []); }
        } catch (e) {}
        try {
          var o = office();
          if (!officeProfileBlank(o) && G.profBlank && G.profBlank(G.S.profile)) {
            G.S.profile = G.profMerge(JSON.parse(JSON.stringify(o.profile)));
          }
        } catch (e) {}
        var r = orig.apply(this, arguments);
        try {
          if (r && typeof r.then === 'function') r.then(function () {
            var el = document.getElementById('loadErr');
            if (el && String(el.textContent || '').trim()) LAST_ERR = String(el.textContent).trim();
            try {
              var have = {};
              (G.S.invoices || []).forEach(function (i) { have[i.fileName] = 1; });
              if (UP_FILES.length) MISSING = UP_FILES.filter(function (n) { return !have[n]; });
            } catch (e) {}
            try { guardUnreadable(); } catch (e) {}
            try { readExtras().then(function () { if (document.getElementById('s-client') && document.getElementById('s-client').classList.contains('on')) render(); }); } catch (e) {}
          }, function () {});
        } catch (e) {}
        return r;
      };
      window.__ocLoadWrapped = true;
    } catch (e) {}
  }

  function wrapSteps() {
    try {
      var orig = window.setSteps;
      if (typeof orig !== 'function' || orig.__ocWrapped) return;
      var patched = function () {
        orig.apply(this, arguments);
        var st = document.getElementById('ocStep');
        if (!st) return;
        var hasInv = !!(G.S.invoices && G.S.invoices.length);
        st.classList.remove('locked');
        if (!hasInv) st.classList.add('locked');
        st.classList.toggle('hidden', G.S.mode !== 'invoice');
      };
      patched.__ocWrapped = true;
      window.setSteps = patched;
    } catch (e) {}
  }

  function boot() {
    if (booted) return;
    try {
      G = {
        S: S, T: T, esc: esc, money: money, round2: round2, curOf: curOf, dpOf: dpOf,
        noteCount: noteCount, invCount: invCount, rowCount: rowCount, isEN: isEN,
        buildLines: buildLines, runChecks: runChecks,
        profMerge: profMerge, profBlank: profBlank, go: go, nowStr: (typeof nowStr === 'function' ? nowStr : null),
        toNum: (typeof toNum === 'function' ? toNum : null), readWorkbook: (typeof readWorkbook === 'function' ? readWorkbook : null)
      };
    } catch (e) { return; }
    if (!G.S || !document.getElementById('s-review')) return;
    booted = inject();
    if (booted) { injectCss(); wrapLoader(); wrapSteps(); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.addEventListener('load', function () { if (!booted) boot(); });
  window.MQ_OFFICE = {
    open: open, office: office,
    message: function () { var g = curGroup(); return g ? messageText(g) : null; },
    hideForPrint: hideForPrint, buildAll: buildAll,
    issue: function () { var g = curGroup(); if (!g) return null; record(g, 'pdf'); render(); return refs(); },
    debug: function () { return { up: UP_FILES.slice(), missing: MISSING.slice(), err: LAST_ERR, invoices: (G.S.invoices || []).map(function (i) { return i.fileName; }) }; }
  };
})();
