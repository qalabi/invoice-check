/* ==========================================================================
   ETA arithmetic rule engine — مدقق
   Every rule below is traced to a published line of
   https://sdk.invoicing.eta.gov.eg/document-validation-rules/  (Simple field
   Validator: equations on the invoice line and on the invoice) and to the
   field definitions in
   https://sdk.invoicing.eta.gov.eg/documents/invoice-v1-0/ .
   Rules the documentation states ambiguously are NOT implemented: they are
   returned in `skipped` with the reason, so nothing is guessed.
   ========================================================================== */
(function (root) {
  'use strict';

  var SRC_RULES = 'ETA document validation rules — Simple field Validator';
  var SRC_DOC = 'ETA Invoice v1.0 — Data Structure';
  var TOL = 1e-4;              // 5 decimal digits allowed on the document
  var TAX_TYPES = ['T1','T2','T3','T4','T5','T6','T7','T8','T9','T10','T11','T12','T13','T14','T15','T16','T17','T18','T19','T20'];
  var TAXABLE_FEES = ['T5','T6','T7','T8','T9','T10','T11','T12'];
  var NON_TAXABLE = ['T13','T14','T15','T16','T17','T18','T19','T20'];

  function num(v){ var n = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(/,/g, '.')); return isFinite(n) ? n : null; }
  function r5(v){ return Math.round(v * 1e5) / 1e5; }
  function same(a, b){ return Math.abs(a - b) <= TOL; }
  function taxOn(line, type){ var it = (line.taxableItems || []).filter(function (x) { return x && String(x.taxType).toUpperCase() === type; })[0]; return it || null; }
  function amt(it){ var a = it ? num(it.amount) : null; return a == null ? 0 : a; }


  /* ---- Arabic wording for every string the panel can print ---- */
  var RULE_AR = {
    'Sales Total = Quantity * Amount': 'إجمالي السطر = الكمية × السعر',
    'Discount Amount = Discount.Rate * Invoice Line Sales Total': 'قيمة الخصم = نسبة الخصم × إجمالي السطر',
    'Net total = Sales Total - Discount Amount': 'صافي السطر = إجمالي السطر − قيمة الخصم',
    'TaxableItem.Amount = TaxableItem.Rate * InvoiceLine.NetTotal': 'مبلغ البند الضريبي = نسبته × صافي السطر',
    'TotalTaxableFees = sum of TaxableItem.Amount for T5..T12': 'الرسوم = مجموع مبالغ البنود الضريبية من T5 لـ T12',
    'Table tax (percentage) T2 = (NetTotal + TotalTaxableFees + ValueDifference + T3.Amount) * rate': 'ضريبة الجدول T2 = (صافي السطر + الرسوم + فرق القيمة + ضريبة T3) × النسبة',
    'Table tax (fixed amount) T3: rate should be equal zero': 'ضريبة الجدول T3 مبلغ ثابت، فنسبتها لازم تكون صفر',
    'Stamping Tax (amount) T6: rate should be equal zero': 'ضريبة الدمغة T6 مبلغ ثابت، فنسبتها لازم تكون صفر',
    'Withholding tax T4 = Rate * (NetTotal - ItemsDiscount)': 'ضريبة الخصم T4 = النسبة × (صافي السطر − خصم الأصناف)',
    'itemType must be GS1 or EGS for this version': 'نوع الصنف لازم يكون GS1 أو EGS في النسخة دي',
    'itemCode is the code of the item being sold': 'كود الصنف لازم يكون مكتوب على السطر',
    'quantity must be larger than 0': 'الكمية لازم تكون أكبر من صفر',
    'unitType is the code of the unit type from the measures code table': 'كود الوحدة لازم يكون مكتوب على السطر',
    'discount rate must be from 0 to 100': 'نسبة الخصم لازم تكون من 0 لـ 100',
    'taxType must be one of the supported tax types T1..T20': 'نوع الضريبة لازم يكون واحد من T1 لـ T20',
    'the TaxType needs to be unique across the invoice line': 'كل نوع ضريبة يتكتب مرة واحدة في السطر',
    'tax rate must be from 0 to 999': 'نسبة الضريبة لازم تكون من 0 لـ 999',
    'amountSold is mandatory if currencySold is not EGP': 'لو العملة مش جنيه مصري، لازم يكون فيه مبلغ بالعملة',
    'currencyExchangeRate is mandatory if currencySold is not EGP': 'لو العملة مش جنيه مصري، لازم يكون فيه سعر صرف',
    'TotalSalesAmount = Sum of All InvoiceLine.SalesTotal': 'إجمالي المبيعات = مجموع إجماليات السطور',
    'TotalDiscountAmount = sum of all InvoiceLine discount amounts': 'إجمالي الخصم = مجموع خصومات السطور',
    'NetAmount = Sum of all InvoiceLine.NetTotal': 'الصافي قبل الضريبة = مجموع صافي السطور',
    'TotalItemsDiscountAmount = sum of all InvoiceLine.ItemsDiscount': 'خصم الأصناف = مجموع خصم الأصناف في السطور',
    'TotalAmount = sum of all InvoiceLine.Total - ExtraDiscountAmount': 'إجمالي الفاتورة = مجموع إجماليات السطور − الخصم الإضافي',
    'Tax Total = sum of all amounts of that tax type in all invoice lines': 'إجمالي الضريبة = مجموع مبالغ نفس نوع الضريبة في كل السطور'
  };
  var VAL_AR = {
    'a code': 'كود صنف', 'a unit code': 'كود وحدة', 'an amount': 'مبلغ بالعملة', 'a rate': 'سعر صرف',
    '(empty)': 'فاضي', 'repeated': 'متكرر', 'GS1 or EGS': 'GS1 أو EGS', '> 0': 'أكبر من صفر',
    '0..100': 'من 0 لـ 100', 'T1..T20': 'من T1 لـ T20', '0..999': 'من 0 لـ 999', 'none': 'مفيش'
  };
  function valAr(v) {
    if (v == null) return 'فاضي';
    var s = String(v);
    if (VAL_AR[s]) return VAL_AR[s];
    if (/^one /.test(s)) return 'مرة واحدة';
    return s;
  }
  function localize(res) {
    (res.findings || []).forEach(function (f) {
      f.ruleAr = RULE_AR[f.rule] || f.rule;
      f.expectedAr = valAr(f.expected);
      f.actualAr = valAr(f.actual);
    });
    (res.skipped || []).forEach(function (x) {
      if (!x.what && x.reason) x.what = x.reason;
    });
    return res;
  }

  function etaValidate(doc) {
    var findings = [], skipped = [];
    var lines = (doc && doc.lines) || [];
    if (!lines.length) return localize({ findings: findings, skipped: [{ rule: 'سطور الفاتورة', what: 'مفيش سطور فاتورة في الملف، فمفيش حاجة تتفحص.', source: SRC_DOC }] });

    /* ---- equations on the level of the invoice line ---- */
    var unitAbsent = false;
    lines.forEach(function (line, i) {
      var at = { line: i + 1, code: line.itemCode == null ? '' : String(line.itemCode) };
      var qty = num(line.quantity);
      var unit = line.unitValue || {};
      var price = num(unit.amountEGP != null ? unit.amountEGP : unit.amountSold);

      // 1. Sales Total = Quantity * Amount
      if (qty != null && price != null && num(line.salesTotal) != null) {
        var expSales = r5(qty * price);
        if (!same(num(line.salesTotal), expSales)) {
          findings.push({ level: 'error', field: 'invoiceLines[' + i + '].salesTotal', rule: 'Sales Total = Quantity * Amount',
            expected: expSales, actual: num(line.salesTotal), where: at, source: SRC_RULES });
        }
      }

      var sales = num(line.salesTotal);
      var discRate = line.discount ? num(line.discount.rate) : null;
      var discAmt = line.discount ? num(line.discount.amount) : null;

      // 2. Discount Amount = Discount.Rate * Sales Total   (skipped when the rate is 0)
      if (discRate != null && discRate !== 0 && sales != null && discAmt != null) {
        var expDisc = r5(sales * discRate / 100);
        if (!same(discAmt, expDisc)) {
          findings.push({ level: 'error', field: 'invoiceLines[' + i + '].discount.amount', rule: 'Discount Amount = Discount.Rate * Invoice Line Sales Total',
            expected: expDisc, actual: discAmt, where: at, source: SRC_RULES });
        }
      }

      // 3. Net total = Sales Total - Discount Amount
      var net = num(line.netTotal);
      if (sales != null && net != null) {
        var expNet = r5(sales - (discAmt == null ? 0 : discAmt));
        if (!same(net, expNet)) {
          findings.push({ level: 'error', field: 'invoiceLines[' + i + '].netTotal', rule: 'Net total = Sales Total - Discount Amount',
            expected: expNet, actual: net, where: at, source: SRC_RULES });
        }
      }

      // 4.1 / 5.1  Taxable fees (T5-T12) and non-taxable fees (T13-T20):
      //            Amount = Rate * InvoiceLine.NetTotal, when a rate is given
      var feeSum = 0;
      (line.taxableItems || []).forEach(function (it, k) {
        var type = String(it && it.taxType || '').toUpperCase();
        var rate = num(it && it.rate);
        if (!it) return;
        if ((TAXABLE_FEES.indexOf(type) >= 0 || NON_TAXABLE.indexOf(type) >= 0) && rate != null && net != null && num(it.amount) != null) {
          var expFee = r5(net * rate / 100);
          if (!same(num(it.amount), expFee)) {
            findings.push({ level: 'error', field: 'invoiceLines[' + i + '].taxableItems[' + k + '].amount', rule: 'TaxableItem.Amount = TaxableItem.Rate * InvoiceLine.NetTotal',
              expected: expFee, actual: num(it.amount), where: at, source: SRC_RULES });
          }
        }
        if (TAXABLE_FEES.indexOf(type) >= 0) feeSum += amt(it);
      });

      // 4.2  TotalTaxableFees = sum of the taxable fees on the line
      if (num(line.totalTaxableFees) != null && feeSum > 0) {
        if (!same(num(line.totalTaxableFees), r5(feeSum))) {
          findings.push({ level: 'error', field: 'invoiceLines[' + i + '].totalTaxableFees', rule: 'TotalTaxableFees = sum of TaxableItem.Amount for T5..T12',
            expected: r5(feeSum), actual: num(line.totalTaxableFees), where: at, source: SRC_RULES });
        }
      }

      // 6. Table tax, percentage (T2): Amount = (NetTotal + TotalTaxableFees + ValueDifference + T3.Amount) * T2.rate
      var t2 = taxOn(line, 'T2'), t3 = taxOn(line, 'T3');
      if (t2 && num(t2.rate) != null && num(t2.amount) != null && net != null) {
        var base = net + (num(line.totalTaxableFees) || 0) + (num(line.valueDifference) || 0) + amt(t3);
        var expT2 = r5(base * num(t2.rate) / 100);
        if (!same(num(t2.amount), expT2)) {
          findings.push({ level: 'error', field: 'invoiceLines[' + i + '].taxableItems(T2).amount', rule: 'Table tax (percentage) T2 = (NetTotal + TotalTaxableFees + ValueDifference + T3.Amount) * rate',
            expected: expT2, actual: num(t2.amount), where: at, source: SRC_RULES });
        }
      }

      // 7. Table tax, fixed amount (T3): rate must be zero
      if (t3 && num(t3.rate) != null && num(t3.rate) !== 0) {
        findings.push({ level: 'review', field: 'invoiceLines[' + i + '].taxableItems(T3).rate', rule: 'Table tax (fixed amount) T3: rate should be equal zero',
          expected: 0, actual: num(t3.rate), where: at, source: SRC_RULES });
      }

      // 8. Stamping tax (T6): rate must be zero
      var t6 = taxOn(line, 'T6');
      if (t6 && num(t6.rate) != null && num(t6.rate) !== 0) {
        findings.push({ level: 'review', field: 'invoiceLines[' + i + '].taxableItems(T6).rate', rule: 'Stamping Tax (amount) T6: rate should be equal zero',
          expected: 0, actual: num(t6.rate), where: at, source: SRC_RULES });
      }

      // 10. Withholding tax (T4): Amount = Rate * (NetTotal - ItemsDiscount)
      var t4 = taxOn(line, 'T4');
      if (t4 && num(t4.rate) != null && num(t4.amount) != null && net != null) {
        var expT4 = r5(num(t4.rate) / 100 * (net - (num(line.itemsDiscount) || 0)));
        if (!same(num(t4.amount), expT4)) {
          findings.push({ level: 'error', field: 'invoiceLines[' + i + '].taxableItems(T4).amount', rule: 'Withholding tax T4 = Rate * (NetTotal - ItemsDiscount)',
            expected: expT4, actual: num(t4.amount), where: at, source: SRC_RULES });
        }
      }

      /* ---- field checks that come from the document definition ---- */
      // itemType must be GS1 or EGS for this version
      if (line.itemType != null && line.itemType !== '') {
        var it2 = String(line.itemType).toUpperCase();
        if (it2 !== 'GS1' && it2 !== 'EGS') {
          findings.push({ level: 'review', field: 'invoiceLines[' + i + '].itemType', rule: 'itemType must be GS1 or EGS for this version',
            expected: 'GS1 or EGS', actual: String(line.itemType), where: at, source: SRC_DOC });
        }
      }
      // itemCode must be present
      if (!String(line.itemCode == null ? '' : line.itemCode).trim()) {
        findings.push({ level: 'review', field: 'invoiceLines[' + i + '].itemCode', rule: 'itemCode is the code of the item being sold',
          expected: 'a code', actual: '(empty)', where: at, source: SRC_DOC });
      }
      // quantity must be larger than 0
      if (qty != null && qty <= 0) {
        findings.push({ level: 'review', field: 'invoiceLines[' + i + '].quantity', rule: 'quantity must be larger than 0',
          expected: '> 0', actual: qty, where: at, source: SRC_DOC });
      }
      // unitType must be present (its value is a code from the measures table)
      if (line.unitType === null || line.unitType === undefined) {
        if (!unitAbsent) { unitAbsent = true; skipped.push({ rule: 'عمود الوحدة', what: 'الملف مفيهوش عمود وحدة، فالخانة دي ما اتفحصتش على أي سطر.', source: SRC_DOC }); }
      } else if (!String(line.unitType).trim()) {
        findings.push({ level: 'review', field: 'invoiceLines[' + i + '].unitType', rule: 'unitType is the code of the unit type from the measures code table',
          expected: 'a unit code', actual: '(empty)', where: at, source: SRC_DOC });
      }
      // discount rate 0..100
      if (discRate != null && (discRate < 0 || discRate > 100)) {
        findings.push({ level: 'review', field: 'invoiceLines[' + i + '].discount.rate', rule: 'discount rate must be from 0 to 100',
          expected: '0..100', actual: discRate, where: at, source: SRC_DOC });
      }
      // tax type must be a known type, unique per line, rate 0..999
      var seen = {};
      (line.taxableItems || []).forEach(function (it, k) {
        if (!it) return;
        var type = String(it.taxType || '').toUpperCase();
        if (TAX_TYPES.indexOf(type) < 0) {
          findings.push({ level: 'review', field: 'invoiceLines[' + i + '].taxableItems[' + k + '].taxType', rule: 'taxType must be one of the supported tax types T1..T20',
            expected: 'T1..T20', actual: String(it.taxType), where: at, source: SRC_RULES });
        }
        if (seen[type]) {
          findings.push({ level: 'review', field: 'invoiceLines[' + i + '].taxableItems[' + k + '].taxType', rule: 'the TaxType needs to be unique across the invoice line',
            expected: 'one ' + type, actual: 'repeated', where: at, source: SRC_DOC });
        }
        seen[type] = true;
        var rt = num(it.rate);
        if (rt != null && (rt < 0 || rt > 999)) {
          findings.push({ level: 'review', field: 'invoiceLines[' + i + '].taxableItems[' + k + '].rate', rule: 'tax rate must be from 0 to 999',
            expected: '0..999', actual: rt, where: at, source: SRC_DOC });
        }
      });
      // currency: when currencySold is not EGP, amountSold and the exchange rate are mandatory
      var cur = unit.currencySold == null ? '' : String(unit.currencySold).toUpperCase();
      if (cur && cur !== 'EGP') {
        if (num(unit.amountSold) == null) {
          findings.push({ level: 'review', field: 'invoiceLines[' + i + '].unitValue.amountSold', rule: 'amountSold is mandatory if currencySold is not EGP',
            expected: 'an amount', actual: '(empty)', where: at, source: SRC_DOC });
        }
        if (num(unit.currencyExchangeRate) == null) {
          findings.push({ level: 'review', field: 'invoiceLines[' + i + '].unitValue.currencyExchangeRate', rule: 'currencyExchangeRate is mandatory if currencySold is not EGP',
            expected: 'a rate', actual: '(empty)', where: at, source: SRC_DOC });
        }
      }
    });

    /* ---- equations on the level of the invoice ---- */
    function sumOf(fn){ return r5(lines.reduce(function (a, l) { return a + (fn(l) || 0); }, 0)); }
    var totSales = sumOf(function (l) { return num(l.salesTotal); });
    var totDisc = sumOf(function (l) { return l.discount ? num(l.discount.amount) : 0; });
    var totNet = sumOf(function (l) { return num(l.netTotal); });
    var totItemsDisc = sumOf(function (l) { return num(l.itemsDiscount); });

    if (num(doc.totalSalesAmount) != null && !same(num(doc.totalSalesAmount), totSales)) {
      findings.push({ level: 'error', field: 'totalSalesAmount', rule: 'TotalSalesAmount = Sum of All InvoiceLine.SalesTotal',
        expected: totSales, actual: num(doc.totalSalesAmount), where: { line: null }, source: SRC_RULES });
    }
    if (num(doc.totalDiscountAmount) != null && !same(num(doc.totalDiscountAmount), totDisc)) {
      findings.push({ level: 'error', field: 'totalDiscountAmount', rule: 'TotalDiscountAmount = sum of all InvoiceLine discount amounts',
        expected: totDisc, actual: num(doc.totalDiscountAmount), where: { line: null }, source: SRC_RULES });
    }
    if (num(doc.netAmount) != null && !same(num(doc.netAmount), totNet)) {
      findings.push({ level: 'error', field: 'netAmount', rule: 'NetAmount = Sum of all InvoiceLine.NetTotal',
        expected: totNet, actual: num(doc.netAmount), where: { line: null }, source: SRC_RULES });
    }
    if (num(doc.totalItemsDiscountAmount) != null && !same(num(doc.totalItemsDiscountAmount), totItemsDisc)) {
      findings.push({ level: 'error', field: 'totalItemsDiscountAmount', rule: 'TotalItemsDiscountAmount = sum of all InvoiceLine.ItemsDiscount',
        expected: totItemsDisc, actual: num(doc.totalItemsDiscountAmount), where: { line: null }, source: SRC_RULES });
    }
    // TotalAmount = sum of all InvoiceLine.Total - ExtraDiscountAmount
    var sumLineTotals = sumOf(function (l) { return num(l.total); });
    if (num(doc.totalAmount) != null) {
      var expTotal = r5(sumLineTotals - (num(doc.extraDiscountAmount) || 0));
      if (!same(num(doc.totalAmount), expTotal)) {
        findings.push({ level: 'error', field: 'totalAmount', rule: 'TotalAmount = sum of all InvoiceLine.Total - ExtraDiscountAmount',
          expected: expTotal, actual: num(doc.totalAmount), where: { line: null }, source: SRC_RULES });
      }
    }
    // taxTotals per type = sum of that type's amounts across all lines (subtypes ignored)
    (doc.taxTotals || []).forEach(function (tt, k) {
      var type = String(tt && tt.taxType || '').toUpperCase();
      var exp = r5(lines.reduce(function (a, l) {
        return a + (l.taxableItems || []).reduce(function (b, it) {
          return b + (it && String(it.taxType).toUpperCase() === type ? amt(it) : 0);
        }, 0);
      }, 0));
      if (num(tt.amount) != null && !same(num(tt.amount), exp)) {
        findings.push({ level: 'error', field: 'taxTotals[' + k + '] (' + type + ')', rule: 'Tax Total = sum of all amounts of that tax type in all invoice lines',
          expected: exp, actual: num(tt.amount), where: { line: null }, source: SRC_RULES });
      }
    });

    /* ---- what the file declares vs what the lines add up to ---- */
    var decl = [
      ['إجمالي المبيعات', num(doc.totalSalesAmount)],
      ['إجمالي الخصم', num(doc.totalDiscountAmount)],
      ['الصافي قبل الضريبة', num(doc.netAmount)],
      ['خصم الأصناف', num(doc.totalItemsDiscountAmount)],
      ['إجمالي الفاتورة', num(doc.totalAmount)]
    ];
    var missing = decl.filter(function (x) { return x[1] == null; }).map(function (x) { return x[0]; });
    var anyDeclared = missing.length < decl.length;
    var taxDeclared = (doc.taxTotals || []).length > 0;
    if (!anyDeclared && !taxDeclared) {
      skipped.push({ rule: 'إجماليات الفاتورة', what: 'إجماليات الفاتورة مش موجودة في الملف، فمقدرناش نقارنها.', source: SRC_RULES });
    } else if (missing.length) {
      var one = missing.length === 1;
      skipped.push({ rule: 'إجماليات مش مقارنة', what: missing.join(' و') + (one ? ' مش موجود في الملف، فمقدرناش نقارنه.' : ' مش موجودة في الملف، فمقدرناش نقارنها.'), source: SRC_RULES });
    }
    if (!taxDeclared && anyDeclared) {
      skipped.push({ rule: 'إجمالي الضريبة', what: 'إجمالي الضريبة مش موجود في الملف، فمقدرناش نقارنه.', source: SRC_RULES });
    }

    /* ---- rules the documentation states ambiguously: not implemented ---- */
    skipped.push({ rule: 'إجمالي السطر', what: 'مش بنقدر نحسبه: القاعدة المنشورة بتكرر نفس البند أكتر من مرة، فمفيش قراءة واحدة واضحة ليها.', source: SRC_RULES });
    skipped.push({ rule: 'ضريبة القيمة المضافة T1', what: 'مش بنحسبها: القاعدة المنشورة بتحط نفس المبلغ على جنبتين المعادلة، فمش واضح الأساس اللي بتتحسب عليه.', source: SRC_RULES });
    skipped.push({ rule: 'كود الوحدة', what: 'بنتأكد إن الخانة مليانة، بس مش بنتأكد إن الكود نفسه موجود في جدول الوحدات لأنه مش منشور مع الصفحتين.', source: SRC_DOC });
    skipped.push({ rule: 'النوع الفرعي للضريبة', what: 'مش بنتأكد منه: بيتحقق منه المدقق مقابل جدول الأكواد، والجدول مش منشور.', source: SRC_RULES });
    skipped.push({ rule: 'كود العملة', what: 'بنتأكد بس من قاعدة الجنيه المصري، مش من وجود الكود في قائمة الأكواد الدولية، لأن القائمة مش منشورة على الصفحة.', source: SRC_DOC });

    return localize({ findings: findings, skipped: skipped, checkedLines: lines.length });
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { etaValidate: etaValidate };
  else root.etaValidate = etaValidate;
})(typeof window !== 'undefined' ? window : this);
