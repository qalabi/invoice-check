/* مدقّق — حزمة الفحوص الثلاثة: حساب الأسطر، التكرار، بيانات المورّد والبنك.
   كل قاعدة لها معرّف وتاريخ وقاعدة مصدر مكتوبة هنا، وتظهر مع النتيجة. */
(function (root) {
  'use strict';

  /* ---------------- أدوات صغيرة ---------------- */
  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v).replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
                     .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); })
                     .replace(/[٬,\s]/g, '').replace(/[٫]/g, '.')
                     .replace(/[^\d.\-]/g, '');
    if (!s || s === '-' || s === '.') return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }
  function round(x, dp) { var f = Math.pow(10, dp); return Math.round((x + Number.EPSILON) * f) / f; }
  function money(x, cur) {
    if (x === null || x === undefined || !isFinite(x)) return '';
    var s = round(x, 2).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return s + (cur ? ' ' + cur : '');
  }
  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\p{L}\p{N} ]+/gu, ' ')
      .replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function lev(a, b) {
    if (a === b) return 0;
    var m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    var prev = new Array(n + 1), cur = new Array(n + 1), i, j;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur[0] = i;
      for (j = 1; j <= n; j++) {
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      var t = prev; prev = cur; cur = t;
    }
    return prev[n];
  }
  function similar(a, b) {
    var x = norm(a), y = norm(b);
    if (!x || !y) return 0;
    if (x === y) return 1;
    var d = lev(x, y), L = Math.max(x.length, y.length);
    return 1 - d / L;
  }

  /* ---------------- بيانات التحقق البنكي ---------------- */
  function ibanClean(v) { return String(v == null ? '' : v).replace(/[\s\-]/g, '').toUpperCase(); }
  function ibanMod97(v) {
    var s = ibanClean(v);
    if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$/.test(s)) return null;
    var re = s.slice(4) + s.slice(0, 4), out = '', i;
    for (i = 0; i < re.length; i++) {
      var c = re.charAt(i);
      out += /[0-9]/.test(c) ? c : String(c.charCodeAt(0) - 55);
    }
    var rem = 0;
    for (i = 0; i < out.length; i++) rem = (rem * 10 + Number(out.charAt(i))) % 97;
    return rem;
  }
  var IBAN_LEN = { EG: 29, SA: 24, AE: 23, GB: 22, DE: 22, FR: 27, US: 0, KW: 30, QA: 29, BH: 22, OM: 23, JO: 30, MA: 28, TN: 24, DZ: 26 };

  /* ---------------- سجل القواعد: معرّف + نص + تاريخ + مصدر ---------------- */
  var RULES = {
    A1: { date: '2026-12-08', ar: 'كمية × سعر − خصم السطر = إجمالي السطر', en: 'Quantity × unit price − line discount = line total',
          srcAr: 'حساب حسابي مباشر على الأرقام اللي في الملف نفسه', srcEn: 'Direct arithmetic on the numbers in the file itself' },
    A2: { date: '2026-12-08', ar: 'مجموع إجماليات الأسطر = الصافي المعلن', en: 'Sum of line totals = stated net',
          srcAr: 'حساب حسابي مباشر على الملف', srcEn: 'Direct arithmetic on the file' },
    A3: { date: '2026-12-08', ar: 'الصافي + الضريبة = الإجمالي المعلن', en: 'Net + VAT = stated gross',
          srcAr: 'حساب حسابي مباشر على الملف', srcEn: 'Direct arithmetic on the file' },
    A4: { date: '2026-12-08', ar: 'أي مبلغ في الإجمالي مش جاي من سطر', en: 'Any amount in the total that no line explains',
          srcAr: 'مقارنة الإجمالي المعلن بمجموع الأسطر', srcEn: 'Comparing the stated total with the sum of lines' },
    D1: { date: '2026-12-08', ar: 'نفس رقم الفاتورة عند نفس المورّد', en: 'Same invoice number from the same vendor',
          srcAr: 'مقارنة رقم الفاتورة والمورّد بين كل الملفات المرفوعة والمحفوظة على جهازك', srcEn: 'Comparing invoice number and vendor across every file uploaded and kept on your device' },
    D2: { date: '2026-12-08', ar: 'نفس المورّد ونفس المبلغ ونفس التاريخ', en: 'Same vendor, same amount, same date',
          srcAr: 'مقارنة المورّد والمبلغ والتاريخ', srcEn: 'Comparing vendor, amount and date' },
    D3: { date: '2026-12-08', ar: 'اسم مورّد قريب جدًا مع نفس المبلغ', en: 'A very close vendor name with the same amount',
          srcAr: 'مسافة تحرير على الاسم بعد توحيد الحروف، مع فرق مبلغ لا يزيد عن 1%', srcEn: 'Edit distance on the normalised name, with an amount difference of at most 1%' },
    D4: { date: '2026-12-08', ar: 'نفس الأسطر بالحرف برقم فاتورة مختلف', en: 'Identical lines under a different invoice number',
          srcAr: 'مقارنة بصمة الأسطر (الكود والوصف والكمية والسعر)', srcEn: 'Comparing the line fingerprint (code, description, quantity, price)' },
    V1: { date: '2026-12-08', ar: 'رقم الآيبان: مجموع تحقّق mod-97', en: 'IBAN: mod-97 check digits',
          srcAr: 'ISO 13616 (الآيبان) وطريقة التحقق المنشورة من SWIFT', srcEn: 'ISO 13616 (IBAN) and the check method published by SWIFT' },
    V2: { date: '2026-12-08', ar: 'الآيبان اتغيّر عن اللي محفوظ للمورّد', en: 'IBAN differs from the one on record for this vendor',
          srcAr: 'السجل اللي بنيته على جهازك من فواتير سابقة', srcEn: 'The record built on your device from earlier invoices' },
    V3: { date: '2026-12-08', ar: 'الرقم الضريبي: صيغة وطول حسب البلد', en: 'Tax number: format and length for the country',
          srcAr: 'طول وصيغة الرقم الضريبي كما تنشره الجهة الضريبية في كل بلد؛ مفيش مجموع تحقّق عام منشور بنستخدمه، فالفحص على الصيغة بس', srcEn: 'Tax-number length and format as published by each country tax authority; no public check digit exists that we could source, so this is a format check only' },
    V4: { date: '2026-12-08', ar: 'نفس الرقم الضريبي باسم مورّد مختلف', en: 'Same tax number under a different vendor name',
          srcAr: 'مقارنة بالاسم المحفوظ لنفس الرقم الضريبي على جهازك', srcEn: 'Compared with the name stored for that tax number on your device' },
    V5: { date: '2026-12-08', ar: 'مورّد أول مرة', en: 'First-time vendor',
          srcAr: 'مفيش فاتورة سابقة بنفس المورّد على جهازك', srcEn: 'No earlier invoice from this vendor on your device' }
  };

  /* ---------------- 1) فحص الحساب ---------------- */
  function checkArithmetic(inv, T, cur) {
    var out = [];
    var dp = 2;
    var tol = 0.02;
    var lines = inv.lines || [];
    var lineSum = 0, computed = 0, haveAny = false;

    lines.forEach(function (l) {
      var qty = num(l.qty), price = num(l.price), lt = num(l.lt), disc = num(l.disc) || 0;
      if (lt !== null) lineSum += lt;
      if (qty === null || price === null || lt === null) return;
      var exp = qty * price - disc;
      var diff = round(lt - exp, 2);
      computed++;
      if (Math.abs(diff) <= tol) return;
      haveAny = true;
      var rounding = Math.abs(diff) <= 0.05 && Math.abs(diff) > 0;
      out.push({
        family: 'A', rule: 'A1', sev: rounding ? 'warn' : 'bad', row: l.rowNo,
        amount: Math.abs(diff), currency: cur,
        type: rounding ? T('فرق تقريب في السطر', 'Rounding difference on the line') : T('حساب السطر مش مطابق', 'Line total does not match'),
        why: T('الكمية {q} × السعر {p} ' + (disc ? '− خصم {d} ' : '') + '= {e}، والمكتوب في السطر {t}. الفرق {x}.',
               'Quantity {q} × price {p} ' + (disc ? '− discount {d} ' : '') + '= {e}, but the line says {t}. Difference {x}.',
               { q: qty, p: money(price, cur), d: money(disc, cur), e: money(exp, cur), t: money(lt, cur), x: money(Math.abs(diff), cur) }),
        fix: T('راجع الكمية أو السعر أو خصم السطر في الصف {r}.', 'Check the quantity, price or line discount in row {r}.', { r: l.rowNo })
      });
    });

    var net = num(inv.hdr.statedNet), vat = num(inv.hdr.statedVat), gross = num(inv.hdr.statedGross);
    if (net !== null && computed) {
      var d2 = round(net - lineSum, 2);
      if (Math.abs(d2) > tol) {
        haveAny = true;
        out.push({
          family: 'A', rule: 'A2', sev: 'bad',
          amount: Math.abs(d2), currency: cur,
          type: T('مجموع الأسطر مش مطابق للصافي', 'Lines do not add up to the stated net'),
          why: T('مجموع إجماليات {n} سطر = {s}، والصافي المكتوب في الفاتورة {net}. الفرق {x}.',
                 'The {n} line totals add up to {s}, but the invoice states {net}. Difference {x}.',
                 { n: computed, s: money(lineSum, cur), net: money(net, cur), x: money(Math.abs(d2), cur) }),
          fix: T('راجع الصافي في بيانات الفاتورة، أو السطور اللي مش داخلة في المجموع.', 'Check the stated net in the invoice details, or which lines are left out of the total.')
        });
      }
    }
    if (net !== null && vat !== null && gross !== null) {
      var d3 = round(gross - (net + vat), 2);
      if (Math.abs(d3) > tol) {
        haveAny = true;
        out.push({
          family: 'A', rule: 'A3', sev: 'bad',
          amount: Math.abs(d3), currency: cur,
          type: T('الصافي + الضريبة مش مطابق للإجمالي', 'Net plus VAT does not match the total'),
          why: T('الصافي {n} + الضريبة {v} = {s}، والإجمالي المكتوب {g}. الفرق {x}.',
                 'Net {n} + VAT {v} = {s}, but the stated total is {g}. Difference {x}.',
                 { n: money(net, cur), v: money(vat, cur), s: money(net + vat, cur), g: money(gross, cur), x: money(Math.abs(d3), cur) }),
          fix: T('راجع الإجمالي أو الضريبة في بيانات الفاتورة.', 'Check the total or the VAT amount in the invoice details.')
        });
      }
    }
    return { findings: out, lineSum: lineSum, computed: computed };
  }

  /* ---------------- 2) التكرار ---------------- */
  function invNo(inv) { return String((inv.hdr && inv.hdr.invoiceNo) || '').trim(); }
  function vendorOf(inv) { return String((inv.hdr && (inv.hdr.customer || inv.hdr.vendor)) || '').trim(); }
  function amountOf(inv) {
    var g = num(inv.hdr.statedGross), n = num(inv.hdr.statedNet);
    if (g !== null) return g;
    if (n !== null) return n;
    var s = 0, any = false;
    (inv.lines || []).forEach(function (l) { var v = num(l.lt); if (v !== null) { s += v; any = true; } });
    return any ? s : null;
  }
  function lineFingerprint(inv) {
    var a = (inv.lines || []).map(function (l) {
      return norm(l.code) + '~' + norm(l.desc) + '~' + (num(l.qty) || 0) + '~' + (num(l.price) || 0);
    }).filter(function (x) { return x !== '~~0~0'; }).sort();
    return a.length >= 2 ? a.join(';') : '';
  }

  function checkDuplicates(inv, pool, T, cur) {
    var out = [], me = inv.id;
    var myNo = invNo(inv), myV = vendorOf(inv), myAmt = amountOf(inv), myDate = String(inv.hdr.date || '').trim();
    var myFp = lineFingerprint(inv);

    (pool || []).forEach(function (o) {
      if (!o || o.id === me) return;
      var oNo = invNo(o), oV = vendorOf(o), oAmt = amountOf(o), oDate = String(o.hdr.date || '').trim();
      var sameVendor = norm(myV) && norm(myV) === norm(oV);
      var amountClose = myAmt !== null && oAmt !== null && Math.abs(myAmt - oAmt) <= Math.max(0.02, Math.abs(myAmt) * 0.01);

      if (myNo && oNo && norm(myNo) === norm(oNo) && sameVendor) {
        out.push({ family: 'D', rule: 'D1', sev: 'bad', amount: myAmt, currency: cur, other: o.id,
          type: T('نفس رقم الفاتورة مرتين', 'The same invoice number twice'),
          why: T('الفاتورة {no} موجودة كمان في {f} بنفس المورّد. لو اتحسبت مرتين، المبلغ {x} بيتدفع مرتين.',
                 'Invoice {no} also appears in {f} from the same vendor. If both are processed, {x} is paid twice.',
                 { no: myNo, f: o.fileName || o.id, x: money(myAmt, cur) }),
          fix: T('اتأكد إنها مش نسخة مكررة قبل ما تدفع.', 'Confirm it is not a duplicate before paying.') });
        return;
      }
      if (myNo && oNo && norm(myNo) === norm(oNo)) {
        out.push({ family: 'D', rule: 'D1', sev: 'warn', amount: myAmt, currency: cur, other: o.id,
          type: T('نفس رقم الفاتورة باسم مورّد مختلف', 'The same invoice number under a different vendor'),
          why: T('الرقم {no} مستخدم كمان في {f} لمورّد مختلف ({v}).', 'Number {no} is also used in {f} by a different vendor ({v}).', { no: myNo, f: o.fileName || o.id, v: oV || '—' }),
          fix: T('راجع الرقمين: واحد منهم غالبًا غلط.', 'Check both numbers: one of them is probably wrong.') });
        return;
      }
      if (sameVendor && amountClose && myDate && oDate && norm(myDate) === norm(oDate)) {
        out.push({ family: 'D', rule: 'D2', sev: 'bad', amount: myAmt, currency: cur, other: o.id,
          type: T('نفس المورّد والمبلغ والتاريخ', 'Same vendor, amount and date'),
          why: T('فاتورة في {f} بنفس المورّد ونفس المبلغ ({x}) ونفس التاريخ {d}، برقم مختلف ({no2}).',
                 'An invoice in {f} has the same vendor, the same amount ({x}) and the same date {d}, under a different number ({no2}).',
                 { f: o.fileName || o.id, x: money(myAmt, cur), d: myDate, no2: oNo || '—' }),
          fix: T('لو دي إعادة إرسال، امسح واحدة. لو دي فاتورة تانية، لازم تفرق في المبلغ أو التاريخ.',
                 'If this is a resend, drop one. If it is a separate invoice, the amount or date has to differ.') });
        return;
      }
      if (myFp && oFpEquals(o, myFp) && norm(myNo) !== norm(oNo)) {
        out.push({ family: 'D', rule: 'D4', sev: 'bad', amount: myAmt, currency: cur, other: o.id,
          type: T('نفس الأسطر برقم فاتورة مختلف', 'Identical lines under a different invoice number'),
          why: T('نفس الأسطر بالكميات والأسعار موجودة في {f} برقم {no2}. ده شكل إعادة إرسال برقم جديد.',
                 'The same lines with the same quantities and prices appear in {f} under number {no2}. This looks like a resend with a new number.',
                 { f: o.fileName || o.id, no2: oNo || '—' }),
          fix: T('اتأكد إن دي مش نفس الفاتورة قبل ما تدفع.', 'Confirm this is not the same invoice before paying.') });
        return;
      }
      var sim = similar(myV, oV);
      if (sim >= 0.86 && sim < 1 && amountClose) {
        out.push({ family: 'D', rule: 'D3', sev: 'warn', amount: myAmt, currency: cur, other: o.id,
          type: T('اسم مورّد قريب جدًا بنفس المبلغ', 'A very close vendor name with the same amount'),
          why: T('«{a}» و«{b}» متشابهين ({p}%) والمبلغين قريبين ({x}). ممكن يكون نفس المورّد مكتوب بشكلين.',
                 '"{a}" and "{b}" are {p}% similar and the amounts are close ({x}). This may be one vendor written two ways.',
                 { a: myV || '—', b: oV || '—', p: Math.round(sim * 100), x: money(myAmt, cur) }),
          fix: T('وحّد اسم المورّد في سجلك لو هما واحد.', 'Use one vendor name in your records if they are the same.') });
      }
    });
    return out;
  }
  function oFpEquals(o, fp) { return lineFingerprint(o) === fp; }

  /* ---------------- 3) المورّد والبنك ---------------- */
  function checkVendor(inv, vendors, T, cur, country) {
    var out = [];
    var vName = vendorOf(inv);
    var tax = String((inv.hdr && inv.hdr.taxNo) || '').replace(/[^\d]/g, '');
    var iban = ibanClean((inv.hdr && (inv.hdr.iban || inv.hdr.bank)) || '');
    var key = tax || norm(vName);
    var rec = key && vendors ? vendors[key] : null;

    if (iban) {
      var rem = ibanMod97(iban);
      var cc = iban.slice(0, 2), want = IBAN_LEN[cc];
      if (rem === null) {
        out.push({ family: 'V', rule: 'V1', sev: 'bad', amount: amountOf(inv), currency: cur,
          type: T('رقم الآيبان مش بصيغة صحيحة', 'The IBAN is not in a valid format'),
          why: T('«{v}» مش على صيغة آيبان (حرفان + رقم تحقق + حساب).', '"{v}" is not an IBAN shape (two letters, two check digits, then the account).', { v: iban }),
          fix: T('خد الآيبان من المورّد في رسالة مكتوبة، مش من صورة.', 'Get the IBAN from the vendor in writing, not from an image.') });
      } else {
        if (rem !== 1) out.push({ family: 'V', rule: 'V1', sev: 'bad', amount: amountOf(inv), currency: cur,
          type: T('الآيبان فاشل في رقم التحقق', 'The IBAN fails its own check digits'),
          why: T('رقم التحقق في الآيبان مش مطابق (الباقي {r} بدل 1). رقم فيه غلطة مطبعية أو متعدّل.',
                 'The IBAN check digits do not match (remainder {r} instead of 1). A typo, or the number was changed.', { r: rem }),
          fix: T('راجع الآيبان حرف بحرف مع المورّد قبل التحويل.', 'Check the IBAN character by character with the vendor before transferring.') });
        if (want && iban.length !== want) out.push({ family: 'V', rule: 'V1', sev: 'warn', amount: amountOf(inv), currency: cur,
          type: T('طول الآيبان مش مطابق للبلد', 'IBAN length does not match the country'),
          why: T('آيبان {cc} طوله {want} حرف، واللي عندك {got}.', 'An IBAN for {cc} is {want} characters, yours is {got}.', { cc: cc, want: want, got: iban.length }),
          fix: T('اتأكد من البلد والآيبان مع المورّد.', 'Confirm the country and the IBAN with the vendor.') });
      }
      if (rec && rec.iban && ibanClean(rec.iban) !== iban) {
        out.push({ family: 'V', rule: 'V2', sev: 'bad', amount: amountOf(inv), currency: cur,
          type: T('الآيبان اتغيّر عن المسجّل', 'The IBAN changed from the one on record'),
          why: T('المحفوظ للمورّد {old}، واللي في الفاتورة {new}. تغيير بيانات البنك من أشهر طرق الاحتيال.',
                 'On record: {old}. On this invoice: {new}. A changed bank account is one of the most common fraud routes.',
                 { old: rec.iban, new: iban }),
          fix: T('اتصل بالمورّد على رقمه القديم المعروف قبل أي تحويل، مش على رقم في نفس الفاتورة.', 'Call the vendor on the number you already had, not one printed on this invoice, before transferring.') });
      }
    }

    if (tax) {
      var rule = TAX_RULES[country] || null;
      if (rule) {
        if (tax.length !== rule.len || !new RegExp(rule.re).test(tax)) {
          out.push({ family: 'V', rule: 'V3', sev: 'bad', amount: amountOf(inv), currency: cur,
            type: T('الرقم الضريبي مش مطابق لصيغة البلد', 'The tax number does not match the country format'),
            why: T('صيغة {c}: {d}، والرقم اللي في الفاتورة {t} ({n} رقم).', 'The {c} format is {d}, the invoice has {t} ({n} digits).', { c: rule.name, d: rule.desc, t: tax, n: tax.length }),
            fix: T('اطلب الرقم الضريبي من المورّد واكتبه زي ما هو في شهادة التسجيل.', 'Ask the vendor for the tax number and copy it from their registration certificate.') });
        }
      }
      if (rec && rec.name && vName && similar(rec.name, vName) < 0.8) {
        out.push({ family: 'V', rule: 'V4', sev: 'bad', amount: amountOf(inv), currency: cur,
          type: T('الرقم الضريبي باسم تاني', 'That tax number belongs to another name'),
          why: T('الرقم {t} محفوظ عندك باسم «{a}»، والفاتورة باسم «{b}».', 'Tax number {t} is stored under "{a}", the invoice says "{b}".', { t: tax, a: rec.name, b: vName }),
          fix: T('اتأكد إن الفاتورة من نفس المورّد اللي بتتعامل معاه.', 'Confirm the invoice comes from the vendor you actually deal with.') });
      }
    }

    if (!rec && (tax || vName)) {
      out.push({ family: 'V', rule: 'V5', sev: 'note', amount: amountOf(inv), currency: cur,
        type: T('مورّد أول مرة', 'First-time vendor'),
        why: T('مفيش فاتورة سابقة بنفس الرقم الضريبي أو الاسم على جهازك. مش غلط، بس أول مرة يتحوّل له فلوس.',
               'No earlier invoice with this tax number or name on your device. Not an error, but the first time money goes to them.'),
        fix: T('اتأكد من بيانات البنك بطريقة مستقلة قبل أول تحويل.', 'Confirm the bank details independently before the first transfer.') });
    }
    return out;
  }

  var TAX_RULES = {
    EG: { len: 9, re: '^[0-9]{9}$', name: 'مصر', desc: '٩ أرقام' },
    SA: { len: 15, re: '^3[0-9]{14}$', name: 'السعودية', desc: '١٥ رقمًا يبدأ بـ3' },
    AE: { len: 15, re: '^1[0-9]{14}$', name: 'الإمارات', desc: '١٥ رقمًا يبدأ بـ1' },
    GB: { len: 9, re: '^[0-9]{9}$', name: 'بريطانيا', desc: '٩ أرقام' }
  };

  /* ---------------- الواجهة ---------------- */
  function ruleInfo(id, lang) {
    var r = RULES[id]; if (!r) return { date: '', text: '', src: '' };
    return { date: r.date, text: lang === 'en' ? r.en : r.ar, src: lang === 'en' ? r.srcEn : r.srcAr };
  }

  root.AUD3 = {
    num: num, money: money, norm: norm, similar: similar,
    ibanMod97: ibanMod97, ibanClean: ibanClean,
    checkArithmetic: checkArithmetic, checkDuplicates: checkDuplicates, checkVendor: checkVendor,
    lineFingerprint: lineFingerprint, amountOf: amountOf, vendorOf: vendorOf, invNo: invNo,
    RULES: RULES, ruleInfo: ruleInfo, TAX_RULES: TAX_RULES
  };
})(typeof window !== 'undefined' ? window : globalThis);
