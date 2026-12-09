
(function(){
  var RULE_DATE = '2026-12-08';
  var SRC = 'https://sdk.invoicing.eta.gov.eg/document-validation-rules/';
  var DOCSRC = 'https://sdk.invoicing.eta.gov.eg/documents/invoice-v1-0/';
  function num(v){ var n = parseFloat(String(v == null ? '' : v).replace(/,/g,'')); return isFinite(n) ? n : null; }
  function etaFromInvoice(inv){
    var prof = inv.profile || {};
    var rate = num(prof.vatRate);
    var lines = (inv.lines || []).map(function(l){
      var qty = num(l.qty), price = num(l.price), lt = num(l.lt);
      var disc = num(l.disc) || 0;
      var sales = lt == null ? (qty != null && price != null ? qty*price : null) : lt;
      var items = (l.taxableItems && l.taxableItems.length) ? l.taxableItems : [];
      if (!items.length && rate != null && rate > 0 && sales != null) items.push({taxType:'T1', rate:rate, amount: Math.round((sales-disc)*rate)/100});
      return {
        itemType: null,
        itemCode: l.code == null ? '' : String(l.code),
        unitType: (inv.mapping && inv.mapping.unit != null && inv.mapping.unit !== '') ? String(l.unit == null ? '' : l.unit) : null,
        quantity: qty,
        unitValue: {currencySold: (function(){
          var hdrCur = String((inv.hdr || {}).currency || '').trim().toUpperCase();
          var colCur = false;
          (inv.hdrAuto || []).forEach(function(x){ if (x && x.k === 'currency') colCur = true; });
          if (hdrCur && !colCur) return hdrCur;
          return String(prof.currency || 'EGP').toUpperCase();
        })(), amountEGP: price},
        salesTotal: sales,
        discount: disc ? {rate:null, amount:disc} : null,
        netTotal: sales == null ? null : Math.round((sales-disc)*1e5)/1e5,
        itemsDiscount: 0,
        valueDifference: 0,
        totalTaxableFees: 0,
        taxableItems: items,
        total: sales == null ? null : Math.round((sales-disc+(items[0]?items[0].amount:0))*1e5)/1e5
      };
    });
    var sum = function(f){ return Math.round(lines.reduce(function(a,l){ var v=f(l); return a + (v==null?0:v); },0)*1e5)/1e5; };
    var hdr = inv.hdr || {};
    var colFilled = {};
    (inv.hdrAuto || []).forEach(function(x){ if (x && x.k) colFilled[x.k] = 1; });
    var decl = function(k){ return colFilled[k] ? null : num(hdr[k]); };
    var dNet = decl('statedNet'), dGross = decl('statedGross'), dVat = decl('statedVat');
    var dSales = decl('statedSales'), dDisc = decl('statedDiscount'), dItemsDisc = decl('statedItemsDiscount');
    var onlyT1 = lines.every(function(l){ return (l.taxableItems || []).every(function(it){ return String(it.taxType || '').toUpperCase() === 'T1'; }); });
    var doc = { lines: lines };
    if (dNet != null) doc.netAmount = dNet;
    if (dGross != null) doc.totalAmount = dGross;
    if (dSales != null) doc.totalSalesAmount = dSales;
    if (dDisc != null) doc.totalDiscountAmount = dDisc;
    if (dItemsDisc != null) doc.totalItemsDiscountAmount = dItemsDisc;
    if (dVat != null && onlyT1) doc.taxTotals = [{ taxType: 'T1', amount: dVat }];
    return doc;
  }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]; }); }
  var LBL = { error: 'خطأ في البيانات', review: 'محتاج مراجعة' };
  function docCurrency(inv){
    var prof = inv.profile || {};
    var declared = String((inv.hdr || {}).currency || '').trim().toUpperCase();
    if (declared) return declared;
    var first = '';
    (inv.lines || []).forEach(function(l){ if (!first) { var u = l.unitValue || {}; first = String(u.currencySold || '').toUpperCase(); } });
    return first || String(prof.currency || '').toUpperCase();
  }
  function saPanel(inv){
    var lines = inv.lines || [];
    var total = 0, vat = 0, anyVat = false, qr = '';
    lines.forEach(function(l){
      if (l.lt != null && isFinite(Number(l.lt))) total += Number(l.lt);
      if (l.lv != null && isFinite(Number(l.lv))) { vat += Number(l.lv); anyVat = true; }
      if (!qr && l.qr) qr = String(l.qr).trim();
    });
    var r = window.saValidate({ qr: qr, total: total, vat: anyVat ? vat : null });
    var box = document.createElement('div');
    box.className = 'vcard warn';
    box.style.marginTop = '14px';
    var nErr = r.findings.filter(function(f){ return f.level === 'error'; }).length;
    var nRev = r.findings.length - nErr;
    var head;
    if (!r.ran) head = 'مفيش رمز QR في الملف';
    else if (!r.findings.length) head = 'الرمز مطابق لأرقام الفاتورة';
    else head = (nErr ? nErr + ' خطأ في البيانات' : '') + (nErr && nRev ? ' و' : '') + (nRev ? nRev + ' محتاج مراجعة' : '');
    var t = r.qr && r.qr.tags ? r.qr.tags : {};
    var reads = [];
    if (t[1]) reads.push('البائع: ' + t[1]);
    if (t[2]) reads.push('الرقم الضريبي: ' + t[2]);
    if (t[3]) reads.push('الوقت: ' + t[3]);
    var rows = r.findings.map(function(f){
      var badge = '<span style="display:inline-block;border-radius:999px;padding:1px 9px;font-size:12px;font-weight:700;' +
        (f.level === 'error' ? 'background:#fdecec;color:#a11b1b' : 'background:#fdf3e7;color:#8a5a17') + '">' + LBL[f.level] + '</span>';
      return '<li style="margin:0 0 12px">' + badge + ' <b>' + esc(f.field) + '</b>' +
        '<br>المتوقع: ' + esc(f.expected) + ' · الملف فيه: ' + esc(f.actual) +
        '<br><span style="font-size:12.5px;opacity:.75">' + esc(f.ruleAr) + '</span>' +
        '<br><span style="font-size:11.5px;opacity:.5">' + esc(f.source) + ' · ' + esc(f.readOn) + '</span></li>';
    }).join('');
    var sk = r.skipped.map(function(x){ return '<li style="margin:0 0 7px">' + esc(x.rule) + ': ' + esc(x.what) + '</li>'; }).join('');
    box.innerHTML = '<div class="vk">رمز QR — هيئة الزكاة والضريبة والجمارك</div>' +
      '<div class="vh">' + esc(head) + '</div>' +
      (reads.length ? '<div style="margin-top:6px;font-size:13px;opacity:.8">' + esc(reads.join(' · ')) + '</div>' : '') +
      (r.ran ? '<div style="margin-top:6px;font-size:13px;opacity:.85">بنقارن أرقام الرمز بأرقام الملف، وبنشوف الوسوم المطلوبة موجودة. وجود التوقيع أو الهاش مش معناه إننا تحققنا منهم.</div>' : '<div style="margin-top:6px;font-size:13.5px">الملف مفيهوش رمز نقراه، فمقدرناش نقارنه بأرقام الفاتورة.</div>') +
      (rows ? '<ol style="margin:8px 0 0;padding-inline-start:18px">' + rows + '</ol>' : '') +
      '<div style="margin-top:12px"><div style="font-size:13.5px;font-weight:700;margin-bottom:4px">قواعد مش مطبقة، وليه</div><ul style="margin:0;padding-inline-start:18px;font-size:13px">' + sk + '</ul></div>' +
      '<div style="margin-top:10px;font-size:12.5px;opacity:.75">المصدر: <a href="https://zatca.gov.sa/en/E-Invoicing/SystemsDevelopers/Documents/QRCodeCreation.pdf" target="_blank" rel="noopener">دليل رمز QR المنشور</a> · مقروء في ' + RULE_DATE + '.</div>';
    return box;
  }
  function renderOtherRulebook(inv, prof, cur){
    var name = prof.name || prof.nameEn || '';
    var box = document.createElement('div');
    box.className = 'vcard warn';
    box.style.marginTop = '14px';
    box.innerHTML = '<div class="vk">قواعد مصلحة الضرائب المصرية</div>' +
      '<div class="vh">مش مطبقة على الملف ده</div>' +
      '<div style="margin-top:8px;font-size:14px">الملف ده مش إرسال مصري' +
        (name ? ': ملف البلد «' + esc(name) + '»' : '') + (cur ? ' وعملته ' + esc(cur) : '') +
        '. قواعد مصلحة الضرائب المصرية مش بتنطبق عليه، فمبنحسبهاش ومبنطلعش نتيجة منها.</div>' +
      '<div style="margin-top:8px;font-size:14px">اللي بيتحقق منه في فاتورة مش مصرية مختلف. رمز QR بتاع الهيئة بنفحصه تحت بقواعدهم المنشورة. الرقم الضريبي المحلي وقواعد الفاتورة الإلكترونية السعودية لسه مش مبنية عندنا، ومش بنقول إننا فحصناها. اللي شغال فوق هو فحص الملف، مش قواعد مصر.</div>' +
      '<div style="margin-top:10px;font-size:12.5px;opacity:.75">قواعد مصر المنشورة: <a href="' + SRC + '" target="_blank" rel="noopener">قواعد التحقق</a> و<a href="' + DOCSRC + '" target="_blank" rel="noopener">بنية الفاتورة 1.0</a> · مقروءة في ' + RULE_DATE + '.</div>';
    return box;
  }
  function render(inv){
    var prof0 = inv.profile || {};
    var cur0 = docCurrency(inv);
    var egyptRules = (String(prof0.key || '') === 'eg') || (cur0 === 'EGP');
    if (!egyptRules) {
      var qbox = saPanel(inv);
      var box0 = renderOtherRulebook(inv, prof0, cur0);
      var wrap = document.createElement('div');
      wrap.appendChild(box0);
      wrap.appendChild(qbox);
      return wrap;
    }
    var doc = etaFromInvoice(inv);
    var r = window.etaValidate(doc);
    var nErr = r.findings.filter(function(f){ return f.level === 'error'; }).length;
    var nRev = r.findings.length - nErr;
    var box = document.createElement('div');
    box.className = 'vcard warn';
    box.style.marginTop = '14px';
    var linesAffected = {}, docLevel = 0;
    r.findings.forEach(function(f){ var m = /invoiceLines\[(\d+)\]/.exec(f.field); if (m) linesAffected[m[1]] = 1; else docLevel++; });
    var nLines = Object.keys(linesAffected).length;
    function arCount(n, one, two, few, many){ return n === 1 ? one : (n === 2 ? two : (n <= 10 ? n + ' ' + few : n + ' ' + many)); }
    var head;
    if (!r.findings.length) head = 'الحساب مطابق للقواعد المنشورة في ' + arCount(r.checkedLines, 'سطر واحد', 'سطرين', 'سطور', 'سطر');
    else if (docLevel) head = r.findings.length === 1 ? 'ملاحظة واحدة محتاجة تصحيح قبل الإرسال' : r.findings.length + ' ملاحظات محتاجة تصحيح قبل الإرسال';
    else if (nLines === 1) head = 'سطر واحد محتاج تصحيح قبل الإرسال';
    else if (nLines === 2) head = 'سطرين محتاجين تصحيح قبل الإرسال';
    else if (nLines <= 10) head = nLines + ' سطور محتاجة تصحيح قبل الإرسال';
    else head = nLines + ' سطر محتاج تصحيح قبل الإرسال';
    var breakdown = r.findings.length
      ? '<div style="margin-top:4px;font-size:13.5px">خطأ في البيانات: ' + nErr + ' · محتاج مراجعة: ' + nRev + '</div>'
      : '';
    var AR = [
      [/salesTotal/, 'إجمالي السطر'],
      [/discount\.amount/, 'قيمة الخصم'],
      [/discount\.rate/, 'نسبة الخصم'],
      [/netTotal/, 'صافي السطر'],
      [/totalTaxableFees/, 'رسوم السطر'],
      [/\(T2\)/, 'ضريبة T2'],
      [/\(T4\)/, 'ضريبة T4'],
      [/totalSalesAmount/, 'إجمالي المبيعات'],
      [/totalDiscountAmount/, 'إجمالي الخصم'],
      [/netAmount/, 'الصافي قبل الضريبة'],
      [/totalItemsDiscountAmount/, 'خصم الأصناف'],
      [/taxTotals/, 'إجمالي الضريبة'],
      [/totalAmount/, 'إجمالي الفاتورة'],
      [/itemType/, 'نوع الصنف'],
      [/itemCode/, 'كود الصنف'],
      [/unitType/, 'كود الوحدة'],
      [/quantity/, 'الكمية'],
      [/currencyExchangeRate/, 'سعر الصرف'],
      [/amountSold/, 'المبلغ بالعملة'],
      [/currencySold/, 'عملة البيع'],
      [/taxableItems\[\]\.taxType|taxType/, 'نوع الضريبة'],
      [/\.rate/, 'نسبة الضريبة']
    ];
    function arLabel(field){
      for (var i = 0; i < AR.length; i++) if (AR[i][0].test(field)) return AR[i][1];
      return '';
    }
    function lineOf(field){
      var m = /invoiceLines\[(\d+)\]/.exec(field);
      return m ? ('السطر ' + (parseInt(m[1], 10) + 1) + ' · ') : '';
    }
    var rows = r.findings.map(function(f){
      var badge = '<span style="display:inline-block;border-radius:999px;padding:1px 9px;font-size:12px;font-weight:700;' +
        (f.level === 'error' ? 'background:#fdecec;color:#a11b1b' : 'background:#fdf3e7;color:#8a5a17') + '">' + LBL[f.level] + '</span>';
      var nm = arLabel(f.field);
      var expTxt = f.expectedAr != null ? f.expectedAr : f.expected;
      var actTxt = f.actualAr != null ? f.actualAr : f.actual;
      return '<li style="margin:0 0 12px">' + badge + ' <b>' + esc(lineOf(f.field) + (nm || f.field)) + '</b>' +
        ' <span style="font-size:12px;opacity:.55;direction:ltr;display:inline-block">' + esc(f.field) + '</span>' +
        '<br>المتوقع: ' + esc(expTxt) + ' · الملف فيه: ' + esc(actTxt) +
        '<br><span style="font-size:12.5px;opacity:.75">' + esc(f.ruleAr || f.rule) + '</span>' +
        '<br><span style="font-size:11.5px;opacity:.5">' + esc(f.source) + ' · ' + RULE_DATE + ' · ' + esc(f.rule) + '</span></li>';
    }).join('');
    var sk = r.skipped.map(function(x){ return '<li style="margin:0 0 7px">' + esc(x.rule) + ': ' + esc(x.what) + '</li>'; }).join('');
    box.innerHTML = '<div class="vk">قواعد الحساب المنشورة — مصلحة الضرائب المصرية</div>' +
      '<div class="vh">' + esc(head) + '</div>' + breakdown +
      (r.findings.length ? '<div style="margin:8px 0 10px;font-size:13px;opacity:.85">خطأ في البيانات: الأرقام نفسها مش متطابقة مع القاعدة. محتاج مراجعة: خانة ناقصة أو شكلها مش مطابق للقاعدة، ومحتاجة تبص عليها بنفسك.</div>' : '') +
      (r.findings.length ? '<ol style="margin:8px 0 0;padding-inline-start:18px">' + rows + '</ol>' : '') +
      '<div style="margin-top:12px;font-size:13px;opacity:.85">النتائج: ' + r.findings.length + ' · قواعد مش مطبقة: ' + r.skipped.length + '</div>' +
      '<div style="margin-top:12px"><div style="font-size:13.5px;font-weight:700;margin-bottom:4px">قواعد مش مطبقة، وليه</div><ul style="margin:0;padding-inline-start:18px;font-size:13px">' + sk + '</ul></div>' +
      '<div style="margin-top:10px;font-size:12.5px;opacity:.75">المصدر: <a href="' + SRC + '" target="_blank" rel="noopener">قواعد التحقق المنشورة</a> و<a href="' + DOCSRC + '" target="_blank" rel="noopener">بنية الفاتورة 1.0</a> · القواعد مقروءة في ' + RULE_DATE + ' · ده فحص حسابي وخانات مقابل القواعد المنشورة، مش توقع لقرار المصلحة.</div>';
    return box;
  }
  window.etaFromInvoice = etaFromInvoice;
  function attach(){
    var STATE = null;
    try { if (typeof S !== 'undefined' && S) STATE = S; } catch(e){}
    if (!STATE && typeof window !== 'undefined' && window.S) STATE = window.S;
    var inv = (STATE && STATE.invoices && STATE.invoices[STATE.cur]) || null;
    if (!inv || !inv.lines || !inv.lines.length) return;
    var host = document.querySelector('.vcard');
    if (!host || document.getElementById('eta-panel')) return;
    var box = render(inv);
    box.id = 'eta-panel';
    host.parentNode.insertBefore(box, host.nextSibling);
  }
  var mo = new MutationObserver(function(){ try { attach(); } catch(e){} });
  mo.observe(document.body, {childList:true, subtree:true});
  setTimeout(function(){ try { attach(); } catch(e){} }, 1500);
})();
