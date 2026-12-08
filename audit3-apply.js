/* يربط حزمة الفحوص الثلاثة بتطبيق مدقّق: يضيف المبلغ في كل نتيجة،
   يميّز فرق التقريب، ويضيف التكرار وبيانات المورّد والبنك. */
(function () {
  'use strict';
  if (!window.AUD3 || typeof window.runChecks !== 'function') return;
  var A = window.AUD3;
  var KEY = 'invoiceCheck.audit3.v1';
  var RULE_DATE = '2026-12-08';

  function T(ar, en, v) {
    var s = (window.LANG === 'en') ? en : ar;
    if (v) Object.keys(v).forEach(function (k) { s = s.split('{' + k + '}').join(v[k]); });
    return s;
  }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || '{}');
      return { invoices: Array.isArray(d.invoices) ? d.invoices : [], vendors: d.vendors || {} };
    } catch (e) { return { invoices: [], vendors: {} }; }
  }
  function save(d) {
    try { localStorage.setItem(KEY, JSON.stringify({ invoices: d.invoices.slice(-800), vendors: d.vendors })); } catch (e) {}
  }
  function cur() {
    var inv = (window.S && S.invoices && S.invoices[S.cur]) || null;
    var curCode = (inv && inv.hdr && (inv.hdr.currency || inv.hdr.cur)) || '';
    return curCode || 'EGP';
  }
  function ruleTail(id, lang) {
    var r = A.ruleInfo(id, lang);
    return ' · ' + T('قاعدة ', 'Rule ') + id + ' — ' + r.date + ' — ' + T('المصدر: ', 'Source: ') + r.src;
  }

  function amountOfFinding(inv, f) {
    if (f.scope === 'line' && f.row) {
      var ln = (inv.lines || []).filter(function (l) { return l.rowNo === f.row; })[0];
      if (ln) {
        var v = A.num(ln.lt);
        if (v === null) { var q = A.num(ln.qty), p = A.num(ln.price); if (q !== null && p !== null) v = q * p; }
        if (v !== null) return Math.abs(v);
      }
    }
    var g = A.amountOf(inv);
    return g === null ? null : Math.abs(g);
  }

  function apply(inv) {
    if (!inv || !inv.checked || !Array.isArray(inv.findings)) return;
    var c = cur(), lang = window.LANG === 'en' ? 'en' : 'ar';
    var tol = 0.05;

    /* 1) فرق التقريب: لو التطبيق قال «إجمالي السطر غلط» والفرق صغير، يبقى تنبيه مش خطأ */
    inv.findings.forEach(function (f) {
      if (f.scope === 'line' && f.row && /إجمالي السطر غلط|Line total/.test(String(f.type))) {
        var ln = (inv.lines || []).filter(function (l) { return l.rowNo === f.row; })[0];
        if (!ln) return;
        var q = A.num(ln.qty), p = A.num(ln.price), lt = A.num(ln.lt), d = A.num(ln.disc) || 0;
        if (q === null || p === null || lt === null) return;
        var diff = Math.round((lt - (q * p - d)) * 100) / 100;
        if (Math.abs(diff) > 0 && Math.abs(diff) <= tol) {
          f.sev = 'warn';
          f.why = String(f.why || '') + ' ' + T('الفرق {x} بس، وده فرق تقريب مش خطأ حسابي.', 'The difference is only {x}, which is rounding, not an arithmetic error.', { x: A.money(Math.abs(diff), c) });
        }
      }
    });

    /* 2) المبلغ في كل نتيجة */
    inv.findings.forEach(function (f) {
      if (f.amount === undefined || f.amount === null) {
        var a = amountOfFinding(inv, f);
        if (a !== null) { f.amount = a; f.currency = c; }
      }
    });

    /* 3) التكرار وبيانات المورّد */
    var db = load();
    var pool = (S.invoices || []).filter(function (x) { return x && x !== inv; });
    var seen = db.invoices.filter(function (r) { return !(r.fileName === inv.fileName && r.sheetName === inv.sheetName); })
      .map(function (r) {
        return { id: r.id || (r.fileName + '::' + r.sheetName), fileName: r.fileName, sheetName: r.sheetName,
                 hdr: { invoiceNo: r.no, customer: r.vendor, date: r.date, statedGross: r.amount }, lines: r.lines || [] };
      });
    var dups = A.checkDuplicates(inv, pool.concat(seen), T, c);
    dups.forEach(function (f) { f.scope = 'header'; f.why = String(f.why) + ruleTail(f.rule, lang); });

    var vendors = db.vendors || {};
    var vf = A.checkVendor(inv, vendors, T, c, (inv.profile && inv.profile.code) || 'EG');
    vf.forEach(function (f) { f.scope = 'header'; f.why = String(f.why) + ruleTail(f.rule, lang); });

    var added = dups.concat(vf);
    if (added.length) {
      inv.findings = inv.findings.concat(added);
      inv.findings.sort(function (a, b) {
        var rank = { bad: 0, warn: 1, note: 2 };
        if (a.scope !== b.scope) return a.scope === 'header' ? -1 : 1;
        if ((a.sev || '') !== (b.sev || '')) return (rank[a.sev] || 0) - (rank[b.sev] || 0);
        return (a.row || 0) - (b.row || 0);
      });
    }

    /* 4) تسجيل الفاتورة والمورّد بعد الفحص */
    var amt = A.amountOf(inv);
    db.invoices.push({
      id: inv.id, fileName: inv.fileName, sheetName: inv.sheetName,
      no: A.invNo(inv), vendor: A.vendorOf(inv), date: String((inv.hdr && inv.hdr.date) || ''),
      amount: amt, ts: Date.now(),
      lines: (inv.lines || []).map(function (l) { return { code: l.code, desc: l.desc, qty: l.qty, price: l.price }; })
    });
    var tax = String((inv.hdr && inv.hdr.taxNo) || '').replace(/[^\d]/g, '');
    var vn = A.vendorOf(inv);
    var iban = A.ibanClean((inv.hdr && (inv.hdr.iban || inv.hdr.bank)) || '');
    var key = tax || A.norm(vn);
    if (key) {
      var rec = db.vendors[key] || { name: vn, iban: '', tax: tax, first: Date.now(), seen: 0 };
      rec.seen = (rec.seen || 0) + 1;
      rec.last = Date.now();
      if (!rec.name) rec.name = vn;
      if (iban) rec.iban = iban;
      if (tax) rec.tax = tax;
      db.vendors[key] = rec;
    }
    save(db);
  }

  var orig = window.runChecks;
  window.runChecks = function (inv) {
    var res = orig.apply(this, arguments);
    try { apply(inv); } catch (e) { if (window.console) console.warn('audit3', e); }
    return res;
  };
})();
