/* Peppol BIS Billing 3.0 — محرك فحص فاتورة UBL 2.1 داخل المتصفح
 * بلا مكتبات، بلا شبكة، الملف لا يخرج من جهاز المستخدم.
 * الاستخدام: PeppolValidator.validate(xmlText, pack)
 */
(function (root) {
  'use strict';

  /* ---------------- XML ---------------- */

  var ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

  function decode(s) {
    return s.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, function (m, e) {
      if (e.charAt(0) === '#') {
        var code = e.charAt(1) === 'x' || e.charAt(1) === 'X'
          ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return isFinite(code) ? String.fromCharCode(code) : m;
      }
      return ENT[e] !== undefined ? ENT[e] : m;
    });
  }

  function parseXml(src) {
    var s = String(src).replace(/^\uFEFF/, '');
    var i = 0, n = s.length;
    var stack = [], rootEl = null;

    function skipTo(str) {
      var k = s.indexOf(str, i);
      if (k < 0) throw new Error('Incomplete XML:  ' + str);
      i = k + str.length;
    }

    while (i < n) {
      var lt = s.indexOf('<', i);
      if (lt < 0) break;
      if (lt > i) {
        var text = s.slice(i, lt);
        if (stack.length) stack[stack.length - 1].text += decode(text);
      }
      i = lt;
      if (s.startsWith('<!--', i)) { skipTo('-->'); continue; }
      if (s.startsWith('<?', i)) { skipTo('?>'); continue; }
      if (s.startsWith('<![CDATA[', i)) {
        var end = s.indexOf(']]>', i);
        if (end < 0) throw new Error('Unclosed CDATA');
        if (stack.length) stack[stack.length - 1].text += s.slice(i + 9, end);
        i = end + 3;
        continue;
      }
      if (s.startsWith('<!', i)) { skipTo('>'); continue; }
      if (s.startsWith('</', i)) {
        var close = s.indexOf('>', i);
        if (close < 0) throw new Error('Unclosed closing tag');
        var name = s.slice(i + 2, close).trim();
        var open = stack.pop();
        if (!open || open.name !== name) {
          throw new Error('Mismatched closing tag:  ' + name);
        }
        i = close + 1;
        continue;
      }

      // opening tag
      var j = i + 1, quote = null;
      while (j < n) {
        var ch = s.charAt(j);
        if (quote) { if (ch === quote) quote = null; }
        else if (ch === '"' || ch === "'") quote = ch;
        else if (ch === '>') break;
        j++;
      }
      if (j >= n) throw new Error('Unclosed tag');
      var raw = s.slice(i + 1, j);
      var selfClose = raw.charAt(raw.length - 1) === '/';
      if (selfClose) raw = raw.slice(0, -1);

      var sp = raw.search(/\s/);
      var elName = sp < 0 ? raw : raw.slice(0, sp);
      var attrs = {};
      if (sp >= 0) {
        var attrRe = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g, m;
        while ((m = attrRe.exec(raw.slice(sp)))) {
          attrs[m[1]] = decode(m[3] !== undefined ? m[3] : m[4]);
        }
      }
      var el = {
        name: elName,
        local: elName.indexOf(':') >= 0 ? elName.split(':').pop() : elName,
        attrs: attrs,
        children: [],
        text: '',
        parent: stack.length ? stack[stack.length - 1] : null
      };
      if (stack.length) stack[stack.length - 1].children.push(el);
      else if (!rootEl) rootEl = el;
      if (!selfClose) stack.push(el);
      i = j + 1;
    }
    if (!rootEl) throw new Error('The file has no root element');
    return rootEl;
  }

  /* ---------------- tree helpers ---------------- */

  function kids(el, name) {
    if (!el) return [];
    var want = name.indexOf(':') >= 0 ? name.split(':').pop() : name;
    return el.children.filter(function (c) { return c.local === want; });
  }
  function kid(el, name) { return kids(el, name)[0] || null; }
  function walk(el, path) {
    var parts = path.split('/').filter(Boolean);
    var cur = [el];
    for (var p = 0; p < parts.length; p++) {
      var next = [];
      for (var c = 0; c < cur.length; c++) next = next.concat(kids(cur[c], parts[p]));
      cur = next;
      if (!cur.length) return [];
    }
    return cur;
  }
  function first(el, path) { return walk(el, path)[0] || null; }
  function text(el) { return el ? String(el.text).replace(/\s+/g, ' ').trim() : ''; }
  function val(el, path) { return text(first(el, path)); }
  function num(el) {
    var t = text(el);
    if (!t) return null;
    var v = Number(t);
    return isFinite(v) ? v : null;
  }
  function numAt(el, path) { return num(first(el, path)); }
  function sumNums(list) { return list.reduce(function (a, b) { return a + (b || 0); }, 0); }
  function round(v, p) { var f = Math.pow(10, p); return Math.round(v * f) / f; }
  function decPlaces(t) {
    var s = String(t);
    var i = s.indexOf('.');
    return i < 0 ? 0 : s.length - i - 1;
  }

  /* ---------------- engine ---------------- */

    var EN_PARAM_MSG = {
    'اسم الصنف مطلوب': 'The item name is required',
    'الكمية مطلوبة': 'The quantity is required',
    'رقم البند مطلوب': 'The line number is required',
    'سعر الوحدة مطلوب': 'The unit price is required',
    'صافي البند مطلوب': 'The line net amount is required',
    'فترة بلا تاريخ بداية ولا نهاية': 'A period with neither a start date nor an end date',
    'وحدة القياس مطلوبة كسمة unitCode': 'The unit of measure is required as the unitCode attribute'
  };
  var EN_LABELS = {
    iso4217: 'the ISO 4217 currency code list',
    iso3166: 'the ISO 3166-1 country code list',
    vatCategory: 'the UNCL5305 tax category list',
    eas: 'the EAS list'
  };
function validate(xmlText, pack) {
    var findings = [];
    var ruleIndex = {};
    (pack.rules || []).forEach(function (r) { ruleIndex[r.id] = r; });
    var srcIndex = {};
    (pack.sources || []).forEach(function (s) { srcIndex[s.id] = s; });

    var root;
    try { root = parseXml(xmlText); }
    catch (e) {
      findings.push({
        ruleId: 'XML-01', severity: 'error', title_ar: 'The file is not valid XML',
        message_ar: e.message, path: '$', source_url: null
      });
      return summary(findings, null);
    }

    var isCreditNote = root.local === 'CreditNote';

    function add(id, path, extra) {
      var r = ruleIndex[id] || { id: id, flag: 'fatal', ar: id };
      var src = r.source ? srcIndex[r.source] : null;
      var f = {
        ruleId: id,
        severity: (extra && extra.severity) || (r.flag === 'warning' ? 'warning' : 'error'),
        title_ar: (window.MADQ_FIXED_LANG === 'en' ? (r.text_en || r.ar) : r.ar) || id,
        message_ar: iso(EN_PARAM_MSG[(extra && extra.msg_ar)] || (extra && extra.msg_ar) || ''),
        path: path || '',
        official_flag: r.flag || 'fatal'
      };
      if (extra && extra.expected !== undefined) f.expected = extra.expected;
      if (extra && extra.actual !== undefined) f.actual = extra.actual;
      if (src) { f.source_url = src.url; f.source_title = src.title; }
      findings.push(f);
    }

    function near(a, b) {
      if (a === null || b === null) return null;
      var d = Math.abs(round(a, 2) - round(b, 2));
      return d <= 0.01 ? 0 : 1;
    }

    function money(id, path, actual, expected, label) {
      if (actual === null || expected === null) return;
      var r = near(actual, expected);
      if (r === 0) return;
      add(id, path, {
        msg_ar: (label || '') + ': the value in the file ' + fmt(actual) + ' and the expected value is ' + fmt(expected),
        expected: round(expected, 2), actual: actual
      });
    }

    var ctx = {
      root: root, add: add, near: near, money: money, isCreditNote: isCreditNote,
      pack: pack, tol: 0.01
    };

    (pack.rules || []).forEach(function (rule) {
      var fn = CHECKS[rule.check && rule.check.fn];
      if (!fn) return;
      try { fn(ctx, rule.check.params || {}, rule.id); }
      catch (e) {
        add(rule.id, '$', { severity: 'warning', msg_ar: 'The check could not run:  ' + e.message });
      }
    });

    return summary(findings, root);
  }

  function fmt(v) { return v === null || v === undefined ? '—' : String(round(Number(v), 2)); }

  function iso(s) {
    return String(s).replace(/([A-Za-z0-9][A-Za-z0-9._:+\/\[\]-]*)/g, function (m) {
      var trail = '';
      while (/[.:]$/.test(m)) { trail = m.slice(-1) + trail; m = m.slice(0, -1); }
      return '\u2066' + m + '\u2069' + trail;
    });
  }

  function summary(findings, root) {
    var errors = findings.filter(function (f) { return f.severity === 'error'; }).length;
    var warnings = findings.filter(function (f) { return f.severity === 'warning'; }).length;
    return {
      ok: errors === 0,
      counts: { errors: errors, warnings: warnings },
      findings: findings,
      meta: root ? {
        rootElement: root.name,
        invoiceNumber: val(root, 'cbc:ID'),
        currency: val(root, 'cbc:DocumentCurrencyCode'),
        issueDate: val(root, 'cbc:IssueDate'),
        lines: walk(root, 'cac:InvoiceLine').length + walk(root, 'cac:CreditNoteLine').length
      } : null
    };
  }

  /* ---------------- checks ---------------- */

  var CHECKS = {};

  CHECKS.present = function (ctx, p, id) {
    (p.paths || []).forEach(function (path) {
      var el = first(ctx.root, path);
      if (!el || (!text(el) && el.children.length === 0)) {
        ctx.add(id, path, { msg_ar: p.messages && p.messages[path] ? p.messages[path] : 'The element is required and is missing or empty.' });
      }
    });
  };

  CHECKS.minCount = function (ctx, p, id) {
    var els = walk(ctx.root, p.path);
    if (els.length < (p.min || 1)) {
      ctx.add(id, p.path, { msg_ar: 'required count ' + (p.min || 1) + ' and found ' + els.length });
    }
  };

  CHECKS.notNegative = function (ctx, p, id) {
    (p.paths || []).forEach(function (path) {
      var els = walk(ctx.root, path);
      els.forEach(function (el) {
        var v = num(el);
        if (v !== null && v < 0) ctx.add(id, path, { msg_ar: 'Negative value:  ' + fmt(v), actual: v });
      });
    });
  };

  CHECKS.dateOrder = function (ctx, p, id) {
    var a = val(ctx.root, p.first), b = val(ctx.root, p.second);
    if (a && b && b < a) {
      ctx.add(id, p.second, { msg_ar: 'Date ' + b + ' is earlier than ' + a });
    }
  };

  CHECKS.lineDateOrder = function (ctx, p, id) {
    lineElements(ctx).forEach(function (line, i) {
      var a = val(line, p.first), b = val(line, p.second);
      if (a && b && b < a) {
        ctx.add(id, linePath(i) + '.' + p.second, { msg_ar: 'The end date ' + b + ' is earlier than the start date ' + a });
      }
    });
  };

  function lineElements(ctx) {
    var lines = walk(ctx.root, 'cac:InvoiceLine');
    return lines.length ? lines : walk(ctx.root, 'cac:CreditNoteLine');
  }
  function linePath(i) { return 'cac:InvoiceLine[' + i + ']'; }

  function linesOfCategory(ctx, cat) {
    return lineElements(ctx).filter(function (l) {
      return val(l, 'cac:Item/cac:ClassifiedTaxCategory/cbc:ID') === cat;
    });
  }
  function docAllowances(ctx, cat) {
    return walk(ctx.root, 'cac:AllowanceCharge').filter(function (ac) {
      return val(ac, 'cbc:ChargeIndicator') === 'false' &&
        (cat === null || val(ac, 'cac:TaxCategory/cbc:ID') === cat);
    });
  }
  function docCharges(ctx, cat) {
    return walk(ctx.root, 'cac:AllowanceCharge').filter(function (ac) {
      return val(ac, 'cbc:ChargeIndicator') === 'true' &&
        (cat === null || val(ac, 'cac:TaxCategory/cbc:ID') === cat);
    });
  }
  function lineNetOf(el) { return numAt(el, 'cbc:LineExtensionAmount'); }

  function taxableAmountFor(ctx, cat) {
    var sum = sumNums(linesOfCategory(ctx, cat).map(lineNetOf));
    sum -= sumNums(docAllowances(ctx, cat).map(function (a) { return numAt(a, 'cbc:Amount'); }));
    sum += sumNums(docCharges(ctx, cat).map(function (a) { return numAt(a, 'cbc:Amount'); }));
    return round(sum, 2);
  }

  CHECKS.calc = function (ctx, p, id) {
    var root = ctx.root;
    var lines = lineElements(ctx);
    var lmt = 'cac:LegalMonetaryTotal';

    if (p.name === 'co10') {
      var sum = sumNums(lines.map(lineNetOf));
      ctx.money(id, lmt + '/cbc:LineExtensionAmount', numAt(root, lmt + '/cbc:LineExtensionAmount'), sum, 'Sum of line net amounts');
    } else if (p.name === 'co11') {
      var al = sumNums(docAllowances(ctx, null).map(function (a) { return numAt(a, 'cbc:Amount'); }));
      var el = first(root, lmt + '/cbc:AllowanceTotalAmount');
      if (el) ctx.money(id, lmt + '/cbc:AllowanceTotalAmount', num(el), al, 'Sum of allowances');
    } else if (p.name === 'co12') {
      var ch = sumNums(docCharges(ctx, null).map(function (a) { return numAt(a, 'cbc:Amount'); }));
      var el2 = first(root, lmt + '/cbc:ChargeTotalAmount');
      if (el2) ctx.money(id, lmt + '/cbc:ChargeTotalAmount', num(el2), ch, 'Sum of charges');
    } else if (p.name === 'co13') {
      var linesSum = sumNums(lines.map(lineNetOf));
      var allow = numAt(root, lmt + '/cbc:AllowanceTotalAmount');
      var charge = numAt(root, lmt + '/cbc:ChargeTotalAmount');
      var allowReal = allow === null ? sumNums(docAllowances(ctx, null).map(function (a) { return numAt(a, 'cbc:Amount'); })) : allow;
      var chargeReal = charge === null ? sumNums(docCharges(ctx, null).map(function (a) { return numAt(a, 'cbc:Amount'); })) : charge;
      ctx.money(id, lmt + '/cbc:TaxExclusiveAmount', numAt(root, lmt + '/cbc:TaxExclusiveAmount'), linesSum - allowReal + chargeReal, 'Total without tax');
    } else if (p.name === 'co14') {
      var subs = walk(root, 'cac:TaxTotal/cac:TaxSubtotal');
      var taxSum = sumNums(subs.map(function (s) { return numAt(s, 'cbc:TaxAmount'); }));
      ctx.money(id, 'cac:TaxTotal/cbc:TaxAmount', numAt(root, 'cac:TaxTotal/cbc:TaxAmount'), taxSum, 'Tax total');
    } else if (p.name === 'co15') {
      var ex = numAt(root, lmt + '/cbc:TaxExclusiveAmount');
      var vat = numAt(root, 'cac:TaxTotal/cbc:TaxAmount');
      ctx.money(id, lmt + '/cbc:TaxInclusiveAmount', numAt(root, lmt + '/cbc:TaxInclusiveAmount'), (ex || 0) + (vat || 0), 'Total with tax');
    } else if (p.name === 'co16') {
      var inc = numAt(root, lmt + '/cbc:TaxInclusiveAmount');
      var prepaid = numAt(root, lmt + '/cbc:PrepaidAmount');
      var rounding = numAt(root, lmt + '/cbc:PayableRoundingAmount');
      ctx.money(id, lmt + '/cbc:PayableAmount', numAt(root, lmt + '/cbc:PayableAmount'),
        (inc || 0) - (prepaid || 0) + (rounding || 0), 'Amount due');
    } else if (p.name === 'co17') {
      walk(root, 'cac:TaxTotal/cac:TaxSubtotal').forEach(function (s, i) {
        var amount = numAt(s, 'cbc:TaxAmount');
        var taxable = numAt(s, 'cbc:TaxableAmount');
        var rate = numAt(s, 'cac:TaxCategory/cbc:Percent');
        if (amount === null || taxable === null || rate === null) return;
        ctx.money(id, 'cac:TaxTotal/cac:TaxSubtotal[' + i + ']/cbc:TaxAmount', amount, round(taxable * rate / 100, 2), 'Category tax');
      });
    }
  };

  CHECKS.decimals = function (ctx, p, id) {
    (p.paths || []).forEach(function (path) {
      walk(ctx.root, path).forEach(function (el) {
        var t = text(el);
        if (t && decPlaces(t) > (p.max || 2)) {
          ctx.add(id, path, { msg_ar: 'Decimal places ' + decPlaces(t) + ' allowed ' + (p.max || 2) + ': ' + t });
        }
      });
    });
  };

  CHECKS.codeList = function (ctx, p, id) {
    var list = (ctx.pack.codeLists || {})[p.list] || [];
    var label = EN_LABELS[p.list] || (ctx.pack.codeListLabels || {})[p.list] || p.list;
    var set = {};
    list.forEach(function (c) { set[c] = true; });
    (p.paths || []).forEach(function (path) {
      walk(ctx.root, path).forEach(function (el) {
        var v = text(el);
        if (!v) return;
        var test = p.upper ? v.toUpperCase() : v;
        if (!set[test]) {
          ctx.add(id, path, { msg_ar: 'Value not found in  ' + label + ': ' + v });
        }
      });
    });
  };

  CHECKS.vatCategory = function (ctx, p, id) {
    var cat = p.category;
    var subs = walk(ctx.root, 'cac:TaxTotal/cac:TaxSubtotal').filter(function (s) {
      return val(s, 'cac:TaxCategory/cbc:ID') === cat;
    });
    if (p.exactlyOne && subs.length !== 1) {
      ctx.add(id, 'cac:TaxTotal/cac:TaxSubtotal', { msg_ar: 'Exactly one tax category is required for the code ' + cat + ' and found ' + subs.length });
      return;
    }
    if (p.atLeastOne && subs.length < 1) {
      ctx.add(id, 'cac:TaxTotal/cac:TaxSubtotal', { msg_ar: 'No tax breakdown for the code ' + cat });
      return;
    }
    if (p.rateEquals !== undefined) {
      lineElements(ctx).forEach(function (l, i) {
        if (val(l, 'cac:Item/cac:ClassifiedTaxCategory/cbc:ID') !== cat) return;
        var r = numAt(l, 'cac:Item/cac:ClassifiedTaxCategory/cbc:Percent');
        if (r === null) { ctx.add(id, linePath(i), { msg_ar: 'A tax rate is required for the category ' + cat }); return; }
        if (r !== p.rateEquals) ctx.add(id, linePath(i) + '.Percent', { msg_ar: 'The rate must be ' + p.rateEquals + ' and the value is ' + r });
      });
      walk(ctx.root, 'cac:AllowanceCharge').forEach(function (ac) {
        if (val(ac, 'cac:TaxCategory/cbc:ID') !== cat) return;
        var r2 = numAt(ac, 'cac:TaxCategory/cbc:Percent');
        if (r2 !== null && r2 !== p.rateEquals) {
          ctx.add(id, 'cac:AllowanceCharge/cac:TaxCategory/cbc:Percent', { msg_ar: 'The rate must be ' + p.rateEquals + ' and the value is ' + r2 });
        }
      });
    }
    if (p.ratePositive) {
      lineElements(ctx).forEach(function (l, i) {
        if (val(l, 'cac:Item/cac:ClassifiedTaxCategory/cbc:ID') !== cat) return;
        var r = numAt(l, 'cac:Item/cac:ClassifiedTaxCategory/cbc:Percent');
        if (r === null || !(r > 0)) ctx.add(id, linePath(i) + '.Percent', { msg_ar: 'The rate must be greater than zero' });
      });
    }
    if (p.rateAbsent) {
      lineElements(ctx).forEach(function (l, i) {
        if (val(l, 'cac:Item/cac:ClassifiedTaxCategory/cbc:ID') !== cat) return;
        if (first(l, 'cac:Item/cac:ClassifiedTaxCategory/cbc:Percent')) {
          ctx.add(id, linePath(i) + '.Percent', { msg_ar: 'A tax rate must not be sent with the category ' + cat });
        }
      });
    }
    if (p.taxableAmount) {
      var expected = taxableAmountFor(ctx, cat);
      subs.forEach(function (s, i) {
        ctx.money(id, 'cac:TaxTotal/cac:TaxSubtotal[' + i + ']/cbc:TaxableAmount', numAt(s, 'cbc:TaxableAmount'), expected, 'Taxable base for the category ' + cat);
      });
    }
    if (p.taxAmountZero) {
      subs.forEach(function (s, i) {
        var v = numAt(s, 'cbc:TaxAmount');
        if (v !== null && v !== 0) ctx.add(id, 'cac:TaxTotal/cac:TaxSubtotal[' + i + ']/cbc:TaxAmount', { msg_ar: 'The tax amount must be zero, and the value is ' + fmt(v) });
      });
    }
    if (p.taxAmountByRate) {
      subs.forEach(function (s, i) {
        var amount = numAt(s, 'cbc:TaxAmount');
        var taxable = numAt(s, 'cbc:TaxableAmount');
        var rate = numAt(s, 'cac:TaxCategory/cbc:Percent');
        if (amount === null || taxable === null || rate === null) return;
        ctx.money(id, 'cac:TaxTotal/cac:TaxSubtotal[' + i + ']/cbc:TaxAmount', amount, round(taxable * rate / 100, 2), 'Category tax ' + cat);
      });
    }
    if (p.exemptionAbsent) {
      subs.forEach(function (s, i) {
        if (first(s, 'cac:TaxCategory/cbc:TaxExemptionReasonCode') || first(s, 'cac:TaxCategory/cbc:TaxExemptionReason')) {
          ctx.add(id, 'cac:TaxTotal/cac:TaxSubtotal[' + i + ']', { msg_ar: 'An exemption reason must not be sent with the category ' + cat });
        }
      });
    }
  };

  CHECKS.sellerIdAny = function (ctx, p, id) {
    var party = 'cac:AccountingSupplierParty/cac:Party';
    var a = first(ctx.root, party + '/cac:PartyIdentification/cbc:ID');
    var b = first(ctx.root, party + '/cac:PartyLegalEntity/cbc:CompanyID');
    var c = first(ctx.root, party + '/cac:PartyTaxScheme/cbc:CompanyID');
    if (!(a && text(a)) && !(b && text(b)) && !(c && text(c))) {
      ctx.add(id, party, { msg_ar: 'The seller has no identifier (party identifier, legal registration, or tax number).' });
    }
  };

  CHECKS.vatPrefix = function (ctx, p, id) {
    var paths = [];
    (p.parties || []).forEach(function (role) {
      if (role === 'seller') paths.push('cac:AccountingSupplierParty/cac:Party/cac:PartyTaxScheme');
      if (role === 'buyer') paths.push('cac:AccountingCustomerParty/cac:Party/cac:PartyTaxScheme');
      if (role === 'taxRep') paths.push('cac:TaxRepresentativeParty/cac:PartyTaxScheme');
    });
    paths.forEach(function (base) {
      walk(ctx.root, base).forEach(function (pts, i) {
        if (val(pts, 'cac:TaxScheme/cbc:ID') !== 'VAT') return;
        var v = val(pts, 'cbc:CompanyID');
        if (!v) return;
        var m = v.match(/^([A-Z]{2})/);
        if (!m) {
          ctx.add(id, base + '[' + i + ']/cbc:CompanyID', { msg_ar: 'Tax number without a country prefix:  ' + v });
          return;
        }
        var ok = (ctx.pack.codeLists.iso3166 || []).indexOf(m[1]) >= 0 || m[1] === 'EL';
        if (!ok) ctx.add(id, base + '[' + i + ']/cbc:CompanyID', { msg_ar: 'Unknown country prefix:  ' + m[1] });
      });
    });
  };

  CHECKS.profile = function (ctx, p, id) {
    var v = val(ctx.root, 'cbc:ProfileID');
    if (!v) { ctx.add(id, 'cbc:ProfileID', { msg_ar: 'cbc:ProfileID is required.' }); return; }
    var ok = (ctx.pack.profiles || []).some(function (pr) { return v.indexOf(pr) === 0; });
    if (!ok) ctx.add(id, 'cbc:ProfileID', { msg_ar: 'Unrecognised process identifier:  ' + v });
  };

  CHECKS.specificationId = function (ctx, p, id) {
    var v = val(ctx.root, 'cbc:CustomizationID');
    if (!v) { ctx.add(id, 'cbc:CustomizationID', { msg_ar: 'The specification identifier is required.' }); return; }
    if (v.indexOf(p.prefix) !== 0) {
      ctx.add(id, 'cbc:CustomizationID', { msg_ar: 'The identifier must start with  ' + p.prefix + ' and the value is ' + v });
    }
  };

  CHECKS.buyerReference = function (ctx, p, id) {
    var a = val(ctx.root, 'cbc:BuyerReference');
    var b = val(ctx.root, 'cac:OrderReference/cbc:ID');
    if (!a && !b) {
      ctx.add(id, 'cbc:BuyerReference', { msg_ar: 'There is neither a buyer reference nor a purchase order reference.' });
    }
  };

  CHECKS.emptyElements = function (ctx, p, id) {
    var bad = [];
    (function rec(el, path) {
      if (el.children.length === 0 && !text(el) && !Object.keys(el.attrs).length) bad.push(path);
      el.children.forEach(function (c) { rec(c, path + '/' + c.name); });
    })(ctx.root, ctx.root.name);
    if (bad.length) {
      ctx.add(id, bad[0], { msg_ar: 'Empty elements:  ' + bad.slice(0, 5).join(', ') });
    }
  };

  CHECKS.currencyAttrs = function (ctx, p, id) {
    var cur = val(ctx.root, 'cbc:DocumentCurrencyCode');
    if (!cur) return;
    var bad = [];
    (function rec(el, path) {
      var c = el.attrs.currencyID;
      if (c && c !== cur) {
        var isTaxAccounting = /TaxTotal/.test(path) && c === val(ctx.root, 'cbc:TaxCurrencyCode');
        if (!isTaxAccounting) bad.push(path + '=' + c);
      }
      el.children.forEach(function (ch) { rec(ch, path + '/' + ch.name); });
    })(ctx.root, ctx.root.name);
    if (bad.length) {
      ctx.add(id, bad[0], { msg_ar: 'Currencies that differ from the invoice currency ' + cur + ': ' + bad.slice(0, 4).join(', ') });
    }
  };

  CHECKS.taxTotalStructure = function (ctx, p, id) {
    var totals = walk(ctx.root, 'cac:TaxTotal');
    var withSubs = totals.filter(function (t) { return walk(t, 'cac:TaxSubtotal').length > 0; });
    if (p.withSubtotals !== undefined && withSubs.length !== p.withSubtotals) {
      ctx.add(id, 'cac:TaxTotal', { msg_ar: 'The number of TaxTotal elements carrying a breakdown must be  ' + p.withSubtotals + ' and found ' + withSubs.length });
    }
    if (p.withoutSubtotalsWhenTaxCurrency) {
      var hasTaxCur = !!val(ctx.root, 'cbc:TaxCurrencyCode');
      var without = totals.filter(function (t) { return walk(t, 'cac:TaxSubtotal').length === 0; });
      if (hasTaxCur && without.length !== 1) {
        ctx.add(id, 'cac:TaxTotal', { msg_ar: 'with a tax currency there must be exactly one TaxTotal without a breakdown, and the number found is ' + without.length });
      }
    }
  };

  CHECKS.vatCurrencyDiffers = function (ctx, p, id) {
    var a = val(ctx.root, 'cbc:DocumentCurrencyCode');
    var b = val(ctx.root, 'cbc:TaxCurrencyCode');
    if (a && b && a === b) ctx.add(id, 'cbc:TaxCurrencyCode', { msg_ar: 'The tax currency equals the invoice currency:  ' + a });
  };

  CHECKS.endpoint = function (ctx, p, id) {
    var path = p.party === 'seller'
      ? 'cac:AccountingSupplierParty/cac:Party/cbc:EndpointID'
      : 'cac:AccountingCustomerParty/cac:Party/cbc:EndpointID';
    var el = first(ctx.root, path);
    if (!el || !text(el)) ctx.add(id, path, { msg_ar: 'The electronic address of the party is required.' });
  };

  CHECKS.endpointScheme = function (ctx, p, id) {
    var path = p.party === 'seller'
      ? 'cac:AccountingSupplierParty/cac:Party/cbc:EndpointID'
      : 'cac:AccountingCustomerParty/cac:Party/cbc:EndpointID';
    var el = first(ctx.root, path);
    if (!el) return;
    var sc = el.attrs.schemeID;
    if (!sc) { ctx.add(id, path, { msg_ar: 'schemeID is required with the electronic address.' }); return; }
    var list = (ctx.pack.codeLists || {}).eas || [];
    if (list.length && list.indexOf(sc) < 0) {
      ctx.add(id, path, { msg_ar: 'schemeID is not in the EAS list:  ' + sc });
    }
  };

  CHECKS.chargeIndicator = function (ctx, p, id) {
    walk(ctx.root, 'cac:AllowanceCharge').forEach(function (ac, i) {
      var v = val(ac, 'cbc:ChargeIndicator');
      if (v !== 'true' && v !== 'false') {
        ctx.add(id, 'cac:AllowanceCharge[' + i + ']/cbc:ChargeIndicator', { msg_ar: 'The value must be true or false:  ' + (v || 'empty') });
      }
    });
  };

  CHECKS.priceChargeFalse = function (ctx, p, id) {
    lineElements(ctx).forEach(function (l, i) {
      var ac = first(l, 'cac:Price/cac:AllowanceCharge');
      if (!ac) return;
      var v = val(ac, 'cbc:ChargeIndicator');
      if (v !== 'false') {
        ctx.add(id, linePath(i) + '/cac:Price/cac:AllowanceCharge/cbc:ChargeIndicator', { msg_ar: 'The price discount must be false, and the value is ' + (v || 'empty') });
      }
    });
  };

  CHECKS.allowancePair = function (ctx, p, id) {
    walk(ctx.root, 'cac:AllowanceCharge').forEach(function (ac, i) {
      var pct = first(ac, 'cbc:MultiplierFactorNumeric');
      var base = first(ac, 'cbc:BaseAmount');
      if (p.needBase && pct && !base) {
        ctx.add(id, 'cac:AllowanceCharge[' + i + ']/cbc:BaseAmount', { msg_ar: 'A percentage is present with no base amount.' });
      }
      if (p.needPct && base && !pct) {
        ctx.add(id, 'cac:AllowanceCharge[' + i + ']/cbc:MultiplierFactorNumeric', { msg_ar: 'A base amount is present with no percentage.' });
      }
    });
  };

  CHECKS.allowanceAmountFromPct = function (ctx, p, id) {
    walk(ctx.root, 'cac:AllowanceCharge').forEach(function (ac, i) {
      var pct = numAt(ac, 'cbc:MultiplierFactorNumeric');
      var base = numAt(ac, 'cbc:BaseAmount');
      var amount = numAt(ac, 'cbc:Amount');
      if (pct === null || base === null || amount === null) return;
      ctx.money(id, 'cac:AllowanceCharge[' + i + ']/cbc:Amount', amount, round(base * pct / 100, 2), 'Allowance or charge amount');
    });
  };

  CHECKS.lineMath = function (ctx, p, id) {
    lineElements(ctx).forEach(function (l, i) {
      var qty = numAt(l, 'cbc:InvoicedQuantity');
      var price = numAt(l, 'cac:Price/cbc:PriceAmount');
      var base = numAt(l, 'cac:Price/cbc:BaseQuantity');
      var net = numAt(l, 'cbc:LineExtensionAmount');
      if (qty === null || price === null || net === null) return;
      var per = base === null || base === 0 ? price : price / base;
      var allow = sumNums(walk(l, 'cac:AllowanceCharge').filter(function (ac) {
        return val(ac, 'cbc:ChargeIndicator') === 'false';
      }).map(function (ac) { return numAt(ac, 'cbc:Amount'); }));
      var charge = sumNums(walk(l, 'cac:AllowanceCharge').filter(function (ac) {
        return val(ac, 'cbc:ChargeIndicator') === 'true';
      }).map(function (ac) { return numAt(ac, 'cbc:Amount'); }));
      ctx.money(id, linePath(i) + '/cbc:LineExtensionAmount', net, round(qty * per + charge - allow, 2), 'Line net amount');
    });
  };

  CHECKS.baseQtyPositive = function (ctx, p, id) {
    lineElements(ctx).forEach(function (l, i) {
      var b = numAt(l, 'cac:Price/cbc:BaseQuantity');
      if (b !== null && !(b > 0)) {
        ctx.add(id, linePath(i) + '/cac:Price/cbc:BaseQuantity', { msg_ar: 'The base quantity must be greater than zero:  ' + b });
      }
    });
  };

  CHECKS.unitCodeMatch = function (ctx, p, id) {
    lineElements(ctx).forEach(function (l, i) {
      var q = first(l, 'cbc:InvoicedQuantity');
      var b = first(l, 'cac:Price/cbc:BaseQuantity');
      if (!q || !b) return;
      var uq = q.attrs.unitCode, ub = b.attrs.unitCode;
      if (ub && uq && uq !== ub) {
        ctx.add(id, linePath(i) + '/cac:Price/cbc:BaseQuantity', { msg_ar: 'Base quantity unit ' + ub + ' differs from the quantity unit ' + uq });
      }
    });
  };

  CHECKS.netPriceFromGross = function (ctx, p, id) {
    lineElements(ctx).forEach(function (l, i) {
      var ac = first(l, 'cac:Price/cac:AllowanceCharge');
      if (!ac) return;
      var disc = numAt(ac, 'cbc:Amount');
      var net = numAt(l, 'cac:Price/cbc:PriceAmount');
      if (disc === null || net === null) return;
      if (net < 0) ctx.add(id, linePath(i) + '/cac:Price/cbc:PriceAmount', { msg_ar: 'The unit price is negative.' });
    });
  };

  CHECKS.allowanceReason = function (ctx, p, id) {
    var list = [];
    if (p.scope === 'line') {
      lineElements(ctx).forEach(function (l, li) {
        walk(l, 'cac:AllowanceCharge').forEach(function (ac, ai) { list.push([ac, linePath(li) + '/cac:AllowanceCharge[' + ai + ']']); });
      });
    } else {
      walk(ctx.root, 'cac:AllowanceCharge').forEach(function (ac, ai) {
        if (p.indicator && val(ac, 'cbc:ChargeIndicator') !== p.indicator) return;
        list.push([ac, 'cac:AllowanceCharge[' + ai + ']']);
      });
    }
    list.forEach(function (pair) {
      var ac = pair[0], path = pair[1];
      var code = text(first(ac, 'cbc:AllowanceChargeReasonCode'));
      var reason = text(first(ac, 'cbc:AllowanceChargeReason'));
      if (!code && !reason) ctx.add(id, path, { msg_ar: 'There is neither a reason nor a reason code.' });
    });
  };

  CHECKS.vatBreakdownRequired = function (ctx, p, id) {
    var subs = walk(ctx.root, 'cac:TaxTotal/cac:TaxSubtotal');
    if (subs.length < 1) ctx.add(id, 'cac:TaxTotal/cac:TaxSubtotal', { msg_ar: 'The invoice has no tax breakdown at all.' });
  };

  CHECKS.paymentMeansCode = function (ctx, p, id) {
    walk(ctx.root, 'cac:PaymentMeans').forEach(function (pm, i) {
      var code = val(pm, 'cbc:PaymentMeansCode');
      if (!code) ctx.add(id, 'cac:PaymentMeans[' + i + ']/cbc:PaymentMeansCode', { msg_ar: 'The payment means code is required.' });
    });
  };

  CHECKS.cardPanMasked = function (ctx, p, id) {
    var pan = val(ctx.root, 'cac:PaymentMeans/cac:CardAccount/cbc:PrimaryAccountNumberID');
    if (pan && pan.replace(/\D/g, '').length > 10) {
      ctx.add(id, 'cac:PaymentMeans/cac:CardAccount/cbc:PrimaryAccountNumberID', { msg_ar: 'A full card number inside the invoice:  ' + pan });
    }
  };


  CHECKS.perLine = function (ctx, p, id) {
    lineElements(ctx).forEach(function (l, i) {
      (p.paths || []).forEach(function (path) {
        if (!text(first(l, path))) {
          ctx.add(id, linePath(i) + '/' + path, { msg_ar: p.msg_ar || 'An element required in every line:  ' + path });
        }
      });
      (p.attrs || []).forEach(function (a) {
        var el = first(l, a.path);
        if (el && !el.attrs[a.name]) {
          ctx.add(id, linePath(i) + '/' + a.path + '/@' + a.name, { msg_ar: p.msg_ar || 'The attribute ' + a.name + ' is required' });
        }
      });
    });
  };

  CHECKS.perItem = function (ctx, p, id) {
    var items = walk(ctx.root, p.list);
    var f = p.filter || null;
    items.forEach(function (el, i) {
      if (f) {
        var v = val(el, f.path);
        if (f.value !== undefined && v !== f.value) return;
        if (f.notValue !== undefined && v === f.notValue) return;
      }
      var path = p.list + '[' + i + ']';
      (p.paths || []).forEach(function (sub) {
        if (!text(first(el, sub))) {
          ctx.add(id, path + '/' + sub, { msg_ar: p.msg_ar || 'Required element:  ' + sub });
        }
      });
    });
  };

  CHECKS.conditional = function (ctx, p, id) {
    var cond = first(ctx.root, p.ifPath);
    if (!cond || !text(cond)) return;
    (p.thenPaths || []).forEach(function (path) {
      if (!text(first(ctx.root, path))) {
        ctx.add(id, path, { msg_ar: p.msg_ar || 'required when present ' + p.ifPath });
      }
    });
  };

  CHECKS.payeeAccount = function (ctx, p, id) {
    var means = walk(ctx.root, 'cac:PaymentMeans');
    means.forEach(function (pm, i) {
      var code = val(pm, 'cbc:PaymentMeansCode');
      var need = (p.whenCodes || []).indexOf(code) >= 0 || (p.whenAccountExists && first(pm, 'cac:PayeeFinancialAccount'));
      if (!need) return;
      if (!text(first(pm, 'cac:PayeeFinancialAccount/cbc:ID'))) {
        ctx.add(id, 'cac:PaymentMeans[' + i + ']/cac:PayeeFinancialAccount/cbc:ID', { msg_ar: p.msg_ar || 'The payment account number is required.' });
      }
    });
  };

  CHECKS.mandate = function (ctx, p, id) {
    walk(ctx.root, 'cac:PaymentMeans').forEach(function (pm, i) {
      var code = val(pm, 'cbc:PaymentMeansCode');
      if ((p.whenCodes || []).indexOf(code) < 0) return;
      if (!text(first(pm, 'cac:PaymentMeansCode')) || !text(first(pm, 'cac:PaymentMandate/cbc:ID'))) {
        ctx.add(id, 'cac:PaymentMeans[' + i + ']/cac:PaymentMandate/cbc:ID', { msg_ar: 'A mandate reference is required for direct debit.' });
      }
    });
  };


  CHECKS.attrCodeList = function (ctx, p, id) {
    var list = (ctx.pack.codeLists || {})[p.list] || [];
    var label = EN_LABELS[p.list] || (ctx.pack.codeListLabels || {})[p.list] || p.list;
    var set = {};
    list.forEach(function (c) { set[c] = true; });
    (function rec(el, path) {
      var v = el.attrs[p.attr];
      if (v && !set[v]) ctx.add(id, path + '/@' + p.attr, { msg_ar: 'Value not found in  ' + label + ': ' + v });
      el.children.forEach(function (c) { rec(c, path + '/' + c.name); });
    })(ctx.root, ctx.root.name);
  };

  CHECKS.attrRequired = function (ctx, p, id) {
    walk(ctx.root, p.list).forEach(function (el, i) {
      var target = p.element ? first(el, p.element) : el;
      if (!target) return;
      if (!target.attrs[p.attr]) {
        ctx.add(id, p.list + '[' + i + ']/' + (p.element || '') + '/@' + p.attr, { msg_ar: 'The attribute ' + p.attr + ' is required.' });
      }
    });
  };

  CHECKS.taxCurrencyAmount = function (ctx, p, id) {
    var tc = val(ctx.root, 'cbc:TaxCurrencyCode');
    if (!tc) return;
    var found = walk(ctx.root, 'cac:TaxTotal/cbc:TaxAmount').some(function (el) {
      return el.attrs.currencyID === tc;
    });
    if (!found) ctx.add(id, 'cac:TaxTotal/cbc:TaxAmount', { msg_ar: 'There is no tax amount in the accounting currency ' + tc });
  };

  CHECKS.anyOf = function (ctx, p, id) {
    var cond = first(ctx.root, p.ifPath);
    if (!cond) return;
    var ok = (p.of || []).some(function (path) { return !!text(first(ctx.root, path)); });
    if (!ok) ctx.add(id, p.ifPath, { msg_ar: p.msg_ar || 'At least one of the period fields must be present.' });
  };

  var api = { validate: validate, parseXml: parseXml, version: '1.0.0' };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PeppolValidator = api;
})(typeof window !== 'undefined' ? window : globalThis);
