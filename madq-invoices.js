/* ==========================================================================
   مدقق — إنشاء الفواتير ومتابعتها والتذكير بها
   الفاتورة بتتحفظ في المتصفح، ولو فيه حساب متزامن، بتتحفظ أيضًا في جدول
   madq_invoices على Supabase. مدقق لا يبعت بريد وغير بيحصّل أموال:
   يفعل الفاتورة، وبيتابع حالتها، وبيجهّز التذكير، والإرسال من بريدك إنت.
   ========================================================================== */
(function () {
  'use strict';

  var LS = 'madq.invoices.v1';
  var DAY = 86400000;
  var list = [];
  var loaded = false;
  var view = 'list';
  var editing = null;
  var err = '';
  var probe = null;        // true = الجدول موجود، false = غير موجود
  var pulled = false;
  var probeMsg = '';
  var flash = '';

  function T(ar, en, vars) {
    return (typeof window.T === 'function') ? window.T(ar, en, vars) : ar;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }

  /* ---------- تخزين ---------- */
  function load() {
    try {
      var a = JSON.parse(localStorage.getItem(LS) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }
  function saveLocal() {
    try { localStorage.setItem(LS, JSON.stringify(list.slice(-500))); } catch (e) {}
  }

  /* ---------- حساب ---------- */
  function lineCents(it) {
    var q = Number(it.qty), p = Number(it.price), d = Number(it.disc);
    if (!isFinite(q) || !isFinite(p) || it.qty === '' || it.price === '') return 0;
    var base = Math.round(q * p * 100);
    if (!isFinite(d) || d <= 0) return base;
    return base - Math.round(base * d / 100);
  }
  function totals(inv) {
    var net = 0, vat = 0;
    var rate = Number(inv.vatRate);
    if (!isFinite(rate) || rate < 0) rate = 0;
    (inv.items || []).forEach(function (it) {
      var lc = lineCents(it);
      net += lc;
      vat += Math.round(lc * rate / 100);
    });
    return { net: net, vat: vat, gross: net + vat, rate: rate };
  }
  function money(c) {
    return (Number(c || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function todayISO() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function dayNum(iso) {
    if (!iso) return null;
    var t = Date.parse(iso + 'T00:00:00');
    return isFinite(t) ? t : null;
  }
  function daysLeft(inv) {
    var due = dayNum(inv.due);
    if (due == null) return null;
    return Math.round((due - dayNum(todayISO())) / DAY);
  }
  function stateOf(inv) {
    if (inv.status === 'paid') return 'paid';
    var d = daysLeft(inv);
    if (d == null) return inv.status === 'sent' ? 'sent' : 'draft';
    if (d < 0) return 'overdue';
    if (d <= 7) return 'soon';
    return inv.status === 'sent' ? 'sent' : 'draft';
  }
  var CHIP = {
    draft: ['mv-c-draft', 'مسودة', 'Draft'],
    sent: ['mv-c-sent', 'مرسلة', 'Sent'],
    soon: ['mv-c-soon', 'مستحقة قريب', 'Due soon'],
    overdue: ['mv-c-late', 'متأخرة', 'Overdue'],
    paid: ['mv-c-paid', 'مدفوعة', 'Paid']
  };
  function chip(st) {
    var c = CHIP[st] || CHIP.draft;
    return '<span class="mv-chip ' + c[0] + '">' + esc(T(c[1], c[2])) + '</span>';
  }

  /* ---------- السحابة ---------- */
  function cloudApi() {
    var c = window.madqCloud;
    return (c && typeof c.hasSession === 'function' && c.hasSession()) ? c : null;
  }
  function probeTable() {
    if (probe !== null) return Promise.resolve(probe);
    var c = cloudApi();
    if (!c) { probe = false; return Promise.resolve(false); }
    return c.api('madq_invoices?select=inv_key&limit=1').then(function () {
      probe = true; return true;
    }).catch(function (e) {
      probe = false;
      probeMsg = (e && e.message) || '';
      return false;
    });
  }
  function push(inv) {
    var c = cloudApi();
    if (!c) return Promise.resolve(false);
    return probeTable().then(function (ok) {
      if (!ok) return false;
      var row = { user_id: c.uid ? c.uid() : null, inv_key: inv.id, doc: inv, updated_at: new Date().toISOString() };
      return c.api('madq_invoices?on_conflict=user_id,inv_key', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=minimal',
        body: JSON.stringify([row])
      }).then(function () { return true; }).catch(function () { return false; });
    });
  }
  function pushDelete(id) {
    var c = cloudApi();
    if (!c) return Promise.resolve(false);
    return probeTable().then(function (ok) {
      if (!ok) return false;
      return c.api('madq_invoices?inv_key=eq.' + encodeURIComponent(id), { method: 'DELETE', prefer: 'return=minimal' })
        .then(function () { return true; }).catch(function () { return false; });
    });
  }
  function pull() {
    var c = cloudApi();
    if (!c) return Promise.resolve(false);
    return probeTable().then(function (ok) {
      if (!ok) return false;
      return c.api('madq_invoices?select=inv_key,doc&order=updated_at.desc&limit=500').then(function (rows) {
        var changed = false;
        (rows || []).forEach(function (r) {
          var doc = r && r.doc;
          if (!doc || !doc.id) return;
          var i = -1, j;
          for (j = 0; j < list.length; j++) if (list[j].id === doc.id) { i = j; break; }
          if (i < 0) { list.push(doc); changed = true; }
          else if (String(doc.updatedAt || '') > String(list[i].updatedAt || '')) { list[i] = doc; changed = true; }
        });
        if (changed) { saveLocal(); sortList(); }
        return changed;
      }).catch(function () { return false; });
    });
  }
  function ensureLoaded() { if (!loaded) { list = load(); loaded = true; } }
  function sortList() {
    list.sort(function (a, b) {
      var sa = stateOf(a) === 'paid' ? 1 : 0, sb = stateOf(b) === 'paid' ? 1 : 0;
      if (sa !== sb) return sa - sb;
      var da = dayNum(a.due), db = dayNum(b.due);
      if (da != null && db != null && da !== db) return da - db;
      if (da == null && db != null) return 1;
      if (da != null && db == null) return -1;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }

  /* ---------- شاشة القائمة ---------- */
  function reminders() {
    var out = [];
    list.forEach(function (inv) {
      var st = stateOf(inv);
      if (st === 'overdue' || st === 'soon') out.push(inv);
    });
    return out;
  }

  function remindText(inv) {
    var t = totals(inv);
    var cur = inv.currency || '';
    var name = inv.customer || T('حضرتك', 'there');
    if (typeof window.T === 'function' && document.documentElement.lang === 'en') {
      return 'Hello ' + name + ',\n\n'
        + 'A reminder for invoice ' + (inv.no || '(no number)') + ' dated ' + (inv.issue || '—')
        + ', total ' + money(t.gross) + ' ' + cur + ', due ' + (inv.due || '—') + '.\n\n'
        + 'If it has already been paid, please ignore this message. Thank you.';
    }
    return 'تحية طيبة ' + name + '،\n\n'
      + 'تذكير بفاتورة رقم ' + (inv.no || '(من غير رقم)') + ' بتاريخ ' + (inv.issue || '—')
      + '، بإجمالي ' + money(t.gross) + ' ' + cur + '، وميعاد السداد ' + (inv.due || '—') + '.\n\n'
      + 'لو السداد تم، من فضلك اعتبر الرسالة هذه لاغية. شكرًا.';
  }
  function remindSubject(inv) {
    var en = (typeof window.T === 'function') && document.documentElement.lang === 'en';
    return en ? ('Payment reminder — invoice ' + (inv.no || '')) : ('تذكير بسداد فاتورة ' + (inv.no || ''));
  }
  function mailto(inv) {
    var to = String(inv.email || '').trim();
    return 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent(remindSubject(inv))
      + '&body=' + encodeURIComponent(remindText(inv));
  }

  function arCount(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return n + ' ' + few;
    return n + ' ' + many;
  }

  function remindBlock() {
    var due = reminders();
    if (!due.length) {
      return '<div class="mv-card mv-remind ok"><div class="mv-rh">' + esc(T('لا يوجد تذكير مطلوب', 'No reminders needed')) + '</div>'
        + '<div class="mv-rx">' + esc(T('لا يوجد فاتورة مستحقة خلال 7 أيام أو متأخرة.', 'No invoice is due within 7 days or overdue.')) + '</div></div>';
    }
    var rows = due.map(function (inv) {
      var st = stateOf(inv), d = daysLeft(inv), t = totals(inv);
      var when = d < 0
        ? T('متأخرة ' + arCount(Math.abs(d), 'يوم واحد', 'يومين', 'أيام', 'يوم'), Math.abs(d) + ' days late')
        : (d === 0 ? T('مستحقة النهارده', 'due today') : T('باقي ' + arCount(d, 'يوم واحد', 'يومين', 'أيام', 'يوم'), d + ' days left'));
      var draftNote = inv.status === 'draft'
        ? '<div class="mv-rd">' + esc(T('ما زال مسودة: علّمها مرسلة بعد ما تبعتها.', 'Still a draft: mark it sent once you send it.')) + '</div>' : '';
      return '<div class="mv-rrow">'
        + '<div class="mv-rmain"><div class="mv-rno">' + esc(inv.no || T('(من غير رقم)', '(no number)')) + ' · ' + esc(inv.customer || T('(من غير اسم)', '(no name)')) + '</div>'
        + '<div class="mv-rsub num">' + esc(money(t.gross)) + ' ' + esc(MQMONEY.cur(inv.currency)) + ' · ' + esc(inv.due || '') + ' · ' + esc(when) + '</div>'
        + draftNote + '</div>'
        + '<div class="mv-racts">'
        + '<a class="btn sm" href="' + esc(mailto(inv)) + '">' + esc(T('جهّز التذكير', 'Prepare reminder')) + '</a>'
        + '<button class="btn sm ghost" type="button" data-act="copy" data-id="' + esc(inv.id) + '">' + esc(T('انسخ النص', 'Copy text')) + '</button>'
        + '<button class="btn sm ghost" type="button" data-act="paid" data-id="' + esc(inv.id) + '">' + esc(T('مدفوعة', 'Paid')) + '</button>'
        + '</div></div>';
    }).join('');
    return '<div class="mv-card mv-remind"><div class="mv-rh">' + esc(T('محتاج تذكير', 'Needs a reminder'))
      + '<span class="mv-hs">' + esc(T(arCount(due.length, 'فاتورة واحدة', 'فاتورتين', 'فواتير', 'فاتورة'), due.length + (due.length === 1 ? ' invoice' : ' invoices'))) + '</span></div>'
      + '<div class="mv-rx">' + esc(T('مدقق جهّز الرسالة، وإنت ما تبعتها من بريدك.', 'Mudaqqiq prepares the message; you send it from your mail.')) + '</div>'
      + rows + '</div>';
  }

  function syncLine() {
    var c = cloudApi();
    if (!c) return '<div class="mv-note">' + esc(T('الفواتير محفوظة على الجهاز هذا. سجّل دخولك من شاشة الأرشيف وبتتزامن مع حسابك.',
      'Invoices are saved on this device. Sign in from the Archive screen and they sync with your account.')) + '</div>';
    if (probe === false) return '<div class="mv-note">' + esc(T('الحساب متصل، فقط جدول madq_invoices ما زال غير متعمل في قاعدة البيانات، فالفواتير على الجهاز هذا لحد ما يتعمل.',
      'The account is connected, but the madq_invoices table does not exist yet, so invoices stay on this device until it is created.')) + '</div>';
    return '';
  }

  function listView() {
    var head = '<div class="mv-head"><div>'
      + '<h2 class="mv-title">' + esc(T('الفواتير', 'Invoices')) + '</h2>'
      + '<div class="mv-sub">' + esc(T('اعمل فاتورة، نزّلها كملف، افحصها بالأداة، وتابع حالتها لحد السداد.',
        'Build an invoice, download it as a file, check it with the tool, and track it until it is paid.')) + '</div>'
      + '</div><button class="btn primary" type="button" data-act="new">' + esc(T('فاتورة جديدة', 'New invoice')) + '</button></div>';

    var note = '<div class="mv-note">' + esc(T('مدقق يفعل الفاتورة وبيتابع حالتها وبيجهّز التذكير. هو لا يبعت بريد ولا بيحصّل أموال: الإرسال من بريدك، والتحصيل غير موجود هنا.',
      'Mudaqqiq builds the invoice, tracks its state and prepares the reminder. It does not send mail or collect money: you send from your own mail, and collection is not part of this.')) + '</div>';

    if (flash) note += '<div class="mv-flash">' + esc(flash) + '</div>';

    if (!list.length) {
      return head + note + '<div class="mv-card mv-empty"><div class="t">' + esc(T('لا يوجد فواتير ما زال', 'No invoices yet')) + '</div>'
        + '<div class="x">' + esc(T('ابدأ بفاتورة جديدة: اكتب العميل والسطور، والأداة تحسب الإجمالي وتنزّلها كملف تقدر تفحصه.',
          'Start with a new invoice: enter the customer and the lines, and the tool totals it and downloads a file you can check.')) + '</div>'
        + '<button class="btn primary" type="button" data-act="new">' + esc(T('فاتورة جديدة', 'New invoice')) + '</button></div>'
        + moneyNote();
    }

    var rows = list.map(function (inv) {
      var st = stateOf(inv), t = totals(inv);
      return '<tr>'
        + '<td class="num">' + esc(inv.no || '—') + '</td>'
        + '<td>' + esc(inv.customer || '—') + '</td>'
        + '<td class="num">' + esc(inv.issue || '—') + '</td>'
        + '<td class="num">' + esc(inv.due || '—') + '</td>'
        + '<td class="num">' + esc(money(t.gross)) + ' <span class="mv-cur">' + esc(MQMONEY.cur(inv.currency)) + '</span></td>'
        + '<td>' + chip(st) + '</td>'
        + '<td class="mv-acts">'
        + '<button class="btn sm ghost" type="button" data-act="edit" data-id="' + esc(inv.id) + '">' + esc(T('افتح', 'Open')) + '</button>'
        + (inv.status !== 'sent' && inv.status !== 'paid' ? '<button class="btn sm ghost" type="button" data-act="sent" data-id="' + esc(inv.id) + '">' + esc(T('مرسلة', 'Sent')) + '</button>' : '')
        + (inv.status !== 'paid' ? '<button class="btn sm ghost" type="button" data-act="paid" data-id="' + esc(inv.id) + '">' + esc(T('مدفوعة', 'Paid')) + '</button>' : '')
        + '<button class="btn sm ghost" type="button" data-act="check" data-id="' + esc(inv.id) + '">' + esc(T('افحصها', 'Check it')) + '</button>'
        + '<button class="btn sm ghost" type="button" data-act="del" data-id="' + esc(inv.id) + '">' + esc(T('امسح', 'Delete')) + '</button>'
        + '</td></tr>';
    }).join('');

    var table = '<div class="mv-card"><div class="table-scroll"><table class="mini mv-table">'
      + '<thead><tr><th>' + esc(T('رقم الفاتورة', 'Invoice no')) + '</th><th>' + esc(T('العميل', 'Customer')) + '</th>'
      + '<th>' + esc(T('التاريخ', 'Date')) + '</th><th>' + esc(T('الاستحقاق', 'Due')) + '</th>'
      + '<th>' + esc(T('الإجمالي', 'Total')) + '</th><th>' + esc(T('الحالة', 'Status')) + '</th><th></th></tr></thead>'
      + '<tbody>' + rows + '</tbody></table></div></div>';

    return head + note + syncLine() + remindBlock() + table + moneyNote();
  }

  function moneyNote() {
    return '<div class="mv-foot">' + esc(T('الدفع أونلاين والتحصيل والدفع بكود غير موجودين هنا، وكلهم محتاجين مزوّد دفع وترخيص. مدقق لا يلمس أموال.',
      'Online payment, collection and pay-by-code are not here: each needs a payment provider and a licence. Mudaqqiq does not touch money.')) + '</div>';
  }

  /* ---------- شاشة الفاتورة ---------- */
  function blankInvoice() {
    var rate = '';
    try {
      var p = window.S && window.S.profile;
      if (p && p.vatRate != null && p.vatRate !== '') rate = p.vatRate;
    } catch (e) {}
    var cur = '';
    try {
      var p2 = window.S && window.S.profile;
      if (p2 && p2.currency) cur = p2.currency;
    } catch (e) {}
    return {
      id: 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      no: '', customer: '', email: '', tax: '',
      issue: todayISO(), due: '', currency: MQMONEY.cur(cur), vatRate: rate,
      items: [{ code: '', desc: '', unit: '', qty: '', price: '', disc: '' }],
      note: '', status: 'draft',
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), paidAt: ''
    };
  }

  function field(label, name, value, attrs) {
    return '<label class="mv-f"><span>' + esc(label) + '</span>'
      + '<input data-f="' + name + '" value="' + esc(value == null ? '' : value) + '" ' + (attrs || '') + '></label>';
  }

  function lineRow(it, i) {
    return '<tr class="mv-line">'
      + '<td class="num mv-ix">' + (i + 1) + '</td>'
      + '<td><input data-f="code" value="' + esc(it.code || '') + '"></td>'
      + '<td><input data-f="desc" value="' + esc(it.desc || '') + '"></td>'
      + '<td><input data-f="unit" value="' + esc(it.unit || '') + '"></td>'
      + '<td><input data-f="qty" type="number" step="any" min="0" value="' + esc(it.qty == null ? '' : it.qty) + '"></td>'
      + '<td><input data-f="price" type="number" step="any" min="0" value="' + esc(it.price == null ? '' : it.price) + '"></td>'
      + '<td><input data-f="disc" type="number" step="any" min="0" max="100" value="' + esc(it.disc == null ? '' : it.disc) + '"></td>'
      + '<td class="num mv-lt">' + esc(money(lineCents(it))) + '</td>'
      + '<td><button class="mv-x" type="button" data-act="delline" title="' + esc(T('امسح السطر', 'Remove line')) + '">×</button></td>'
      + '</tr>';
  }

  function formView() {
    var inv = editing || (editing = blankInvoice());
    var t = totals(inv);
    var isNew = !list.some(function (x) { return x.id === inv.id; });
    var head = '<div class="mv-head"><div>'
      + '<h2 class="mv-title">' + esc(isNew ? T('فاتورة جديدة', 'New invoice') : T('تعديل الفاتورة', 'Edit invoice')) + '</h2>'
      + '<div class="mv-sub">' + esc(T('الإجمالي يُحسب من السطور ما تكتبها. لا يوجد رقم بيتكتب لوحده.',
        'The total is computed from the lines you type. No number is filled in for you.')) + '</div>'
      + '</div><button class="btn" type="button" data-act="back">' + esc(T('رجوع', 'Back')) + '</button></div>'
      + (flash ? '<div class="mv-flash">' + esc(flash) + '</div>' : '');

    var fields = '<div class="mv-card"><div class="mv-grid">'
      + field(T('اسم العميل', 'Customer'), 'customer', inv.customer, '')
      + field(T('بريد العميل (اختياري، للتذكير)', 'Customer email (optional, for reminders)'), 'email', inv.email, 'type="email" dir="ltr"')
      + field(T('الرقم الضريبي للعميل', 'Customer tax number'), 'tax', inv.tax, 'dir="ltr"')
      + field(T('رقم الفاتورة', 'Invoice number'), 'no', inv.no, 'dir="ltr"')
      + field(T('تاريخ الفاتورة', 'Invoice date'), 'issue', inv.issue, 'type="date" dir="ltr"')
      + field(T('تاريخ الاستحقاق', 'Due date'), 'due', inv.due, 'type="date" dir="ltr"')
      + field(T('العملة', 'Currency'), 'currency', MQMONEY.cur(inv.currency), 'dir="ltr" maxlength="3"')
      + field(T('نسبة الضريبة %', 'VAT rate %'), 'vatRate', inv.vatRate, 'type="number" step="any" min="0" max="100" dir="ltr"')
      + '</div><div class="mv-hint">' + esc(T('لو نسبة الضريبة فاضية، الفاتورة تُحسب من غير ضريبة.',
        'If the VAT rate is empty, the invoice is calculated with no VAT.')) + '</div></div>';

    var lines = '<div class="mv-card"><div class="mv-h">' + esc(T('السطور', 'Lines')) + '</div>'
      + '<div class="table-scroll"><table class="mini mv-lines">'
      + '<thead><tr><th class="num">#</th><th>' + esc(T('كود الصنف', 'Item code')) + '</th><th>' + esc(T('الوصف', 'Description')) + '</th>'
      + '<th>' + esc(T('الوحدة', 'Unit')) + '</th><th>' + esc(T('الكمية', 'Qty')) + '</th><th>' + esc(T('السعر', 'Price')) + '</th>'
      + '<th>' + esc(T('خصم %', 'Disc %')) + '</th><th>' + esc(T('إجمالي السطر', 'Line total')) + '</th><th></th></tr></thead>'
      + '<tbody id="mvLines">' + inv.items.map(lineRow).join('') + '</tbody></table></div>'
      + '<div class="mv-addline"><button class="btn sm ghost" type="button" data-act="addline">' + esc(T('+ سطر', '+ Line')) + '</button> '
      + '<button class="btn sm ghost" type="button" data-act="addline" data-preset="transport">' + esc(T('+ نقل', '+ Transport')) + '</button> '
      + '<button class="btn sm ghost" type="button" data-act="addline" data-preset="install">' + esc(T('+ تركيب', '+ Installation')) + '</button></div>'
      + '<div class="mv-hint">' + esc(T('النقل والتركيب سطور عادية: يُحسب عليهم الضريبة مثل أي بند، والإجمالي بيشملهم.',
        'Transport and installation are ordinary lines: the VAT applies to them like any other, and the total includes them.')) + '</div></div>';

    var sum = '<div class="mv-card mv-sum">'
      + '<div class="mv-s"><div class="k">' + esc(T('الإجمالي قبل الضريبة', 'Subtotal')) + '</div><div class="v num" id="mvNet">' + esc(money(t.net)) + '</div></div>'
      + '<div class="mv-s"><div class="k">' + esc(T('الضريبة', 'VAT')) + ' <span class="num" id="mvRate">' + esc(t.rate) + '</span>%</div><div class="v num" id="mvVat">' + esc(money(t.vat)) + '</div></div>'
      + '<div class="mv-s"><div class="k">' + esc(T('الإجمالي', 'Total')) + '</div><div class="v num" id="mvGross">' + esc(money(t.gross)) + '</div></div>'
      + '<div class="mv-s"><div class="k">' + esc(T('العملة', 'Currency')) + '</div><div class="v num" id="mvCur">' + esc(MQMONEY.cur(inv.currency)) + '</div></div>'
      + '</div>';

    var acts = '<div class="mv-actsbar">'
      + '<button class="btn primary" type="button" data-act="save">' + esc(T('حفظ الفاتورة', 'Save invoice')) + '</button>'
      + '<button class="btn" type="button" data-act="savecheck">' + esc(T('حفظ وافحصها', 'Save and check it')) + '</button>'
      + (isNew ? '' : '<button class="btn ghost" type="button" data-act="form-xlsx">' + esc(T('نزّل الملف', 'Download file')) + '</button>')
      + (isNew || inv.status !== 'draft' ? '' : '<button class="btn ghost" type="button" data-act="form-sent">' + esc(T('علّمها مرسلة', 'Mark sent')) + '</button>')
      + '<button class="btn ghost" type="button" data-act="back">' + esc(T('إلغاء', 'Cancel')) + '</button>'
      + (err ? '<span class="mv-err">' + esc(err) + '</span>' : '')
      + '</div>';

    return head + fields + lines + sum + acts
      + '<div class="mv-foot">' + esc(T('الملف ما يتنزّل بنفس شكل القالب التي الأداة بتقراه، فتقدر تفحصه فورًا.',
        'The downloaded file uses the same layout the checker reads, so you can check it right away.')) + '</div>';
  }

  /* ---------- قراءة الفورم ---------- */
  function captureForm() {
    var host = document.getElementById('mvBody');
    if (!host || !editing) return;
    if (!host.querySelector('.mv-grid')) return;   /* الفورم غير معروض */
    var inputs = host.querySelectorAll('.mv-grid [data-f]');
    Array.prototype.forEach.call(inputs, function (inp) {
      var k = inp.getAttribute('data-f');
      if (k) editing[k] = inp.value;
    });
    var rows = host.querySelectorAll('.mv-line');
    var items = [];
    Array.prototype.forEach.call(rows, function (tr) {
      var it = {};
      Array.prototype.forEach.call(tr.querySelectorAll('[data-f]'), function (inp) {
        it[inp.getAttribute('data-f')] = inp.value;
      });
      items.push(it);
    });
    editing.items = items;
  }

  function refreshTotals() {
    var host = document.getElementById('mvBody');
    if (!host || !editing) return;
    captureForm();
    var t = totals(editing);
    var rows = host.querySelectorAll('.mv-line');
    Array.prototype.forEach.call(rows, function (tr, i) {
      var cell = tr.querySelector('.mv-lt');
      if (cell) cell.textContent = money(lineCents(editing.items[i] || {}));
      var ix = tr.querySelector('.mv-ix');
      if (ix) ix.textContent = String(i + 1);
    });
    var set = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
    set('mvNet', money(t.net));
    set('mvVat', money(t.vat));
    set('mvGross', money(t.gross));
    set('mvRate', String(t.rate));
    set('mvCur', MQMONEY.cur(editing.currency));
  }

  /* ---------- الملفات ---------- */
  function invoiceSheet(inv) {
    var t = totals(inv);
    var rows = [
      [T('فاتورة إلكترونية', 'E-invoice')],
      [T('رقم الفاتورة', 'Invoice number'), inv.no || ''],
      [T('تاريخ الفاتورة', 'Invoice date'), inv.issue || ''],
      [T('اسم العميل', 'Customer name'), inv.customer || ''],
      [T('الرقم الضريبي للعميل', 'Customer tax number'), inv.tax || ''],
      [T('الإجمالي قبل الضريبة', 'Subtotal'), t.net / 100],
      [T('ضريبة القيمة المضافة', 'VAT'), t.vat / 100],
      [T('الإجمالي المستحق', 'Amount due'), t.gross / 100],
      [],
      ['#', T('كود الصنف', 'Item code'), T('وصف الصنف', 'Item description'), T('الوحدة', 'Unit'),
       T('الكمية', 'Quantity'), T('سعر الوحدة', 'Unit price'), T('الخصم', 'Discount'),
       T('إجمالي السطر', 'Line total'), T('ضريبة السطر', 'Line VAT')]
    ];
    (inv.items || []).forEach(function (it, i) {
      var lc = lineCents(it);
      var lv = Math.round(lc * t.rate / 100);
      rows.push([i + 1, it.code || '', it.desc || '', it.unit || '',
        Number(it.qty) || 0, Number(it.price) || 0, Number(it.disc) || '',
        lc / 100, lv / 100]);
    });
    return rows;
  }
  function invoiceFile(inv) {
    if (typeof XLSX === 'undefined') return null;
    var wb = XLSX.utils.book_new();
    var ws = XLSX.utils.aoa_to_sheet(invoiceSheet(inv));
    XLSX.utils.book_append_sheet(wb, ws, 'Invoice');
    var name = (inv.no ? String(inv.no).replace(/[^\w\u0621-\u064A\-]+/g, '_') : 'invoice') + '.xlsx';
    var buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    return { blob: new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name: name };
  }
  function download(inv) {
    var f = invoiceFile(inv);
    if (!f) { flash = T('مكتبة الإكسل غير محمّلة.', 'The spreadsheet library is not loaded.'); render(); return; }
    var url = URL.createObjectURL(f.blob);
    var a = document.createElement('a');
    a.href = url; a.download = f.name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 2000);
    flash = T('الملف نزل: ' + f.name, 'Downloaded: ' + f.name);
    render();
  }
  function checkIt(inv) {
    var f = invoiceFile(inv);
    if (!f) { flash = T('مكتبة الإكسل غير محمّلة.', 'The spreadsheet library is not loaded.'); render(); return; }
    if (typeof window.loadFiles !== 'function') { flash = T('أداة الفحص غير موجودة على الصفحة.', 'The checker is not available on this page.'); render(); return; }
    try {
      var file = new File([f.blob], f.name, { type: f.blob.type });
      window.loadFiles([file]);
    } catch (e) {
      flash = T('مقدرناش نفتح الملف في الفحص: ' + (e && e.message ? e.message : ''), 'Could not open the file in the checker: ' + (e && e.message ? e.message : ''));
      render();
    }
  }

  /* ---------- أفعال ---------- */
  function byId(id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function upsert(inv) {
    inv.updatedAt = new Date().toISOString();
    var i = -1;
    for (var j = 0; j < list.length; j++) if (list[j].id === inv.id) { i = j; break; }
    if (i < 0) list.push(inv); else list[i] = inv;
    saveLocal();
    sortList();
    push(inv);
  }
  function save() {
    var inv = editing;
    if (!inv) return;
    captureForm();
    var items = (inv.items || []).filter(function (it) {
      return String(it.desc || '').trim() || String(it.code || '').trim()
        || (it.qty !== '' && it.qty != null) || (it.price !== '' && it.price != null);
    });
    if (!items.length) { err = T('محتاج سطر واحد على الأقل فيه وصف أو كمية وسعر.', 'You need at least one line with a description, or a quantity and price.'); render(); return; }
    if (!String(inv.customer || '').trim()) { err = T('اكتب اسم العميل.', 'Enter the customer name.'); render(); return; }
    var bad = items.filter(function (it) { return it.qty === '' || it.price === '' || it.qty == null || it.price == null; })[0];
    if (bad) { err = T('فيه سطر من غير كمية أو سعر. كمّل السطور أو امسحها.', 'A line has no quantity or price. Complete it or remove it.'); render(); return; }
    err = '';
    inv.items = items;
    upsert(inv);
    flash = T('الفاتورة اتحفظت.', 'Invoice saved.');
    view = 'list';
    editing = null;
    render();
  }
  function setStatus(id, st) {
    var inv = byId(id);
    if (!inv) return;
    inv.status = st;
    if (st === 'paid') inv.paidAt = new Date().toISOString();
    upsert(inv);
    flash = st === 'paid' ? T('اتعلّمت مدفوعة.', 'Marked paid.') : T('اتعلّمت مرسلة.', 'Marked sent.');
    render();
  }
  function remove(id) {
    var inv = byId(id);
    if (!inv) return;
    var ok = window.confirm(T('تمسح الفاتورة ' + (inv.no || '') + ' من القائمة؟', 'Delete invoice ' + (inv.no || '') + ' from the list?'));
    if (!ok) return;
    list = list.filter(function (x) { return x.id !== id; });
    saveLocal();
    pushDelete(id);
    flash = T('اتمسحت.', 'Deleted.');
    render();
  }
  function copyText(inv) {
    var txt = remindText(inv);
    var done = function () { flash = T('النص اتنسخ.', 'Text copied.'); render(); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done).catch(function () { fallbackCopy(txt, done); });
    } else fallbackCopy(txt, done);
  }
  function fallbackCopy(txt, done) {
    var ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { flash = T('مقدرناش ننسخ.', 'Could not copy.'); render(); }
    ta.remove();
  }

  function onClick(e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b) return;
    var act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
    if (act === 'new') { editing = blankInvoice(); view = 'form'; err = ''; render(); }
    else if (act === 'back') { view = 'list'; editing = null; err = ''; render(); }
    else if (act === 'edit') { var inv = byId(id); if (inv) { editing = JSON.parse(JSON.stringify(inv)); view = 'form'; err = ''; render(); } }
    else if (act === 'save') save();
    else if (act === 'savecheck') { var keep = editing; save(); if (!editing && keep && list.some(function (x) { return x.id === keep.id; })) checkIt(keep); }
    else if (act === 'addline') {
      captureForm();
      editing.items = editing.items || [];
      var preset = b.getAttribute('data-preset');
      var seed = { code: '', desc: '', unit: '', qty: '', price: '', disc: '' };
      if (preset === 'transport') { seed.desc = T('النقل', 'Transport'); seed.unit = T('خدمة', 'Service'); seed.qty = '1'; }
      if (preset === 'install') { seed.desc = T('التركيب', 'Installation'); seed.unit = T('خدمة', 'Service'); seed.qty = '1'; }
      editing.items.push(seed);
      var tb = document.getElementById('mvLines');
      if (tb) {
        var tr = document.createElement('tbody');
        tr.innerHTML = lineRow(editing.items[editing.items.length - 1], editing.items.length - 1);
        tb.appendChild(tr.firstChild);
      }
      refreshTotals();
    }
    else if (act === 'delline') {
      var row = b.closest('tr');
      if (row && row.parentNode) row.parentNode.removeChild(row);
      captureForm();
      refreshTotals();
    }
    else if (act === 'sent') setStatus(id, 'sent');
    else if (act === 'form-xlsx') { captureForm(); if (editing) download(editing); }
    else if (act === 'form-sent') { captureForm(); if (editing) { editing.status = 'sent'; upsert(editing); flash = T('اتعلّمت مرسلة.', 'Marked sent.'); render(); } }
    else if (act === 'paid') setStatus(id, 'paid');
    else if (act === 'xlsx') { var i2 = byId(id); if (i2) download(i2); }
    else if (act === 'check') { var i3 = byId(id); if (i3) checkIt(i3); }
    else if (act === 'del') remove(id);
    else if (act === 'copy') { var i4 = byId(id); if (i4) copyText(i4); }
  }

  function onInput(e) {
    if (view !== 'form') return;
    var t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.getAttribute('data-f')) refreshTotals();
  }

  /* ---------- الرسم ---------- */
  function render() {
    var host = document.getElementById('mvBody');
    if (!host) return;
    ensureLoaded();
    if (view === 'form') captureForm();
    sortList();
    var html = view === 'form' ? formView() : listView();
    host.innerHTML = html;
    if (view === 'form') refreshTotals();
    if (!host.dataset.mvWired) {
      host.dataset.mvWired = '1';
      host.addEventListener('click', onClick);
      host.addEventListener('input', onInput);
    }
    flash = '';
    if (view === 'list' && !pulled) {
      pulled = true;
      pull().then(function (changed) { render(); });
    }
  }

  window.MadqInvoices = { render: render };
  window.madqModules = window.madqModules || {};
  window.madqModules.invoices = render;

  function mount() {
    var b = document.getElementById('btnInvoices');
    if (b && typeof window.go === 'function') b.onclick = function () { window.go('invoices'); };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
