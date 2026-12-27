/* مدقّق — قراءة فواتير XML (UBL وCII زي ZATCA وZUGFeRD) وJSON بصيغ الفواتير الإلكترونية، وتحويلها لنفس شكل جدول الإكسل.
   كل حاجة بتتقرا في المتصفح. اللي الأداة مش قادرة تعرّفه مش بتخمّنه: بيظهر في شاشة تعيين الأعمدة. */
(function () {
  'use strict';
  var H = { code: 'كود الصنف', desc: 'وصف الصنف', unit: 'الوحدة', qty: 'الكمية', price: 'سعر الوحدة', disc: 'الخصم', lineTotal: 'إجمالي السطر', lineVat: 'ضريبة السطر' };
  /* أسماء الأعمدة دي بتظهر للزائر في جدول المعاينة، فلازم تتنقل زي أي نص تاني */
  var EN = {
    'كود الصنف': 'Item code', 'وصف الصنف': 'Item description', 'الوحدة': 'Unit', 'الكمية': 'Quantity',
    'سعر الوحدة': 'Unit price', 'الخصم': 'Discount', 'إجمالي السطر': 'Line total', 'ضريبة السطر': 'Line VAT',
    'رقم الفاتورة': 'Invoice number', 'تاريخ الفاتورة': 'Invoice date', 'اسم العميل': 'Customer name',
    'الرقم الضريبي للعميل': 'Customer tax number', 'الإجمالي قبل الضريبة': 'Total before tax',
    'ضريبة القيمة المضافة': 'VAT', 'الإجمالي المستحق': 'Total due'
  };
  var tr = function (ar) {
    var en = EN[ar] == null ? ar : EN[ar];
    return (window.MQ_I18N && window.MQ_I18N.tr) ? window.MQ_I18N.tr(ar, en) : ar;
  };
  var ORDER = ['code', 'desc', 'unit', 'qty', 'price', 'disc', 'lineTotal', 'lineVat'];
  var HDR = { no: 'رقم الفاتورة', date: 'تاريخ الفاتورة', cust: 'اسم العميل', tax: 'الرقم الضريبي للعميل', net: 'الإجمالي قبل الضريبة', vat: 'ضريبة القيمة المضافة', gross: 'الإجمالي المستحق' };
  /* أنماط تصنيف أسماء الحقول (بالترتيب: الأولوية الأعلى الأول) */
  var PAT = {
    code: [/sellersitemidentification.*id$/, /standarditemidentification.*id$/, /itemcode$/, /(^|\.)(sku|gtin|barcode|code)$/],
    desc: [/(^|\.)item\.name$/, /(^|\.)(itemname|productname)$/, /(^|\.)description$/, /(^|\.)name$/],
    unit: [/(^|\.)(unitcode|unittype|uom|unit)$/, /quantity@unitcode$/],
    qty: [/(invoiced|credited|debited)?quantity$/, /(^|\.)qty$/],
    price: [/unitvalue\.amount([a-z]{3})?$/, /price\.priceamount$/, /(^|\.)(unitprice|priceamount|price)$/],
    disc: [/discount\.amount$/, /allowancecharge.*amount$/, /(^|\.)discount$/],
    lineTotal: [/(^|\.)nettotal$/, /lineextensionamount$/, /(^|\.)(linetotal)$/, /(^|\.)salestotal$/, /(^|\.)total$/],
    lineVat: [/taxtotal\.taxamount$/, /(^|\.)(taxamount|vatamount)$/, /taxableitems.*amount$/]
  };
  function lc(s) { return String(s).toLowerCase(); }
  function pick(paths, pats) {
    for (var i = 0; i < pats.length; i++) for (var j = 0; j < paths.length; j++) if (pats[i].test(lc(paths[j]))) return paths[j];
    return null;
  }
  function toRows(headBlock, lines) {
    var map = {}, all = {};
    lines.forEach(function (l) { Object.keys(l).forEach(function (k) { all[k] = 1; }); });
    var paths = Object.keys(all), used = {};
    ORDER.forEach(function (f) {
      var avail = paths.filter(function (p) { return !used[p]; });
      var p = pick(avail, PAT[f]);
      if (p) { map[f] = p; used[p] = 1; }
    });
    var cols = ORDER.filter(function (f) { return map[f]; });
    if (!map.qty || !(map.price || map.lineTotal)) return null;
    var rows = [['#'].concat(cols.map(function (f) { return tr(H[f]); }))];
    lines.forEach(function (l, i) { rows.push([i + 1].concat(cols.map(function (f) { var v = l[map[f]]; return v == null ? '' : String(v).trim(); }))); });
    var top = [[headBlock.title || '']];
    [['no', HDR.no], ['date', HDR.date], ['cust', HDR.cust], ['tax', HDR.tax], ['net', HDR.net], ['vat', HDR.vat], ['gross', HDR.gross]].forEach(function (p) { top.push([tr(p[1]), headBlock[p[0]] == null ? '' : String(headBlock[p[0]]).trim()]); });
    top.push([]);
    return top.concat(rows);
  }
  function day(s) { s = String(s || ''); var m = s.match(/^\d{4}-\d{2}-\d{2}/); return m ? m[0] : s; }

  /* ---------- XML ---------- */
  function ln(n) { return (n.localName || n.nodeName.replace(/^.*:/, '')); }
  function kids(n) { return Array.prototype.filter.call(n.childNodes, function (c) { return c.nodeType === 1; }); }
  function find(n, name) { var out = []; (function w(x) { kids(x).forEach(function (c) { if (ln(c) === name) out.push(c); w(c); }); })(n); return out; }
  function direct(n, name) { return kids(n).filter(function (c) { return ln(c) === name; }); }
  function txt(n) { return n ? (n.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function flatXml(n, prefix, out) {
    var ks = kids(n);
    if (!ks.length) {
      var key = prefix ? prefix : ln(n);
      if (out[key] === undefined) out[key] = txt(n);
      Array.prototype.forEach.call(n.attributes || [], function (a) { if (out[key + '@' + a.name.toLowerCase()] === undefined) out[key + '@' + a.name.toLowerCase()] = a.value; });
      return;
    }
    ks.forEach(function (c) { flatXml(c, (prefix ? prefix + '.' : '') + ln(c), out); });
  }
  function xmlInvoices(doc) {
    var root = doc.documentElement, out = [];
    var invs = ['Invoice', 'CreditNote', 'DebitNote'].reduce(function (a, nm) { return a.concat(ln(root) === nm ? [root] : find(root, nm)); }, []);
    if (!invs.length) invs = [root];
    invs.forEach(function (inv) {
      var lineEls = [].concat(direct(inv, 'InvoiceLine'), direct(inv, 'CreditNoteLine'), direct(inv, 'DebitNoteLine'));
      if (!lineEls.length) {            // غير UBL: أكتر عنصر متكرر وفيه ورقات كتير
        var cnt = {}, ex = {};
        find(inv, '*').forEach(function () {});
        (function w(x) { kids(x).forEach(function (c) { var k = ln(c); if (kids(c).length >= 2) { cnt[k] = (cnt[k] || 0) + 1; ex[k] = c; } w(c); }); })(inv);
        var best = Object.keys(cnt).filter(function (k) { return cnt[k] >= 1; }).sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
        if (best) lineEls = find(inv, best);
      }
      var lines = lineEls.map(function (le) {
        var o = {}; flatXml(le, '', o);
        /* تبسيط مسارات UBL: بنشيل اسم العنصر الجذر عشان الأنماط تمسكها */
        var s = {}; Object.keys(o).forEach(function (k) { s[k] = o[k]; });
        var ac = find(le, 'AllowanceCharge').filter(function (a) { return lc(txt(direct(a, 'ChargeIndicator')[0])) === 'false'; });
        if (ac.length) s['AllowanceCharge.Amount'] = String(ac.reduce(function (t, a) { return t + (parseFloat(txt(direct(a, 'Amount')[0])) || 0); }, 0));
        var tt = direct(le, 'TaxTotal')[0]; if (tt) { var ta = direct(tt, 'TaxAmount')[0]; if (ta) s['TaxTotal.TaxAmount'] = txt(ta); }
        return s;
      });
      var cust = find(inv, 'AccountingCustomerParty')[0], lm = find(inv, 'LegalMonetaryTotal')[0] || find(inv, 'LegalMonetaryTotal')[0];
      var rootTax = direct(inv, 'TaxTotal')[0];
      var name = cust && (txt(find(cust, 'RegistrationName')[0]) || txt(find(cust, 'Name')[0]));
      var head = {
        title: 'فاتورة مقروءة من XML', no: txt(direct(inv, 'ID')[0]), date: txt(direct(inv, 'IssueDate')[0]),
        cust: name, tax: cust ? (txt(find(cust, 'CompanyID')[0]) || (find(cust, 'PartyIdentification')[0] ? txt(direct(find(cust, 'PartyIdentification')[0], 'ID')[0]) : '')) : '',
        net: lm ? txt(direct(lm, 'TaxExclusiveAmount')[0]) || txt(direct(lm, 'LineExtensionAmount')[0]) : '',
        vat: rootTax ? txt(direct(rootTax, 'TaxAmount')[0]) : '',
        gross: lm ? txt(direct(lm, 'PayableAmount')[0]) || txt(direct(lm, 'TaxInclusiveAmount')[0]) : ''
      };
      var rows = lines.length ? toRows(head, lines) : null;
      if (rows) out.push({ name: 'فاتورة ' + (head.no || (out.length + 1)), rows: rows, offset: 0 });
    });
    return out;
  }

  /* ---------- JSON ---------- */
  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function flatJson(o, prefix, out) {
    Object.keys(o).forEach(function (k) {
      var v = o[k], p = prefix ? prefix + '.' + k : k;
      if (isObj(v)) flatJson(v, p, out);
      else if (Array.isArray(v)) { if (v.length && isObj(v[0])) { var s = 0, ok = false; v.forEach(function (x) { if (isObj(x) && x.amount != null) { s += parseFloat(x.amount) || 0; ok = true; } }); if (ok && out[p + '.amount'] === undefined) out[p + '.amount'] = String(s); } }
      else if (out[p] === undefined) out[p] = v;
    });
  }
  function firstKey(o, names) { for (var i = 0; i < names.length; i++) { var v = o[names[i]]; if (v != null && typeof v !== 'object') return v; } return ''; }
  function jsonLinesKey(doc) {
    var best = null;
    Object.keys(doc).forEach(function (k) { var v = doc[k]; if (Array.isArray(v) && v.length && isObj(v[0]) && /line|item/i.test(k)) { if (!best || v.length > doc[best].length) best = k; } });
    if (best) return best;
    Object.keys(doc).forEach(function (k) { var v = doc[k]; if (Array.isArray(v) && v.length && isObj(v[0]) && (!best || v.length > doc[best].length)) best = k; });
    return best;
  }
  function jsonDocs(j) {
    if (Array.isArray(j)) return j.filter(isObj);
    if (isObj(j)) { var d = j.documents || j.invoices || j.result; if (Array.isArray(d)) return d.filter(isObj); return [j]; }
    return [];
  }
  function jsonInvoices(j) {
    var out = [];
    jsonDocs(j).forEach(function (d) {
      var doc = isObj(d.document) ? d.document : d;
      var key = jsonLinesKey(doc); if (!key) return;
      var lines = doc[key].filter(isObj).map(function (l) { var o = {}; flatJson(l, '', o); return o; });
      var recv = isObj(doc.receiver) ? doc.receiver : (isObj(doc.customer) ? doc.customer : (isObj(doc.buyer) ? doc.buyer : {}));
      var vat = 0, hasVat = false;
      if (Array.isArray(doc.taxTotals)) doc.taxTotals.forEach(function (t) { if (t && t.amount != null) { vat += parseFloat(t.amount) || 0; hasVat = true; } });
      var head = {
        title: 'فاتورة مقروءة من JSON',
        no: firstKey(doc, ['internalID', 'invoiceNumber', 'number', 'id', 'uuid']), date: day(firstKey(doc, ['dateTimeIssued', 'issueDate', 'date', 'invoiceDate'])),
        cust: firstKey(recv, ['name', 'customerName']) || firstKey(doc, ['customerName', 'buyerName']), tax: firstKey(recv, ['id', 'taxNumber', 'vatNumber']) || firstKey(doc, ['customerTaxNumber']),
        net: firstKey(doc, ['netAmount', 'totalSalesAmount', 'subtotal', 'totalNet']), vat: hasVat ? String(vat) : firstKey(doc, ['totalVat', 'vatAmount', 'taxAmount']),
        gross: firstKey(doc, ['totalAmount', 'total', 'grandTotal', 'amountDue'])
      };
      var rows = toRows(head, lines);
      if (rows) out.push({ name: 'فاتورة ' + String(head.no || (out.length + 1)), rows: rows, offset: 0 });
    });
    return out;
  }

  function toSheets(text, ext) {
    text = String(text).replace(/^\uFEFF/, '');
    if (ext === 'json') return jsonInvoices(JSON.parse(text));
    var doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('bad xml');
    return xmlInvoices(doc);
  }
  window.MDQ_XML = { toSheets: toSheets };
})();
