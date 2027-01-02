/* ==========================================================================
   مدقق · طبقة القيمة
   1) أموال على كل ملاحظة + سطر واحد في أول التقرير بالمبلغ التي على المحك
   2) ملف مصحّح جاهز لإعادة الرفع (xlsx)
   3) بدائل للمقارنة بالأرقام
   4) توقع من تاريخ المبيعات مع الموسمية
   5) تقرير تنفيذي شهري (PDF) يُقرأ في دقيقة
   6) سجل مراجعة واعتماد
   7) تحليل بالكلام على أرقام الملف
   8) محرك تحسين صغير (توزيع مخزون، مزيج شراء، ورديات)

   كل الحسابات داخل المتصفح. لا توجد بيانات تُخرج من الجهاز.
   ========================================================================== */
(function () {
  'use strict';

  var MV = window.madqValue = window.madqValue || {};

  /* ---------- أدوات ---------- */
  function T(a, e, v) { try { return (typeof window.T === 'function') ? window.T(a, e, v) : a; } catch (e2) { return a; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function nz(v) {
    if (typeof toNum === 'function') { var x = toNum(v); return (x == null || !isFinite(x)) ? 0 : x; }
    var y = parseFloat(String(v == null ? '' : v).replace(/,/g, ''));
    return isFinite(y) ? y : 0;
  }
  function isNum(v) {
    if (typeof toNum === 'function') { var x = toNum(v); return x != null && isFinite(x); }
    var y = parseFloat(String(v == null ? '' : v).replace(/,/g, ''));
    return isFinite(y);
  }
  function r2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function ST() { try { return (typeof S !== 'undefined') ? S : (window.S || null); } catch (e) { return window.S || null; } }
  function curInv() { return (typeof CUR === 'function') ? CUR() : null; }
  function dpI(inv) { return (typeof dpOf === 'function') ? dpOf(inv) : 2; }
  function curI(inv) { return (typeof curOf === 'function') ? curOf(inv) : ''; }
  function fm(n, inv) { var dp = dpI(inv); return (typeof money === 'function') ? money(n, dp) : (n == null ? '·' : Number(n).toFixed(dp)); }
  function fm0(n) { return (n == null || !isFinite(n)) ? '·' : Math.round(n).toLocaleString('en-US'); }
  function fmc(n, inv) { var c = curI(inv); return fm(n, inv) + (c ? ' ' + c : ''); }
  function pct(n, d) { return (n == null || !isFinite(n)) ? '·' : (Math.round(n * 10) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 }) + '%'; }
  function lnOf(inv, row) { if (!inv || !inv.lines) return null; for (var i = 0; i < inv.lines.length; i++) { if (inv.lines[i].rowNo === row) return inv.lines[i]; } return null; }
  /* القيمة المفوترة على السطر (مثل ما هي في الملف) */
  function netOf(l) {
    if (!l) return 0;
    if (isNum(l.lt)) return nz(l.lt);
    if (isNum(l.qty) && isNum(l.price)) return r2(nz(l.qty) * nz(l.price) - nz(l.disc));
    return 0;
  }
  /* القيمة الصح محسوبة من الكمية × السعر − الخصم */
  function calcOf(l) {
    if (!l || !isNum(l.qty) || !isNum(l.price)) return null;
    return r2(nz(l.qty) * nz(l.price) - nz(l.disc));
  }
  function cleanTxt(s) { return (typeof cleanText === 'function') ? cleanText(s) : String(s == null ? '' : s).replace(/[\u200b-\u200f\u00a0\u202a-\u202e]/g, '').trim(); }
  function grossOf(inv) {
    var s = inv.sums || {};
    var vat = (s.expVat != null) ? s.expVat : s.vat;
    return r2(nz(s.net) + nz(vat));
  }
  function effRate(inv) {
    var s = (inv && inv.sums) || {};
    if (s.rate) return s.rate;
    var net = nz(s.net), vat = nz(s.vat);
    if (net > 0 && vat > 0) return Math.round(vat / net * 10000) / 100;
    return 0;
  }
  function expVatOfLine(inv, l) {
    var rate = effRate(inv);
    if (!rate) return null;
    var base = calcOf(l);
    if (base == null) base = netOf(l);
    return r2(base * rate / 100);
  }

  /* ---------- 1) أموال على كل ملاحظة ---------- */
  var RULES = [
    { re: /رقم الفاتورة ناقص|Invoice number missing/, g: 'invoice' },
    { re: /تاريخ الفاتورة ناقص|Invoice date missing/, g: 'invoice' },
    { re: /اسم العميل ناقص|Customer name missing/, g: 'invoice' },
    { re: /الرقم الضريبي ناقص|Tax number missing/, g: 'vat' },
    { re: /الرقم الضريبي فيه حروف|Tax number contains letters/, g: 'vat' },
    { re: /الرقم الضريبي غلط|Wrong tax number/, g: 'vat' },
    { re: /الرقم الضريبي غير مثل المتوقع|Tax number is not as expected/, g: 'none' },
    { re: /رقم الفاتورة فيه حروف مخفية|Invoice number has hidden characters/, g: 'none' },
    { re: /اسم العميل فيه حروف مخفية|Customer name has hidden characters/, g: 'none' },
    { re: /حروف أو مسافات غير طبيعية|Unusual characters or spaces/, g: 'none' },
    { re: /كود مكرر|Duplicate code/, g: 'line' },
    { re: /كود ناقص|Missing item code/, g: 'line' },
    { re: /كود فيه حروف|Code contains letters/, g: 'line' },
    { re: /طول الكود غلط|Wrong code length/, g: 'line' },
    { re: /كود غير صالح|Invalid code/, g: 'line' },
    { re: /شكل الكود|Code format/, g: 'line' },
    { re: /رقم التحقق غلط|Wrong check digit/, g: 'line' },
    { re: /وصف الصنف ناقص|Item description missing/, g: 'line' },
    { re: /الوحدة ناقصة|Unit missing/, g: 'line' },
    { re: /الكمية ناقصة|Quantity missing/, g: 'line' },
    { re: /الكمية صفر أو سالبة|Quantity is zero or negative/, g: 'line' },
    { re: /سعر الوحدة ناقص|Unit price missing/, g: 'line' },
    { re: /سعر سالب|Negative price/, g: 'line' },
    { re: /السعر صفر|Price is zero/, g: 'line' },
    { re: /إجمالي السطر فاضي|Line total is empty/, g: 'line' },
    { re: /ضريبة السطر فاضية|Line VAT is empty/, g: 'vatline' },
    { re: /إجمالي السطر غلط|Wrong line total/, g: 'arith' },
    { re: /الضريبة غير|VAT is not|VAT isn/, g: 'arith' },
    { re: /إجمالي الفاتورة غير مطابق|Invoice subtotal does not match/, g: 'arith' },
    { re: /ضريبة الفاتورة غير مطابقة|Invoice VAT does not match/, g: 'arith' },
    { re: /الإجمالي المستحق غير مطابق|Amount due does not match/, g: 'arith' }
  ];

  function ruleOf(f) {
    var t = String((f && f.type) || '');
    for (var i = 0; i < RULES.length; i++) { if (RULES[i].re.test(t)) return RULES[i]; }
    return { g: 'none' };
  }

  /* المبلغ التي كل ملاحظة بتحرّكه، محسوب من أرقام الملف نفسه */
  function moneyOfFinding(inv, f) {
    if (!inv || !f) return { amt: 0, group: 'none' };
    var rule = ruleOf(f), l = (f.row != null) ? lnOf(inv, f.row) : null;
    var s = inv.sums || {};
    var out = { amt: 0, group: rule.g, dp: dpI(inv), cur: curI(inv) };

    if (rule.g === 'invoice') { out.amt = grossOf(inv); out.basis = T('قيمة الفاتورة كلها', 'the whole invoice value'); return out; }
    if (rule.g === 'vat') {
      var v = nz((s.expVat != null) ? s.expVat : s.vat);
      out.amt = v; out.basis = T('الضريبة التي لن تُخصم', 'VAT that will not be deducted'); return out;
    }
    if (rule.g === 'line') {
      var val = Math.abs(netOf(l));
      if (!val && l) val = Math.abs(nz(l.lt));
      out.amt = r2(val); out.basis = T('قيمة السطر', 'the line value'); return out;
    }
    if (rule.g === 'vatline') {
      var ev = expVatOfLine(inv, l);
      out.amt = ev == null ? 0 : Math.abs(ev);
      out.basis = T('الضريبة الناقصة على السطر', 'the missing VAT on the line'); return out;
    }
    if (rule.g === 'arith') {
      var t = String(f.type || '');
      if (/إجمالي السطر غلط|Wrong line total/.test(t) && l) {
        var cv = calcOf(l);
        out.amt = (cv == null) ? 0 : Math.abs(nz(l.lt) - cv);
      } else if (/الضريبة غير|VAT is not|VAT isn/.test(t) && l) {
        var exp = expVatOfLine(inv, l);
        out.amt = (exp == null) ? 0 : Math.abs(nz(l.vat) - exp);
      } else if (/إجمالي الفاتورة غير مطابق|Invoice subtotal/.test(t)) {
        out.amt = Math.abs(nz(s.statedNet) - nz(s.net));
      } else if (/ضريبة الفاتورة غير مطابقة|Invoice VAT/.test(t)) {
        var sv = nz(s.statedVat), ev2 = nz((s.expVat != null) ? s.expVat : s.vat);
        out.amt = Math.abs(sv - ev2);
      } else if (/الإجمالي المستحق غير مطابق|Amount due/.test(t)) {
        out.amt = Math.abs(nz(s.statedGross) - grossOf(inv));
      }
      out.basis = T('فرق حسابي', 'arithmetic difference');
      return out;
    }
    out.basis = '';
    return out;
  }
  MV.moneyOfFinding = moneyOfFinding;
  MV._dbg = { probe: function(){ try { return { t: typeof S, n: (typeof S!=='undefined' && S && S.invoices)? S.invoices.length : -1, st: !!ST(), keys: ST()?Object.keys(ST()).slice(0,5):null }; } catch(e){ return {err:String(e)}; } }, list: function(){return currentList();}, money: function(){return listMoney(currentList());}, paint: function(){ return paintIssues(); } };

  /* ملخص المال في فاتورة واحدة */
  function fileMoney(inv) {
    var res = { exposure: 0, arith: 0, vat: 0, blocked: false, total: 0, perFinding: [], cur: curI(inv), dp: dpI(inv) };
    if (!inv) return res;
    var seenLine = {}, seenVat = false;
    (inv.findings || []).forEach(function (f) {
      var m = moneyOfFinding(inv, f);
      res.perFinding.push({ f: f, amt: m.amt, group: m.group, basis: m.basis || '' });
      /* المبلغ المعرّض للخطر من الأخطاء المؤكدة فقط. الملاحظات (تنبيه) ليست أموالًا على المحك. */
      if (m.group === 'invoice') { res.blocked = true; }
      else if (m.group === 'line') { if (f.sev === 'bad' && !seenLine[f.row]) { seenLine[f.row] = 1; res.exposure += m.amt; } }
      else if (m.group === 'vatline') { res.arith += m.amt; }
      else if (m.group === 'vat') { if (f.sev === 'bad' && !seenVat) { seenVat = true; res.vat = m.amt; } }
      else if (m.group === 'arith') { if (f.sev === 'bad') res.arith += m.amt; }
    });
    if (res.blocked) { res.exposure = grossOf(inv); res.vat = 0; }
    else { res.exposure += res.vat; }
    /* قراءة جزئية: الأرقام ناقصة، فلا مبلغ متحقق يُعرض */
    res.partial = (inv.findings || []).some(function (f) {
      return /جزئيًا|only in part|اتقرا جزئي|read only in part/i.test(String(f.type || '') + ' ' + String(f.why || ''));
    });
    if (res.partial) { res.exposure = 0; res.arith = 0; res.vat = 0; }
    res.exposure = r2(res.exposure);
    res.arith = r2(res.arith);
    res.total = r2(res.exposure + res.arith);
    return res;
  }
  MV.fileMoney = fileMoney;

  function listMoney(list) {
    var out = { exposure: 0, arith: 0, total: 0, cur: '', dp: 2, invoices: 0, blocked: 0 };
    (list || []).forEach(function (inv) {
      var m = fileMoney(inv);
      out.exposure += m.exposure; out.arith += m.arith; out.invoices++;
      if (m.blocked) out.blocked++;
      if (!out.cur && m.cur) out.cur = m.cur;
      out.dp = m.dp;
    });
    out.exposure = r2(out.exposure); out.arith = r2(out.arith); out.total = r2(out.exposure + out.arith);
    return out;
  }
  MV.listMoney = listMoney;

  /* ---------- ستايل ---------- */
  function injectCSS() {
    if (document.getElementById('mvCSS')) return;
    var css = ''
      + '.mv-strip{display:flex;gap:14px;flex-wrap:wrap;align-items:center;background:linear-gradient(90deg,#0A5C43 0%,#0E7A58 100%);color:#fff;border-radius:14px;padding:12px 16px;margin:0 0 14px}'
      + '.mv-strip.warn{background:linear-gradient(90deg,#8A4B00 0%,#B46000 100%)}'
      + '.mv-strip .mv-i{display:flex;flex-direction:column;gap:2px;min-width:130px}'
      + '.mv-strip .mv-k{font-size:11.5px;opacity:.85}'
      + '.mv-strip .mv-i b{font-size:18px;font-variant-numeric:tabular-nums;letter-spacing:.2px}'
      + '.mv-strip .mv-note{flex:1;min-width:180px;font-size:11.5px;opacity:.9;line-height:1.5}'
      + '.mv-bar{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px}'
      + '.mv-amt{display:inline-flex;align-items:center;gap:5px;margin:6px 0 0;padding:3px 9px;border-radius:999px;background:#FFF4E5;color:#7A4100;font-size:11.5px;font-weight:600}'
      + '.mv-amt.zero{background:#F1F3F5;color:#5A6572;font-weight:500}'
      + '.mv-card{border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:14px 16px;margin:0 0 14px;background:var(--card,#fff)}'
      + '.mv-card h3{margin:0 0 8px;font-size:16px}'
      + '.mv-card .mv-sub{font-size:12px;color:var(--ink2,#667);margin:0 0 10px}'
      + '.mv-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}'
      + '.mv-grid label{display:block;font-size:11.5px;color:var(--ink2,#667);margin-bottom:3px}'
      + '.mv-grid input,.mv-grid select{width:100%;padding:8px 10px;border:1px solid var(--line,#e5e7eb);border-radius:9px;font:inherit;font-size:13px;background:var(--card,#fff);color:inherit}'
      + '.mv-tbl{width:100%;border-collapse:collapse;font-size:12.5px}'
      + '.mv-tbl th,.mv-tbl td{border-bottom:1px solid var(--line,#eceff1);padding:7px 6px;text-align:right}'
      + '.mv-tbl th{font-weight:600;font-size:11.5px;color:var(--ink2,#667);background:#F8FAF9}'
      + '.mv-tbl td.num,.mv-tbl th.num{font-variant-numeric:tabular-nums;white-space:nowrap}'
      + '.mv-tbl input{width:100%;padding:5px 7px;border:1px solid var(--line,#e5e7eb);border-radius:7px;font:inherit;font-size:12.5px;background:var(--card,#fff);color:inherit}'
      + '.mv-tbl tr.best td{background:#EAF7F1;font-weight:600}'
      + '.mv-bars{display:flex;align-items:flex-end;gap:8px;height:120px;margin:12px 0 4px}'
      + '.mv-bars .b{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;font-size:10.5px;color:var(--ink2,#667)}'
      + '.mv-bars .b i{display:block;width:100%;background:linear-gradient(180deg,#12A06E,#0A5C43);border-radius:6px 6px 0 0;min-height:2px}'
      + '.mv-bars .b.fc i{background:linear-gradient(180deg,#8FB6FF,#3F6FD8)}'
      + '.mv-verdict{background:#F3F8F6;border:1px solid #CFE6DC;border-radius:12px;padding:11px 13px;font-size:13px;line-height:1.7;margin:12px 0 0}'
      + '.mv-verdict b{color:#0A5C43}'
      + '.mv-chat{display:flex;gap:8px;margin:10px 0 0;flex-wrap:wrap}'
      + '.mv-chat input{flex:1;min-width:200px;padding:9px 11px;border:1px solid var(--line,#e5e7eb);border-radius:10px;font:inherit;font-size:13px;background:var(--card,#fff);color:inherit}'
      + '.mv-ans{margin:10px 0 0;font-size:13px;line-height:1.8}'
      + '.mv-ans .q{color:#0A5C43;font-weight:600}'
      + '.mv-audit-row{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin:10px 0 0}'
      + '.mv-audit-row .f{flex:1;min-width:150px}'
      + '.mv-audit-row label{display:block;font-size:11.5px;color:var(--ink2,#667);margin-bottom:3px}'
      + '.mv-audit-row input,.mv-audit-row select{width:100%;padding:8px 10px;border:1px solid var(--line,#e5e7eb);border-radius:9px;font:inherit;font-size:13px;background:var(--card,#fff);color:inherit}'
      + '.mv-log{width:100%;border-collapse:collapse;font-size:12px;margin-top:10px}'
      + '.mv-log th,.mv-log td{border-bottom:1px solid var(--line,#eceff1);padding:6px 5px;text-align:right}'
      + '.mv-pill{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600}'
      + '.mv-pill.ok{background:#E7F6EE;color:#0A6B45}.mv-pill.no{background:#FDECEC;color:#A32020}.mv-pill.pend{background:#FFF4E5;color:#7A4100}'
      + '.mv-nav{display:flex;gap:6px;flex-wrap:wrap}'
      + '@media print{.mv-noprint{display:none!important}}';
    var st = document.createElement('style');
    st.id = 'mvCSS'; st.textContent = css;
    document.head.appendChild(st);
  }

  /* ---------- شريط المال ---------- */
  function stripHTML(m, extra) {
    var cls = m.total > 0 ? 'mv-strip warn' : 'mv-strip';
    var head = m.blocked
      ? T('فاتورة كاملة معرّضة للخطر', 'A whole invoice is at risk')
      : T('المبلغ المعرّض للخطر', 'Money exposed');
    return '<div class="' + cls + '">'
      + '<div class="mv-i"><span class="mv-k">' + E(head) + '</span><b>' + E(fm(m.exposure, curInv())) + (m.cur ? ' ' + E(m.cur) : '') + '</b></div>'
      + '<div class="mv-i"><span class="mv-k">' + E(T('فروق حسابية', 'Arithmetic gaps')) + '</span><b>' + E(fm(m.arith, curInv())) + '</b></div>'
      + '<div class="mv-i"><span class="mv-k">' + E(T('إجمالي المال على المحك', 'Total money at stake')) + '</span><b>' + E(fm(m.total, curInv())) + '</b></div>'
      + '<div class="mv-note">' + E(extra || T('محسوب من أرقام ملفك: قيمة السطور التي فيها مشكلة + فروق الحساب. وليس تقديرًا من خارج الملف.', 'Computed from your file: the value of the lines that carry an issue plus the arithmetic gaps. No outside estimate.')) + '</div>'
      + '</div>';
  }

  /* ---------- دمج المبلغ في كارت كل ملاحظة ---------- */
  var _issueCard = window.issueCard;
  if (typeof _issueCard === 'function') {
    window.issueCard = function (f, invIndex) {
      var h = _issueCard.apply(null, arguments);
      try {
        var st0 = ST();
        var inv = (st0 && st0.invoices && st0.invoices[invIndex]) || curInv();
        var m = moneyOfFinding(inv, f);
        var chip = m.amt > 0
          ? '<div class="mv-amt">' + E(T('المبلغ: ', 'Amount: ')) + E(fmc(m.amt, inv)) + (m.basis ? ' · ' + E(m.basis) : '') + '</div>'
          : '<div class="mv-amt zero">' + E(T('لا يوجد مبلغ مباشر — مخاطرة متابعة', 'No direct amount — a tracking risk')) + '</div>';
        var i = h.indexOf('<div class="act">');
        if (i > -1) return h.slice(0, i) + chip + h.slice(i);
        return h + chip;
      } catch (e) { return h; }
    };
  }

  /* ---------- شاشة النتائج: الشريط + أدوات ---------- */
  var _renderIssues = window.renderIssues;
  if (typeof _renderIssues === 'function') {
    window.renderIssues = function () {
      var r = _renderIssues.apply(null, arguments);
      try { paintIssues(); } catch (e) { if (window.console) console.error('MV paint: ' + e.message); }
      return r;
    };
  }

  function currentList() {
    var st = ST();
    if (!st || !st.invoices || !st.invoices.length) return [];
    var multi = st.invoices.length > 1;
    var list = multi ? st.invoices.filter(function (i) { return i.checked; }) : [curInv()].filter(Boolean);
    return list;
  }

  function paintIssues() {
    var el = document.getElementById('issues');
    if (!el) return;
    var old = document.getElementById('mvTop');
    if (old) old.remove();
    var list = currentList();
    if (!list.length) return;
    var m = listMoney(list);
    try { snapshot(list); } catch (e0) {}
    var wrap = document.createElement('div');
    wrap.id = 'mvTop';
    wrap.innerHTML = stripHTML(m, list.length > 1
      ? T('{n} فاتورة في الدفعة، والرقم مجموع عليهم كلهم.', '{n} invoices in the batch; the figure is their total.', { n: list.length })
      : '')
      + '<div class="mv-fixrow mv-noprint">'
      + '<button class="btn primary mv-fixbtn" id="mvFix" type="button">' + E(T('نزّل الملف المصحّح', 'Download the corrected file')) + '</button>'
      + '<span class="mv-fixnote">' + E(T('ملف واحد جاهز لإعادة الرفع: الحسابات والأكواد التي الأداة تعرفها بتتصحح، وما يحتاج إدخالًا منك معلَّم عليه.', 'One file ready to re-upload: the arithmetic and the codes the tool can fix are corrected, and whatever needs your input is marked.')) + '</span>'
      + '</div>'
      + '<div class="mv-bar mv-noprint">'
      + '<button class="btn" id="mvExec" type="button">' + E(T('تقرير تنفيذي (PDF)', 'Executive report (PDF)')) + '</button>'
      + '<button class="btn ghost" data-go="mv-audit" type="button">' + E(T('سجل المراجعة', 'Review log')) + '</button>'
      + '</div>'
      + analysisHTML(list);
    el.parentNode.insertBefore(wrap, el);
    var fix = document.getElementById('mvFix');
    if (fix) fix.onclick = function () { correctedFile(); };
    var ex = document.getElementById('mvExec');
    if (ex) ex.onclick = function () { execReport(); };
    var ag = wrap.querySelector('[data-go="mv-audit"]');
    if (ag) ag.onclick = function () { goExt('mv-audit'); };
    bindChat(wrap, list);
  }

  /* ---------- 7) تحليل بالكلام على أرقام الملف ---------- */
  function analysisFacts(list) {
    var m = listMoney(list);
    var lines = 0, findings = 0, bad = 0, net = 0, vat = 0, worst = null, worstAmt = -1, rows = 0;
    list.forEach(function (inv) {
      lines += (inv.lines || []).length;
      findings += (inv.findings || []).length;
      net += nz(inv.sums && inv.sums.net);
      vat += nz(inv.sums && ((inv.sums.expVat != null) ? inv.sums.expVat : inv.sums.vat));
      (inv.findings || []).forEach(function (f) {
        if (f.sev === 'bad') bad++;
        var mm = moneyOfFinding(inv, f);
        if (mm.amt > worstAmt) { worstAmt = mm.amt; worst = { inv: inv, f: f, m: mm }; }
      });
      rows += (inv.lines || []).length;
    });
    return { money: m, lines: lines, findings: findings, bad: bad, net: r2(net), vat: r2(vat), worst: worst, rows: rows, invoices: list.length };
  }

  function analysisText(list) {
    var F = analysisFacts(list);
    if (!F.invoices) return '';
    var inv = list[0];
    var parts = [];
    parts.push(T('الملف فيه {n} فاتورة و{r} سطر. الإجمالي قبل الضريبة {net}{c}، والضريبة {vat}.',
      'The file has {n} invoice(s) and {r} rows. Subtotal {net}{c}, VAT {vat}.',
      { n: F.invoices, r: F.rows, net: fm(F.net, inv), c: curI(inv) ? ' ' + curI(inv) : '', vat: fm(F.vat, inv) }));
    if (F.findings) {
      parts.push(T('الفحص لقى {f} ملاحظة، منها {b} خطأ مؤكد. المبلغ المعرّض للخطر {e}، والفروق الحسابية {a}.',
        'The check found {f} notes, {b} of them confirmed errors. Money exposed {e}, arithmetic gaps {a}.',
        { f: F.findings, b: F.bad, e: fm(F.money.exposure, inv), a: fm(F.money.arith, inv) }));
    } else {
      parts.push(T('لا توجد ملاحظات: كل السطور عدّت الفحص.', 'No notes: every row passed.'));
    }
    if (F.worst && F.worst.m.amt > 0) {
      var w = F.worst;
      parts.push(T('أكبر بند أموال هو «{t}» على {where} بمبلغ {amt}.',
        'The biggest money item is "{t}" on {where}, at {amt}.',
        {
          t: w.f.type,
          where: w.f.row != null ? T('السطر {r}', 'row {r}', { r: w.f.row }) : T('بيانات الفاتورة', 'the invoice details'),
          amt: fmc(w.m.amt, w.inv)
        }));
    }
    if (F.net > 0) {
      var share = Math.round(F.money.total / F.net * 1000) / 10;
      parts.push(T('أي {p} من قيمة الفواتير متعرضة للمشاكل قبل الإرسال.', 'That is {p} of the invoice value exposed before sending.', { p: pct(share) }));
    }
    return parts.join(' ');
  }

  function analysisHTML(list) {
    return '<div class="mv-card" id="mvAnalysis">'
      + '<h3>' + E(T('تحليل بالكلام', 'Analysis in words')) + '</h3>'
      + '<div class="mv-sub">' + E(T('الأرقام هذه محسوبة من ملفك. اسأل أي سؤال عن الملف وهتلاقي الإجابة من الأرقام نفسها.', 'These numbers come from your file. Ask anything about the file and the answer comes from those numbers.')) + '</div>'
      + '<div class="mv-ans" id="mvAnsText">' + E(analysisText(list)) + '</div>'
      + '<div class="mv-chat">'
      + '<input id="mvQ" type="text" placeholder="' + E(T('مثال: أكبر مشكلة أين؟ الإجمالي كام؟ الضريبة كام؟', 'e.g. where is the biggest problem? what is the total? how much VAT?')) + '">'
      + '<button class="btn primary" id="mvAsk" type="button">' + E(T('اسأل', 'Ask')) + '</button>'
      + '</div>'
      + '<div class="mv-ans" id="mvAns"></div>'
      + '</div>';
  }

  function answerQuestion(q, list) {
    var F = analysisFacts(list), inv = list[0] || curInv();
    var s = String(q || '').toLowerCase();
    if (!F.invoices) return T('افحص ملف الأول.', 'Check a file first.');
    if (/ضريبة|vat|tax/.test(s) && !/رقم ضريبي|tax number/.test(s)) {
      var rate = (inv && inv.sums && inv.sums.rate) || 0;
      return T('الضريبة في الملف {v}{c}، والنسبة المستخدمة {p}%. لو النسبة غير مظبوطة غيّرها من معايير الفحص.',
        'VAT in the file is {v}{c}, at {p}%. If the rate is wrong, change it in the check settings.',
        { v: fm(F.vat, inv), c: curI(inv) ? ' ' + curI(inv) : '', p: rate });
    }
    if (/إجمالي|كام|total|sum|amount/.test(s)) {
      return T('الإجمالي قبل الضريبة {n}{c}، والضريبة {v}، والإجمالي المستحق {g}.',
        'Subtotal {n}{c}, VAT {v}, amount due {g}.',
        { n: fm(F.net, inv), c: curI(inv) ? ' ' + curI(inv) : '', v: fm(F.vat, inv), g: fm(r2(F.net + F.vat), inv) });
    }
    if (/أكبر|أعلى|أخطر|biggest|worst|top/.test(s)) {
      if (!F.worst || !F.worst.m.amt) return T('لا يوجد بند عليه مبلغ كبير؛ الملاحظات كلها شكلية.', 'No single large money item; the notes are formal ones.');
      return T('أكبر بند: «{t}» على {w} بمبلغ {a}. السبب: {why}',
        'Biggest item: "{t}" on {w}, {a}. Reason: {why}',
        { t: F.worst.f.type, w: F.worst.f.row != null ? T('السطر {r}', 'row {r}', { r: F.worst.f.row }) : T('بيانات الفاتورة', 'the invoice details'), a: fmc(F.worst.m.amt, F.worst.inv), why: F.worst.f.why });
    }
    if (/سطر|row/.test(s) && /أكتر|أكثر|مشاكل|errors|most/.test(s)) {
      var best = null, bestN = -1;
      list.forEach(function (i) { (i.lines || []).forEach(function (l) { var n = (i.findings || []).filter(function (f) { return f.row === l.rowNo; }).length; if (n > bestN) { bestN = n; best = { l: l, i: i }; } }); });
      if (!best) return T('لا توجد سطور.', 'No rows.');
      return T('السطر الذي عليه أكبر عدد ملاحظات هو {r} ({d}) وفيه {n} ملاحظة.', 'The row with the most notes is {r} ({d}) with {n} notes.', { r: best.l.rowNo, d: best.l.desc || '—', n: bestN });
    }
    if (/ملاحظ|مشاكل|أخطاء|notes|issues|errors/.test(s)) {
      return T('الملاحظات {f}، منها {b} خطأ مؤكد. المبلغ المعرّض للخطر {e}.', '{f} notes, {b} confirmed errors. Money exposed {e}.', { f: F.findings, b: F.bad, e: fm(F.money.exposure, inv) });
    }
    if (/صحّح|اصلح|fix|correct/.test(s)) {
      return T('اضغط «نزّل الملف المصحّح» فوق: بيتنزّل ملف فيه السطور بعد تصحيح الحسابات والأكواد التي الأداة تعرفها، وما يحتاج إدخالًا منك معلَّم عليه.',
        'Press "Download the corrected file": it comes with the arithmetic and the codes the tool can fix already corrected, and the cells that need your input are marked.');
    }
    return T('الأرقام التي لديّ من الملف: {n} فاتورة، إجمالي {t}، ضريبة {v}، {f} ملاحظة، والمبلغ المعرّض للخطر {e}. اسأل عن أي واحد فيهم.',
      'What I have from the file: {n} invoice(s), total {t}, VAT {v}, {f} notes, money exposed {e}. Ask about any of them.',
      { n: F.invoices, t: fm(F.net, inv), v: fm(F.vat, inv), f: F.findings, e: fm(F.money.exposure, inv) });
  }

  function bindChat(root, list) {
    var b = root.querySelector('#mvAsk'), q = root.querySelector('#mvQ'), a = root.querySelector('#mvAns');
    if (!b || !q || !a) return;
    function run() {
      var v = q.value.trim(); if (!v) return;
      a.innerHTML = '<div class="q">' + E(v) + '</div><div>' + E(answerQuestion(v, list)) + '</div>';
    }
    b.onclick = run;
    q.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); run(); } };
  }

  /* ---------- 2) الملف المصحّح ---------- */
  function fixFromFinding(inv, row, re) {
    var out = null;
    (inv.findings || []).forEach(function (f) {
      if (out || f.row !== row) return;
      if (!re.test(String(f.type || ''))) return;
      var fx = String(f.fix || '');
      var m = fx.match(/(?:الكود الصح:|The right code:)\s*([0-9A-Za-z\-]+)/);
      if (m) out = m[1];
      else {
        var m2 = fx.match(/(?:من غير حروف ولا مسافات:|without letters or spaces:)\s*([0-9A-Za-z\-]+)/);
        if (m2) out = m2[1];
      }
    });
    return out;
  }

  function correctedFile() {
    var list = currentList();
    if (!list.length) { alert(T('افحص ملف الأول.', 'Check a file first.')); return; }
    var inv = list[0];
    var ready = (window.loadXLSX ? window.loadXLSX() : Promise.resolve(window.XLSX));
    ready.then(function (XLSX) {
      if (!XLSX) { alert(T('مكتبة الملفات غير متاحة الآن.', 'The file library is not available right now.')); return; }
      var dp = dpI(inv), rate = effRate(inv), cur = curI(inv);
      var head = [T('السطر', 'Row'), T('كود الصنف', 'Item code'), T('الوصف', 'Description'), T('الوحدة', 'Unit'),
        T('الكمية', 'Qty'), T('سعر الوحدة', 'Unit price'), T('الخصم', 'Discount'),
        T('إجمالي السطر', 'Line total'), T('ضريبة السطر', 'Line VAT'), T('الحالة', 'Status'), T('ما الذي أُصلح', 'What was fixed')];
      var rows = [head];
      var fixedN = 0, needN = 0, okN = 0;
      inv.lines.forEach(function (l) {
        var notes = [];
        var code = cleanTxt(l.code || '');
        var cf = fixFromFinding(inv, l.rowNo, /كود|code/i);
        if (cf && cf !== code) { notes.push(T('كود الصنف اتصحح', 'item code corrected')); code = cf; }
        var desc = cleanTxt(l.desc || '');
        var unit = cleanTxt(l.unit || '');
        var qty = isNum(l.qty) ? nz(l.qty) : null;
        var price = isNum(l.price) ? nz(l.price) : null;
        var disc = isNum(l.disc) ? nz(l.disc) : 0;
        var net = (qty != null && price != null) ? r2(qty * price - disc) : null;
        var lt = (net != null) ? net : (isNum(l.lt) ? nz(l.lt) : null);
        if (lt != null && isNum(l.lt) && Math.abs(nz(l.lt) - lt) > 0.02) notes.push(T('إجمالي السطر اتصحح', 'line total corrected'));
        else if (lt != null && !isNum(l.lt)) notes.push(T('إجمالي السطر اتحسب', 'line total computed'));
        var vat = (rate && lt != null) ? r2(lt * rate / 100) : (isNum(l.vat) ? nz(l.vat) : null);
        if (vat != null && isNum(l.vat) && Math.abs(nz(l.vat) - vat) > 0.02) notes.push(T('ضريبة السطر اتصححت', 'line VAT corrected'));
        else if (vat != null && !isNum(l.vat)) notes.push(T('ضريبة السطر اتحسبت', 'line VAT computed'));
        var missing = [];
        if (!code) missing.push(T('كود', 'code'));
        if (!desc) missing.push(T('وصف', 'description'));
        if (!unit) missing.push(T('وحدة', 'unit'));
        if (qty == null) missing.push(T('كمية', 'qty'));
        if (price == null) missing.push(T('سعر', 'price'));
        var status;
        if (missing.length) { status = T('يحتاج إدخالًا منك:  ', 'Needs your input: ') + missing.join('، '); needN++; }
        else if (notes.length) { status = T('اتصلح', 'Corrected'); fixedN++; }
        else { status = T('سليم', 'Clean'); okN++; }
        rows.push([l.rowNo, code, desc, unit, qty == null ? '' : qty, price == null ? '' : price, disc, lt == null ? '' : lt, vat == null ? '' : vat, status, notes.join(' · ')]);
      });
      var noteRows = [[T('السطر', 'Row'), T('الملاحظة', 'Note'), T('السبب', 'Reason'), T('الإجراء', 'Action'), T('المبلغ', 'Amount'), T('العملة', 'Currency')]];
      (inv.findings || []).forEach(function (f) {
        var m = moneyOfFinding(inv, f);
        noteRows.push([f.row == null ? T('الفاتورة', 'Invoice') : f.row, f.type, f.why || '', f.fix || '', m.amt ? r2(m.amt) : '', cur]);
      });
      var s = inv.sums || {};
      var infoRows = [
        [T('رقم الفاتورة', 'Invoice number'), String(inv.hdr.invoiceNo || '')],
        [T('تاريخ الفاتورة', 'Invoice date'), String(inv.hdr.date || '')],
        [T('اسم العميل', 'Customer'), cleanTxt(inv.hdr.customer || '')],
        [T('الرقم الضريبي للعميل', 'Customer tax number'), cleanTxt(inv.hdr.taxNo || '')],
        [T('العملة', 'Currency'), cur || ''],
        [T('نسبة الضريبة %', 'VAT rate %'), rate ? rate : ''],
        [T('الإجمالي قبل الضريبة (محسوب)', 'Subtotal (computed)'), r2(nz(s.net))],
        [T('الضريبة (محسوبة)', 'VAT (computed)'), r2(nz((s.expVat != null) ? s.expVat : s.vat))],
        [T('الإجمالي المستحق', 'Amount due'), r2(grossOf(inv))],
        [T('الملف الأصلي', 'Original file'), String(inv.fileName || '') + ' / ' + String(inv.sheetName || '')],
        [T('أُنشئ في', 'Created at'), new Date().toISOString().slice(0, 19).replace('T', ' ')]
      ];
      var wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), T('السطور المصححة', 'Corrected rows').slice(0, 31));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(noteRows), T('الملاحظات', 'Notes').slice(0, 31));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(infoRows), T('بيانات الفاتورة', 'Invoice details').slice(0, 31));
      var name = 'mudaqqiq-fixed-' + (String(inv.hdr.invoiceNo || 'file').replace(/[^\w\-]+/g, '-').slice(0, 30)) + '.xlsx';
      XLSX.writeFile(wb, name);
      var done = document.getElementById('mvFixDone');
      if (done) done.textContent = T('نُزّل: {n} سطر صُلح، و{m} يحتاج إدخالًا منك.', 'Downloaded: {n} rows corrected, {m} need your input.', { n: fixedN, m: needN });
    }).catch(function () {
      alert(T('لا أستطيع تجهيز الملف الآن. جرّب مرة أخرى.', 'Cannot prepare the file right now. Try again.'));
    });
  }
  MV.correctedFile = correctedFile;

  /* ---------- 6) سجل المراجعة والاعتماد ---------- */
  var LS_AUDIT = 'madq.audit.v1';
  function auditAll() {
    try { var a = JSON.parse(localStorage.getItem(LS_AUDIT) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function auditSave(a) { try { localStorage.setItem(LS_AUDIT, JSON.stringify(a.slice(-500))); } catch (e) {} }
  function auditAdd(rec) {
    var a = auditAll();
    rec.ts = new Date().toISOString().slice(0, 19).replace('T', ' ');
    a.push(rec); auditSave(a);
    return rec;
  }
  MV.auditAll = auditAll;

  function auditFor(inv) {
    var key = String(inv.hdr.invoiceNo || '') + '|' + String(inv.fileName || '');
    return auditAll().filter(function (r) { return r.key === key; });
  }

  function auditBlockHTML(inv) {
    var rows = auditFor(inv).map(function (r) {
      return '<tr><td>' + E(r.ts) + '</td><td>' + E(r.reviewer || '—') + '</td>'
        + '<td><span class="mv-pill ' + (r.decision === 'approved' ? 'ok' : r.decision === 'rejected' ? 'no' : 'pend') + '">'
        + E(r.decision === 'approved' ? T('اعتمد', 'Approved') : r.decision === 'rejected' ? T('رفض', 'Rejected') : T('مراجعة', 'Reviewed')) + '</span></td>'
        + '<td>' + E(r.note || '') + '</td><td class="num">' + E(r.atRisk == null ? '' : fm(r.atRisk, inv)) + '</td></tr>';
    }).join('') || '<tr><td colspan="5" style="text-align:center;padding:10px">' + E(T('لا يوجد اعتماد مسجّل على الفاتورة هذه.', 'No sign-off recorded for this invoice.')) + '</td></tr>';
    return '<div class="mv-card" id="mvAuditCard" style="margin-top:14px">'
      + '<h3>' + E(T('سجل المراجعة والاعتماد', 'Review and approval log')) + '</h3>'
      + '<div class="mv-sub">' + E(T('من راجع، ومتى، وهل وافق أو رفض. يُسجَّل على هذا الجهاز فقط.', 'Who reviewed, when, and whether they approved or rejected. Stored on this device only.')) + '</div>'
      + '<div class="mv-audit-row mv-noprint">'
      + '<div class="f"><label>' + E(T('اسم المراجع', 'Reviewer name')) + '</label><input id="mvRev" type="text" placeholder="' + E(T('اكتب اسمك', 'Type your name')) + '"></div>'
      + '<div class="f" style="max-width:200px"><label>' + E(T('القرار', 'Decision')) + '</label><select id="mvDec">'
      + '<option value="approved">' + E(T('اعتمد', 'Approve')) + '</option>'
      + '<option value="rejected">' + E(T('رفض', 'Reject')) + '</option>'
      + '<option value="reviewed">' + E(T('مراجعة فقط', 'Reviewed only')) + '</option></select></div>'
      + '<div class="f"><label>' + E(T('ملاحظة', 'Note')) + '</label><input id="mvNote" type="text" placeholder="' + E(T('اختياري', 'optional')) + '"></div>'
      + '<button class="btn primary" id="mvSaveAudit" type="button">' + E(T('سجّل', 'Record')) + '</button>'
      + '</div>'
      + '<table class="mv-log"><thead><tr><th>' + E(T('الوقت', 'When')) + '</th><th>' + E(T('المراجع', 'Reviewer')) + '</th><th>' + E(T('القرار', 'Decision')) + '</th><th>' + E(T('ملاحظة', 'Note')) + '</th><th class="num">' + E(T('المبلغ على المحك', 'Money at stake')) + '</th></tr></thead><tbody>'
      + rows + '</tbody></table></div>';
  }

  function bindAudit(root, inv) {
    var b = root.querySelector('#mvSaveAudit');
    if (!b) return;
    b.onclick = function () {
      var rev = (root.querySelector('#mvRev') || {}).value || '';
      var dec = (root.querySelector('#mvDec') || {}).value || 'reviewed';
      var note = (root.querySelector('#mvNote') || {}).value || '';
      var m = fileMoney(inv);
      auditAdd({
        key: String(inv.hdr.invoiceNo || '') + '|' + String(inv.fileName || ''),
        invoiceNo: String(inv.hdr.invoiceNo || ''), file: String(inv.fileName || ''),
        reviewer: rev.trim() || T('بدون اسم', 'no name'), decision: dec, note: note.trim(),
        atRisk: m.total, cur: curI(inv)
      });
      var card = root.querySelector('#mvAuditCard');
      if (card) { var tmp = document.createElement('div'); tmp.innerHTML = auditBlockHTML(inv); card.replaceWith(tmp.firstChild); bindAudit(root, inv); }
    };
  }

  /* ---------- شاشة سجل المراجعة ---------- */
  function renderAudit() {
    var el = document.getElementById('s-mv-audit');
    if (!el) return;
    var all = auditAll().slice().reverse();
    var rows = all.map(function (r) {
      return '<tr><td>' + E(r.ts) + '</td><td>' + E(r.invoiceNo || '—') + '</td><td>' + E(r.file || '') + '</td>'
        + '<td>' + E(r.reviewer || '—') + '</td>'
        + '<td><span class="mv-pill ' + (r.decision === 'approved' ? 'ok' : r.decision === 'rejected' ? 'no' : 'pend') + '">'
        + E(r.decision === 'approved' ? T('اعتمد', 'Approved') : r.decision === 'rejected' ? T('رفض', 'Rejected') : T('مراجعة', 'Reviewed')) + '</span></td>'
        + '<td>' + E(r.note || '') + '</td><td class="num">' + E(r.atRisk == null ? '' : fm(r.atRisk, curInv())) + ' ' + E(r.cur || '') + '</td></tr>';
    }).join('') || '<tr><td colspan="7" style="text-align:center;padding:14px">' + E(T('لا يوجد اعتمادات مسجلة ما زال.', 'No sign-offs recorded yet.')) + '</td></tr>';
    var appr = all.filter(function (r) { return r.decision === 'approved'; }).length;
    var rej = all.filter(function (r) { return r.decision === 'rejected'; }).length;
    el.innerHTML = '<div class="card" style="padding:16px 18px">'
      + '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><h2 class="sec">' + E(T('سجل المراجعة والاعتماد', 'Review and approval log')) + '</h2>'
      + '<span class="chip ok">' + E(T('اعتمد {n}', 'Approved {n}', { n: appr })) + '</span>'
      + '<span class="chip bad">' + E(T('رفض {n}', 'Rejected {n}', { n: rej })) + '</span>'
      + '<div style="flex:1"></div><button class="btn ghost" data-go="issues" type="button">' + E(T('ارجع للنتائج', 'Back to results')) + '</button></div>'
      + '<div class="muted" style="font-size:12.5px;margin:6px 0 12px">' + E(T('كل اعتماد أو رفض يُسجَّل بوقته واسم من راجع والمبلغ الذي كان على المحك. والسجل على هذا الجهاز فقط.', 'Every approval or rejection is recorded with its time, the reviewer and the money at stake. The log lives on this device only.')) + '</div>'
      + '<div style="overflow:auto"><table class="mv-tbl"><thead><tr><th>' + E(T('الوقت', 'When')) + '</th><th>' + E(T('الفاتورة', 'Invoice')) + '</th><th>' + E(T('الملف', 'File')) + '</th><th>' + E(T('المراجع', 'Reviewer')) + '</th><th>' + E(T('القرار', 'Decision')) + '</th><th>' + E(T('ملاحظة', 'Note')) + '</th><th class="num">' + E(T('المبلغ', 'Amount')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      + '</div>';
    bindGoExt(el);
  }

  /* ---------- سطر المال في أول ورقة المراجعة + سجل الاعتماد ---------- */
  var _renderPaper = window.renderPaper;
  if (typeof _renderPaper === 'function') {
    window.renderPaper = function () {
      var r = _renderPaper.apply(null, arguments);
      try {
        var el = document.getElementById('paper'), inv = curInv();
        if (el && inv) {
          var m = fileMoney(inv);
          var line = '<div class="mv-oneline">'
            + '<span>' + E(T('المال على المحك في الملف', 'Money at stake in this file')) + ' <b>' + (m.partial ? E(T('غير محدد — قراءة جزئية', 'Not determined — partial read')) : E(fmc(m.total, inv))) + '</b></span>'
            + (m.partial ? '' : '<span>' + E(T('منها فروق حسابية', 'of which arithmetic gaps')) + ' <b>' + E(fm(m.arith, inv)) + '</b></span>')
            + '<span>' + E(m.partial ? T('القراءة جزئية، فلا يُحسب المبلغ', 'The read was partial, so no figure is computed') : T('محسوب من أرقام الفاتورة نفسها', 'computed from the invoice itself')) + '</span>'
            + '</div>';
          el.innerHTML = line + el.innerHTML;
          var box = document.createElement('div');
          box.innerHTML = auditBlockHTML(inv);
          el.appendChild(box.firstChild);
          bindAudit(el, inv);
        }
      } catch (e) {}
      return r;
    };
  }

  /* ---------- لقطات شهرية للتقرير التنفيذي ---------- */
  var LS_MONTHS = 'madq.months.v1';
  function monthsAll() { try { var o = JSON.parse(localStorage.getItem(LS_MONTHS) || '{}'); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; } }
  function monthsSave(o) { try { localStorage.setItem(LS_MONTHS, JSON.stringify(o)); } catch (e) {} }
  function snapshot(list) {
    if (!list || !list.length) return;
    var o = monthsAll();
    var key = (list[0].checkedAt || new Date().toISOString().slice(0, 10)).slice(0, 7);
    if (!o[key]) o[key] = { files: {} };
    if (!o[key].files) o[key].files = {};
    list.forEach(function (inv) {
      var m = fileMoney(inv);
      var fk = String(inv.fileName || '') + '|' + String(inv.sheetName || '') + '|' + String(inv.hdr.invoiceNo || '');
      o[key].files[fk] = {
        net: r2(nz(inv.sums && inv.sums.net)),
        vat: r2(nz(inv.sums && ((inv.sums.expVat != null) ? inv.sums.expVat : inv.sums.vat))),
        risk: m.total, arith: m.arith, findings: (inv.findings || []).length,
        bad: (inv.findings || []).filter(function (f) { return f.sev === 'bad'; }).length,
        cur: curI(inv), ts: inv.checkedAt || ''
      };
    });
    monthsSave(o);
  }
  function monthTotals(key) {
    var o = monthsAll(), m = o[key];
    var t = { net: 0, vat: 0, risk: 0, arith: 0, invoices: 0, findings: 0, bad: 0, cur: '' };
    if (!m || !m.files) return t;
    Object.keys(m.files).forEach(function (k) {
      var f = m.files[k];
      t.net += nz(f.net); t.vat += nz(f.vat); t.risk += nz(f.risk); t.arith += nz(f.arith);
      t.invoices++; t.findings += nz(f.findings); t.bad += nz(f.bad);
      if (!t.cur && f.cur) t.cur = f.cur;
    });
    t.net = r2(t.net); t.vat = r2(t.vat); t.risk = r2(t.risk); t.arith = r2(t.arith);
    return t;
  }
  function prevKey(key) {
    var p = String(key).split('-'), y = Number(p[0]), m = Number(p[1]) - 1;
    if (m < 1) { m = 12; y--; }
    return y + '-' + ('0' + m).slice(-2);
  }
  MV.monthTotals = monthTotals;

  /* ---------- 5) التقرير التنفيذي ---------- */
  function execReport() {
    var list = currentList();
    if (!list.length) { alert(T('افحص ملف الأول.', 'Check a file first.')); return; }
    var inv = list[0];
    var key = (inv.checkedAt || new Date().toISOString().slice(0, 10)).slice(0, 7);
    var now = monthTotals(key), before = monthTotals(prevKey(key));
    var m = listMoney(list);
    var tops = [];
    list.forEach(function (i) {
      (i.findings || []).forEach(function (f) {
        var mm = moneyOfFinding(i, f);
        if (mm.amt > 0) tops.push({ amt: mm.amt, type: f.type, row: f.row, inv: i });
      });
    });
    tops.sort(function (a, b) { return b.amt - a.amt; });
    tops = tops.slice(0, 3);
    var trend = '';
    if (before.invoices) {
      var d = now.risk - before.risk;
      trend = T('الشهر الذي فات كان المال على المحك {p}، والشهر هذا {n}: {w}.',
        'Last month the money at stake was {p}, this month {n}: {w}.',
        { p: fm(before.risk, inv), n: fm(now.risk, inv), w: d > 0 ? T('زاد', 'up') : d < 0 ? T('قل', 'down') : T('مثل ما هو', 'flat') });
    } else {
      trend = T('لا يوجد شهر سابق متسجل على الجهاز هذا، فالمقارنة هتظهر من الشهر الجاي.', 'No earlier month is recorded on this device, so the comparison appears next month.');
    }
    var cur = m.cur || '';
    var bullets = [];
    bullets.push(T('قيمة الفواتير التي فُحصت {v}{c}، والضريبة {t}.', 'Invoices checked {v}{c}, VAT {t}.', { v: fm(now.net || 0, inv), c: cur ? ' ' + cur : '', t: fm(now.vat, inv) }));
    bullets.push(T('المال على المحك {r}، منها فروق حسابية {a}.', 'Money at stake {r}, of which arithmetic gaps {a}.', { r: fm(m.total, inv), a: fm(m.arith, inv) }));
    bullets.push(T('{n} ملاحظة على {f} فاتورة، منها {b} خطأ مؤكد.', '{n} notes across {f} invoice(s), {b} confirmed errors.', { n: (now.findings || list.reduce(function (a, i) { return a + i.findings.length; }, 0)), f: (now.invoices || list.length), b: (now.bad || list.reduce(function (a, i) { return a + i.findings.filter(function (x) { return x.sev === 'bad'; }).length; }, 0)) }));
    if (tops.length) bullets.push(T('أكبر بند: {t} بمبلغ {a}.', 'Biggest item: {t}, {a}.', { t: tops[0].type, a: fmc(tops[0].amt, inv) }));
    var rows = tops.map(function (x) {
      return '<tr><td>' + E(x.type) + '</td><td>' + E(x.row == null ? T('الفاتورة', 'invoice') : T('سطر {r}', 'row {r}', { r: x.row })) + '</td><td class="n">' + E(fm(x.amt, inv)) + '</td></tr>';
    }).join('') || '<tr><td colspan="3" style="text-align:center">' + E(T('لا يوجد بنود عليها مبلغ.', 'No money items.')) + '</td></tr>';
    var html = '<!doctype html><html dir="' + (window.document.documentElement.lang === 'ar' ? 'rtl' : 'ltr') + '" lang="' + (window.document.documentElement.lang || 'ar') + '"><head><meta charset="utf-8"><title>'
      + E(T('تقرير تنفيذي — مدقق', 'Executive report — Mudaqqiq')) + '</title><style>'
      + 'body{font:15px/1.7 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;margin:28px;color:#111}'
      + 'h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:22px 0 8px;color:#0A5C43}'
      + '.sub{color:#667;font-size:12.5px;margin-bottom:16px}'
      + '.kpis{display:flex;gap:10px;flex-wrap:wrap;margin:0 0 6px}'
      + '.kpi{border:1px solid #e3e7ea;border-radius:12px;padding:10px 13px;min-width:140px}'
      + '.kpi b{display:block;font-size:19px;font-variant-numeric:tabular-nums}.kpi span{font-size:11.5px;color:#667}'
      + 'ul{margin:6px 0 0;padding-inline-start:20px}li{margin:3px 0}'
      + 'table{width:100%;border-collapse:collapse;font-size:13px}th,td{border-bottom:1px solid #e9ecef;padding:6px 4px;text-align:right}th{background:#f7f9f8;font-size:11.5px;color:#667}'
      + '.n{font-variant-numeric:tabular-nums}.foot{margin-top:24px;font-size:11px;color:#889}'
      + '.big{background:#0A5C43;color:#fff;border-radius:12px;padding:12px 15px;margin:14px 0;font-size:14px}'
      + '@media print{body{margin:14mm}}'
      + '</style></head><body>'
      + '<h1>' + E(T('تقرير تنفيذي — مدقق', 'Executive report — Mudaqqiq')) + '</h1>'
      + '<div class="sub">' + E(T('الشهر', 'Month')) + ' ' + E(key) + ' · ' + E(T('أُنشئ', 'generated')) + ' ' + E(new Date().toISOString().slice(0, 10)) + '</div>'
      + '<div class="big"><b>' + E(T('المال على المحك', 'Money at stake')) + ': ' + E(fmc(m.total, inv)) + '</b> — ' + E(T('من قيمة فواتير {v}{c} اتفحصت.', 'out of {v}{c} of invoices checked.', { v: fm(now.net || 0, inv), c: cur ? ' ' + cur : '' })) + '</div>'
      + '<div class="kpis">'
      + '<div class="kpi"><b>' + E(fm(now.net || 0, inv)) + '</b><span>' + E(T('قيمة الفواتير', 'Invoice value')) + ' ' + E(cur) + '</span></div>'
      + '<div class="kpi"><b>' + E(fm(now.vat || 0, inv)) + '</b><span>' + E(T('الضريبة', 'VAT')) + '</span></div>'
      + '<div class="kpi"><b>' + E(fm(m.exposure, inv)) + '</b><span>' + E(T('مبلغ معرّض للخطر', 'Exposed')) + '</span></div>'
      + '<div class="kpi"><b>' + E(fm(m.arith, inv)) + '</b><span>' + E(T('فروق حسابية', 'Arithmetic gaps')) + '</span></div>'
      + '<div class="kpi"><b>' + E(String(now.invoices || list.length)) + '</b><span>' + E(T('فاتورة', 'invoices')) + '</span></div>'
      + '<div class="kpi"><b>' + E(String(now.findings || 0)) + '</b><span>' + E(T('ملاحظة', 'notes')) + '</span></div>'
      + '</div>'
      + '<h2>' + E(T('في دقيقة', 'In one minute')) + '</h2><ul>' + bullets.map(function (b) { return '<li>' + E(b) + '</li>'; }).join('') + '</ul>'
      + '<h2>' + E(T('الاتجاه', 'Trend')) + '</h2><div>' + E(trend) + '</div>'
      + '<h2>' + E(T('أكبر 3 بنود بالأموال', 'Top 3 money items')) + '</h2>'
      + '<table><thead><tr><th>' + E(T('الملاحظة', 'Note')) + '</th><th>' + E(T('المكان', 'Where')) + '</th><th>' + E(T('المبلغ', 'Amount')) + '</th></tr></thead><tbody>' + rows + '</tbody></table>'
      + '<div class="foot">' + E(T('كل الأرقام محسوبة من ملفاتك داخل المتصفح. لا توجد بيانات طلعت من جهازك.', 'Every figure is computed from your files inside the browser. No data left your device.')) + '</div>'
      + '</body></html>';
    var w = window.open('', '_blank');
    if (!w) { alert(T('المتصفح منع فتح صفحة التقرير. اسمح بالنوافذ المنبثقة وجرّب مرة أخرى.', 'The browser blocked the report window. Allow pop-ups and try again.')); return; }
    w.document.open(); w.document.write(html); w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 400);
  }
  MV.execReport = execReport;

  /* ---------- 3) البدائل ---------- */
  var LS_SCEN = 'madq.scen.v1';
  function scenLoad() {
    try { var o = JSON.parse(localStorage.getItem(LS_SCEN) || 'null'); if (o && o.rows && o.rows.length) return o; } catch (e) {}
    return { rows: [
      { name: T('الخطة الحالية', 'Current plan'), price: 100, cost: 60, vol: 300, fixed: 8000 },
      { name: T('بديل أ', 'Option A'), price: 110, cost: 60, vol: 250, fixed: 8000 },
      { name: T('بديل ب', 'Option B'), price: 90, cost: 52, vol: 450, fixed: 9000 }
    ] };
  }
  function scenSave(o) { try { localStorage.setItem(LS_SCEN, JSON.stringify(o)); } catch (e) {} }

  function scenCalc(r) {
    var price = nz(r.price), cost = nz(r.cost), vol = nz(r.vol), fixed = nz(r.fixed);
    var rev = price * vol, contrib = (price - cost) * vol, profit = contrib - fixed;
    var cm = price - cost;
    var beU = cm > 0 ? fixed / cm : null;
    var beRev = beU == null ? null : beU * price;
    return {
      price: price, cost: cost, vol: vol, fixed: fixed, rev: r2(rev), contrib: r2(contrib), profit: r2(profit),
      margin: rev ? profit / rev * 100 : null, cm: r2(cm), beU: beU == null ? null : Math.ceil(beU),
      beRev: beRev == null ? null : r2(beRev), cushion: (beU && beU > 0) ? (vol / beU - 1) * 100 : null
    };
  }

  function renderScen() {
    var el = document.getElementById('s-mv-scen');
    if (!el) return;
    var st = scenLoad();
    var res = st.rows.map(scenCalc);
    var best = -1;
    res.forEach(function (r, i) { if (best < 0 || r.profit > res[best].profit) best = i; });
    var cur = res[0] || { profit: 0 };
    var rowsHtml = st.rows.map(function (row, i) {
      var r = res[i];
      return '<tr class="' + (i === best ? 'best' : '') + '">'
        + '<td><input data-k="name" data-i="' + i + '" value="' + E(row.name) + '"></td>'
        + '<td><input data-k="price" data-i="' + i + '" type="number" step="any" value="' + E(row.price) + '"></td>'
        + '<td><input data-k="cost" data-i="' + i + '" type="number" step="any" value="' + E(row.cost) + '"></td>'
        + '<td><input data-k="vol" data-i="' + i + '" type="number" step="any" value="' + E(row.vol) + '"></td>'
        + '<td><input data-k="fixed" data-i="' + i + '" type="number" step="any" value="' + E(row.fixed) + '"></td>'
        + '<td class="num">' + E(fm(r.rev)) + '</td>'
        + '<td class="num">' + E(fm(r.profit)) + '</td>'
        + '<td class="num">' + E(r.margin == null ? '·' : pct(r.margin)) + '</td>'
        + '<td class="num">' + E(r.beU == null ? '·' : String(r.beU)) + '</td>'
        + '<td class="num">' + E(r.cushion == null ? '·' : pct(r.cushion)) + '</td>'
        + '</tr>';
    }).join('');
    var diff = res[best].profit - cur.profit;
    var verdict = best === 0
      ? T('خطتك الحالية هي الأفضل بين البدائل: ربح شهري {p}، ونقطة التعادل {b} وحدة. أي بديل تحتاج تزوّد الكمية أو تقلّل التكلفة لكي تكسب أكتر.',
        'Your current plan wins: monthly profit {p}, break-even at {b} units. Any alternative needs more volume or lower cost to beat it.',
        { p: fm(res[0].profit), b: res[0].beU == null ? '·' : res[0].beU })
      : T('البديل «{n}» بيكسب أكتر من خطتك بـ{d} في الشهر: ربح {p} مقابل {c}. ونقطة التعادل له {b} وحدة، أي يحتاج بيع {u} على الأقل.',
        'Option "{n}" beats your plan by {d} a month: profit {p} against {c}. Its break-even is {b} units, so you need at least {u} sales.',
        { n: st.rows[best].name, d: fm(diff), p: fm(res[best].profit), c: fm(cur.profit), b: res[best].beU == null ? '·' : res[best].beU, u: res[best].beU == null ? '·' : res[best].beU });
    el.innerHTML = '<div class="card" style="padding:16px 18px">'
      + '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><h2 class="sec">' + E(T('بدائل خطتك بالأرقام', 'Your plan against alternatives')) + '</h2>'
      + '<span class="chip info">' + E(T('شهري', 'monthly')) + '</span><div style="flex:1"></div>'
      + '<button class="btn ghost" id="mvScenAdd" type="button">' + E(T('زيد بديل', 'Add option')) + '</button>'
      + '<button class="btn ghost" data-go="issues" type="button">' + E(T('ارجع للنتائج', 'Back to results')) + '</button></div>'
      + '<div class="muted" style="font-size:12.5px;margin:6px 0 12px">' + E(T('اكتب سعر البيع والتكلفة المتغيرة للوحدة والكمية في الشهر والتكاليف الثابتة. كل رقم يُحسب فورًا، ولا يوجد شيء تُخرج من الجهاز.', 'Enter the selling price, variable cost per unit, monthly volume and fixed costs. Everything recomputes as you type, and nothing leaves the device.')) + '</div>'
      + '<div style="overflow:auto"><table class="mv-tbl"><thead><tr>'
      + '<th>' + E(T('البديل', 'Option')) + '</th><th>' + E(T('السعر', 'Price')) + '</th><th>' + E(T('تكلفة الوحدة', 'Unit cost')) + '</th><th>' + E(T('الكمية/شهر', 'Volume/mo')) + '</th><th>' + E(T('ثابت/شهر', 'Fixed/mo')) + '</th>'
      + '<th class="num">' + E(T('الإيراد', 'Revenue')) + '</th><th class="num">' + E(T('الربح', 'Profit')) + '</th><th class="num">' + E(T('هامش الربح', 'Margin')) + '</th><th class="num">' + E(T('التعادل (وحدة)', 'Break-even (units)')) + '</th><th class="num">' + E(T('أمان فوق التعادل', 'Cushion over break-even')) + '</th>'
      + '</tr></thead><tbody>' + rowsHtml + '</tbody></table></div>'
      + '<div class="mv-verdict"><b>' + E(T('الحكم: ', 'Verdict: ')) + '</b>' + E(verdict) + '</div>'
      + '</div>';
    el.querySelectorAll('input[data-k]').forEach(function (inp) {
      inp.onchange = function () {
        var i = Number(inp.dataset.i), k = inp.dataset.k;
        st.rows[i][k] = (k === 'name') ? inp.value : nz(inp.value);
        scenSave(st); renderScen();
      };
    });
    var add = document.getElementById('mvScenAdd');
    if (add) add.onclick = function () {
      if (st.rows.length >= 5) return;
      st.rows.push({ name: T('بديل ', 'Option ') + st.rows.length, price: 100, cost: 60, vol: 300, fixed: 8000 });
      scenSave(st); renderScen();
    };
    bindGoExt(el);
  }

  /* ---------- 4) التوقع من تاريخ المبيعات ---------- */
  var LS_FC = 'madq.fc.v1';
  function fcLoad() { try { return JSON.parse(localStorage.getItem(LS_FC) || '""') || ''; } catch (e) { return ''; } }
  function fcSave(s) { try { localStorage.setItem(LS_FC, JSON.stringify(s)); } catch (e) {} }

  function parseHistory(txt) {
    var out = [];
    String(txt || '').split(/[\n\r]+/).forEach(function (line) {
      var s = line.trim(); if (!s) return;
      var m = s.match(/^(\d{4})[-\/.](\d{1,2})\s*[,;\t ]\s*(-?[\d.,]+)\s*$/);
      if (!m) return;
      var y = Number(m[1]), mo = Number(m[2]), v = nz(m[3].replace(/,/g, ''));
      if (mo < 1 || mo > 12) return;
      out.push({ k: y + '-' + ('0' + mo).slice(-2), y: y, m: mo, v: v });
    });
    out.sort(function (a, b) { return a.k < b.k ? -1 : a.k > b.k ? 1 : 0; });
    var seen = {};
    return out.filter(function (p) { if (seen[p.k]) return false; seen[p.k] = 1; return true; });
  }

  function fcCalc(pts) {
    var n = pts.length;
    if (n < 3) return { ok: false, need: 3 - n };
    var sx = 0, sy = 0, sxx = 0, sxy = 0;
    pts.forEach(function (p, i) { sx += i; sy += p.v; sxx += i * i; sxy += i * p.v; });
    var den = n * sxx - sx * sx;
    var b = den ? (n * sxy - sx * sy) / den : 0;
    var a = (sy - b * sx) / n;
    var trend = pts.map(function (p, i) { return a + b * i; });
    var resid = pts.map(function (p, i) { return p.v - trend[i]; });
    var sd = Math.sqrt(resid.reduce(function (s, r) { return s + r * r; }, 0) / Math.max(1, n - 2));
    var seasonal = {}, hasSeason = false;
    if (n >= 24) {
      var idx = {};
      pts.forEach(function (p, i) {
        if (trend[i] > 0) { (idx[p.m] = idx[p.m] || []).push(p.v / trend[i]); }
      });
      Object.keys(idx).forEach(function (m) { seasonal[m] = idx[m].reduce(function (s, v) { return s + v; }, 0) / idx[m].length; });
      hasSeason = true;
    } else if (n >= 12) {
      var byM = {};
      pts.forEach(function (p, i) { if (trend[i] > 0) (byM[p.m] = byM[p.m] || []).push(p.v / trend[i]); });
      var cnt = 0;
      Object.keys(byM).forEach(function (m) { seasonal[m] = byM[m].reduce(function (s, v) { return s + v; }, 0) / byM[m].length; cnt++; });
      hasSeason = cnt >= 6;
    }
    var last = pts[n - 1];
    var out = [];
    for (var k = 1; k <= 6; k++) {
      var mm = last.m + k, yy = last.y;
      while (mm > 12) { mm -= 12; yy++; }
      var t = n - 1 + k;
      var base = a + b * t;
      var f = hasSeason && seasonal[mm] ? seasonal[mm] : 1;
      var val = base * f;
      out.push({ k: yy + '-' + ('0' + mm).slice(-2), v: r2(val), lo: r2(val - 1.28 * sd), hi: r2(val + 1.28 * sd) });
    }
    return { ok: true, a: a, b: b, sd: sd, seasonal: seasonal, hasSeason: hasSeason, fc: out, n: n, last: last };
  }

  function renderFc() {
    var el = document.getElementById('s-mv-fc');
    if (!el) return;
    var txt = fcLoad();
    var pts = parseHistory(txt);
    var res = fcCalc(pts);
    var out = '';
    if (!res.ok) {
      out = '<div class="mv-verdict">' + E(T('يحتاج {n} شهر على الأقل. اكتب كل شهر في سطر: 2026-01, 12000', 'Needs at least {n} months. One month per line: 2026-01, 12000', { n: res.need + pts.length })) + '</div>';
    } else {
      var maxV = Math.max.apply(null, pts.map(function (p) { return p.v; }).concat(res.fc.map(function (f) { return f.hi; })));
      var H = 96;
      var bars = pts.slice(-12).map(function (p) {
        return '<div class="b"><i style="height:' + Math.max(2, Math.round(p.v / maxV * H)) + 'px"></i><span>' + E(p.k.slice(2)) + '</span></div>';
      }).join('') + res.fc.map(function (f) {
        return '<div class="b fc"><i style="height:' + Math.max(2, Math.round(f.v / maxV * H)) + 'px"></i><span>' + E(f.k.slice(2)) + '</span></div>';
      }).join('');
      var rows = res.fc.map(function (f) {
        return '<tr><td>' + E(f.k) + '</td><td class="num">' + E(fm(f.v)) + '</td><td class="num">' + E(fm(f.lo)) + '</td><td class="num">' + E(fm(f.hi)) + '</td></tr>';
      }).join('');
      var dir = res.b > 0 ? T('بيزيد', 'rising') : res.b < 0 ? T('بيقل', 'falling') : T('ثابت', 'flat');
      var se = '';
      if (res.hasSeason) {
        var bestM = null, worstM = null;
        Object.keys(res.seasonal).forEach(function (m) {
          if (bestM == null || res.seasonal[m] > res.seasonal[bestM]) bestM = m;
          if (worstM == null || res.seasonal[m] < res.seasonal[worstM]) worstM = m;
        });
        se = T('الموسمية داخلة في الحساب: شهر {a} أعلى من الاتجاه بـ{p}%، وشهر {b} أقل بـ{q}%.',
          'Seasonality is included: month {a} runs {p}% above trend and month {b} {q}% below.',
          { a: bestM, p: Math.round((res.seasonal[bestM] - 1) * 1000) / 10, b: worstM, q: Math.round((1 - res.seasonal[worstM]) * 1000) / 10 });
      } else {
        se = T('الموسمية تحتاج 12 شهرًا على الأقل لتُحسب؛ لديك {n} شهر، فالتوقع على الاتجاه فقط.', 'Seasonality needs at least 12 months; you have {n}, so the forecast uses the trend only.', { n: res.n });
      }
      out = '<div class="mv-bars">' + bars + '</div>'
        + '<div class="mv-verdict"><b>' + E(T('التوقع: ', 'Forecast: ')) + '</b>'
        + E(T('الشهر الجاي {k} حوالي {v}، والاتجاه {d} بمقدار {b} كل شهر. المدى المتوقع (8 من 10 مرات) بين {lo} و{hi}.',
          'Next month {k} is about {v}; the trend is {d} by {b} a month. The likely range (8 times in 10) is {lo} to {hi}.',
          { k: res.fc[0].k, v: fm(res.fc[0].v), d: dir, b: fm(Math.abs(res.b)), lo: fm(res.fc[0].lo), hi: fm(res.fc[0].hi) }))
        + ' ' + E(se) + '</div>'
        + '<div style="overflow:auto;margin-top:12px"><table class="mv-tbl"><thead><tr><th>' + E(T('الشهر', 'Month')) + '</th><th class="num">' + E(T('التوقع', 'Forecast')) + '</th><th class="num">' + E(T('الحد الأدنى', 'Low')) + '</th><th class="num">' + E(T('الحد الأعلى', 'High')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    }
    el.innerHTML = '<div class="card" style="padding:16px 18px">'
      + '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><h2 class="sec">' + E(T('توقع المبيعات من تاريخك', 'Sales forecast from your history')) + '</h2>'
      + '<span class="chip info">' + E(T('بالاتجاه والموسمية', 'trend and seasonality')) + '</span><div style="flex:1"></div>'
      + '<button class="btn ghost" data-go="issues" type="button">' + E(T('ارجع للنتائج', 'Back to results')) + '</button></div>'
      + '<div class="muted" style="font-size:12.5px;margin:6px 0 10px">' + E(T('الصق مبيعاتك شهر بشهر من Excel: سنة-شهر وفاصلة والمبلغ. 12 شهر أحسن شيء، و24 شهر يشغّل الموسمية كاملة.', 'Paste your monthly sales from Excel: year-month, comma, amount. 12 months is good; 24 months turns on full seasonality.')) + '</div>'
      + '<textarea id="mvFcIn" rows="6" style="width:100%;padding:10px 12px;border:1px solid var(--line,#e5e7eb);border-radius:10px;font:inherit;font-size:13px;background:var(--card,#fff);color:inherit" placeholder="2026-01, 12000&#10;2026-02, 13500&#10;2026-03, 12800"></textarea>'
      + '<div style="margin-top:10px"><button class="btn primary" id="mvFcRun" type="button">' + E(T('احسب التوقع', 'Forecast')) + '</button></div>'
      + '<div id="mvFcOut" style="margin-top:14px">' + out + '</div>'
      + '</div>';
    var ta = document.getElementById('mvFcIn');
    if (ta) ta.value = txt;
    var run = document.getElementById('mvFcRun');
    if (run) run.onclick = function () { fcSave(ta.value); renderFc(); };
    bindGoExt(el);
  }

  /* ---------- 8) محرك التحسين ---------- */
  var LS_OPT = 'madq.opt.v1';
  function optLoad() {
    try { var o = JSON.parse(localStorage.getItem(LS_OPT) || 'null'); if (o && o.wh) return o; } catch (e) {}
    return {
      tab: 'wh',
      wh: { stock: [400, 300, 200], demand: [350, 300, 250], cost: [[2, 5, 7], [6, 2, 4], [8, 6, 2]] },
      mix: { budget: 50000, items: [{ name: T('صنف 1', 'Item 1'), cost: 100, price: 150, max: 300 }, { name: T('صنف 2', 'Item 2'), cost: 60, price: 95, max: 400 }, { name: T('صنف 3', 'Item 3'), cost: 240, price: 330, max: 150 }] },
      shift: { demand: [120, 90, 140], workers: [{ name: T('عامل 1', 'Worker 1'), cap: 60, cost: 400 }, { name: T('عامل 2', 'Worker 2'), cap: 80, cost: 520 }, { name: T('عامل 3', 'Worker 3'), cap: 50, cost: 350 }] }
    };
  }
  function optSave(o) { try { localStorage.setItem(LS_OPT, JSON.stringify(o)); } catch (e) {} }

  function solveTransport(supply, demand, cost) {
    var S = supply.slice(), D = demand.slice(), n = S.length, m = D.length, i, j;
    var x = []; for (i = 0; i < n; i++) { x.push([]); for (j = 0; j < m; j++) x[i].push(0); }
    while (true) {
      var best = null;
      for (i = 0; i < n; i++) for (j = 0; j < m; j++) {
        if (S[i] > 1e-9 && D[j] > 1e-9 && (!best || nz(cost[i][j]) < best.c)) best = { i: i, j: j, c: nz(cost[i][j]) };
      }
      if (!best) break;
      var q = Math.min(S[best.i], D[best.j]);
      x[best.i][best.j] += q; S[best.i] -= q; D[best.j] -= q;
    }
    var gx = x.map(function (row) { return row.slice(); });
    for (var it = 0; it < 300; it++) {
      var moved = false;
      for (var i1 = 0; i1 < n; i1++) for (var j1 = 0; j1 < m; j1++) {
        if (x[i1][j1] <= 1e-9) continue;
        for (var i2 = 0; i2 < n; i2++) for (var j2 = 0; j2 < m; j2++) {
          if (i2 === i1 || j2 === j1 || x[i2][j2] <= 1e-9) continue;
          var gain = (nz(cost[i1][j1]) + nz(cost[i2][j2])) - (nz(cost[i1][j2]) + nz(cost[i2][j1]));
          if (gain > 1e-9) {
            var d = Math.min(x[i1][j1], x[i2][j2]);
            x[i1][j1] -= d; x[i2][j2] -= d; x[i1][j2] += d; x[i2][j1] += d; moved = true;
          }
        }
      }
      if (!moved) break;
    }
    var total = 0; for (i = 0; i < n; i++) for (j = 0; j < m; j++) total += x[i][j] * nz(cost[i][j]);
    var g = 0; for (i = 0; i < n; i++) for (j = 0; j < m; j++) g += gx[i][j] * nz(cost[i][j]);
    return { x: x, total: r2(total), greedy: r2(g) };
  }

  function solveMix(items, budget) {
    var plan = items.map(function () { return 0; });
    var left = nz(budget);
    var order = items.map(function (it, i) { return i; }).sort(function (a, b) {
      var ra = nz(items[a].cost) > 0 ? (nz(items[a].price) - nz(items[a].cost)) / nz(items[a].cost) : 0;
      var rb = nz(items[b].cost) > 0 ? (nz(items[b].price) - nz(items[b].cost)) / nz(items[b].cost) : 0;
      return rb - ra;
    });
    order.forEach(function (i) {
      var c = nz(items[i].cost);
      if (c <= 0) return;
      var q = Math.min(Math.floor(left / c), Math.max(0, Math.floor(nz(items[i].max))));
      plan[i] = Math.max(0, q); left -= plan[i] * c;
    });
    function profit(p) { return p.reduce(function (s, q, i) { return s + q * (nz(items[i].price) - nz(items[i].cost)); }, 0); }
    for (var it = 0; it < 200; it++) {
      var bestGain = 0, best = null;
      for (var a = 0; a < items.length; a++) for (var b = 0; b < items.length; b++) {
        if (a === b || plan[a] <= 0) continue;
        var ca = nz(items[a].cost), cb = nz(items[b].cost);
        if (cb <= 0) continue;
        var addQ = Math.floor(ca / cb);
        if (addQ < 1 || plan[b] + addQ > nz(items[b].max)) continue;
        var gain = addQ * (nz(items[b].price) - cb) - 1 * (nz(items[a].price) - ca);
        if (gain > bestGain) { bestGain = gain; best = { a: a, b: b, q: addQ }; }
      }
      if (!best) break;
      plan[best.a] -= 1; plan[best.b] += best.q;
    }
    var spend = plan.reduce(function (s, q, i) { return s + q * nz(items[i].cost); }, 0);
    return { plan: plan, spend: r2(spend), profit: r2(profit(plan)), left: r2(nz(budget) - spend) };
  }

  function solveShift(demand, workers) {
    var rem = demand.map(function (d) { return nz(d); });
    var assign = workers.map(function () { return []; });
    var order = workers.map(function (w, i) { return i; }).sort(function (a, b) {
      var ra = nz(workers[a].cap) > 0 ? nz(workers[a].cost) / nz(workers[a].cap) : 1e9;
      var rb = nz(workers[b].cap) > 0 ? nz(workers[b].cost) / nz(workers[b].cap) : 1e9;
      return ra - rb;
    });
    var cost = 0;
    order.forEach(function (i) {
      var cap = nz(workers[i].cap); if (cap <= 0) return;
      var target = 0;
      for (var j = 1; j < rem.length; j++) if (rem[j] > rem[target]) target = j;
      if (rem[target] <= 0) return;
      var take = Math.min(cap, rem[target]);
      rem[target] -= take;
      assign[i].push({ shift: target, units: take });
      cost += nz(workers[i].cost);
    });
    return { assign: assign, rem: rem, cost: r2(cost), covered: demand.map(function (d, i) { return r2(nz(d) - rem[i]); }) };
  }

  function renderOpt() {
    var el = document.getElementById('s-mv-opt');
    if (!el) return;
    var st = optLoad();
    var tab = st.tab || 'wh';
    var tabs = [['wh', T('توزيع المخزون', 'Stock allocation')], ['mix', T('مزيج الشراء', 'Purchase mix')], ['shift', T('توزيع الورديات', 'Shift allocation')]];
    var body = '';
    if (tab === 'wh') {
      var w = st.wh, r = solveTransport(w.stock, w.demand, w.cost);
      var totStock = w.stock.reduce(function (a, b) { return a + nz(b); }, 0);
      var totDem = w.demand.reduce(function (a, b) { return a + nz(b); }, 0);
      var naive = 0; w.demand.forEach(function (d, j) { naive += nz(d) * Math.min.apply(null, w.cost.map(function (row) { return nz(row[j]); })); });
      var grid = '';
      for (var i = 0; i < 3; i++) {
        grid += '<tr><td>' + E(T('مخزن ', 'Warehouse ') + (i + 1)) + '</td>'
          + '<td><input data-w="stock" data-i="' + i + '" type="number" step="any" value="' + E(w.stock[i]) + '"></td>';
        for (var j = 0; j < 3; j++) {
          grid += '<td><input data-w="cost" data-i="' + i + '" data-j="' + j + '" type="number" step="any" value="' + E(w.cost[i][j]) + '"></td>';
        }
        grid += '<td class="num">' + E(fm0(r.x[i].reduce(function (a, b) { return a + b; }, 0))) + '</td>'
          + '<td class="num">' + E(fm(r.x[i].reduce(function (a, b, j) { return a + b * nz(w.cost[i][j]); }, 0))) + '</td></tr>';
      }
      body = '<div class="muted" style="font-size:12.5px;margin:6px 0 10px">' + E(T('المخزون المتاح في كل مستودع، والطلب في كل نقطة، وتكلفة نقل الوحدة من كل مستودع لكل نقطة.', 'Stock available at each warehouse, demand at each point, and the cost to move one unit from each warehouse to each point.')) + '</div>'
        + '<div style="overflow:auto"><table class="mv-tbl"><thead><tr><th></th><th>' + E(T('المخزون', 'Stock')) + '</th><th>' + E(T('تكلفة ← نقطة 1', 'Cost → point 1')) + '</th><th>' + E(T('تكلفة ← نقطة 2', 'Cost → point 2')) + '</th><th>' + E(T('تكلفة ← نقطة 3', 'Cost → point 3')) + '</th><th class="num">' + E(T('هيوصل', 'Shipped')) + '</th><th class="num">' + E(T('تكلفته', 'Cost')) + '</th></tr></thead><tbody>' + grid + '</tbody></table></div>'
        + '<div style="display:flex;gap:12px;flex-wrap:wrap;margin:12px 0 0">'
        + w.demand.map(function (d, j) {
          return '<div class="mv-grid" style="flex:1;min-width:140px"><label>' + E(T('الطلب — نقطة ', 'Demand — point ') + (j + 1)) + '</label><input data-w="demand" data-j="' + j + '" type="number" step="any" value="' + E(d) + '"></div>';
        }).join('') + '</div>'
        + '<div class="mv-verdict"><b>' + E(T('الخطة: ', 'Plan: ')) + '</b>'
        + E(T('تكلفة النقل {c}، وهذه أقل خطة لقيتها. أقل من كذلك مستحيل لو المخزون غير في المكان الغلط: لو كل نقطة اتجابت من أرخص مستودع ليها من غير مراعاة المخزون كانت {n}، والفرق {d} سببه إن المخزون غير موجود في المستودع الأرخص. المخزون {st} والطلب {dm}{short}',
          'Transport cost {c}, the cheapest plan found. It cannot go lower while stock sits in the wrong place: serving every point from its cheapest warehouse with no stock limit would cost {n}, and the {d} gap is the stock that is not in the cheapest warehouse. Stock {st}, demand {dm}{short}',
          { c: fm(r.total), n: fm(naive), d: fm(Math.max(0, r.total - naive)), st: fm0(totStock), dm: fm0(totDem),
            short: totStock < totDem ? T(' — فيه نقص {x} وحدة لن يتغطى.', ' — a shortfall of {x} units cannot be covered.', { x: fm0(totDem - totStock) }) : '' }))
        + '</div>';
    } else if (tab === 'mix') {
      var mx = st.mix, sol = solveMix(mx.items, mx.budget);
      var rows = mx.items.map(function (it, i) {
        return '<tr><td><input data-m="name" data-i="' + i + '" value="' + E(it.name) + '"></td>'
          + '<td><input data-m="cost" data-i="' + i + '" type="number" step="any" value="' + E(it.cost) + '"></td>'
          + '<td><input data-m="price" data-i="' + i + '" type="number" step="any" value="' + E(it.price) + '"></td>'
          + '<td><input data-m="max" data-i="' + i + '" type="number" step="any" value="' + E(it.max) + '"></td>'
          + '<td class="num">' + E(String(sol.plan[i])) + '</td>'
          + '<td class="num">' + E(fm(sol.plan[i] * (nz(it.price) - nz(it.cost)))) + '</td></tr>';
      }).join('');
      body = '<div class="muted" style="font-size:12.5px;margin:6px 0 10px">' + E(T('الميزانية المتوفرة لديك، وتكلفة وسعر وأقصى كمية لكل صنف. المحرك يوزّع الميزانية على أعلى ربح.', 'Your budget, and each item cost, price and maximum quantity. The engine spreads the budget for the highest profit.')) + '</div>'
        + '<div class="mv-grid" style="max-width:280px;margin-bottom:10px"><label>' + E(T('الميزانية', 'Budget')) + '</label><input id="mvMixBud" type="number" step="any" value="' + E(mx.budget) + '"></div>'
        + '<div style="overflow:auto"><table class="mv-tbl"><thead><tr><th>' + E(T('الصنف', 'Item')) + '</th><th>' + E(T('التكلفة', 'Cost')) + '</th><th>' + E(T('سعر البيع', 'Price')) + '</th><th>' + E(T('أقصى كمية', 'Max qty')) + '</th><th class="num">' + E(T('الكمية في الخطة', 'Planned qty')) + '</th><th class="num">' + E(T('ربحها', 'Profit')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        + '<div class="mv-verdict"><b>' + E(T('أفضل مزيج لقيته: ', 'Best mix found: ')) + '</b>'
        + E(T('ربح {p}، ومصروف {s} من ميزانية {b}، وفاضل {l} غير مستخدم.',
          'Profit {p}, spending {s} of {b}, with {l} unused.',
          { p: fm(sol.profit), s: fm(sol.spend), b: fm(nz(mx.budget)), l: fm(sol.left) })) + '</div>'
        + '<div style="margin-top:10px"><button class="btn ghost" id="mvMixAdd" type="button">' + E(T('زيد صنف', 'Add item')) + '</button></div>';
    } else {
      var sh = st.shift, so = solveShift(sh.demand, sh.workers);
      var wrows = sh.workers.map(function (wk, i) {
        return '<tr><td><input data-s="name" data-i="' + i + '" value="' + E(wk.name) + '"></td>'
          + '<td><input data-s="cap" data-i="' + i + '" type="number" step="any" value="' + E(wk.cap) + '"></td>'
          + '<td><input data-s="cost" data-i="' + i + '" type="number" step="any" value="' + E(wk.cost) + '"></td>'
          + '<td class="num">' + E(so.assign[i].map(function (a) { return T('وردية ', 'shift ') + (a.shift + 1) + ' (' + a.units + ')'; }).join(' · ') || '·') + '</td></tr>';
      }).join('');
      var drows = sh.demand.map(function (d, j) {
        return '<tr><td>' + E(T('وردية ', 'Shift ') + (j + 1)) + '</td><td><input data-sd="' + j + '" type="number" step="any" value="' + E(d) + '"></td>'
          + '<td class="num">' + E(String(so.covered[j])) + '</td><td class="num">' + E(String(r2(nz(d) - so.covered[j]))) + '</td></tr>';
      }).join('');
      var shortT = so.rem.reduce(function (a, b) { return a + nz(b); }, 0);
      body = '<div class="muted" style="font-size:12.5px;margin:6px 0 10px">' + E(T('الطلب في كل وردية، والعمال المتاحين بقدرة كل واحد وتكلفته. المحرك يوزّعهم على أرخص تغطية.', 'Demand per shift, and the workers available with each one capacity and cost. The engine allocates them for the cheapest cover.')) + '</div>'
        + '<div style="overflow:auto"><table class="mv-tbl"><thead><tr><th>' + E(T('الوردية', 'Shift')) + '</th><th>' + E(T('الطلب', 'Demand')) + '</th><th class="num">' + E(T('متغطي', 'Covered')) + '</th><th class="num">' + E(T('ناقص', 'Short')) + '</th></tr></thead><tbody>' + drows + '</tbody></table></div>'
        + '<div style="overflow:auto;margin-top:12px"><table class="mv-tbl"><thead><tr><th>' + E(T('العامل', 'Worker')) + '</th><th>' + E(T('القدرة', 'Capacity')) + '</th><th>' + E(T('التكلفة', 'Cost')) + '</th><th class="num">' + E(T('التوزيع', 'Assigned')) + '</th></tr></thead><tbody>' + wrows + '</tbody></table></div>'
        + '<div class="mv-verdict"><b>' + E(T('الخطة: ', 'Plan: ')) + '</b>'
        + E(T('التكلفة {c} لتغطية {d} من الطلب.{s}', 'Cost {c} to cover {d} of the demand.{s}',
          { c: fm(so.cost), d: fm0(sh.demand.reduce(function (a, b) { return a + nz(b); }, 0) - shortT),
            s: shortT > 0 ? T('  فيه نقص {x} غير مغطى — يحتاج عاملًا إضافيًا أو ساعات إضافية.', ' A shortfall of {x} is uncovered — you need another worker or overtime.', { x: fm0(shortT) }) : T(' الطلب كله متغطي.', ' All demand is covered.') }))
        + '</div>';
    }
    el.innerHTML = '<div class="card" style="padding:16px 18px">'
      + '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><h2 class="sec">' + E(T('محرك التحسين', 'Optimisation engine')) + '</h2>'
      + '<span class="chip info">' + E(T('قرارات بأرقام', 'decisions in numbers')) + '</span><div style="flex:1"></div>'
      + '<button class="btn ghost" data-go="issues" type="button">' + E(T('ارجع للنتائج', 'Back to results')) + '</button></div>'
      + '<div class="mv-nav" style="margin:10px 0 4px">' + tabs.map(function (t) {
        return '<button class="btn ' + (tab === t[0] ? 'primary' : 'ghost') + ' sm" data-tab="' + t[0] + '" type="button">' + E(t[1]) + '</button>';
      }).join('') + '</div>'
      + body + '</div>';
    el.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { st.tab = b.dataset.tab; optSave(st); renderOpt(); }; });
    el.querySelectorAll('input[data-w]').forEach(function (inp) {
      inp.onchange = function () {
        var k = inp.dataset.w, i = Number(inp.dataset.i), j = Number(inp.dataset.j);
        if (k === 'stock') st.wh.stock[i] = nz(inp.value);
        else if (k === 'demand') st.wh.demand[j] = nz(inp.value);
        else if (k === 'cost') st.wh.cost[i][j] = nz(inp.value);
        optSave(st); renderOpt();
      };
    });
    el.querySelectorAll('input[data-m]').forEach(function (inp) {
      inp.onchange = function () {
        var k = inp.dataset.m, i = Number(inp.dataset.i);
        st.mix.items[i][k] = (k === 'name') ? inp.value : nz(inp.value);
        optSave(st); renderOpt();
      };
    });
    var bud = el.querySelector('#mvMixBud');
    if (bud) bud.onchange = function () { st.mix.budget = nz(bud.value); optSave(st); renderOpt(); };
    var mixAdd = el.querySelector('#mvMixAdd');
    if (mixAdd) mixAdd.onclick = function () {
      if (st.mix.items.length >= 8) return;
      st.mix.items.push({ name: T('صنف ', 'Item ') + (st.mix.items.length + 1), cost: 100, price: 140, max: 200 });
      optSave(st); renderOpt();
    };
    el.querySelectorAll('input[data-s]').forEach(function (inp) {
      inp.onchange = function () {
        var k = inp.dataset.s, i = Number(inp.dataset.i);
        st.shift.workers[i][k] = (k === 'name') ? inp.value : nz(inp.value);
        optSave(st); renderOpt();
      };
    });
    el.querySelectorAll('input[data-sd]').forEach(function (inp) {
      inp.onchange = function () { st.shift.demand[Number(inp.dataset.sd)] = nz(inp.value); optSave(st); renderOpt(); };
    });
    bindGoExt(el);
  }

  /* ---------- التنقل ---------- */
  var NEW = { 'mv-scen': 's-mv-scen', 'mv-fc': 's-mv-fc', 'mv-opt': 's-mv-opt', 'mv-audit': 's-mv-audit' };

  function goExt(name) {
    var id = NEW[name];
    if (!id) return;
    var el = document.getElementById(id);
    if (!el) return;
    var screens = document.querySelectorAll('.screen');
    for (var i = 0; i < screens.length; i++) screens[i].classList.remove('on');
    el.classList.add('on');
    var steps = document.querySelectorAll('.step');
    for (var j = 0; j < steps.length; j++) steps[j].classList.remove('active');
    var st1 = ST(); if (st1) st1.lastView = name;
    if (name === 'mv-scen') renderScen();
    if (name === 'mv-fc') renderFc();
    if (name === 'mv-opt') renderOpt();
    if (name === 'mv-audit') renderAudit();
    window.scrollTo(0, 0);
  }
  MV.go = goExt;

  function bindGoExt(root) {
    (root || document).querySelectorAll('[data-go]').forEach(function (b) {
      var n = b.dataset.go;
      b.onclick = function () { if (NEW[n]) goExt(n); else if (typeof window.go === 'function') window.go(n); };
    });
  }

  var _go2 = window.go;
  window.go = function (name) {
    if (NEW[name]) { goExt(name); return; }
    return _go2.apply(null, arguments);
  };

  /* ---------- تشغيل ---------- */
  function extraCSS() {
    if (document.getElementById('mvCSS2')) return;
    var st = document.createElement('style');
    st.id = 'mvCSS2';
    st.textContent = ''
      + '.mv-oneline{display:flex;gap:16px;flex-wrap:wrap;align-items:center;border:1px solid #CFE6DC;background:#F3F8F6;border-radius:10px;padding:7px 12px;margin:0 0 12px;font-size:11.5px;color:#20463A}'
      + '.mv-oneline b{font-size:13.5px;font-variant-numeric:tabular-nums}'
      + '@media (max-width:820px){.navrow{flex-wrap:wrap}.navright{flex-wrap:wrap;justify-content:flex-end;row-gap:4px}.brand{flex:0 0 auto}}'
      + '@media print{.mv-oneline{border-color:#bbb;background:#fff}}';
    document.head.appendChild(st);
  }

  function navItems() {
    return [
      ['mv-scen', T('البدائل', 'Options')],
      ['mv-fc', T('التوقع', 'Forecast')],
      ['mv-opt', T('التحسين', 'Optimise')],
      ['mv-audit', T('السجل', 'Log')]
    ];
  }

  /* الأزرار هذه بتترسم مرة واحدة، فلما الزائر يغيّر اللغة من القائمة كانت تفضل بلغة قديمة
     لحد ما يعمل تحديث للصفحة. الآن بنعيد كتابة نصها كل مرة اللغة تتغيّر. */
  function addNav() {
    var nav = document.querySelector('.navright');
    if (!nav) return;
    var items = navItems();
    var before = nav.querySelector('.langsw');
    items.forEach(function (it) {
      var id = 'mvNav-' + it[0];
      var b = document.getElementById(id);
      if (b) { if (b.textContent !== it[1]) b.textContent = it[1]; return; }
      b = document.createElement('button');
      b.className = 'btn link';
      b.type = 'button';
      b.id = id;
      b.textContent = it[1];
      b.onclick = function () { goExt(it[0]); };
      if (before) nav.insertBefore(b, before); else nav.appendChild(b);
    });
  }

  function watchLang() {
    var last = document.documentElement.getAttribute('lang');
    var sel = document.getElementById('mqLang');
    if (sel) sel.addEventListener('change', function () { setTimeout(addNav, 60); });
    if (window.MutationObserver) {
      new MutationObserver(function () {
        var now = document.documentElement.getAttribute('lang');
        if (now !== last) { last = now; addNav(); }
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    }
  }

  function init() {
    try { injectCSS(); extraCSS(); addNav(); watchLang(); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

})();
