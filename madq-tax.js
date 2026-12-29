/* ==========================================================================
   مدقق · الفحص الضريبي
   سبع شاشات على نفس بيانات الفاتورة التي الأداة بتقراها:
   1) قواعد فحص عامة لأي فاتورة من أي بلد (بيانات الطرفين، الرقم الضريبي، التكويد،
      التوقيع الإلكتروني، التاريخ داخل الفترة، النسبة) على معايير مفتوحة عالمية
   2) تدقيق على مستوى السطر (مجموع السطر، ضريبة السطر، التقريب، الخصم قبل/بعد الضريبة)
   3) مطابقة ثلاثية (فاتورة / أمر شراء / إذن استلام)
   4) تسلسل أرقام الفواتير (ناقص، مكرر، خارج التسلسل) من السجل الموجود
   5) «اسأل فاتورتك» · سؤال بالعربي، والإجابة بأرقام من الملف نفسه
   6) لوحة الشهر (المصروف الضريبي، أكبر الموردين، أنواع الأخطاء، اتجاه 6 شهور)
   7) تقرير للمراجع (طباعة/PDF + لينك بيقف عن العمل بعد مدة)

   لا يوجد رقم بيتكتب بالإيد هنا: كل رقم محسوب من الملف أو من السجل.
   والقواعد كلها مربوطة بمصدرها المكتوب، وأي شيء غير موثّقة تظهر «اتخطت» غير «خطأ».
   ========================================================================== */
(function () {
  'use strict';

  var KEY = 'madq.tax.v1';          // سجل الفحص الضريبي: الأرقام وأنواع الملاحظات
  var UI = 'madq.tax.ui';           // آخر تاب مفتوح
  var TOL = 0.05;                   // فرق التقريب المقبول

  var st = {
    tab: 'rules', period: '', rate: '', taxLen: '', po: null, grn: null, err: '',
    q: '', a: null, days: 7, flash: '', link: ''
  };
  try {
    var u = JSON.parse(localStorage.getItem(UI) || '{}');
    if (u && typeof u === 'object') {
      if (u.tab) st.tab = u.tab;
      if (u.rate !== undefined) st.rate = u.rate;
      if (u.taxLen !== undefined) st.taxLen = u.taxLen;
      if (u.days) st.days = Number(u.days) || 7;
    }
  } catch (e) {}

  /* ---------- أدوات صغيرة ---------- */
  function t(ar, en, v) {
    if (typeof window.T === 'function') return window.T(ar, en, v);
    var s = ar;
    if (v) Object.keys(v).forEach(function (k) { s = s.split('{' + k + '}').join(v[k]); });
    return s;
  }
  function E(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function n2(v) {
    if (typeof toNum === 'function') return toNum(v);
    var x = parseFloat(String(v == null ? '' : v).replace(/,/g, ''));
    return isFinite(x) ? x : null;
  }
  function r2(v) { return Math.round((v + Number.EPSILON) * 100) / 100; }
  function fmt(n) { return (n == null || !isFinite(n)) ? '·' : Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function fmt2(n) { return (n == null || !isFinite(n)) ? '·' : Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function nowStamp() { var d = new Date(); return d.toISOString().slice(0, 19).replace('T', ' '); }
  function monthKey(ms) { var d = new Date(ms); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function monthLabel(k) {
    var p = String(k || '').split('-'), y = Number(p[0]), m = Number(p[1]);
    if (!y || !m) return k;
    var names = (typeof LANG !== 'undefined' && LANG === 'en')
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      : ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    return names[m - 1] + ' ' + y;
  }
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\w\u0621-\u064A0-9]+/g, ' ').trim();
  }
  function latin(v) {
    return String(v == null ? '' : v).replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }

  /* ---------- الفاتورة التي مفتوحة الآن ---------- */
  function invNow() {
    try { if (typeof CUR === 'function') return CUR(); } catch (e) {}
    try { if (typeof S !== 'undefined' && S && S.invoices) return S.invoices[S.cur] || null; } catch (e2) {}
    return null;
  }
  function hasInv(i) { return !!(i && i.lines && i.lines.length); }
  function rateOf(i) {
    if (!i) return null;
    var h = n2(i.hdr && i.hdr.vatRate);
    if (h != null && h > 0) return h;
    var p = n2(i.profile && i.profile.vatRate);
    if (p != null && p > 0) return p;
    if (st.rate != null && st.rate !== '' && isFinite(Number(st.rate))) return Number(st.rate);
    return null;
  }
  function dpOf2(i) { var d = Number(i && i.profile && i.profile.decimals); return (d >= 0 && d <= 4) ? d : 2; }
  function curCode(i) { return String((i && i.profile && i.profile.currency) || (i && i.hdr && i.hdr.currency) || '').trim(); }
  function money2(n, i) { return fmt2(n) + (curCode(i) ? ' ' + curCode(i) : ''); }
  function netOf(i) {
    if (!i) return null;
    if (i.sums && isFinite(i.sums.net)) return r2(i.sums.net);
    var s = 0, any = false;
    (i.lines || []).forEach(function (l) {
      var v = (l.lt != null) ? n2(l.lt) : ((l.qty != null && l.price != null) ? r2(n2(l.qty) * n2(l.price) - (n2(l.disc) || 0)) : null);
      if (v != null) { s += v; any = true; }
    });
    return any ? r2(s) : null;
  }
  function vatOf(i) {
    if (!i) return null;
    if (i.sums) {
      if (i.sums.expVat != null && isFinite(i.sums.expVat)) return r2(i.sums.expVat);
      if (i.sums.vat != null && isFinite(i.sums.vat)) return r2(i.sums.vat);
    }
    var rt = rateOf(i), net = netOf(i);
    return (rt != null && net != null) ? r2(net * rt / 100) : null;
  }
  function grossOf(i) {
    var net = netOf(i), vat = vatOf(i);
    if (net == null) return null;
    return r2(net + (vat == null ? 0 : vat));
  }
  function findCount(i, sev) {
    return (i && i.findings ? i.findings.filter(function (f) { return f.sev === sev; }).length : 0);
  }
  function invNoOf(i) { return String((i && i.hdr && i.hdr.invoiceNo) || '').trim(); }
  function partyOf(i) { return String((i && i.hdr && (i.hdr.customer || i.hdr.vendor)) || '').trim(); }
  function dateOf(i) { return String((i && i.hdr && i.hdr.date) || '').trim(); }
  function dateObj(i) {
    if (typeof parseDateLoose === 'function') { try { return parseDateLoose(dateOf(i)); } catch (e) {} }
    var d = new Date(dateOf(i));
    return isNaN(d.getTime()) ? null : d;
  }

  /* ---------- السجل: كل فحص بيتسجل بأرقامه ---------- */
  function loadStore() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || '{}');
      return { checks: Array.isArray(d.checks) ? d.checks : [] };
    } catch (e) { return { checks: [] }; }
  }
  function saveStore(d) {
    try { localStorage.setItem(KEY, JSON.stringify({ checks: d.checks.slice(-2000) })); } catch (e) {}
  }
  function recKeyOf(i) {
    return [String(i.fileName || ''), String(i.sheetName || ''), invNoOf(i)].join('::');
  }
  function record(i) {
    if (!i || !i.lines || !i.lines.length || !Array.isArray(i.findings)) return;
    var d = loadStore();
    var types = {};
    (i.findings || []).forEach(function (f) {
      var k = String(f.type || '').trim();
      if (!k) return;
      types[k] = (types[k] || 0) + 1;
    });
    var rec = {
      ts: Date.now(),
      key: recKeyOf(i),
      fileName: String(i.fileName || ''), sheetName: String(i.sheetName || ''),
      invoiceNo: invNoOf(i), date: dateOf(i), party: partyOf(i),
      profile: String((i.profile && i.profile.key) || ''),
      lines: (i.lines || []).length,
      net: netOf(i), vat: vatOf(i), gross: grossOf(i), rate: rateOf(i),
      findings: (i.findings || []).length, bad: findCount(i, 'bad'), warn: findCount(i, 'warn'),
      types: types
    };
    var at = -1;
    for (var k = d.checks.length - 1; k >= 0; k--) {
      if (d.checks[k] && d.checks[k].key === rec.key) { at = k; break; }
    }
    if (at >= 0) {
      rec.ts = d.checks[at].ts || rec.ts;
      d.checks[at] = rec;
    } else {
      d.checks.push(rec);
    }
    saveStore(d);
  }
  function hookRunChecks() {
    if (typeof window.runChecks !== 'function' || window.runChecks.__mtHooked) return;
    var orig = window.runChecks;
    var wrapped = function (inv) {
      var res = orig.apply(this, arguments);
      try { record(inv); } catch (e) { if (window.console) console.warn('madq-tax', e); }
      return res;
    };
    wrapped.__mtHooked = true;
    window.runChecks = wrapped;
  }

  /* ---------- قواعد الفحص: عامة، من غير أي بلد معيّن ---------- */
  var SRC_PEPPOL = 'https://docs.peppol.eu/poacc/billing/3.0/';
  var SRC_GS1 = 'https://www.gs1.org/standards/id-keys/gtin';
  var SRC_UBL = 'https://docs.oasis-open.org/ubl/UBL-2.1.html';

  function gs1ok(code) {
    var s = latin(code).replace(/\D/g, '');
    if (s.length !== 13 && s.length !== 14) return null;
    var digits = s.split('').map(Number);
    var check = digits.pop();
    var sum = 0;
    digits.reverse().forEach(function (d, idx) { sum += d * (idx % 2 === 0 ? 3 : 1); });
    var calc = (10 - (sum % 10)) % 10;
    return calc === check;
  }
  /* المعايير ما تتطبق: التي مكتوب في ملف الفاتورة، وبعده التي المستخدم كتبه فوق. لا يوجد أي بلد مفترض. */
  function refParams(i) {
    var p = (i && i.profile) || {};
    var rate = Number(p.vatRate) > 0 ? Number(p.vatRate) : (n2(i && i.hdr && i.hdr.vatRate) > 0 ? n2(i.hdr.vatRate) : null);
    if (rate == null && st.rate != null && st.rate !== '' && isFinite(Number(st.rate))) rate = Number(st.rate);
    var taxNoLen = Number(p.taxNoLen) > 0 ? Number(p.taxNoLen) : null;
    if (!taxNoLen && st.taxLen != null && st.taxLen !== '' && Number(st.taxLen) > 0) taxNoLen = Number(st.taxLen);
    return {
      rate: rate,
      codeLen: Number(p.codeLen) > 0 ? Number(p.codeLen) : null,
      taxNoLen: taxNoLen,
      scheme: (p.checkScheme && p.checkScheme !== 'none') ? p.checkScheme : null,
      digitsOnly: p.taxNoShape === 'digits'
    };
  }
  function periodOf(i) {
    if (st.period) return st.period;
    var d = dateObj(i);
    if (d) return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2);
    return new Date().toISOString().slice(0, 7);
  }
  function inPeriod(i, per) {
    var d = dateObj(i);
    if (!d || !per) return null;
    var k = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2);
    return k === per;
  }
  function dupNumbers() {
    var d = loadStore(), map = {};
    d.checks.forEach(function (c) {
      var k = norm(c.invoiceNo);
      if (!k) return;
      map[k] = map[k] || [];
      map[k].push(c);
    });
    return map;
  }
  function runRules(i) {
    var out = [];
    var ref = refParams(i);
    var rt = ref.rate, net = netOf(i), vat = vatOf(i);
    var lines = i.lines || [];

    /* R1 رقم الفاتورة */
    var no = invNoOf(i);
    var same = no ? (dupNumbers()[norm(no)] || []).filter(function (c) { return c.key !== recKeyOf(i); }) : [];
    if (!no) {
      out.push({ id: 'R1', sev: 'bad', title: t('رقم الفاتورة', 'Invoice number'), why: t('الفاتورة مفيهاش رقم.', 'The invoice has no number.'), fix: t('اكتب رقم الفاتورة مثل ما هو في نظامك.', 'Enter the invoice number as it is in your system.'), ref: t('رقم فريد لكل فاتورة', 'one unique number per invoice'), src: SRC_UBL });
    } else if (same.length) {
      out.push({
        id: 'R1', sev: 'bad', title: t('رقم الفاتورة', 'Invoice number'),
        why: t('الرقم «{no}» متسجل قبل كذلك {n} مرة في السجل (آخر مرة: {d}).', 'The number "{no}" is already in the record {n} time(s) (last: {d}).', { no: no, n: same.length, d: String(same[same.length - 1].date || '—') }),
        fix: t('لو هذه فاتورة تانية بنفس الرقم، الرقم لازم يتغيّر. ولو نفس الفاتورة، هذه تكرار في الأرشيف.', 'If this is a different invoice with the same number, the number must change. If it is the same invoice, this is a duplicate in the archive.'),
        ref: t('رقم فريد لكل فاتورة', 'one unique number per invoice'), src: SRC_UBL
      });
    } else {
      out.push({ id: 'R1', sev: 'ok', title: t('رقم الفاتورة', 'Invoice number'), why: t('الرقم «{no}» موجود وغير متسجل قبل كذلك.', 'The number "{no}" is present and not already in the record.', { no: no }), ref: t('رقم فريد لكل فاتورة', 'one unique number per invoice'), src: SRC_UBL });
    }

    /* R2 تاريخ الإصدار */
    var per = periodOf(i);
    var dObj = dateObj(i);
    if (!dateOf(i)) {
      out.push({ id: 'R2', sev: 'bad', title: t('تاريخ الإصدار داخل الفترة', 'Issue date inside the period'), why: t('الفاتورة مفيهاش تاريخ إصدار.', 'The invoice has no issue date.'), fix: t('اكتب تاريخ الإصدار.', 'Enter the issue date.'), ref: t('الفترة: {p}', 'Period: {p}', { p: monthLabel(per) }), src: SRC_UBL });
    } else if (!dObj) {
      out.push({ id: 'R2', sev: 'warn', title: t('تاريخ الإصدار داخل الفترة', 'Issue date inside the period'), why: t('التاريخ «{v}» لا صيغة أقدر أقراها.', 'The date "{v}" is not in a format I can read.', { v: dateOf(i) }), fix: t('اكتب التاريخ مثل 2026-12-02.', 'Write the date as 2026-12-02.'), ref: t('الفترة: {p}', 'Period: {p}', { p: monthLabel(per) }), src: SRC_UBL });
    } else if (inPeriod(i, per) === false) {
      out.push({ id: 'R2', sev: 'bad', title: t('تاريخ الإصدار داخل الفترة', 'Issue date inside the period'), why: t('تاريخ الفاتورة {d} برّه الفترة المختارة ({p}).', 'The invoice date {d} is outside the selected period ({p}).', { d: dateOf(i), p: monthLabel(per) }), fix: t('غيّر الفترة من فوق، أو راجع تاريخ الفاتورة.', 'Change the period above, or check the invoice date.'), ref: t('الفترة: {p}', 'Period: {p}', { p: monthLabel(per) }), src: SRC_UBL });
    } else {
      out.push({ id: 'R2', sev: 'ok', title: t('تاريخ الإصدار داخل الفترة', 'Issue date inside the period'), why: t('التاريخ {d} جوه الفترة {p}.', 'The date {d} falls inside {p}.', { d: dateOf(i), p: monthLabel(per) }), ref: t('الفترة: {p}', 'Period: {p}', { p: monthLabel(per) }), src: SRC_UBL });
    }

    /* R3 بيانات الطرف الآخر */
    var party = partyOf(i);
    if (!party) {
      out.push({ id: 'R3', sev: 'bad', title: t('اسم الطرف الآخر', 'Other party name'), why: t('لا يوجد اسم للطرف التاني (المورّد أو العميل) في الفاتورة.', 'The invoice carries no name for the other party (supplier or customer).'), fix: t('اكتب اسم الطرف التاني مثل ما هو مسجل عندك.', 'Enter the other party name as registered with you.'), ref: t('بيانات الطرفين في الفاتورة', 'both parties named on the invoice'), src: SRC_PEPPOL });
    } else if (party.length < 3) {
      out.push({ id: 'R3', sev: 'warn', title: t('اسم الطرف الآخر', 'Other party name'), why: t('الاسم «{v}» قصير جدًا.', 'The name "{v}" is very short.', { v: party }), fix: t('راجع الاسم.', 'Check the name.'), ref: t('بيانات الطرفين في الفاتورة', 'both parties named on the invoice'), src: SRC_PEPPOL });
    } else {
      out.push({ id: 'R3', sev: 'ok', title: t('اسم الطرف الآخر', 'Other party name'), why: t('الاسم مكتوب: {v}.', 'The name is present: {v}.', { v: party }), ref: t('بيانات الطرفين في الفاتورة', 'both parties named on the invoice'), src: SRC_PEPPOL });
    }

    /* R4 الرقم الضريبي */
    var taxNo = latin(i.hdr && i.hdr.taxNo).replace(/\s/g, '');
    if (!taxNo) {
      out.push({ id: 'R4', sev: 'bad', title: t('الرقم الضريبي', 'Tax registration number'), why: t('الفاتورة مفيهاش رقم ضريبي.', 'The invoice carries no tax number.'), fix: t('اكتب الرقم الضريبي للطرف التاني في خانته.', 'Enter the other party tax number in its field.'), ref: t('الرقم الضريبي للطرفين', 'tax number for both parties'), src: SRC_PEPPOL });
    } else if (ref.digitsOnly && !/^\d+$/.test(taxNo)) {
      out.push({ id: 'R4', sev: 'bad', title: t('الرقم الضريبي', 'Tax registration number'), why: t('الرقم فيه حروف أو رموز: «{v}»، والمعيار عندك أرقام فقط.', 'The number contains letters or symbols: "{v}", and your standard is digits only.', { v: taxNo }), fix: t('خليه أرقام فقط، أو غيّر الشكل في معايير الفحص.', 'Make it digits only, or change the shape in the check settings.'), ref: t('أرقام فقط', 'digits only'), src: SRC_PEPPOL });
    } else if (ref.taxNoLen && taxNo.length !== ref.taxNoLen) {
      out.push({ id: 'R4', sev: 'bad', title: t('الرقم الضريبي', 'Tax registration number'), why: t('الرقم {a} خانة، والطول التي محدد {b}.', 'The number is {a} characters and the set length is {b}.', { a: taxNo.length, b: ref.taxNoLen }), fix: t('راجع الرقم، أو غيّر الطول من فوق.', 'Check the number, or change the length above.'), ref: t('الطول: {n} خانة', 'length: {n} characters', { n: ref.taxNoLen }), src: SRC_PEPPOL });
    } else if (!ref.taxNoLen) {
      out.push({ id: 'R4', sev: 'note', title: t('الرقم الضريبي', 'Tax registration number'), why: t('الرقم موجود ({v})، فقط لا يوجد طول أو شكل محدد أقارن بيه. حدد الطول من فوق لو عندك معيار.', 'The number is present ({v}), but no length or shape is set to compare against. Set the length above if you have a standard.', { v: taxNo }), ref: t('الطول غير محدد', 'length not set'), src: SRC_PEPPOL });
    } else {
      out.push({ id: 'R4', sev: 'ok', title: t('الرقم الضريبي', 'Tax registration number'), why: t('الرقم {n} خانة، وهذا الطول المحدد.', 'The number is {n} characters, the set length.', { n: taxNo.length }), ref: t('الطول: {n} خانة', 'length: {n} characters', { n: ref.taxNoLen }), src: SRC_PEPPOL });
    }

    /* R5 تكويد الأصناف */
    var noCode = lines.filter(function (l) { return !String(l.code == null ? '' : l.code).trim(); });
    if (!lines.length) {
      out.push({ id: 'R5', sev: 'note', title: t('تكويد الأصناف', 'Item coding'), why: t('لا يوجد سطور في الفاتورة، فالتكويد مااتفحصش.', 'The invoice has no lines, so coding was not checked.'), ref: t('كود لكل سطر', 'a code on every line'), src: SRC_GS1 });
    } else if (!noCode.length) {
      out.push({ id: 'R5', sev: 'ok', title: t('تكويد الأصناف', 'Item coding'), why: t('كل السطور ({n}) ليها كود صنف مكتوب.', 'All {n} lines carry an item code.', { n: lines.length }), ref: t('كود لكل سطر', 'a code on every line'), src: SRC_GS1 });
    } else {
      out.push({
        id: 'R5', sev: 'bad', title: t('تكويد الأصناف', 'Item coding'),
        why: t('{n} من {m} سطر من غير كود صنف (السطور: {rows}).', '{n} of {m} lines have no item code (rows: {rows}).', { n: noCode.length, m: lines.length, rows: noCode.slice(0, 6).map(function (l) { return l.rowNo; }).join('، ') }),
        fix: t('اكتب كود كل صنف في عمود الكود.', 'Write each item code in the code column.'),
        ref: t('كود لكل سطر', 'a code on every line'), src: SRC_GS1
      });
    }

    /* R6 شكل الكود */
    var withCode = lines.filter(function (l) { return String(l.code == null ? '' : l.code).trim(); });
    var wrongLen = ref.codeLen ? withCode.filter(function (l) { return latin(l.code).replace(/\D/g, '').length !== ref.codeLen; }) : [];
    var badCheck = withCode.filter(function (l) { var g = gs1ok(l.code); return g === false; });
    if (!withCode.length) {
      out.push({ id: 'R6', sev: 'note', title: t('شكل كود الصنف', 'Item code format'), why: t('لا يوجد أكواد في الملف، فشكل الكود مااتفحصش.', 'The file has no codes, so the code format was not checked.'), ref: t('معيار GS1', 'GS1 standard'), src: SRC_GS1 });
    } else if (!wrongLen.length && !badCheck.length) {
      out.push({ id: 'R6', sev: 'ok', title: t('شكل كود الصنف', 'Item code format'), why: t('كل الأكواد سليمة' + (ref.codeLen ? ' وطولها {n} رقم' : '') + '، ورقم التحقق (GS1) صح في الأكواد التي 13 أو 14 رقم.', 'Every code is valid' + (ref.codeLen ? ' and {n} digits long' : '') + ', and the GS1 check digit is right on the 13- or 14-digit codes.', { n: ref.codeLen }), ref: t('معيار GS1', 'GS1 standard'), src: SRC_GS1 });
    } else {
      var parts = [];
      if (wrongLen.length) parts.push(t('{n} كود طوله غير {m} رقم', '{n} codes are not {m} digits', { n: wrongLen.length, m: ref.codeLen }));
      if (badCheck.length) parts.push(t('{n} كود رقم التحقق فيه غلط (GS1)', '{n} codes have a wrong GS1 check digit', { n: badCheck.length }));
      out.push({ id: 'R6', sev: 'warn', title: t('شكل كود الصنف', 'Item code format'), why: parts.join(' · ') + '.', fix: t('راجع الأكواد هذه مع مصدر التكويد عندك.', 'Check these codes against your coding source.'), ref: t('معيار GS1', 'GS1 standard'), src: SRC_GS1 });
    }

    /* R7 نسبة الضريبة */
    if (rt == null) {
      out.push({ id: 'R7', sev: 'note', title: t('نسبة الضريبة', 'VAT rate'), why: t('لا يوجد نسبة ضريبة في الفاتورة ولا في المعايير، فلا يوجد نسبة أقارن بيها. اكتب النسبة المرجعية من فوق لو عندك واحدة.', 'There is no VAT rate on the invoice or in the settings, so there is nothing to compare against. Enter a reference rate above if you have one.'), ref: t('نسبة مرجعية', 'a reference rate'), src: SRC_PEPPOL });
    } else if (net != null && net > 0 && vat != null) {
      var eff = Math.round((vat / net) * 10000) / 100;
      if (Math.abs(eff - rt) <= 0.01) {
        out.push({ id: 'R7', sev: 'ok', title: t('نسبة الضريبة', 'VAT rate'), why: t('الضريبة على الفاتورة {v}، أي {p}% من الصافي، مطابقة للنسبة المرجعية.', 'Invoice VAT is {v}, which is {p}% of the subtotal, matching the reference rate.', { v: money2(vat, i), p: rt }), ref: t('النسبة: {p}%', 'Rate: {p}%', { p: rt }), src: SRC_PEPPOL });
      } else {
        out.push({
          id: 'R7', sev: 'bad', title: t('نسبة الضريبة', 'VAT rate'),
          why: t('الضريبة المحسوبة {p}% من الصافي ({v} على {n})، والنسبة المرجعية {w}%. الفرق {d}.', 'The VAT works out to {p}% of the subtotal ({v} on {n}) while the reference rate is {w}%. The difference is {d}.', { p: eff, v: money2(vat, i), n: money2(net, i), w: rt, d: money2(Math.abs(r2(vat - net * rt / 100)), i) }),
          fix: t('راجع الضريبة على الفاتورة وعلى السطور.', 'Check the VAT on the invoice and on the lines.'),
          ref: t('النسبة: {p}%', 'Rate: {p}%', { p: rt }), src: SRC_PEPPOL
        });
      }
    } else {
      out.push({ id: 'R7', sev: 'note', title: t('نسبة الضريبة', 'VAT rate'), why: t('لا يوجد صافي أو ضريبة كفاية لحساب النسبة.', 'There is not enough subtotal or VAT to compute the rate.'), ref: t('النسبة: {p}%', 'Rate: {p}%', { p: rt }), src: SRC_PEPPOL });
    }

    /* R8 الختم أو التوقيع الإلكتروني */
    out.push({
      id: 'R8', sev: 'note', title: t('الختم أو التوقيع الإلكتروني', 'Electronic seal or signature'),
      why: t('الملف التي معانا جدول بيانات، ومفيهوش ختم ولا توقيع إلكتروني. الختم بيتضاف وقت الإصدار من نظام الفوترة نفسه، وأداة مدقق بتفحص البيانات وغير بتوقّع مكان حد.', 'The file we have is a spreadsheet with no electronic seal or signature. The seal is added at issue time by the billing system itself; Mudaqqiq checks the data and does not sign on anyone\u2019s behalf.'),
      fix: t('لو الفاتورة هذه هتتبعت لنظام أو جهة بتطلب توقيع إلكتروني، اتأكد إن نظام الإصدار بيختمها قبل الإرسال.', 'If this invoice goes to a system or a party that requires an electronic signature, make sure the issuing system seals it before sending.'),
      ref: t('توقيع أو ختم إلكتروني للفاتورة', 'an electronic signature or seal on the invoice'), src: SRC_PEPPOL
    });

    /* R9 العملة */
    var cur = curCode(i);
    if (!cur) {
      out.push({ id: 'R9', sev: 'warn', title: t('عملة الفاتورة', 'Invoice currency'), why: t('لا يوجد عملة مكتوبة في الفاتورة، والمبالغ من غير عملة غير واضحة للطرف التاني.', 'No currency is written on the invoice, and amounts without a currency are unclear to the other party.'), fix: t('اكتب العملة (مثل USD أو EUR أو أي عملة تتعاملوا بيها).', 'Write the currency (such as USD, EUR or whatever you trade in).'), ref: t('عملة الفاتورة', 'invoice currency'), src: SRC_PEPPOL });
    } else {
      out.push({ id: 'R9', sev: 'ok', title: t('عملة الفاتورة', 'Invoice currency'), why: t('العملة مكتوبة: {v}.', 'The currency is present: {v}.', { v: cur }), ref: t('عملة الفاتورة', 'invoice currency'), src: SRC_PEPPOL });
    }

    return out;
  }

  /* ---------- تدقيق على مستوى السطر ---------- */
  function lineAudit(i) {
    var rt = rateOf(i), dp = dpOf2(i);
    var rows = [];
    (i.lines || []).forEach(function (l) {
      var q = n2(l.qty), p = n2(l.price), disc = n2(l.disc) || 0;
      var stated = (l.lt == null || l.lt === '') ? null : n2(l.lt);
      var calc = (q != null && p != null) ? r2(q * p) : null;
      var netCalc = (calc != null) ? r2(calc - disc) : null;
      var diff = (stated != null && netCalc != null) ? r2(stated - netCalc) : null;
      var statedVat = (l.lv == null || l.lv === '') ? null : n2(l.lv);
      var vatCalc = (netCalc != null && rt != null) ? r2(netCalc * rt / 100) : null;
      var vatDiff = (statedVat != null && vatCalc != null) ? r2(statedVat - vatCalc) : null;
      var vatAfter = (calc != null && rt != null) ? r2(calc * rt / 100) : null;
      var discTiming = '';
      if (statedVat != null && vatCalc != null && vatAfter != null && disc) {
        if (Math.abs(statedVat - vatCalc) <= TOL && Math.abs(statedVat - vatAfter) > TOL) discTiming = 'before';
        else if (Math.abs(statedVat - vatAfter) <= TOL && Math.abs(statedVat - vatCalc) > TOL) discTiming = 'after';
      }
      var verdict = 'ok';
      if (stated == null) verdict = 'none';
      else if (diff == null) verdict = 'none';
      else if (Math.abs(diff) <= TOL) verdict = (vatDiff != null && Math.abs(vatDiff) > TOL) ? 'vat' : 'ok';
      else verdict = 'bad';
      rows.push({
        rowNo: l.rowNo, code: l.code, desc: l.desc, qty: q, price: p, disc: disc,
        calc: calc, netCalc: netCalc, stated: stated, diff: diff,
        statedVat: statedVat, vatCalc: vatCalc, vatDiff: vatDiff, discTiming: discTiming, verdict: verdict
      });
    });
    var sum = {
      n: rows.length,
      ok: rows.filter(function (r) { return r.verdict === 'ok'; }).length,
      rounding: rows.filter(function (r) { return r.verdict !== 'ok' && r.diff != null && Math.abs(r.diff) <= TOL; }).length,
      bad: rows.filter(function (r) { return r.verdict === 'bad'; }).length,
      vatOnly: rows.filter(function (r) { return r.verdict === 'vat'; }).length,
      noTotal: rows.filter(function (r) { return r.verdict === 'none'; }).length,
      totalDiff: r2(rows.reduce(function (a, r) { return a + (r.diff == null ? 0 : r.diff); }, 0)),
      before: rows.filter(function (r) { return r.discTiming === 'before'; }).length,
      after: rows.filter(function (r) { return r.discTiming === 'after'; }).length,
      afterMoney: r2(rows.reduce(function (a, r) {
        if (r.discTiming !== 'after') return a;
        return a + ((r.vatCalc != null && r.statedVat != null) ? (r.statedVat - r.vatCalc) : 0);
      }, 0))
    };
    return { rows: rows, sum: sum, rate: rt, dp: dp };
  }

  /* ---------- مطابقة ثلاثية: قراءة أي جدول (أمر شراء / إذن استلام) ---------- */
  function detectSimple(rows) {
    if (!rows || !rows.length) return null;
    var best = -1, bestScore = 0, bestFields = null;
    var limit = Math.min(rows.length, 40);
    for (var r = 0; r < limit; r++) {
      var cells = rows[r] || [];
      var seen = {}, score = 0;
      for (var c = 0; c < cells.length; c++) {
        var f = (typeof guessField === 'function') ? guessField(cells[c]) : null;
        if (f && !seen[f]) { seen[f] = 1; score++; }
      }
      if (score > bestScore) { bestScore = score; best = r; bestFields = seen; }
    }
    if (best < 0 || bestScore < 2) return null;
    var headers = (rows[best] || []).map(function (x, idx) { return String(x == null ? '' : x).trim() || ('#' + (idx + 1)); });
    var map = {};
    headers.forEach(function (h, idx) {
      var f = (typeof guessField === 'function') ? guessField(h) : null;
      if (f && map[f] === undefined) map[f] = idx;
    });
    var data = [], blank = 0;
    for (var k = best + 1; k < rows.length; k++) {
      var rr = rows[k] || [];
      var nonEmpty = rr.filter(function (x) { return String(x == null ? '' : x).trim() !== ''; });
      if (!nonEmpty.length) { blank++; if (blank >= 3) break; else continue; }
      blank = 0;
      data.push(rr);
    }
    return { headers: headers, map: map, data: data, headerRow: best };
  }
  function readMatchFile(file, kind) {
    if (typeof readWorkbook !== 'function') return Promise.reject(new Error('no reader'));
    return readWorkbook(file).then(function (wb) {
      if (!wb || wb.error) throw new Error((wb && wb.error) || t('غير قادر أقرا الملف', 'cannot read the file'));
      var found = null;
      (wb.sheets || []).some(function (sh) {
        var g = detectSimple(sh.rows);
        if (g && g.data.length) { found = g; found.sheet = sh.name; return true; }
        return false;
      });
      if (!found) throw new Error(t('لا يوجد جدول بأعمدة مفهومة (كود، كمية، سعر).', 'No table with recognisable columns (code, quantity, price).'));
      if (found.map.code === undefined) throw new Error(t('لا يوجد عمود كود في الملف.', 'The file has no code column.'));
      var out = [];
      found.data.forEach(function (cells) {
        var code = String(cells[found.map.code] == null ? '' : cells[found.map.code]).trim();
        var desc = found.map.desc !== undefined ? String(cells[found.map.desc] == null ? '' : cells[found.map.desc]).trim() : '';
        if (!code && !desc) return;
        out.push({
          code: code, desc: desc,
          qty: found.map.qty !== undefined ? n2(cells[found.map.qty]) : null,
          price: found.map.price !== undefined ? n2(cells[found.map.price]) : null
        });
      });
      return { kind: kind, name: wb.name || file.name, sheet: found.sheet, rows: out };
    });
  }
  function matchThree(i) {
    var po = st.po, grn = st.grn;
    var rows = (i.lines || []).map(function (l) {
      var code = norm(l.code);
      var poRow = null, grnRow = null;
      if (po) poRow = po.rows.filter(function (x) { return norm(x.code) === code; })[0] || null;
      if (grn) grnRow = grn.rows.filter(function (x) { return norm(x.code) === code; })[0] || null;
      var q = n2(l.qty), p = n2(l.price);
      var d = { rowNo: l.rowNo, code: l.code, desc: l.desc, qty: q, price: p, po: poRow, grn: grnRow, issues: [] };
      if (po && !poRow) d.issues.push(t('غير في أمر الشراء', 'not in the purchase order'));
      if (poRow && poRow.qty != null && q != null && Math.abs(poRow.qty - q) > 0.0001) d.issues.push(t('الكمية مختلفة عن أمر الشراء ({a} مقابل {b})', 'quantity differs from the order ({a} against {b})', { a: fmt(q), b: fmt(poRow.qty) }));
      if (poRow && poRow.price != null && p != null && Math.abs(poRow.price - p) > 0.005) d.issues.push(t('السعر مختلف عن أمر الشراء ({a} مقابل {b})', 'price differs from the order ({a} against {b})', { a: fmt(p), b: fmt(poRow.price) }));
      if (grn && !grnRow) d.issues.push(t('لا يوجد إذن استلام للبند', 'no goods receipt for the item'));
      if (grnRow && grnRow.qty != null && q != null && Math.abs(grnRow.qty - q) > 0.0001) d.issues.push(t('المستلم {a} والمفوتر {b}', 'received {a} but invoiced {b}', { a: fmt(grnRow.qty), b: fmt(q) }));
      d.ok = !d.issues.length;
      return d;
    });
    var extra = [];
    if (po) po.rows.forEach(function (x) {
      var hit = (i.lines || []).some(function (l) { return norm(l.code) === norm(x.code); });
      if (!hit) extra.push(x);
    });
    return {
      rows: rows, extra: extra,
      ok: rows.filter(function (r) { return r.ok; }).length,
      diff: rows.filter(function (r) { return !r.ok; }).length
    };
  }

  /* ---------- تسلسل أرقام الفواتير ---------- */
  function splitNo(s) {
    var txt = latin(String(s == null ? '' : s)).trim();
    if (!txt) return null;
    var m = txt.match(/^(.*?)(\d+)\s*$/);
    if (!m) return { prefix: norm(txt), num: null, pad: 0, raw: txt };
    return { prefix: norm(m[1]), num: Number(m[2]), pad: m[2].length, raw: txt };
  }
  function seqReport() {
    var d = loadStore();
    var groups = {};
    d.checks.forEach(function (c) {
      var sp = splitNo(c.invoiceNo);
      if (!sp || sp.num == null) return;
      var g = groups[sp.prefix] = groups[sp.prefix] || { prefix: sp.prefix, items: [] };
      g.items.push({ num: sp.num, pad: sp.pad, raw: sp.raw, date: c.date, ts: c.ts, party: c.party, key: c.key });
    });
    var out = [];
    Object.keys(groups).forEach(function (k) {
      var g = groups[k];
      if (g.items.length < 2) return;
      var byNum = {}, dups = [];
      g.items.forEach(function (it) {
        if (byNum[it.num]) dups.push(it); else byNum[it.num] = it;
      });
      var nums = g.items.map(function (it) { return it.num; });
      var min = Math.min.apply(null, nums), max = Math.max.apply(null, nums);
      var have = {}, missing = [];
      nums.forEach(function (n) { have[n] = 1; });
      var span = max - min;
      if (span > 0 && span <= 500) {
        for (var n = min; n <= max; n++) if (!have[n]) missing.push(n);
      }
      var sorted = g.items.slice().sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
      var outOfOrder = [];
      var prev = null;
      sorted.forEach(function (it) {
        if (prev != null && it.num < prev) outOfOrder.push(it);
        prev = it.num;
      });
      out.push({
        prefix: k, n: g.items.length, min: min, max: max,
        dups: dups, missing: missing, span: span, outOfOrder: outOfOrder,
        sample: sorted.map(function (x) { return x.raw; }).slice(0, 40)
      });
    });
    out.sort(function (a, b) { return (b.dups.length + b.missing.length) - (a.dups.length + a.missing.length); });
    return out;
  }
  function seqForInvoice(i) {
    var no = invNoOf(i);
    if (!no) return null;
    var sp = splitNo(no);
    if (!sp || sp.num == null) return null;
    var d = loadStore(), same = [], nums = [];
    d.checks.forEach(function (c) {
      if (c.key === recKeyOf(i)) return;
      var s2 = splitNo(c.invoiceNo);
      if (!s2 || s2.prefix !== sp.prefix || s2.num == null) return;
      if (s2.num === sp.num) same.push(c);
      nums.push(s2.num);
    });
    if (!nums.length) return { fresh: true, num: sp.num, prefix: sp.prefix };
    var max = Math.max.apply(null, nums), min = Math.min.apply(null, nums);
    return { fresh: false, num: sp.num, prefix: sp.prefix, max: max, min: min, same: same, below: sp.num < max, above: sp.num > max + 1 };
  }

  /* ---------- «اسأل فاتورتك»: الإجابة من الملف نفسه ---------- */
  function biggestLine(i, dir) {
    var rows = (i.lines || []).map(function (l) {
      var v = (l.lt != null) ? n2(l.lt) : ((l.qty != null && l.price != null) ? r2(n2(l.qty) * n2(l.price) - (n2(l.disc) || 0)) : null);
      return { l: l, v: v };
    }).filter(function (x) { return x.v != null; });
    if (!rows.length) return null;
    rows.sort(function (a, b) { return dir === 'min' ? a.v - b.v : b.v - a.v; });
    return rows[0];
  }
  function findItems(i, q) {
    var words = norm(q).split(' ').filter(function (w) { return w.length > 1; });
    if (!words.length) return [];
    return (i.lines || []).filter(function (l) {
      var hay = norm((l.code || '') + ' ' + (l.desc || ''));
      return words.some(function (w) { return hay.indexOf(w) >= 0; });
    });
  }
  function answer(i, q) {
    if (!hasInv(i)) return { a: t('ارفع فاتورة الأول، وبعدها اسألني عنها.', 'Upload an invoice first, then ask me about it.'), w: '' };
    var nq = norm(q);
    var net = netOf(i), vat = vatOf(i), gross = grossOf(i), rt = rateOf(i);
    var has = function () { for (var k = 0; k < arguments.length; k++) if (nq.indexOf(arguments[k]) >= 0) return true; return false; };

    if (!nq) return { a: t('اكتب سؤالك عن الفاتورة.', 'Type your question about the invoice.'), w: '' };

    if (has('كام سطر', 'عدد السطور', 'كم سطر', 'how many lines', 'line count')) {
      return { a: t('الفاتورة فيها {n} سطر.', 'The invoice has {n} lines.', { n: (i.lines || []).length }), w: t('عدد سطور الجدول في الملف.', 'The number of rows in the file table.') };
    }
    if (has('الضريبه', 'ضريبه', 'vat', 'tax')) {
      if (vat == null) return { a: t('لا يوجد ضريبة محسوبة في الملف هذا.', 'There is no VAT computed in this file.'), w: '' };
      return {
        a: t('الضريبة {v} · أي {p}% من الصافي {n}.', 'VAT is {v} · that is {p}% of the subtotal {n}.', { v: money2(vat, i), p: rt == null ? '·' : rt, n: money2(net, i) }),
        w: t('محسوبة من سطور الملف، ومقارنة بالإجمالي المكتوب في الفاتورة.', 'Computed from the file lines and compared with the totals written on the invoice.')
      };
    }
    if (has('قبل الضريبه', 'الصافي', 'subtotal', 'net')) {
      return { a: t('الصافي قبل الضريبة {v}.', 'The subtotal before VAT is {v}.', { v: money2(net, i) }), w: t('مجموع إجمالي السطور.', 'The sum of the line totals.') };
    }
    if (has('اجمالي', 'المستحق', 'total', 'grand')) {
      return { a: t('الإجمالي المستحق {v} (صافي {n} + ضريبة {t}).', 'The amount due is {v} (subtotal {n} + VAT {t}).', { v: money2(gross, i), n: money2(net, i), t: money2(vat == null ? 0 : vat, i) }), w: t('صافي السطور + الضريبة المحسوبة.', 'Line subtotal plus computed VAT.') };
    }
    if (has('اكبر', 'اغلي', 'أعلى سطر', 'biggest', 'largest')) {
      var b = biggestLine(i, 'max');
      if (!b) return { a: t('لا يوجد سطر فيه إجمالي أقدر أقارن بيه.', 'No line has a total I can compare.'), w: '' };
      return { a: t('أكبر بند: {d} (كود {c}) بـ {v} في السطر {r}.', 'Biggest item: {d} (code {c}) at {v}, line {r}.', { d: b.l.desc || '·', c: b.l.code || '·', v: money2(b.v, i), r: b.l.rowNo }), w: t('أعلى إجمالي سطر في الملف.', 'The highest line total in the file.') };
    }
    if (has('ارخص', 'اقل', 'smallest', 'cheapest')) {
      var s = biggestLine(i, 'min');
      if (!s) return { a: t('لا يوجد سطر فيه إجمالي أقدر أقارن بيه.', 'No line has a total I can compare.'), w: '' };
      return { a: t('أصغر بند: {d} بـ {v} في السطر {r}.', 'Smallest item: {d} at {v}, line {r}.', { d: s.l.desc || '·', v: money2(s.v, i), r: s.l.rowNo }), w: '' };
    }
    if (has('مورد', 'العميل', 'اسم', 'supplier', 'vendor', 'customer')) {
      var party = partyOf(i);
      return party
        ? { a: t('الاسم المكتوب على الفاتورة: {v}.', 'The name on the invoice is {v}.', { v: party }), w: t('من خانة الاسم في رأس الفاتورة.', 'From the name field in the invoice header.') }
        : { a: t('لا يوجد اسم مكتوب في رأس الفاتورة.', 'No name is written in the invoice header.'), w: '' };
    }
    if (has('رقم الفاتوره', 'رقم فاتوره', 'invoice no', 'number')) {
      return { a: invNoOf(i) ? t('رقم الفاتورة {v}.', 'The invoice number is {v}.', { v: invNoOf(i) }) : t('الفاتورة مفيهاش رقم.', 'The invoice has no number.'), w: '' };
    }
    if (has('تاريخ', 'امتي', 'date', 'when')) {
      return { a: dateOf(i) ? t('تاريخ الفاتورة {v}.', 'The invoice date is {v}.', { v: dateOf(i) }) : t('الفاتورة مفيهاش تاريخ.', 'The invoice has no date.'), w: '' };
    }
    if (has('خطا', 'اخطاء', 'ملاحظات', 'مشاكل', 'errors', 'issues')) {
      var bad = findCount(i, 'bad'), warn = findCount(i, 'warn');
      var total = (i.findings || []).length;
      if (!total) return { a: t('لا توجد ملاحظات على الفاتورة هذه.', 'There are no notes on this invoice.'), w: t('من نتيجة آخر فحص.', 'From the last check result.') };
      return { a: t('فيه {n}: {b}، و{w}.', 'There are {n}: {b}, and {w}.', { n: (window.noteCount ? noteCount(total) : total), b: (window.errorCount ? errorCount(bad) : bad), w: (window.reviewCount ? reviewCount(warn) : warn) }), w: t('من نتيجة آخر فحص في تبويب النتائج.', 'From the last check result.') };
    }
    if (has('مكرر', 'تكرار', 'duplicate')) {
      var codes = {};
      (i.lines || []).forEach(function (l) {
        var k = norm(l.code);
        if (!k) return;
        codes[k] = (codes[k] || 0) + 1;
      });
      var dup = Object.keys(codes).filter(function (k) { return codes[k] > 1; });
      return dup.length
        ? { a: t('فيه {n} كود متكرر في الملف.', 'There are {n} repeated codes in the file.', { n: dup.length }), w: t('أكواد تظهر في أكتر من سطر.', 'Codes that appear on more than one line.') }
        : { a: t('لا يوجد أكواد مكررة في الملف.', 'There are no repeated codes in the file.'), w: '' };
    }
    if (has('ضريبه اعلى', 'اعلى ضريبه', 'highest vat')) {
      var rows = (i.lines || []).filter(function (l) { return l.lv != null; });
      if (!rows.length) return { a: t('لا يوجد عمود ضريبة على السطور.', 'There is no per-line VAT column.'), w: '' };
      rows.sort(function (a, b) { return n2(b.lv) - n2(a.lv); });
      return { a: t('أعلى ضريبة سطر: {v} في السطر {r} ({d}).', 'Highest line VAT: {v} on line {r} ({d}).', { v: money2(n2(rows[0].lv), i), r: rows[0].rowNo, d: rows[0].desc || '·' }), w: '' };
    }
    if (has('متوسط', 'average', 'avg')) {
      var n = (i.lines || []).length;
      return { a: t('متوسط إجمالي السطر {v} على {n} سطر.', 'The average line total is {v} across {n} lines.', { v: money2(n && net != null ? r2(net / n) : null, i), n: n }), w: t('الصافي ÷ عدد السطور.', 'Subtotal divided by the number of lines.') };
    }
    /* سؤال عن صنف بعينه */
    var hits = findItems(i, q);
    if (hits.length) {
      var one = hits[0];
      var v1 = (one.lt != null) ? n2(one.lt) : ((one.qty != null && one.price != null) ? r2(n2(one.qty) * n2(one.price) - (n2(one.disc) || 0)) : null);
      return {
        a: hits.length === 1
          ? t('{d} (كود {c}): كمية {q}، سعر {p}، إجمالي {v} · السطر {r}.', '{d} (code {c}): quantity {q}, price {p}, total {v} · line {r}.', { d: one.desc || '·', c: one.code || '·', q: fmt(one.qty), p: fmt(one.price), v: money2(v1, i), r: one.rowNo })
          : t('لقيت {n} بند فيهم الكلمة هذه، أولهم {d} (كود {c}) بإجمالي {v}.', 'I found {n} items with that word; the first is {d} (code {c}) with a total of {v}.', { n: hits.length, d: one.desc || '·', c: one.code || '·', v: money2(v1, i) }),
        w: t('من سطور الملف نفسه.', 'From the file lines themselves.')
      };
    }
    return {
      a: t('لم يجد السؤال هذا في الملف. أقدر أجاوب عن: الإجمالي، الضريبة، الصافي، عدد السطور، أكبر وأصغر بند، اسم المورد، رقم الفاتورة، التاريخ، الملاحظات، والأكواد المكررة · أو اسم/كود صنف معين.', 'I cannot find that in the file. I can answer about: the total, VAT, subtotal, line count, biggest and smallest item, the name, invoice number, date, notes, repeated codes · or a specific item name/code.'),
      w: ''
    };
  }

  /* ---------- لوحة الشهر ---------- */
  function monthStats() {
    var d = loadStore();
    var byMonth = {};
    d.checks.forEach(function (c) {
      var k = monthKey(c.ts || Date.now());
      var m = byMonth[k] = byMonth[k] || { k: k, n: 0, net: 0, vat: 0, gross: 0, bad: 0, warn: 0, withMoney: 0, parties: {}, types: {} };
      m.n++;
      if (c.net != null) { m.net += c.net; m.withMoney++; }
      if (c.vat != null) m.vat += c.vat;
      if (c.gross != null) m.gross += c.gross;
      m.bad += (c.bad || 0);
      m.warn += (c.warn || 0);
      var p = String(c.party || '').trim() || t('(من غير اسم)', '(no name)');
      m.parties[p] = m.parties[p] || { n: 0, net: 0, vat: 0 };
      m.parties[p].n++;
      if (c.net != null) m.parties[p].net += c.net;
      if (c.vat != null) m.parties[p].vat += c.vat;
      Object.keys(c.types || {}).forEach(function (ty) { m.types[ty] = (m.types[ty] || 0) + c.types[ty]; });
    });
    var months = Object.keys(byMonth).sort();
    return { byMonth: byMonth, months: months };
  }

  /* ---------- تقرير المراجع ---------- */
  function reportData(i) {
    var rules = runRules(i);
    var la = lineAudit(i);
    return {
      v: 1,
      at: Date.now(),
      exp: Date.now() + Math.max(1, Number(st.days) || 7) * 86400000,
      file: String(i.fileName || '') + (i.sheetName ? ' / ' + i.sheetName : ''),
      no: invNoOf(i), date: dateOf(i), party: partyOf(i),
      taxNo: String((i.hdr && i.hdr.taxNo) || ''),
      profile: String((i.profile && i.profile.name) || ''),
      net: netOf(i), vat: vatOf(i), gross: grossOf(i), rate: rateOf(i),
      cur: curCode(i),
      lines: (i.lines || []).length,
      bad: findCount(i, 'bad'), warn: findCount(i, 'warn'),
      rules: rules.map(function (r) { return { id: r.id, sev: r.sev, title: r.title, why: r.why, ref: r.ref, src: r.src }; }),
      findings: (i.findings || []).map(function (f) { return { sev: f.sev, type: f.type, why: f.why, row: f.row || null }; }),
      lineRows: la.rows.map(function (r) {
        return { r: r.rowNo, c: r.code, d: r.desc, q: r.qty, p: r.price, st: r.stated, df: r.diff, vd: r.vatDiff, ok: r.verdict };
      }).slice(0, 60),
      lineSum: la.sum
    };
  }
  function encodePayload(p) {
    var s = JSON.stringify(p);
    var b = btoa(unescape(encodeURIComponent(s)));
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodePayload(str) {
    try {
      var b = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      return JSON.parse(decodeURIComponent(escape(atob(b))));
    } catch (e) { return null; }
  }

  /* ---------- الواجهة ---------- */
  function el(id) { return document.getElementById(id); }
  function chipFor(sev) {
    if (sev === 'bad') return '<span class="chip bad">' + E(t('خطأ', 'Error')) + '</span>';
    if (sev === 'warn') return '<span class="chip warn">' + E(t('مراجعة', 'Review')) + '</span>';
    if (sev === 'ok') return '<span class="chip ok">' + E(t('سليم', 'OK')) + '</span>';
    return '<span class="chip info">' + E(t('ملاحظة', 'Note')) + '</span>';
  }
  function kpi(k, v, s) {
    return '<div class="mi-kpi"><div class="k">' + E(k) + '</div><div class="v num">' + E(v) + '</div>' + (s ? '<div class="s">' + E(s) + '</div>' : '') + '</div>';
  }
  function emptyBox(title, text, cta) {
    return '<div class="mi-empty"><div class="t">' + E(title) + '</div><div class="x">' + E(text) + '</div>'
      + (cta ? '<button class="btn primary" type="button" data-mt-go="upload">' + E(t('ارفع فاتورة', 'Upload an invoice')) + '</button>' : '') + '</div>';
  }
  function srcLine() {
    return '<div class="mi-src">' + E(t('المصادر: معيار الفاتورة الإلكترونية Peppol BIS على ', 'Sources: the Peppol BIS e-invoicing standard at ')) + ' ' + E(SRC_PEPPOL)
      + ' · ' + E(t('بنية الفاتورة UBL 2.1 على ', 'the UBL 2.1 invoice structure at ')) + ' ' + E(SRC_UBL)
      + ' · ' + E(t('ومعيار أكواد الأصناف GS1 على ', 'and the GS1 item-code standard at ')) + ' ' + E(SRC_GS1) + '</div>';
  }

  /* ---------- المبلغ التي كل قاعدة بتحرّكه (محسوب من الفاتورة نفسها) ---------- */
  function lineValue(l) {
    if (!l) return 0;
    if (l.lt != null && isFinite(n2(l.lt))) return Math.abs(n2(l.lt));
    if (l.qty != null && l.price != null) return Math.abs(r2(n2(l.qty) * n2(l.price) - (n2(l.disc) || 0)));
    return 0;
  }
  function ruleMoney(i, r) {
    if (!r || r.sev === 'ok' || r.sev === 'note') return { amt: 0, group: 'none' };
    var gross = grossOf(i), net = netOf(i), vat = vatOf(i), rt = rateOf(i), ref = refParams(i);
    var lines = (i && i.lines) || [];
    var sum = 0;
    if (r.id === 'R1' || r.id === 'R2' || r.id === 'R3' || r.id === 'R8') return { amt: gross || 0, group: 'invoice' };
    if (r.id === 'R4') return { amt: vat || 0, group: 'vat' };
    if (r.id === 'R5') {
      lines.forEach(function (l) { if (!String(l.code == null ? '' : l.code).trim()) sum += lineValue(l); });
      return { amt: r2(sum), group: 'lines' };
    }
    if (r.id === 'R6') {
      lines.forEach(function (l) {
        var c = String(l.code == null ? '' : l.code).trim();
        if (!c) return;
        var badLen = ref.codeLen ? latin(c).replace(/[^0-9]/g, '').length !== ref.codeLen : false;
        var badCheck = gs1ok(c) === false;
        if (badLen || badCheck) sum += lineValue(l);
      });
      return { amt: r2(sum), group: 'lines' };
    }
    if (r.id === 'R7') {
      if (rt == null || net == null || vat == null || !(net > 0)) return { amt: 0, group: 'none' };
      return { amt: r2(Math.abs(vat - net * rt / 100)), group: 'arith' };
    }
    return { amt: 0, group: 'none' };
  }
  function rulesMoney(i, rules) {
    var invoice = 0, lines = 0, arith = 0, vatRisk = 0;
    rules.forEach(function (r) {
      var m = ruleMoney(i, r);
      if (m.group === 'invoice') invoice = Math.max(invoice, m.amt);
      else if (m.group === 'lines') lines += m.amt;
      else if (m.group === 'arith') arith += m.amt;
      else if (m.group === 'vat') vatRisk = Math.max(vatRisk, m.amt);
    });
    if (invoice > 0) return { exposure: r2(invoice), arith: r2(arith), total: r2(invoice + arith), cur: curCode(i) };
    var ex = r2(lines + vatRisk);
    return { exposure: ex, arith: r2(arith), total: r2(ex + arith), cur: curCode(i) };
  }

  function paneRules(i) {
    var rules = runRules(i);
    var bad = rules.filter(function (r) { return r.sev === 'bad'; }).length;
    var warn = rules.filter(function (r) { return r.sev === 'warn'; }).length;
    var ok = rules.filter(function (r) { return r.sev === 'ok'; }).length;
    var per = periodOf(i);
    var ref = refParams(i);
    var rm = rulesMoney(i, rules);
    var head = '<div class="mi-kpis">'
      + kpi(t('قواعد مطابقة', 'Rules passed'), String(ok), t('من {n} قاعدة', 'of {n} rules', { n: rules.length }))
      + kpi(t('مخالفة', 'Violations'), String(bad), t('محتاجة تعديل قبل الإرسال', 'fix before sending'))
      + kpi(t('محتاجة مراجعة', 'To review'), String(warn), t('غير مخالفة صريحة', 'not a clear violation'))
      + kpi(t('المال على المحك', 'Money at stake'), money2(rm.total, i), t('قيمة السطور أو الفروق التي القواعد شايفاها', 'line value or the gaps the rules see'))
      + kpi(t('الفترة المفحوصة', 'Period checked'), monthLabel(per), t('تاريخ الفاتورة لازم يكون جواها', 'the invoice date must fall inside it'))
      + '</div>';

    var controls = '<div class="mi-card"><div class="mi-h">' + E(t('معايير الفحص', 'Check settings'))
      + '<span class="mi-hs">' + E(t('كلها اختيارية', 'all optional')) + '</span></div>'
      + '<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end">'
      + '<label style="font-size:12px;color:var(--ink2)">' + E(t('الفترة (شهر)', 'Period (month)')) + '<br>'
      + '<input type="month" id="mtPeriod" value="' + E(per) + '" style="font:inherit;padding:6px 9px;border:1px solid var(--line);border-radius:9px"></label>'
      + '<label style="font-size:12px;color:var(--ink2)">' + E(t('النسبة المرجعية %', 'Reference rate %')) + '<br>'
      + '<input type="number" id="mtRate" min="0" max="100" step="0.01" value="' + E(st.rate == null || st.rate === '' ? '' : String(st.rate)) + '" placeholder="' + E(t('مثال 15', 'e.g. 15')) + '" style="width:110px;font:inherit;padding:6px 9px;border:1px solid var(--line);border-radius:9px"></label>'
      + '<label style="font-size:12px;color:var(--ink2)">' + E(t('طول الرقم الضريبي', 'Tax number length')) + '<br>'
      + '<input type="number" id="mtTaxLen" min="0" max="40" step="1" value="' + E(st.taxLen == null || st.taxLen === '' ? '' : String(st.taxLen)) + '" placeholder="' + E(t('مثال 15', 'e.g. 15')) + '" style="width:110px;font:inherit;padding:6px 9px;border:1px solid var(--line);border-radius:9px"></label>'
      + '<div class="mi-cap" style="margin:0;max-width:48ch">' + E(t('الفحص شغال على أي فاتورة من أي بلد من غير أي افتراض. التي تسيبه فاضي، الفحص ما يعتمد عليه بيتكتب «ملاحظة» أو بيتخطى، غير «خطأ».',
        'The check works on any invoice from anywhere with no assumptions. Anything you leave empty turns the dependent check into a note or a skip, never an error.')) + '</div>'
      + '</div></div>';

    var rows = rules.map(function (r) {
      var rmf = ruleMoney(i, r);
      return '<tr><td class="c">' + E(r.id) + '</td>'
        + '<td>' + E(r.title) + '<div class="muted" style="font-size:11.5px">' + E(r.ref) + '</div></td>'
        + '<td>' + chipFor(r.sev) + '</td>'
        + '<td class="c" style="white-space:nowrap;font-variant-numeric:tabular-nums">' + (rmf.amt > 0 ? E(money2(rmf.amt, i)) : '<span class="muted">·</span>') + '</td>'
        + '<td style="font-size:12.5px;line-height:1.7">' + E(r.why) + (r.fix ? '<div class="muted" style="font-size:11.5px;margin-top:3px">' + E(t('الإصلاح: ', 'Fix: ')) + E(r.fix) + '</div>' : '') + '</td></tr>';
    }).join('');

    return head + controls + srcLine()
      + '<div class="mi-card"><div class="mi-h">' + E(t('القواعد واحدة واحدة', 'Rule by rule')) + '<span class="mi-hs">' + E(t('كل قاعدة بمرجعها', 'each rule with its reference')) + '</span></div>'
      + '<div class="table-scroll"><table class="mi-table"><thead><tr><th>#</th><th>' + E(t('القاعدة', 'Rule')) + '</th><th>' + E(t('الحالة', 'Status')) + '</th><th>' + E(t('المبلغ', 'Amount')) + '</th><th>' + E(t('النتيجة', 'Result')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      + '<div class="mi-cap">' + E(t('المصادر معايير مفتوحة ومستخدمة عالميًا، غير قواعد بلد معيّن. وأي نتيجة هنا إرشادية، والمراجعة النهائية على المحاسب.',
        'The sources are open standards used worldwide, not one country\u2019s rules. Any result here is indicative; the final review is the accountant\u2019s.')) + '</div></div>';
  }

  function paneLines(i) {
    var la = lineAudit(i);
    var s = la.sum;
    var head = '<div class="mi-kpis">'
      + kpi(t('سطور مطابقة', 'Matching lines'), String(s.ok), t('من {n}', 'of {n}', { n: s.n }))
      + kpi(t('فروق حسابية', 'Arithmetic errors'), String(s.bad), t('إجمالي الفرق {v}', 'total difference {v}', { v: money2(s.totalDiff, i) }))
      + kpi(t('فروق تقريب', 'Rounding'), String(s.rounding), t('أقل من {v} للسطر', 'under {v} per line', { v: fmt2(TOL) }))
      + kpi(t('فرق في الضريبة فقط', 'VAT-only difference'), String(s.vatOnly), t('الإجمالي سليم والضريبة لأ', 'total right, VAT not'))
      + '</div>';

    var disc = '';
    if (s.before || s.after) {
      disc = '<div class="mi-note">' + E(t('الخصم: {b} سطر محسوب قبل الضريبة و{a} سطر بعد الضريبة.', 'Discount: {b} line(s) before VAT and {a} line(s) after VAT.', { b: s.before, a: s.after }))
        + (s.afterMoney ? ' ' + E(t('فرق الضريبة في السطور هذه {v} · راجع مع المحاسب الطريقة المعتمدة عندكم.', 'The VAT difference on those lines is {v} · check with your accountant which method you use.', { v: money2(s.afterMoney, i) })) : '')
        + '</div>';
    } else if (s.n) {
      disc = '<div class="mi-note">' + E(t('لا يوجد خصم على السطور في الملف هذا، فمقارنة «قبل/بعد الضريبة» مااتعملتش.', 'There is no discount on the lines in this file, so the before/after VAT comparison did not run.')) + '</div>';
    }

    var rows = la.rows.map(function (r) {
      var vc = r.verdict === 'ok' ? '<span class="chip ok">' + E(t('سليم', 'OK')) + '</span>'
        : r.verdict === 'none' ? '<span class="chip info">' + E(t('ناقص', 'Missing')) + '</span>'
        : r.verdict === 'vat' ? '<span class="chip warn">' + E(t('الضريبة', 'VAT')) + '</span>'
        : '<span class="chip bad">' + E(t('فرق', 'Difference')) + '</span>';
      var diffCell = r.diff == null ? '·' : (Math.abs(r.diff) <= TOL ? '<span class="muted">' + fmt2(r.diff) + '</span>' : '<b>' + fmt2(r.diff) + '</b>');
      var vatCell = r.vatDiff == null ? '·' : (Math.abs(r.vatDiff) <= TOL ? '<span class="muted">' + fmt2(r.vatDiff) + '</span>' : '<b>' + fmt2(r.vatDiff) + '</b>');
      return '<tr><td class="c">' + E(r.rowNo) + '</td>'
        + '<td>' + E(r.code || '·') + '</td>'
        + '<td style="max-width:210px;overflow:hidden;text-overflow:ellipsis">' + E(r.desc || '·') + '</td>'
        + '<td class="num">' + E(fmt(r.qty)) + '</td><td class="num">' + E(fmt(r.price)) + '</td><td class="num">' + E(fmt(r.disc)) + '</td>'
        + '<td class="num">' + E(fmt2(r.netCalc)) + '</td><td class="num">' + E(fmt2(r.stated)) + '</td><td class="num">' + diffCell + '</td>'
        + '<td class="num">' + E(fmt2(r.vatCalc)) + '</td><td class="num">' + E(fmt2(r.statedVat)) + '</td><td class="num">' + vatCell + '</td>'
        + '<td>' + vc + '</td></tr>';
    }).join('');

    return head + disc
      + '<div class="mi-card"><div class="mi-h">' + E(t('السطر بالسطر', 'Line by line')) + '<span class="mi-hs">' + E(t('الكمية × السعر − الخصم، والضريبة على الصافي', 'quantity × price − discount, and VAT on the net')) + '</span></div>'
      + '<div class="table-scroll"><table class="mi-table wide"><thead><tr><th>#</th><th>' + E(t('الكود', 'Code')) + '</th><th>' + E(t('الوصف', 'Description')) + '</th>'
      + '<th>' + E(t('كمية', 'Qty')) + '</th><th>' + E(t('سعر', 'Price')) + '</th><th>' + E(t('خصم', 'Disc.')) + '</th>'
      + '<th>' + E(t('المحسوب', 'Computed')) + '</th><th>' + E(t('في الملف', 'In file')) + '</th><th>' + E(t('الفرق', 'Diff.')) + '</th>'
      + '<th>' + E(t('ضريبة محسوبة', 'VAT computed')) + '</th><th>' + E(t('ضريبة في الملف', 'VAT in file')) + '</th><th>' + E(t('فرق الضريبة', 'VAT diff.')) + '</th><th>' + E(t('الحكم', 'Verdict')) + '</th></tr></thead><tbody>'
      + rows + '</tbody></table></div>'
      + '<div class="mi-cap">' + E(t('المحسوب = الكمية × السعر − الخصم. أي فرق لحد {v} يُحسب تقريب. الضريبة محسوبة بنسبة {p}%.',
        'Computed = quantity × price − discount. Any difference up to {v} counts as rounding. VAT is computed at {p}%.', { v: fmt2(TOL), p: la.rate == null ? '·' : la.rate })) + '</div></div>';
  }

  function paneMatch(i) {
    var poN = st.po ? (st.po.name + ' · ' + (st.po.rows || []).length + ' ' + t('بند', 'items')) : t('ما اترفعش', 'not uploaded');
    var grnN = st.grn ? (st.grn.name + ' · ' + (st.grn.rows || []).length + ' ' + t('بند', 'items')) : t('ما اترفعش', 'not uploaded');
    var up = '<div class="mi-card"><div class="mi-h">' + E(t('الملفات', 'Files')) + '<span class="mi-hs">' + E(t('الفاتورة من الشاشة، وأمر الشراء وإذن الاستلام من هنا', 'the invoice from the app, the order and the receipt from here')) + '</span></div>'
      + '<div style="display:flex;gap:14px;flex-wrap:wrap">'
      + '<label style="font-size:12px;color:var(--ink2)">' + E(t('أمر الشراء', 'Purchase order')) + '<br>'
      + '<input type="file" id="mtPo" accept=".xlsx,.xls,.csv"><div class="mi-cap" style="margin:4px 0 0">' + E(poN) + '</div></label>'
      + '<label style="font-size:12px;color:var(--ink2)">' + E(t('إذن الاستلام', 'Goods received note')) + '<br>'
      + '<input type="file" id="mtGrn" accept=".xlsx,.xls,.csv"><div class="mi-cap" style="margin:4px 0 0">' + E(grnN) + '</div></label>'
      + '</div>'
      + (st.err ? '<div class="mi-note" style="margin-top:10px">' + E(st.err) + '</div>' : '')
      + '</div>';

    if (!st.po && !st.grn) {
      return up + emptyBox(t('ارفع أمر الشراء أو إذن الاستلام', 'Upload the purchase order or the goods receipt'),
        t('المطابقة الثلاثية بتقارن كمية وسعر كل بند في الفاتورة بأمر الشراء، والكمية المستلمة بإذن الاستلام، وتقول الفرق في كل بند.',
          'The three-way match compares each invoice item quantity and price with the purchase order, and the quantity with the goods receipt, and shows the difference per item.'), false);
    }
    var m = matchThree(i);
    var head = '<div class="mi-kpis">'
      + kpi(t('بنود مطابقة', 'Matching items'), String(m.ok), t('من {n}', 'of {n}', { n: m.rows.length }))
      + kpi(t('بنود فيها فرق', 'Items with a difference'), String(m.diff), t('كمية أو سعر أو استلام', 'quantity, price or receipt'))
      + kpi(t('بنود في أمر الشراء وغير في الفاتورة', 'On the order but not invoiced'), String(m.extra.length), '')
      + '</div>';
    var rows = m.rows.map(function (r) {
      return '<tr><td class="c">' + E(r.rowNo) + '</td><td>' + E(r.code || '·') + '</td>'
        + '<td style="max-width:200px;overflow:hidden;text-overflow:ellipsis">' + E(r.desc || '·') + '</td>'
        + '<td class="num">' + E(fmt(r.qty)) + '</td><td class="num">' + E(fmt(r.price)) + '</td>'
        + '<td class="num">' + E(r.po ? fmt(r.po.qty) : '·') + '</td><td class="num">' + E(r.po ? fmt(r.po.price) : '·') + '</td>'
        + '<td class="num">' + E(r.grn ? fmt(r.grn.qty) : '·') + '</td>'
        + '<td>' + (r.ok ? '<span class="chip ok">' + E(t('مطابق', 'Match')) + '</span>' : '<span class="chip bad">' + E(t('فرق', 'Difference')) + '</span>') + '</td>'
        + '<td style="font-size:12px;line-height:1.7">' + E(r.issues.join(' · ') || '·') + '</td></tr>';
    }).join('');
    var extra = m.extra.length
      ? '<div class="mi-note">' + E(t('بنود في أمر الشراء وغير في الفاتورة: {v}', 'Items on the order but not on the invoice: {v}', { v: m.extra.slice(0, 8).map(function (x) { return x.code || x.desc || '·'; }).join('، ') })) + (m.extra.length > 8 ? ' …' : '') + '</div>'
      : '';
    return up + head + extra
      + '<div class="mi-card"><div class="mi-h">' + E(t('المطابقة بند ببند', 'Item by item')) + '</div>'
      + '<div class="table-scroll"><table class="mi-table wide"><thead><tr><th>#</th><th>' + E(t('الكود', 'Code')) + '</th><th>' + E(t('الوصف', 'Description')) + '</th>'
      + '<th>' + E(t('كمية الفاتورة', 'Invoice qty')) + '</th><th>' + E(t('سعر الفاتورة', 'Invoice price')) + '</th>'
      + '<th>' + E(t('كمية الأمر', 'Order qty')) + '</th><th>' + E(t('سعر الأمر', 'Order price')) + '</th>'
      + '<th>' + E(t('المستلم', 'Received')) + '</th><th>' + E(t('الحالة', 'Status')) + '</th><th>' + E(t('الفرق', 'Difference')) + '</th></tr></thead><tbody>'
      + rows + '</tbody></table></div>'
      + '<div class="mi-cap">' + E(t('المطابقة بتقارن بالكود. لو لا يوجد عمود كود في أمر الشراء، الأداة تخبرك ومابتطابقش.', 'The match compares by code. If the order has no code column, the tool says so and does not match.')) + '</div></div>';
  }

  function paneSeq(i) {
    var rep = seqReport();
    var mine = seqForInvoice(i);
    var head = '';
    if (mine) {
      if (mine.fresh) head = '<div class="mi-note">' + E(t('رقم الفاتورة {n} أول رقم بالشكل هذا في السجل، فلا يوجد تسلسل أقدم نقارن بيه.', 'Invoice number {n} is the first of its shape in the record, so there is no earlier sequence to compare with.', { n: mine.num })) + '</div>';
      else if (mine.same && mine.same.length) head = '<div class="mi-note">' + E(t('رقم الفاتورة {n} متسجل قبل كذلك في السجل · تكرار.', 'Invoice number {n} is already in the record · a duplicate.', { n: mine.num })) + '</div>';
      else if (mine.below) head = '<div class="mi-note">' + E(t('رقم الفاتورة {n} أقل من أعلى رقم متسجل ({m}) · خارج التسلسل.', 'Invoice number {n} is lower than the highest recorded number ({m}) · out of sequence.', { n: mine.num, m: mine.max })) + '</div>';
      else if (mine.above) head = '<div class="mi-note">' + E(t('رقم الفاتورة {n} بعد أعلى رقم متسجل ({m}) بفجوة · ممكن تكون أرقام ناقصة في السجل.', 'Invoice number {n} is above the highest recorded number ({m}) with a gap · there may be missing numbers in the record.', { n: mine.num, m: mine.max })) + '</div>';
    }
    if (!rep.length) {
      return head + emptyBox(t('محتاج فاتورتين بنفس الشكل على الأقل', 'At least two invoices of the same shape'),
        t('التسلسل يُحسب من الأرشيف الموجود على الجهاز هذا. افحص أكتر من فاتورة من نفس المورد والأداة تخبرك الناقص والمكرر والخارج عن التسلسل.',
          'The sequence is computed from the archive on this device. Check more than one invoice from the same supplier and the tool shows what is missing, repeated or out of order.'), false);
    }
    var rows = rep.map(function (g) {
      var status = [];
      if (g.dups.length) status.push('<span class="chip bad">' + E(t('{n} مكرر', '{n} repeated', { n: g.dups.length })) + '</span>');
      if (g.missing.length) status.push('<span class="chip warn">' + E(t('{n} ناقص', '{n} missing', { n: g.missing.length })) + '</span>');
      if (g.outOfOrder.length) status.push('<span class="chip warn">' + E(t('{n} خارج التسلسل', '{n} out of order', { n: g.outOfOrder.length })) + '</span>');
      if (!status.length) status.push('<span class="chip ok">' + E(t('متصل', 'In sequence')) + '</span>');
      return '<tr><td>' + E(g.prefix || t('(من غير بادئة)', '(no prefix)')) + '</td>'
        + '<td class="num">' + g.n + '</td><td class="num">' + E(fmt(g.min) + ' → ' + fmt(g.max)) + '</td>'
        + '<td>' + status.join(' ') + '</td>'
        + '<td style="font-size:12px;line-height:1.7">'
        + (g.missing.length ? E(t('ناقص: ', 'Missing: ') + g.missing.slice(0, 12).join('، ') + (g.missing.length > 12 ? ' …' : '')) + '<br>' : '')
        + (g.dups.length ? E(t('مكرر: ', 'Repeated: ') + g.dups.map(function (x) { return x.raw; }).slice(0, 8).join('، ')) + '<br>' : '')
        + (g.outOfOrder.length ? E(t('خارج التسلسل: ', 'Out of order: ') + g.outOfOrder.map(function (x) { return x.raw; }).slice(0, 8).join('، ')) : '')
        + '</td></tr>';
    }).join('');
    return head
      + '<div class="mi-card"><div class="mi-h">' + E(t('التسلسل حسب بادئة الرقم', 'Sequence by number prefix')) + '<span class="mi-hs">' + E(t('من السجل على الجهاز هذا', 'from the record on this device')) + '</span></div>'
      + '<div class="table-scroll"><table class="mi-table"><thead><tr><th>' + E(t('البادئة', 'Prefix')) + '</th><th>' + E(t('أرقام', 'Numbers')) + '</th><th>' + E(t('المدى', 'Range')) + '</th><th>' + E(t('الحالة', 'Status')) + '</th><th>' + E(t('التفصيل', 'Detail')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      + '<div class="mi-cap">' + E(t('الناقص يُحسب بين أقل وأعلى رقم في نفس البادئة، ولو الفجوة أكبر من 500 رقم مايُحسبش (غالبًا أرقام غير متسلسلة أصلًا).',
        'Missing numbers are computed between the lowest and highest number with the same prefix; a gap wider than 500 numbers is not computed (the numbers are probably not a sequence at all).')) + '</div></div>';
  }

  function paneAsk(i) {
    var examples = [
      t('إجمالي الفاتورة كام؟', 'What is the invoice total?'),
      t('الضريبة كام؟', 'How much is the VAT?'),
      t('فيه كام سطر؟', 'How many lines?'),
      t('أكبر بند', 'Biggest item'),
      t('فيه أخطاء؟', 'Any errors?'),
      t('اسم المورد', 'The supplier name'),
      t('فيه أكواد مكررة؟', 'Any repeated codes?')
    ];
    var chips = examples.map(function (q) {
      return '<button class="btn sm" type="button" data-mt-q="' + E(q) + '" style="margin:0 6px 6px 0">' + E(q) + '</button>';
    }).join('');
    var ans = '';
    if (st.a) {
      ans = '<div class="mi-card" style="background:var(--brand-soft);border-color:transparent">'
        + '<div style="font-size:14.5px;line-height:1.8">' + E(st.a.a) + '</div>'
        + (st.a.w ? '<div class="mi-cap" style="margin-top:6px">' + E(st.a.w) + '</div>' : '')
        + '</div>';
    }
    return '<div class="mi-card">'
      + '<div class="mi-h">' + E(t('اسأل فاتورتك', 'Ask your invoice')) + '<span class="mi-hs">' + E(t('الإجابة بأرقام من الملف نفسه', 'answers come from the file itself')) + '</span></div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap">'
      + '<input id="mtQ" type="text" value="' + E(st.q) + '" placeholder="' + E(t('اكتب سؤالك عن الفاتورة…', 'Type your question about the invoice…')) + '" style="flex:1 1 260px;font:inherit;padding:10px 12px;border:1px solid var(--line);border-radius:10px">'
      + '<button class="btn primary" id="mtAskBtn" type="button">' + E(t('اسأل', 'Ask')) + '</button>'
      + '</div>'
      + '<div style="margin-top:10px">' + chips + '</div>'
      + '<div class="mi-cap">' + E(t('الأداة بتحسب من الملف: لا يوجد تخمين ولا ذكاء اصطناعي بيألّف. لو السؤال غير في الملف، تخبرك إنها لم يجداه.',
        'The tool computes from the file: no guessing and no model making things up. If the answer is not in the file, it says it cannot find it.')) + '</div>'
      + '</div>' + ans;
  }

  function paneMonth() {
    var ms = monthStats();
    if (!ms.months.length) {
      return emptyBox(t('لا يوجد فحوصات مسجلة بأرقام ما زال', 'No checks recorded with figures yet'),
        t('لوحة الشهر تُحسب من الفحوصات ما تتعمل بعد التحديث هذا. افحص فاتورة، وارجع هنا تلاقي المصروف الضريبي وأكبر الموردين وأنواع الأخطاء.',
          'The month dashboard is computed from checks made after this update. Check an invoice, then come back for the tax expense, top suppliers and error types.'), false);
    }
    var per = st.period && ms.byMonth[st.period] ? st.period : ms.months[ms.months.length - 1];
    var m = ms.byMonth[per];
    var last6 = ms.months.slice(-6);
    var maxVat = 0;
    last6.forEach(function (k) { if (ms.byMonth[k].vat > maxVat) maxVat = ms.byMonth[k].vat; });
    if (!maxVat) maxVat = 1;
    var bars = last6.map(function (k) {
      var mm = ms.byMonth[k];
      var h = Math.round(mm.vat / maxVat * 1000) / 10;
      return '<div class="mi-col" title="' + E(monthLabel(k) + ' · ' + fmt2(mm.vat)) + '">'
        + '<div class="mi-stack">' + (mm.vat ? '<div class="mi-seg" style="height:' + h + '%;background:var(--brand)"></div>' : '<div class="mi-zero"></div>') + '</div>'
        + '<div class="mi-cnum num">' + E(fmt(mm.vat)) + '</div>'
        + '<div class="mi-cx num">' + E(monthLabel(k)) + '</div>'
        + '<div class="mi-cy num">' + mm.n + ' ' + E(t('فحص', 'checks')) + '</div></div>';
    }).join('');

    var parties = Object.keys(m.parties).map(function (k) { return { k: k, v: m.parties[k] }; })
      .sort(function (a, b) { return b.v.net - a.v.net; }).slice(0, 6);
    var maxP = parties.length ? (parties[0].v.net || 1) : 1;
    var partyRows = parties.map(function (p) {
      var w = Math.round((p.v.net || 0) / maxP * 1000) / 10;
      return '<div class="mi-row"><div class="mi-lbl">' + E(p.k) + '<span class="mi-sub">' + p.v.n + ' ' + E(t('فاتورة', 'invoices')) + '</span></div>'
        + '<div class="mi-track"><div class="mi-bar" style="width:' + w + '%"></div></div>'
        + '<div class="mi-val num">' + E(fmt(p.v.net)) + '</div></div>';
    }).join('');

    var types = Object.keys(m.types).map(function (k) { return { k: k, v: m.types[k] }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 6);
    var maxT = types.length ? types[0].v : 1;
    var typeRows = types.map(function (x) {
      var w = Math.round(x.v / maxT * 1000) / 10;
      return '<div class="mi-row"><div class="mi-lbl">' + E(x.k) + '</div>'
        + '<div class="mi-track"><div class="mi-bar bad" style="width:' + w + '%"></div></div>'
        + '<div class="mi-val num">' + x.v + '</div></div>';
    }).join('');

    var sel = '<label style="font-size:12px;color:var(--ink2)">' + E(t('الشهر', 'Month')) + '<br>'
      + '<select id="mtMonth" style="font:inherit;padding:7px 9px;border:1px solid var(--line);border-radius:9px">'
      + ms.months.slice().reverse().map(function (k) { return '<option value="' + E(k) + '"' + (k === per ? ' selected' : '') + '>' + E(monthLabel(k)) + '</option>'; }).join('')
      + '</select></label>';

    return '<div class="mi-card" style="display:flex;gap:14px;align-items:flex-end;flex-wrap:wrap">' + sel
      + '<div class="mi-cap" style="margin:0;max-width:56ch">' + E(t('كل رقم هنا مجموع الفحوصات المسجلة في الشهر هذا على الجهاز هذا (أو على حسابك لو مسجل دخول وبيتزامن).',
        'Every figure here is the total of the checks recorded in that month on this device (or on your account when signed in and syncing).')) + '</div></div>'
      + '<div class="mi-kpis">'
      + kpi(t('المصروف الضريبي', 'Tax expense'), fmt2(m.vat), t('مجموع الضريبة على الفواتير', 'VAT across the invoices'))
      + kpi(t('قبل الضريبة', 'Before VAT'), fmt2(m.net), t('من {n} فحص', 'from {n} checks', { n: m.withMoney }))
      + kpi(t('الإجمالي', 'Total'), fmt2(m.gross), t('صافي + ضريبة', 'subtotal + VAT'))
      + kpi(t('ملاحظات الشهر', 'Notes this month'), String(m.bad + m.warn), (window.errorCount ? errorCount(m.bad) : t('{b} خطأ', '{b} errors', { b: m.bad })) + ' · ' + (window.reviewCount ? reviewCount(m.warn) : t('{w} مراجعة', '{w} to review', { w: m.warn })))
      + '</div>'
      + '<div class="mi-card"><div class="mi-h">' + E(t('اتجاه 6 شهور', 'Six-month trend')) + '<span class="mi-hs">' + E(t('المصروف الضريبي بالشهر', 'tax expense per month')) + '</span></div>'
      + '<div class="mi-cols">' + bars + '</div>'
      + '<div class="mi-cap">' + E(t('العمود = مجموع الضريبة في الشهر، وتحته عدد الفحوصات. الشهور التي مافيهاش فحص تظهر صفر.',
        'A bar is the VAT total in that month; under it is the number of checks. Months with no checks show zero.')) + '</div></div>'
      + '<div class="mi-two"><div class="mi-card"><div class="mi-h">' + E(t('أكبر الموردين', 'Top suppliers')) + '<span class="mi-hs">' + E(t('بالصافي', 'by subtotal')) + '</span></div>'
      + (partyRows || '<div class="mi-none">' + E(t('لا يوجد أسماء مسجلة في الشهر هذا.', 'No names recorded this month.')) + '</div>')
      + '<div class="mi-cap">' + E(t('الاسم التي في رأس الفاتورة، مثل ما هو.', 'The name in the invoice header, as written.')) + '</div></div>'
      + '<div class="mi-card"><div class="mi-h">' + E(t('أنواع الأخطاء', 'Error types')) + '<span class="mi-hs">' + E(t('أعلى 6', 'top 6')) + '</span></div>'
      + (typeRows || '<div class="mi-none">' + E(t('لا توجد ملاحظات في الشهر هذا.', 'No notes this month.')) + '</div>')
      + '</div></div>'
      + '<div class="mi-cap">' + E(t('السجلات التي اتفحصت قبل التحديث هذا محفوظة بعدد الملاحظات فقط، من غير إجماليات، فغير داخلة في المصروف الضريبي.',
        'Checks made before this update stored note counts only, without totals, so they are not part of the tax expense.')) + '</div>';
  }

  /* ---------- ورقة التقرير ---------- */
  function reportPaper(p) {
    var sevChip = function (sev) {
      var lbl = sev === 'bad' ? t('مخالفة', 'Violation') : sev === 'warn' ? t('مراجعة', 'Review') : sev === 'ok' ? t('سليم', 'OK') : t('ملاحظة', 'Note');
      var cls = sev === 'bad' ? 'bad' : sev === 'warn' ? 'warn' : sev === 'ok' ? 'ok' : 'info';
      return '<span class="chip ' + cls + '">' + E(lbl) + '</span>';
    };
    var cur = p.cur ? ' ' + E(p.cur) : '';
    var boxes = '<div class="pgrid">'
      + '<div class="pbox"><div class="k">' + E(t('الصافي قبل الضريبة', 'Subtotal before VAT')) + '</div><div class="v num">' + E(fmt2(p.net)) + cur + '</div></div>'
      + '<div class="pbox"><div class="k">' + E(t('الضريبة', 'VAT')) + (p.rate != null ? ' (' + E(p.rate) + '%)' : '') + '</div><div class="v num">' + E(fmt2(p.vat)) + cur + '</div></div>'
      + '<div class="pbox"><div class="k">' + E(t('الإجمالي المستحق', 'Amount due')) + '</div><div class="v num">' + E(fmt2(p.gross)) + cur + '</div></div>'
      + '<div class="pbox"><div class="k">' + E(t('السطور', 'Lines')) + '</div><div class="v num">' + E(String(p.lines)) + '</div></div>'
      + '</div>';
    var meta = '<table class="mini"><tbody>'
      + '<tr><th>' + E(t('الملف', 'File')) + '</th><td>' + E(p.file || '·') + '</td><th>' + E(t('رقم الفاتورة', 'Invoice number')) + '</th><td>' + E(p.no || '·') + '</td></tr>'
      + '<tr><th>' + E(t('التاريخ', 'Date')) + '</th><td>' + E(p.date || '·') + '</td><th>' + E(t('الاسم على الفاتورة', 'Name on the invoice')) + '</th><td>' + E(p.party || '·') + '</td></tr>'
      + '<tr><th>' + E(t('الرقم الضريبي', 'Tax number')) + '</th><td>' + E(p.taxNo || '·') + '</td><th>' + E(t('معايير الفحص', 'Check settings')) + '</th><td>' + E(p.profile || '·') + '</td></tr>'
      + '</tbody></table>';
    var rulesRows = (p.rules || []).map(function (r) {
      return '<tr><td>' + E(r.id) + '</td><td>' + E(r.title) + '</td><td>' + sevChip(r.sev) + '</td><td>' + E(r.why) + '</td></tr>';
    }).join('');
    var findRows = (p.findings || []).map(function (f) {
      return '<tr><td>' + (f.row ? E(t('سطر ', 'line ')) + E(f.row) : E(t('رأس الفاتورة', 'header'))) + '</td><td>' + E(f.type) + '</td><td>' + sevChip(f.sev) + '</td><td>' + E(f.why || '') + '</td></tr>';
    }).join('');
    var lineRows = (p.lineRows || []).map(function (r) {
      return '<tr><td>' + E(String(r.r)) + '</td><td>' + E(r.c || '·') + '</td><td>' + E(r.d || '·') + '</td>'
        + '<td class="num">' + E(fmt(r.q)) + '</td><td class="num">' + E(fmt(r.p)) + '</td>'
        + '<td class="num">' + E(fmt2(r.st)) + '</td><td class="num">' + E(fmt2(r.df)) + '</td>'
        + '<td>' + (r.ok === 'ok' ? E(t('سليم', 'OK')) : E(t('راجع', 'Review'))) + '</td></tr>';
    }).join('');
    var at = new Date(p.at || Date.now());
    var atStr = at.getFullYear() + '-' + ('0' + (at.getMonth() + 1)).slice(-2) + '-' + ('0' + at.getDate()).slice(-2);
    var expStr = p.exp ? (function () { var d = new Date(p.exp); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); })() : '';

    return '<div class="ph"><div><h1>' + E(t('تقرير فحص فاتورة', 'Invoice check report')) + '</h1>'
      + '<div class="muted">' + E(t('مدقق · تقرير للمراجع، إرشادي', 'Mudaqqiq · a report for the reviewer, indicative')) + '</div></div>'
      + '<div class="stamp">' + E(t('تاريخ التقرير', 'Report date')) + '<small>' + E(atStr) + '</small></div></div>'
      + meta + boxes
      + '<h3 class="pt">' + E(t('قواعد الفحص', 'Check rules')) + '</h3>'
      + '<table class="mini"><thead><tr><th>#</th><th>' + E(t('القاعدة', 'Rule')) + '</th><th>' + E(t('الحالة', 'Status')) + '</th><th>' + E(t('المبلغ', 'Amount')) + '</th><th>' + E(t('النتيجة', 'Result')) + '</th></tr></thead><tbody>' + rulesRows + '</tbody></table>'
      + (findRows ? '<h3 class="pt">' + E(t('ملاحظات الفحص', 'Check findings')) + '</h3><table class="mini"><thead><tr><th>' + E(t('الموضع', 'Where')) + '</th><th>' + E(t('الملاحظة', 'Note')) + '</th><th>' + E(t('الحالة', 'Status')) + '</th><th>' + E(t('التفصيل', 'Detail')) + '</th></tr></thead><tbody>' + findRows + '</tbody></table>' : '')
      + (lineRows ? '<h3 class="pt">' + E(t('فحص السطور', 'Line audit')) + '</h3><table class="mini"><thead><tr><th>#</th><th>' + E(t('الكود', 'Code')) + '</th><th>' + E(t('الوصف', 'Description')) + '</th><th>' + E(t('كمية', 'Qty')) + '</th><th>' + E(t('سعر', 'Price')) + '</th><th>' + E(t('الإجمالي', 'Total')) + '</th><th>' + E(t('الفرق', 'Difference')) + '</th><th>' + E(t('الحكم', 'Verdict')) + '</th></tr></thead><tbody>' + lineRows + '</tbody></table>' : '')
      + '<div class="sign"><div>' + E(t('اسم المراجع', 'Reviewer name')) + ': ______________________</div>'
      + '<div>' + E(t('التاريخ', 'Date')) + ': ______________________</div>'
      + '<div>' + E(t('التوقيع', 'Signature')) + ': ______________________</div></div>'
      + '<div class="pfoot">' + E(t('النتيجة إرشادية ومحسوبة من الملف المرفوع. لا يوجد ضمان «صفر أخطاء» ولا استشارة ضريبية، والمراجعة النهائية والتقديم على المحاسب أو الممول.',
        'This result is indicative and computed from the uploaded file. There is no "zero errors" guarantee and no tax advice; the final review and submission are the accountant\u2019s or the taxpayer\u2019s.'))
      + (expStr ? ' ' + E(t('لينك المشاركة بيقف عن العمل بعد {d}.', 'The share link stops working after {d}.', { d: expStr })) : '') + '</div>';
  }
  var HIDDEN = [];
  function hideChrome() {
    HIDDEN = [];
    ['#autoRow', '#autoNotice', '.modesbar', '#proofStrip', '.topbar', '.legal-notice'].forEach(function (sel) {
      Array.prototype.forEach.call(document.querySelectorAll(sel), function (e) {
        HIDDEN.push([e, e.style.display]);
        e.style.display = 'none';
      });
    });
  }
  function restoreChrome() {
    HIDDEN.forEach(function (pair) { try { pair[0].style.display = pair[1] || ''; } catch (e) {} });
    HIDDEN = [];
  }
  function showReport(p) {
    var paper = el('mtPaper');
    if (!paper) return;
    hideChrome();
    paper.innerHTML = reportPaper(p);
    var screens = document.querySelectorAll('.screen');
    for (var k = 0; k < screens.length; k++) screens[k].classList.remove('on');
    var scr = el('s-taxrep');
    if (scr) scr.classList.add('on');
    window.scrollTo(0, 0);
  }
  function backToTax() {
    var scr = el('s-taxrep');
    if (scr) scr.classList.remove('on');
    restoreChrome();
    show();
  }
  function printNow() {
    var i = invNow();
    if (!hasInv(i)) { st.flash = t('ارفع فاتورة الأول.', 'Upload an invoice first.'); render(); return; }
    var p = reportData(i);
    st.lastReport = p;
    showReport(p);
    setTimeout(function () { try { window.print(); } catch (e) {} }, 120);
  }
  function makeLink() {
    var i = invNow();
    if (!hasInv(i)) { st.flash = t('ارفع فاتورة الأول.', 'Upload an invoice first.'); render(); return; }
    var p = reportData(i);
    p.exp = Date.now() + Math.max(1, Number(st.days) || 7) * 86400000;
    var base = location.href.split('#')[0];
    var url = base + '#mt=' + encodePayload(p);
    st.link = url;
    st.lastReport = p;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        var pr = navigator.clipboard.writeText(url);
        if (pr && pr.catch) pr.catch(function () {});
      }
    } catch (e) {}
    render();
  }

  /* ---------- الشاشة ---------- */
  var TABS = [
    { k: 'rules', ar: 'قواعد الفحص', en: 'Check rules' },
    { k: 'lines', ar: 'فحص السطور', en: 'Line audit' },
    { k: 'match', ar: 'المطابقة الثلاثية', en: 'Three-way match' },
    { k: 'seq', ar: 'تسلسل الأرقام', en: 'Number sequence' },
    { k: 'ask', ar: 'اسأل فاتورتك', en: 'Ask your invoice' },
    { k: 'month', ar: 'لوحة الشهر', en: 'Month dashboard' }
  ];
  function tabBtn(x) {
    var on = st.tab === x.k;
    return '<button class="mt-tab' + (on ? ' on' : '') + '" type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-mt-tab="' + x.k + '">'
      + E(t(x.ar, x.en)) + '</button>';
  }
  function render() {
    var body = el('mtBody');
    if (!body) return;
    var i = invNow();
    var flash = st.flash ? '<div class="mi-note">' + E(st.flash) + '</div>' : '';
    st.flash = '';
    var head = '<div class="mi-head"><div>'
      + '<h2 class="mi-title">' + E(t('الفحص الضريبي', 'Tax check')) + '</h2>'
      + '<div class="mi-sub">' + E(t('قواعد الفحص، فحص السطور، المطابقة الثلاثية، تسلسل الأرقام، سؤال عن الفاتورة، لوحة الشهر، وتقرير للمراجع.',
        'Check rules, line audit, three-way match, number sequence, a question about the invoice, the month dashboard, and a report for the reviewer.')) + '</div>'
      + '</div><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">'
      + '<label style="font-size:11.5px;color:var(--ink2)">' + E(t('اللينك شغال', 'Link valid')) + ' '
      + '<input id="mtDays" type="number" min="1" max="365" value="' + E(String(st.days)) + '" style="width:62px;font:inherit;padding:6px 8px;border:1px solid var(--line);border-radius:8px"> ' + E(t('يوم', 'days')) + '</label>'
      + '<button class="btn" id="mtShareBtn" type="button">' + E(t('لينك للمراجع', 'Reviewer link')) + '</button>'
      + '<button class="btn primary" id="mtRepBtn" type="button">' + E(t('تقرير للمراجع', 'Report for the reviewer')) + '</button>'
      + '</div></div>';
    var linkBox = st.link
      ? '<div class="mi-card"><div class="mi-h">' + E(t('لينك المشاركة', 'Share link')) + '<span class="mi-hs">' + E(t('اتنسخ، وبيقف بعد المدة التي حددتها', 'copied, and it stops after the days you set')) + '</span></div>'
        + '<input type="text" readonly value="' + E(st.link) + '" onclick="this.select()" style="width:100%;font:inherit;font-size:12px;padding:9px 10px;border:1px solid var(--line);border-radius:9px;direction:ltr">'
        + '<div class="mi-cap">' + E(t('البيانات جوه اللينك نفسه، فاي حد معاه اللينك يقدر يقرا التقرير لحد ما يوقف. متبعتوش لحد غير المفروض يشوف الفاتورة.',
          'The data lives inside the link itself, so anyone holding it can read the report until it stops. Do not send it to anyone who should not see the invoice.')) + '</div></div>'
      : '';
    var tabs = '<div class="mt-tabs" role="tablist">' + TABS.map(tabBtn).join('') + '</div>';
    var pane = '';
    if (!hasInv(i)) {
      pane = emptyBox(t('لا يوجد فاتورة مفتوحة', 'No invoice open'),
        t('الشاشة هذه تعمل على الفاتورة التي فحصتها. ارفع ملف، وافحصه، وبعدها ارجع هنا: قواعد الضريبة وفحص السطور بيحتاجوا الفاتورة نفسها. لوحة الشهر والتسلسل بيشتغلوا من السجل حتى من غير فاتورة مفتوحة.',
          'This screen works on the invoice you checked. Upload a file, check it, then come back: the tax rules and the line audit need the invoice itself. The month dashboard and the sequence work from the record, even with no invoice open.'), true);
      if (st.tab === 'month') pane = paneMonth();
      if (st.tab === 'seq') pane = paneSeq(i);
    } else {
      if (st.tab === 'rules') pane = paneRules(i);
      else if (st.tab === 'lines') pane = paneLines(i);
      else if (st.tab === 'match') pane = paneMatch(i);
      else if (st.tab === 'seq') pane = paneSeq(i);
      else if (st.tab === 'ask') pane = paneAsk(i);
      else if (st.tab === 'month') pane = paneMonth();
    }
    body.innerHTML = head + flash + linkBox + tabs + '<div id="mtPane">' + pane + '</div>';
    wire(body);
    var nb = el('btnTax');
    if (nb) nb.textContent = t('الفحص الضريبي', 'Tax check');
  }
  function wire(root) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-mt-tab]'), function (b) {
      b.onclick = function () {
        st.tab = b.getAttribute('data-mt-tab');
        st.link = '';
        try { localStorage.setItem(UI, JSON.stringify({ tab: st.tab, rate: st.rate, taxLen: st.taxLen, days: st.days })); } catch (e) {}
        render();
      };
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-mt-go]'), function (b) {
      b.onclick = function () {
        var where = b.getAttribute('data-mt-go');
        if (typeof go === 'function') go(where);
      };
    });
    var per = el('mtPeriod');
    if (per) per.onchange = function () { st.period = per.value; render(); };
    var rateEl = el('mtRate');
    if (rateEl) rateEl.onchange = function () { st.rate = rateEl.value === '' ? '' : Number(rateEl.value); render(); };
    var lenEl = el('mtTaxLen');
    if (lenEl) lenEl.onchange = function () { st.taxLen = lenEl.value === '' ? '' : Number(lenEl.value); render(); };
    var days = el('mtDays');
    if (days) days.onchange = function () { st.days = Math.max(1, Math.min(365, Number(days.value) || 7)); render(); };
    var rep = el('mtRepBtn');
    if (rep) rep.onclick = printNow;
    var share = el('mtShareBtn');
    if (share) share.onclick = makeLink;
    var po = el('mtPo');
    if (po) po.onchange = function () {
      st.err = '';
      var f = po.files && po.files[0];
      if (!f) return;
      readMatchFile(f, 'po').then(function (r) { st.po = r; render(); })
        .catch(function (e) { st.err = t('أمر الشراء: ', 'Purchase order: ') + (e && e.message ? e.message : ''); render(); });
    };
    var grn = el('mtGrn');
    if (grn) grn.onchange = function () {
      st.err = '';
      var f = grn.files && grn.files[0];
      if (!f) return;
      readMatchFile(f, 'grn').then(function (r) { st.grn = r; render(); })
        .catch(function (e) { st.err = t('إذن الاستلام: ', 'Goods receipt: ') + (e && e.message ? e.message : ''); render(); });
    };
    var ask = el('mtAskBtn');
    var q = el('mtQ');
    var doAsk = function () {
      var i = invNow();
      st.q = q ? q.value : '';
      st.a = answer(i, st.q);
      render();
    };
    if (ask) ask.onclick = doAsk;
    if (q) q.onkeydown = function (ev) { if (ev && ev.key === 'Enter') { ev.preventDefault(); doAsk(); } };
    Array.prototype.forEach.call(root.querySelectorAll('[data-mt-q]'), function (b) {
      b.onclick = function () {
        st.q = b.getAttribute('data-mt-q');
        st.a = answer(invNow(), st.q);
        render();
      };
    });
    var mo = el('mtMonth');
    if (mo) mo.onchange = function () { st.period = mo.value; render(); };
  }

  function show() {
    var scr = el('s-tax');
    if (!scr) return;
    var screens = document.querySelectorAll('.screen');
    for (var k = 0; k < screens.length; k++) screens[k].classList.remove('on');
    scr.classList.add('on');
    render();
    window.scrollTo(0, 0);
  }

  /* ---------- التركيب في الصفحة ---------- */
  function injectStyle() {
    if (el('mtStyle')) return;
    var css = ''
      + '#s-tax .sheet{padding:22px 20px 18px}'
      + '.mt-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0 16px;border-bottom:1px solid var(--line);padding-bottom:10px}'
      + '.mt-tab{font:inherit;font-size:13px;padding:8px 13px;border-radius:10px;border:1px solid var(--line);background:#fff;color:var(--ink);cursor:pointer}'
      + '.mt-tab:hover{border-color:var(--brand)}'
      + '.mt-tab.on{background:var(--brand);color:#fff;border-color:var(--brand)}'
      + '#s-tax table.mi-table{min-width:0}'
      + '#s-tax .table-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:12px;background:#fff}'
      + '#s-tax table.mi-table{width:100%;border-collapse:collapse}'
      + '#s-tax table.mi-table th{background:#F1F5F1;color:#6A5340;font-size:11px;font-weight:700;padding:9px 10px;text-align:start;border-bottom:1px solid var(--line);white-space:nowrap}'
      + '#s-tax table.mi-table td{padding:9px 10px;border-bottom:1px solid #F1ECE3;font-size:12.5px;vertical-align:middle}' 
      + '#s-tax table.mi-table.wide{min-width:1150px}'
      + '#s-tax table.mi-table td.num{white-space:nowrap;direction:ltr;text-align:center}'
      + '#s-tax table.mi-table tr:last-child td{border-bottom:0}'
      + '@media print{#autoRow,#autoNotice,#proofStrip,.legal-notice,.segrow,.lsub,.topbar,.app footer{display:none!important}}'
      + '.mt-expired{text-align:center;padding:40px 16px}'
      + '.mt-expired .t{font-size:19px;font-weight:700;margin-bottom:8px}'
      + '.mt-expired .x{font-size:13px;color:var(--ink2);max-width:52ch;margin:0 auto}';
    var s = document.createElement('style');
    s.id = 'mtStyle';
    s.textContent = css;
    document.head.appendChild(s);
  }
  function buildSections() {
    if (el('s-tax')) return;
    var anchor = el('s-invoices') || el('s-insights');
    var host = anchor ? anchor.parentNode : document.querySelector('.app');
    var tax = document.createElement('section');
    tax.id = 's-tax';
    tax.className = 'screen';
    tax.setAttribute('data-dyn', '');
    tax.innerHTML = '<div class="card sheet"><div id="mtBody"></div></div>';
    var rep = document.createElement('section');
    rep.id = 's-taxrep';
    rep.className = 'screen';
    rep.innerHTML = '<div class="review-wrap"><div class="paper" id="mtPaper"></div></div>'
      + '<div class="noprint" style="margin:12px 0"><button class="btn" type="button" id="mtBackBtn">' + E(t('ارجع للفحص الضريبي', 'Back to the tax check')) + '</button>'
      + ' <button class="btn primary" type="button" id="mtPrintBtn">' + E(t('اطبع أو احفظ PDF', 'Print or save as PDF')) + '</button></div>';
    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(tax, anchor.nextSibling);
      anchor.parentNode.insertBefore(rep, tax.nextSibling);
    } else {
      host.appendChild(tax);
      host.appendChild(rep);
    }
    var back = el('mtBackBtn');
    if (back) back.onclick = backToTax;
    var pr = el('mtPrintBtn');
    if (pr) pr.onclick = function () { try { window.print(); } catch (e) {} };
  }
  function buildNav() {
    if (el('btnTax')) return;
    var nav = document.querySelector('.navright');
    if (!nav) return;
    var b = document.createElement('button');
    b.className = 'btn link';
    b.id = 'btnTax';
    b.type = 'button';
    b.textContent = t('الفحص الضريبي', 'Tax check');
    b.onclick = show;
    nav.insertBefore(b, nav.firstChild);
  }
  function patchGo() {
    if (typeof window.go !== 'function' || window.go.__mtPatched) return;
    var orig = window.go;
    var patched = function (name) {
      if (name === 'tax') { show(); return; }
      try { if (HIDDEN.length) restoreChrome(); } catch (e) {}
      return orig.apply(this, arguments);
    };
    patched.__mtPatched = true;
    window.go = patched;
  }
  function patchLang() {
    if (typeof window.refreshLang !== 'function' || window.refreshLang.__mtPatched) return;
    var orig = window.refreshLang;
    var patched = function () {
      var wasOpen = !!(el('s-tax') && el('s-tax').classList.contains('on'));
      var r = orig.apply(this, arguments);
      if (wasOpen) setTimeout(function () { show(); }, 0);
      else if (el('btnTax')) el('btnTax').textContent = t('الفحص الضريبي', 'Tax check');
      return r;
    };
    patched.__mtPatched = true;
    window.refreshLang = patched;
  }
  function checkHash() {
    var h = String(location.hash || '');
    if (h.indexOf('#mt=') !== 0) return false;
    var p = decodePayload(h.slice(4));
    if (!p || !p.rules) return false;
    if (p.exp && Date.now() > p.exp) {
      var d = new Date(p.exp);
      var ds = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      var paper = el('mtPaper');
      if (paper) paper.innerHTML = '<div class="mt-expired"><div class="t">' + E(t('اللينك هذا وقف عن العمل', 'This link has stopped working')) + '</div>'
        + '<div class="x">' + E(t('المدة التي اتحددت للتقرير خلصت في {d}. اطلب من ما عتهولك لينك جديد.', 'The period set for this report ended on {d}. Ask whoever sent it for a new link.', { d: ds })) + '</div></div>';
      var screens = document.querySelectorAll('.screen');
      for (var k = 0; k < screens.length; k++) screens[k].classList.remove('on');
      var scr = el('s-taxrep');
      if (scr) scr.classList.add('on');
      return true;
    }
    showReport(p);
    return true;
  }
  function mount() {
    injectStyle();
    buildSections();
    buildNav();
    patchGo();
    patchLang();
    hookRunChecks();
    if (!checkHash()) {
      /* لو المستخدم على شاشة تانية، لا يوجد شيء تتعمل */
    }
    window.addEventListener('hashchange', function () { checkHash(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();

  window.madqTax = { show: show, report: function () { var i = invNow(); return hasInv(i) ? reportData(i) : null; }, rules: function () { var i = invNow(); return hasInv(i) ? runRules(i) : null; } };
})();
