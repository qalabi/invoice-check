/* مدقّق ETA — محرك فحص مستند الفاتورة الإلكترونية المصرية (JSON)
 * يعمل بالكامل في المتصفح. لا شبكة، ولا رفع ملفات.
 * الاستخدام: const report = EtaValidator.validate(json, pack);
 * pack = محتوى eta-rules.json
 */
(function (root) {
  'use strict';

  var TOP_KEYS = [
    'issuer', 'receiver', 'documentType', 'documentTypeVersion', 'dateTimeIssued',
    'taxpayerActivityCode', 'internalID', 'internalId', 'purchaseOrderReference',
    'purchaseOrderDescription', 'salesOrderReference', 'salesOrderDescription',
    'proformaInvoiceNumber', 'references', 'payment', 'delivery', 'invoiceLines',
    'totalSalesAmount', 'totalDiscountAmount', 'netAmount', 'taxTotals',
    'extraDiscountAmount', 'totalItemsDiscountAmount', 'totalAmount', 'signatures',
    'serviceDeliveryDate'
  ];

  var MONEY_PATHS = [
    'totalSalesAmount', 'totalDiscountAmount', 'netAmount', 'extraDiscountAmount',
    'totalItemsDiscountAmount', 'totalAmount'
  ];

  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function num(v) {
    if (typeof v === 'number' && isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '' && isFinite(Number(v))) return Number(v);
    return null;
  }
  function round(v, p) { var f = Math.pow(10, p || 5); return Math.round(v * f) / f; }
  function decPlaces(v) {
    var s = String(v);
    if (s.indexOf('e') >= 0 || s.indexOf('E') >= 0) return 0;
    var i = s.indexOf('.');
    return i < 0 ? 0 : s.length - i - 1;
  }
  function base64ok(s) {
    if (typeof s !== 'string' || s.length < 24) return false;
    if (!/^[A-Za-z0-9+/=\r\n]+$/.test(s)) return false;
    try { return s.replace(/[\r\n]/g, '').length % 4 === 0; } catch (e) { return false; }
  }

  function validate(input, pack) {
    var tol = (pack && pack.pack && pack.pack.tolerance) || { error: 0.01, warn: 0.5 };
    var docs = [];
    var rootFindings = [];
    var ctxRoot = makeCtx(pack, tol, rootFindings, {});

    if (Array.isArray(input)) {
      docs = input;
    } else if (isObj(input) && Array.isArray(input.documents)) {
      if (input.documents.length === 0) {
        ctxRoot.add('ETA-STR-01', 'documents', { msg_ar: 'المصفوفة documents فارغة؛ يجب أن تحمل مستندًا واحدًا على الأقل.' });
      }
      var extra = Object.keys(input).filter(function (k) { return k !== 'documents'; });
      if (extra.length) {
        ctxRoot.add('ETA-STR-04', 'documents', { msg_ar: 'حقول خارج الغلاف: ' + extra.join(', ') });
      }
      docs = input.documents;
    } else if (isObj(input)) {
      docs = [input];
    } else {
      ctxRoot.add('ETA-STR-01', '$', {});
      return finish([], rootFindings);
    }

    var seen = {};
    var results = docs.map(function (doc, i) {
      var findings = [];
      var ctx = makeCtx(pack, tol, findings, { index: i });
      if (!isObj(doc)) {
        ctx.add('ETA-STR-01', '$', { msg_ar: 'المستند رقم ' + (i + 1) + ' ليس كائن JSON.' });
        return { index: i, findings: findings };
      }
      runChecks(doc, ctx);
      var id = doc.internalID || doc.internalId || null;
      if (id) {
        if (seen[id]) {
          ctx.add('ETA-STR-06', 'internalID', { msg_ar: 'المعرّف الداخلي مكرر داخل نفس الملف: ' + id });
        }
        seen[id] = true;
      }
      return { index: i, internalID: id, documentType: doc.documentType || null, findings: findings };
    });

    return finish(results, rootFindings);
  }

  function finish(results, rootFindings) {
    var all = rootFindings.slice();
    results.forEach(function (r) { all = all.concat(r.findings); });
    var errors = all.filter(function (f) { return f.severity === 'error'; }).length;
    var warnings = all.filter(function (f) { return f.severity === 'warning'; }).length;
    return {
      ok: errors === 0,
      counts: { errors: errors, warnings: warnings, documents: results.length },
      documents: results,
      rootFindings: rootFindings
    };
  }

  function makeCtx(pack, tol, sink, meta) {
    var ruleIndex = {};
    ((pack && pack.rules) || []).forEach(function (r) { ruleIndex[r.id] = r; });
    var srcIndex = {};
    ((pack && pack.sources) || []).forEach(function (s) { srcIndex[s.id] = s; });

    function add(ruleId, path, extra) {
      var rule = ruleIndex[ruleId] || { id: ruleId, severity: 'error', title_ar: ruleId, msg_ar: '' };
      var src = srcIndex[rule.src] || null;
      var f = {
        ruleId: ruleId,
        severity: (extra && extra.severity) || rule.severity || 'warning',
        title_ar: rule.title_ar || ruleId,
        message_ar: isolate((extra && extra.msg_ar) || rule.msg_ar || ''),
        path: path || '',
        documentIndex: meta.index
      };
      if (extra && extra.expected !== undefined) f.expected = extra.expected;
      if (extra && extra.actual !== undefined) f.actual = extra.actual;
      if (rule.official) f.official = rule.official;
      if (src) { f.source_url = src.url; f.source_title = src.title; }
      sink.push(f);
      return f;
    }

    // compare two money values; returns 0 ok, 1 near (warning), 2 off (rule severity)
    function near(a, b) {
      if (a === null || b === null) return null;
      var d = Math.abs(round(a, 5) - round(b, 5));
      if (d <= tol.error) return 0;
      if (d <= tol.warn) return 1;
      return 2;
    }

    function money(ruleId, path, actual, expected, label) {
      var r = near(actual, expected);
      if (r === null || r === 0) return;
      add(ruleId, path, {
        severity: r === 1 ? 'warning' : undefined,
        msg_ar: (label ? label + ': ' : '') + 'القيمة في الملف ' + fmt(actual) + ' والمتوقع ' + fmt(expected),
        expected: round(expected, 5),
        actual: round(actual, 5)
      });
    }

    return { add: add, near: near, money: money, pack: pack, tol: tol, meta: meta };
  }

  function fmt(v) { return v === null || v === undefined ? '\u2014' : String(round(Number(v), 5)); }

  // keep Latin codes, dates and numbers from being reordered inside Arabic text
  function isolate(s) {
    return String(s).replace(/([A-Za-z0-9][A-Za-z0-9._:+\/\[\]-]*)/g, function (m) {
      var trail = '';
      while (/[.:]$/.test(m)) { trail = m.slice(-1) + trail; m = m.slice(0, -1); }
      return '\u2066' + m + '\u2069' + trail;
    });
  }

  function taxesOf(line) {
    var out = {};
    (line && Array.isArray(line.taxableItems) ? line.taxableItems : []).forEach(function (t) {
      if (!isObj(t)) return;
      var k = String(t.taxType || '').toUpperCase();
      if (!k) return;
      if (!out[k]) out[k] = { amount: 0, rate: null, items: [] };
      out[k].amount += num(t.amount) || 0;
      if (num(t.rate) !== null) out[k].rate = num(t.rate);
      out[k].items.push(t);
    });
    return out;
  }

  function sumTypes(taxes, list) {
    return list.reduce(function (s, k) { return s + (taxes[k] ? taxes[k].amount : 0); }, 0);
  }

  var TAXABLE_FEES = ['T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];
  var NON_TAXABLE = ['T13', 'T14', 'T15', 'T16', 'T17', 'T18', 'T19', 'T20'];

  function runChecks(doc, ctx) {
    var add = ctx.add;

    // ---------- structure ----------
    Object.keys(doc).forEach(function (k) {
      if (TOP_KEYS.indexOf(k) < 0) {
        add('ETA-STR-04', k, { msg_ar: 'حقل غير معروف في المستند: ' + k });
      }
    });

    var dt = String(doc.documentType || '').toLowerCase();
    if (!dt) {
      add('ETA-STR-02', 'documentType', { msg_ar: 'documentType ناقص.' });
    } else if (['ei', 'ec', 'ed'].indexOf(dt) >= 0) {
      add('ETA-STR-02', 'documentType', { severity: 'warning', msg_ar: 'نوع تصدير (' + dt + ') وخارج نطاق الحزمة الحالية؛ لم يُفحص بفحوص الفاتورة الداخلية.' });
    } else if (['i', 'c', 'd'].indexOf(dt) < 0) {
      add('ETA-STR-02', 'documentType', { msg_ar: 'قيمة غير مقبولة: ' + doc.documentType });
    }

    var ver = String(doc.documentTypeVersion === undefined ? '' : doc.documentTypeVersion);
    if (ver === '0.9') {
      add('ETA-STR-03', 'documentTypeVersion', { severity: 'warning', msg_ar: 'الإصدار 0.9 لا يتحقق من التوقيع ومخصص لبيئة الاختبار.' });
    } else if (ver !== '1.0') {
      add('ETA-STR-03', 'documentTypeVersion', { msg_ar: 'القيمة في الملف: ' + (ver || 'فارغ') });
    }

    // legacy draft schema keys
    var legacy = (ctx.pack && ctx.pack.legacyKeys) || {};
    Object.keys(doc).forEach(function (k) {
      if (legacy[k]) add('ETA-STR-05', k, { msg_ar: 'الحقل ' + k + ' من المخطط القديم؛ البديل في v1.0: ' + legacy[k] });
    });
    (doc.invoiceLines || []).forEach(function (l, i) {
      if (!isObj(l)) return;
      Object.keys(l).forEach(function (k) {
        if (legacy[k]) add('ETA-STR-05', 'invoiceLines[' + i + '].' + k, { msg_ar: 'الحقل ' + k + ' من المخطط القديم؛ البديل: ' + legacy[k] });
      });
      (Array.isArray(l.taxableItems) ? l.taxableItems : []).forEach(function (t, j) {
        if (isObj(t) && t.taxType && String(t.taxType).toUpperCase() === 'VAT') {
          add('ETA-STR-05', 'invoiceLines[' + i + '].taxableItems[' + j + '].taxType', { msg_ar: 'قيمة VAT من المخطط القديم؛ الصحيح T1.' });
        }
        if (isObj(t) && t.reason !== undefined) {
          add('ETA-STR-05', 'invoiceLines[' + i + '].taxableItems[' + j + '].reason', { msg_ar: 'حقل reason ليس في بنية v1.0.' });
        }
      });
      if (l.unitValue && l.unitValue.currencyEGP !== undefined) {
        add('ETA-STR-05', 'invoiceLines[' + i + '].unitValue.currencyEGP', { msg_ar: 'currencyEGP من المخطط القديم؛ الصحيح amountEGP.' });
      }
    });

    // ---------- core fields ----------
    ['issuer', 'receiver', 'documentType', 'documentTypeVersion', 'dateTimeIssued',
      'taxpayerActivityCode', 'invoiceLines', 'totalSalesAmount', 'netAmount',
      'taxTotals', 'totalAmount', 'signatures'].forEach(function (k) {
        if (doc[k] === undefined || doc[k] === null || doc[k] === '') {
          add('ETA-CORE-01', k, { msg_ar: 'حقل رئيسي ناقص: ' + k });
        }
      });
    if (doc.internalID === undefined && doc.internalId === undefined) {
      add('ETA-CORE-01', 'internalID', { msg_ar: 'حقل رئيسي ناقص: internalID (المعرّف الداخلي)' });
    }

    // issuer
    var iss = doc.issuer;
    if (isObj(iss)) {
      ['type', 'id', 'name', 'address'].forEach(function (k) {
        if (iss[k] === undefined || iss[k] === null || iss[k] === '') {
          add('ETA-CORE-02', 'issuer.' + k, { msg_ar: 'بيانات البائع ناقصة: ' + k });
        }
      });
      if (iss.type && String(iss.type).toUpperCase() !== 'B') {
        add('ETA-CORE-02', 'issuer.type', { msg_ar: 'نوع البائع للفاتورة الداخلية B وليس ' + iss.type });
      }
      var ia = iss.address;
      if (isObj(ia)) {
        var br = ia.branchID !== undefined ? ia.branchID : ia.branchId;
        if (String(iss.type || 'B').toUpperCase() === 'B' && (br === undefined || br === null || br === '')) {
          add('ETA-CORE-03', 'issuer.address.branchID', {});
        }
        if (!ia.country) {
          add('ETA-CORE-04', 'issuer.address.country', { msg_ar: 'دولة البائع ناقصة.' });
        } else if (!/^[A-Za-z]{2}$/.test(String(ia.country))) {
          add('ETA-CORE-04', 'issuer.address.country', { msg_ar: 'رمز الدولة يجب أن يكون حرفين: ' + ia.country });
        } else if (String(ia.country).toUpperCase() !== 'EG') {
          add('ETA-CORE-04', 'issuer.address.country', { severity: 'warning', msg_ar: 'البائع داخل مصر يجب أن تكون دولته EG، والقيمة الحالية ' + ia.country });
        }
        ['governate', 'regionCity', 'street', 'buildingNumber'].forEach(function (k) {
          if (ia[k] === undefined || ia[k] === null || ia[k] === '') {
            add('ETA-CORE-02', 'issuer.address.' + k, { msg_ar: 'عنوان البائع ناقص: ' + k });
          }
        });
      }
    }

    // receiver
    var rec = doc.receiver;
    if (isObj(rec)) {
      var rt = String(rec.type || '').toUpperCase();
      if (!rt) add('ETA-CORE-07', 'receiver.type', { msg_ar: 'نوع المشتري ناقص.' });
      else if (['B', 'P', 'F'].indexOf(rt) < 0) add('ETA-CORE-07', 'receiver.type', { msg_ar: 'نوع مشتري غير مقبول: ' + rec.type });
      if (!rec.id) {
        add('ETA-CORE-07', 'receiver.id', { severity: rt === 'P' ? 'warning' : 'error', msg_ar: 'رقم المشتري ناقص.' });
      } else if (rt === 'B' && !/^\d{9}$/.test(String(rec.id))) {
        add('ETA-CORE-09', 'receiver.id', { msg_ar: 'رقم المشتري من نوع B يجب أن يكون 9 أرقام، والقيمة: ' + rec.id });
      } else if (rt === 'P' && !/^\d{14}$/.test(String(rec.id))) {
        add('ETA-CORE-09', 'receiver.id', { msg_ar: 'الرقم القومي للمشتري من نوع P يجب أن يكون 14 رقمًا، والقيمة: ' + rec.id });
      }
      if (!rec.name) add('ETA-CORE-07', 'receiver.name', { msg_ar: 'اسم المشتري ناقص.' });
      if (isObj(rec.address) && rec.address.country && !/^[A-Za-z]{2}$/.test(String(rec.address.country))) {
        add('ETA-CORE-04', 'receiver.address.country', { msg_ar: 'رمز دولة المشتري يجب أن يكون حرفين: ' + rec.address.country });
      }
    }
    if (isObj(iss) && isObj(rec) && iss.id && rec.id && String(iss.id) === String(rec.id)) {
      add('ETA-CORE-08', 'receiver.id', { msg_ar: 'رقم المشتري يساوي رقم البائع: ' + iss.id });
    }

    // dateTimeIssued
    var s = doc.dateTimeIssued;
    if (typeof s === 'string' && s) {
      var t = Date.parse(s);
      if (isNaN(t)) {
        add('ETA-CORE-05', 'dateTimeIssued', { msg_ar: 'صيغة التاريخ غير مفهومة: ' + s });
      } else if (t > Date.now() + 60000) {
        add('ETA-CORE-05', 'dateTimeIssued', { msg_ar: 'تاريخ الإصدار في المستقبل: ' + s });
      }
      if (!/(Z|[+-]00:?00)$/.test(s)) {
        add('ETA-CORE-06', 'dateTimeIssued', { msg_ar: 'التاريخ ليس بتوقيت UTC: ' + s });
      }
    }

    // activity code
    if (doc.taxpayerActivityCode !== undefined && doc.taxpayerActivityCode !== null) {
      var ac = String(doc.taxpayerActivityCode);
      if (!/^\d{4}$/.test(ac)) add('ETA-CORE-10', 'taxpayerActivityCode', { msg_ar: 'كود النشاط في أمثلة ETA أربعة أرقام، والقيمة: ' + ac });
    }

    // ---------- lines ----------
    var lines = Array.isArray(doc.invoiceLines) ? doc.invoiceLines : [];
    if (!Array.isArray(doc.invoiceLines) || lines.length === 0) {
      add('ETA-LINE-00', 'invoiceLines', { msg_ar: 'لا توجد بنود في الفاتورة.' });
    }

    var sums = { sales: 0, disc: 0, net: 0, itemsDiscount: 0, total: 0, byType: {} };

    lines.forEach(function (l, i) {
      var p = 'invoiceLines[' + i + ']';
      if (!isObj(l)) { add('ETA-LINE-01', p, { msg_ar: 'البند ليس كائن JSON.' }); return; }

      ['description', 'itemType', 'itemCode', 'unitType', 'quantity', 'unitValue',
        'salesTotal', 'netTotal', 'total'].forEach(function (k) {
        if (l[k] === undefined || l[k] === null || l[k] === '') {
          add('ETA-LINE-01', p + '.' + k, { msg_ar: 'حقل بند ناقص: ' + k });
        }
      });
      ['valueDifference', 'totalTaxableFees', 'itemsDiscount'].forEach(function (k) {
        if (l[k] === undefined || l[k] === null) {
          add('ETA-LINE-02', p + '.' + k, { msg_ar: 'الحقل ' + k + ' غير موجود؛ أرسله صفرًا إن لم يكن له قيمة.' });
        }
      });

      if (l.itemType !== undefined && ['GS1', 'EGS'].indexOf(String(l.itemType).toUpperCase()) < 0) {
        add('ETA-LINE-03', p + '.itemType', { msg_ar: 'itemType يجب أن يكون GS1 أو EGS، والقيمة: ' + l.itemType });
      }

      var qty = num(l.quantity);
      if (qty !== null && qty <= 0) add('ETA-LINE-04', p + '.quantity', { msg_ar: 'الكمية يجب أن تكون أكبر من صفر: ' + l.quantity });

      var uv = isObj(l.unitValue) ? l.unitValue : {};
      var price = num(uv.amountEGP);
      var sales = num(l.salesTotal);
      var discRate = isObj(l.discount) ? num(l.discount.rate) : null;
      var discAmt = isObj(l.discount) ? num(l.discount.amount) : 0;
      if (isObj(l.discount) && discAmt === null) discAmt = 0;
      var net = num(l.netTotal);
      var vd = num(l.valueDifference) || 0;
      var itemsDisc = num(l.itemsDiscount) || 0;
      var ttf = num(l.totalTaxableFees);
      var taxes = taxesOf(l);
      var fees = sumTypes(taxes, TAXABLE_FEES);
      var nonTax = sumTypes(taxes, NON_TAXABLE);
      var t1 = taxes.T1 ? taxes.T1.amount : 0;
      var t2 = taxes.T2 ? taxes.T2.amount : 0;
      var t3 = taxes.T3 ? taxes.T3.amount : 0;
      var t4 = taxes.T4 ? taxes.T4.amount : 0;

      if (qty !== null && price !== null && sales !== null) ctx.money('ETA-LINE-05', p + '.salesTotal', sales, qty * price, 'salesTotal');
      if (sales !== null && net !== null) ctx.money('ETA-LINE-06', p + '.netTotal', net, sales - discAmt, 'netTotal');

      if (discRate !== null) {
        if (discRate < 0 || discRate > 100) {
          add('ETA-LINE-07', p + '.discount.rate', { msg_ar: 'نسبة الخصم من 0 إلى 100، والقيمة: ' + discRate });
        } else if (discRate > 0 && sales !== null) {
          ctx.money('ETA-LINE-07', p + '.discount.amount', discAmt, sales * discRate / 100, 'مبلغ الخصم');
        }
        var cap = num(l.total) !== null ? num(l.total) : net;
        if (cap !== null && discAmt > cap + 0.5) {
          add('ETA-LINE-07', p + '.discount.amount', { msg_ar: 'مبلغ الخصم أكبر من إجمالي البند: ' + discAmt + ' مقابل ' + cap });
        }
      }

      // taxable fees T5..T12
      TAXABLE_FEES.forEach(function (k) {
        var t = taxes[k];
        if (!t || net === null) return;
        if (t.rate !== null && t.rate > 0) {
          ctx.money('ETA-LINE-08', p + '.taxableItems[' + k + '].amount', t.amount, net * t.rate / 100, 'مبلغ ' + k);
        }
      });
      if (ttf !== null) ctx.money('ETA-LINE-08', p + '.totalTaxableFees', ttf, fees, 'totalTaxableFees');

      // non-taxable T13..T20
      NON_TAXABLE.forEach(function (k) {
        var t = taxes[k];
        if (!t || net === null) return;
        if (t.rate !== null && t.rate > 0) {
          ctx.money('ETA-LINE-09', p + '.taxableItems[' + k + '].amount', t.amount, net * t.rate / 100, 'مبلغ ' + k);
        }
      });

      if (taxes.T2 && net !== null) {
        var r2 = taxes.T2.rate;
        if (r2 !== null && r2 > 0) {
          ctx.money('ETA-LINE-10', p + '.taxableItems[T2].amount', t2, (net + fees + vd + t3) * r2 / 100, 'T2');
        }
      }
      if (taxes.T3 && taxes.T3.rate !== null && taxes.T3.rate !== 0) {
        add('ETA-LINE-11', p + '.taxableItems[T3].rate', { msg_ar: 'نسبة T3 يجب أن تكون صفرًا، والقيمة: ' + taxes.T3.rate });
      }
      if (taxes.T6 && taxes.T6.rate !== null && taxes.T6.rate !== 0) {
        add('ETA-LINE-12', p + '.taxableItems[T6].rate', { msg_ar: 'نسبة T6 يجب أن تكون صفرًا، والقيمة: ' + taxes.T6.rate });
      }
      if (taxes.T1 && net !== null) {
        var r1 = taxes.T1.rate;
        if (r1 !== null && r1 > 0) {
          ctx.money('ETA-LINE-13', p + '.taxableItems[T1].amount', t1, (net + fees + vd + t2 + t3) * r1 / 100, 'T1');
        }
      }
      if (taxes.T4 && net !== null) {
        var r4 = taxes.T4.rate;
        if (r4 !== null && r4 > 0) {
          ctx.money('ETA-LINE-14', p + '.taxableItems[T4].amount', t4, (net - itemsDisc) * r4 / 100, 'T4');
        }
      }

      var total = num(l.total);
      if (total !== null && net !== null) {
        ctx.money('ETA-LINE-15', p + '.total', total, net + t1 + (ttf === null ? fees : ttf) + t2 + t3 + nonTax - itemsDisc - t4, 'إجمالي البند');
      }

      // tax type validity
      var seenTypes = {};
      (Array.isArray(l.taxableItems) ? l.taxableItems : []).forEach(function (t, j) {
        if (!isObj(t)) return;
        var tp = p + '.taxableItems[' + j + ']';
        var k = String(t.taxType || '').toUpperCase();
        if (!/^T([1-9]|1[0-9]|20)$/.test(k)) {
          add('ETA-LINE-16', tp + '.taxType', { msg_ar: 'نوع ضريبة غير معروف: ' + t.taxType });
        } else if (seenTypes[k]) {
          add('ETA-LINE-16', tp + '.taxType', { msg_ar: 'نوع الضريبة ' + k + ' مكرر في نفس البند.' });
        }
        seenTypes[k] = true;
        var rate = num(t.rate);
        if (rate === null) {
          add('ETA-LINE-17', tp + '.rate', { msg_ar: 'نسبة الضريبة ناقصة.' });
        } else if (rate < 0 || rate > 999) {
          add('ETA-LINE-17', tp + '.rate', { msg_ar: 'النسبة من 0 إلى 999، والقيمة: ' + rate });
        } else if (rate > 0 && decPlaces(t.rate) > 2) {
          add('ETA-LINE-17', tp + '.rate', { severity: 'warning', msg_ar: 'النسبة بخانتين عشريتين كحد أقصى، والقيمة: ' + t.rate });
        }
        if (num(t.amount) !== null && num(t.amount) < 0) {
          add('ETA-LINE-17', tp + '.amount', { msg_ar: 'مبلغ الضريبة سالب: ' + t.amount });
        }
      });

      // currency
      if (isObj(l.unitValue)) {
        var cur = uv.currencySold === undefined ? '' : String(uv.currencySold).toUpperCase();
        if (!cur) {
          add('ETA-CUR-01', p + '.unitValue.currencySold', { msg_ar: 'العملة ناقصة.' });
        } else if (!/^[A-Z]{3}$/.test(cur)) {
          add('ETA-CUR-01', p + '.unitValue.currencySold', { msg_ar: 'رمز العملة ثلاثة أحرف ISO 4217، والقيمة: ' + uv.currencySold });
        }
        if (price === null) add('ETA-CUR-01', p + '.unitValue.amountEGP', { msg_ar: 'amountEGP ناقص أو ليس رقمًا.' });
        if (cur && cur !== 'EGP') {
          if (num(uv.amountSold) === null) add('ETA-CUR-02', p + '.unitValue.amountSold', { msg_ar: 'العملة ' + cur + ' وتحتاج amountSold.' });
          if (num(uv.currencyExchangeRate) === null) add('ETA-CUR-02', p + '.unitValue.currencyExchangeRate', { msg_ar: 'العملة ' + cur + ' وتحتاج سعر التحويل.' });
        } else if (cur === 'EGP') {
          if (uv.amountSold !== undefined && uv.amountSold !== null) {
            add('ETA-CUR-03', p + '.unitValue.amountSold', { msg_ar: 'العملة EGP ويجب ألا يُرسل amountSold.' });
          }
          if (uv.currencyExchangeRate !== undefined && uv.currencyExchangeRate !== null) {
            add('ETA-CUR-03', p + '.unitValue.currencyExchangeRate', { msg_ar: 'العملة EGP ويجب ألا يُرسل سعر التحويل.' });
          }
        }
      }

      sums.sales += sales || 0;
      sums.disc += discAmt || 0;
      sums.net += net || 0;
      sums.itemsDiscount += itemsDisc || 0;
      sums.total += num(l.total) || 0;
      Object.keys(taxes).forEach(function (k) {
        sums.byType[k] = (sums.byType[k] || 0) + taxes[k].amount;
      });
    });

    // ---------- invoice totals ----------
    var totSales = num(doc.totalSalesAmount);
    var totDisc = num(doc.totalDiscountAmount);
    var totNet = num(doc.netAmount);
    var totItemsDisc = num(doc.totalItemsDiscountAmount);
    var totAmount = num(doc.totalAmount);
    var extraDisc = num(doc.extraDiscountAmount) || 0;

    if (totSales !== null && lines.length) ctx.money('ETA-INV-01', 'totalSalesAmount', totSales, sums.sales, 'totalSalesAmount');
    if (totDisc !== null && lines.length) ctx.money('ETA-INV-02', 'totalDiscountAmount', totDisc, sums.disc, 'totalDiscountAmount');
    if (totNet !== null && lines.length) ctx.money('ETA-INV-03', 'netAmount', totNet, sums.net, 'netAmount');
    if (totItemsDisc !== null && lines.length) ctx.money('ETA-INV-04', 'totalItemsDiscountAmount', totItemsDisc, sums.itemsDiscount, 'totalItemsDiscountAmount');
    if (totAmount !== null && lines.length) ctx.money('ETA-INV-05', 'totalAmount', totAmount, sums.total - extraDisc, 'totalAmount');

    var taxTotals = Array.isArray(doc.taxTotals) ? doc.taxTotals : [];
    var declared = {};
    taxTotals.forEach(function (tt, i) {
      if (!isObj(tt)) return;
      var k = String(tt.taxType || '').toUpperCase();
      if (declared[k] !== undefined) add('ETA-INV-09', 'taxTotals[' + i + '].taxType', { msg_ar: 'نوع الضريبة ' + k + ' مكرر في taxTotals.' });
      declared[k] = num(tt.amount);
    });

    Object.keys(sums.byType).forEach(function (k) {
      if (declared[k] === undefined) {
        if (/^T([1-9]|1[0-2])$/.test(k)) add('ETA-INV-07', 'taxTotals', { msg_ar: 'النوع ' + k + ' موجود في البنود وغير موجود في taxTotals.' });
        if (/^T(1[3-9]|20)$/.test(k)) add('ETA-INV-08', 'taxTotals', { msg_ar: 'النوع ' + k + ' موجود في البنود وغير موجود في taxTotals.' });
        return;
      }
      var rule = /^T(1[3-9]|20)$/.test(k) ? 'ETA-INV-08' : 'ETA-INV-07';
      ctx.money(rule, 'taxTotals[' + k + '].amount', declared[k], sums.byType[k], 'إجمالي ' + k);
    });
    Object.keys(declared).forEach(function (k) {
      if (sums.byType[k] === undefined && declared[k]) {
        add('ETA-INV-09', 'taxTotals[' + k + '].amount', { msg_ar: 'النوع ' + k + ' في taxTotals بمبلغ ' + declared[k] + ' ولا بند يحمله.' });
      }
    });

    var taxSum = Object.keys(declared).reduce(function (a, k) { return a + (declared[k] || 0); }, 0);
    if (totAmount !== null && totNet !== null) {
      var r = ctx.near(totAmount, totNet + taxSum - extraDisc);
      if (r === 1) add('ETA-INV-06', 'totalAmount', { severity: 'warning', msg_ar: 'الإجمالي قريب من الصافي + الضرائب − الخصم الإضافي بفرق صغير.' });
      else if (r === 2) add('ETA-INV-06', 'totalAmount', { severity: 'warning', msg_ar: 'الإجمالي لا يساوي الصافي + مجموع الضرائب − الخصم الإضافي: ' + fmt(totNet + taxSum - extraDisc) });
    }

    // decimals on money fields
    MONEY_PATHS.forEach(function (k) {
      if (doc[k] !== undefined && doc[k] !== null && decPlaces(doc[k]) > 5) {
        add('ETA-INV-10', k, { msg_ar: 'أكثر من خمس خانات عشرية: ' + doc[k] });
      }
    });

    // ---------- signature ----------
    var sigs = Array.isArray(doc.signatures) ? doc.signatures : null;
    if (sigs) {
      var types = {};
      var hasIssuer = false;
      sigs.forEach(function (sg, i) {
        if (!isObj(sg)) { add('ETA-SIG-02', 'signatures[' + i + ']', { msg_ar: 'التوقيع ليس كائن JSON.' }); return; }
        var st = String(sg.signatureType || sg.type || '').toUpperCase();
        if (['I', 'S'].indexOf(st) < 0) add('ETA-SIG-02', 'signatures[' + i + '].signatureType', { msg_ar: 'نوع التوقيع يجب أن يكون I أو S، والقيمة: ' + (sg.signatureType || sg.type || 'فارغ') });
        if (types[st]) add('ETA-SIG-02', 'signatures[' + i + '].signatureType', { msg_ar: 'توقيع من نوع ' + st + ' مكرر.' });
        types[st] = true;
        if (st === 'I') hasIssuer = true;
        if (!base64ok(sg.value)) add('ETA-SIG-03', 'signatures[' + i + '].value', { msg_ar: 'قيمة التوقيع ليست Base64 صحيحًا أو قصيرة جدًا.' });
      });
      if (sigs.length > 2) add('ETA-SIG-02', 'signatures', { msg_ar: 'الحد الأقصى توقيعان: توقيع البائع وتوقيع مزود الخدمة.' });
      if (!hasIssuer) add('ETA-SIG-01', 'signatures', { msg_ar: 'لا يوجد توقيع من نوع I (البائع).' });
    } else if (doc.signatures === undefined) {
      add('ETA-SIG-01', 'signatures', { msg_ar: 'لا يوجد قسم signatures.' });
    }

    // ---------- credit / debit notes ----------
    if (dt === 'c' || dt === 'd') {
      var refs = doc.references;
      if (!Array.isArray(refs) || refs.length === 0) {
        add('ETA-REF-01', 'references', { msg_ar: 'إشعار ' + (dt === 'c' ? 'دائن' : 'مدين') + ' بلا مراجع للفاتورة الأصلية.' });
      } else {
        refs.forEach(function (r, i) {
          if (!/^[A-Za-z0-9]{26}$/.test(String(r))) {
            add('ETA-REF-02', 'references[' + i + ']', { msg_ar: 'المرجع يجب أن يكون 26 حرفًا لاتينيًا أو رقمًا، والقيمة: ' + r });
          }
        });
        add('ETA-REF-03', 'references', { msg_ar: 'مطابقة الإشعار للفاتورة الأصلية تحتاج بيانات ETA ولا تُفحص هنا.' });
      }
    }
  }

  var api = { validate: validate, version: '1.0.0' };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.EtaValidator = api;
})(typeof window !== 'undefined' ? window : globalThis);
