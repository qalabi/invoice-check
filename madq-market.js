/* مدقّق — «ملفك في سطور» + اختيار الموافقة على استخدام النتيجة مجهولة.
   كل الأرقام محسوبة من ملف الزائر في المتصفح. مفيش مقارنة بأي ملف تاني،
   ومفيش رقم سوقي — لأن مفيش بيانات كفاية، وما نخترعش رقمًا.
   الموافقة off افتراضيًا، والزائر هو اللي بيعلمها بنفسه.
   اللي بيتبعت: قاعدة فشلت، كام مرة، عدد السطور، نوع الملف، اللغة، الوقت.
   مش بيتبعت: الملف، اسمه، الأعمدة، المبالغ، الرقم الضريبي، أسماء العملاء، الـIP. */
(function () {
  'use strict';
  if (window.__mqMarket) return;
  window.__mqMarket = 1;

  /* endpoint منفصل عن أي فورم تاني — يُملأ من صاحب الموقع. فاضي = مش بنبعت حاجة. */
  var ENDPOINT = '';
  var CONSENT_VERSION = 1;

  function lang() {
    var l = String(document.documentElement.getAttribute('lang') || '').slice(0, 2).toLowerCase();
    return l || 'ar';
  }
  function isAr() { return lang() === 'ar'; }
  function T(ar, en) { return isAr() ? ar : en; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* صيغة العدد في العربية: ١ مفرد، ٢ مثنى، ٣–١٠ جمع، ١١+ مفرد منصوب */
  function arCount(n, one, two, few, many) {
    n = Number(n) || 0;
    if (!isAr()) return null;
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return few;
    return many;
  }
  function invoicesPhrase(n) {
    n = Number(n) || 0;
    if (isAr()) {
      if (n === 1) return 'فاتورة واحدة';
      if (n === 2) return 'فاتورتان';
      return num(n) + ' ' + (n >= 3 && n <= 10 ? 'فواتير' : 'فاتورة');
    }
    return num(n) + (n === 1 ? ' invoice' : ' invoices');
  }
  function timesPhrase(n) {
    n = Number(n) || 0;
    if (isAr()) {
      if (n === 1) return 'مرة واحدة';
      if (n === 2) return 'مرتين';
      return num(n) + ' ' + (n >= 3 && n <= 10 ? 'مرات' : 'مرة');
    }
    return num(n) + (n === 1 ? ' time' : ' times');
  }
  /* كل رقم في الورقة بيعدّي على Intl: الفاصلة العشرية وعلامة النسبة والجمع
     بيتحددوا من اللغة، مش مكتوبين بالإيد. أرقام لاتينية عشان تطابق باقي الصفحة،
     وعلامة النسبة العربية «٪» في العربي. */
  function nf(opts) {
    var loc = isAr() ? 'ar-EG-u-nu-latn' : 'en-US';
    try { return new Intl.NumberFormat(loc, opts || {}); } catch (e) { return null; }
  }
  function num(n) {
    var f = nf({});
    return f ? f.format(Number(n) || 0) : String(n);
  }
  function pct(n) {
    var f = nf({ style: 'percent', maximumFractionDigits: 1 });
    return f ? f.format((Number(n) || 0) / 100) : String(n) + '%';
  }

  /* معرّف ثابت لكل قاعدة — التسمية العربية هي المفتاح، والمخرَج إنجليزي ثابت */
  var RULE_ID = {
    'كود ناقص': 'missing_item_code',
    'كود فيه حروف': 'code_has_letters',
    'طول الكود غلط': 'code_length',
    'رقم التحقق غلط': 'code_check_digit',
    'كود مكرر': 'duplicate_item_code',
    'سطر مكرر': 'duplicate_line',
    'وصف الصنف ناقص': 'missing_item_description',
    'الوحدة ناقصة': 'missing_unit',
    'الكمية ناقصة': 'missing_quantity',
    'سعر الوحدة ناقص': 'missing_unit_price',
    'سعر سالب': 'negative_price',
    'إجمالي السطر غلط': 'line_total_mismatch',
    'إجمالي الفاتورة غير مطابق': 'invoice_total_mismatch',
    'الإجمالي المستحق غير مطابق': 'amount_due_mismatch',
    'ضريبة الفاتورة غير مطابقة': 'invoice_tax_mismatch',
    'الرقم الضريبي ناقص': 'missing_tax_number',
    'الرقم الضريبي غلط': 'bad_tax_number',
    'الرقم الضريبي فيه حروف': 'tax_number_has_letters',
    'اسم العميل ناقص': 'missing_customer_name',
    'رقم الفاتورة ناقص': 'missing_invoice_number',
    'تاريخ الفاتورة ناقص': 'missing_invoice_date',
    'حرف O بدل صفر': 'letter_o_for_zero',
    'حروف أو مسافات غير طبيعية': 'odd_characters'
  };
  function ruleId(label) {
    var k = String(label || '').trim();
    if (RULE_ID[k]) return RULE_ID[k];
    var base = k.replace(/\s*غير\s*[\d٠-٩٪%]+.*$/, '').trim();
    if (RULE_ID[base]) return RULE_ID[base];
    return 'other';
  }

  /* حالة الفحص في الموقع معرَّفة باسم S في نطاق عام (let) — مش على window.
     بنجرّبها بالاسم الأول، وبعدها window.S كاحتياط. */
  function state() {
    try { if (typeof S !== 'undefined' && S) return S; } catch (e) {}
    return window.S || {};
  }

  function stats() {
    var S = state();
    var invs = (S.invoices || []).filter(function (i) { return i && !i.skip; });
    var lineCount = 0, bad = 0, byRule = {}, bySheet = {};
    invs.forEach(function (inv) {
      var f = (inv.findings || []);
      lineCount += (inv.rows && inv.rows.length) || (inv.hdr && inv.hdr.lineCount) || 0;
      if (f.length) bad++;
      f.forEach(function (x) {
        var id = ruleId(x.type);
        byRule[id] = byRule[id] || { id: id, label: x.type, n: 0 };
        byRule[id].n++;
        var sh = inv.sheetName || inv.fileName || '';
        if (sh) bySheet[sh] = (bySheet[sh] || 0) + 1;
      });
    });
    var top = null;
    Object.keys(byRule).forEach(function (k) { if (!top || byRule[k].n > top.n) top = byRule[k]; });
    var topSheet = null, topSheetN = 0;
    Object.keys(bySheet).forEach(function (k) { if (bySheet[k] > topSheetN) { topSheet = k; topSheetN = bySheet[k]; } });
    return {
      invoices: invs.length, bad: bad, lines: lineCount,
      pct: invs.length ? Math.round((bad * 1000) / invs.length) / 10 : 0,
      top: top, topSheet: topSheet, topSheetN: topSheetN, rules: byRule,
      fileType: fileTypeOf(invs)
    };
  }
  function fileTypeOf(invs) {
    var names = invs.map(function (i) { return String(i.fileName || ''); });
    if (!names.length) return 'unknown';
    if (names.every(function (n) { return /\.xlsx?$/i.test(n); })) return 'xlsx';
    if (names.every(function (n) { return /\.csv$/i.test(n); })) return 'csv';
    return 'mixed';
  }

  function sid() {
    try {
      var k = 'madq:sid';
      var v = sessionStorage.getItem(k);
      if (!v) { v = 's' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); sessionStorage.setItem(k, v); }
      return v;
    } catch (e) { return 'anon'; }
  }

  function card(st) {
    var d = document.createElement('section');
    d.className = 'card';
    d.id = 'ocMarket';
    d.setAttribute('style', 'margin:16px auto;max-width:820px;padding:20px 22px;border:1px solid var(--line,#e3e6ee);border-radius:14px;background:#fff');
    var lines = [];
    lines.push(invoicesPhrase(st.invoices));
    if (st.invoices) {
      var pctTxt = pct(st.pct);
      if (isAr()) {
        if (st.invoices === 1) lines.push('فاتورة واحدة فيها خطأ (' + pctTxt + ')');
        else if (st.bad === 1) lines.push('فاتورة واحدة فيها خطأ (' + pctTxt + ')');
        else if (st.bad === 2) lines.push('فاتورتان فيهما خطأ (' + pctTxt + ')');
        else lines.push(num(st.bad) + ' فيها خطأ (' + pctTxt + ')');
      } else {
        lines.push(num(st.bad) + ' with an error (' + pctTxt + ')');
      }
    }
    if (st.top) lines.push(isAr() ? 'أكثر خطأ تكرارًا: ' + st.top.label + ' (' + timesPhrase(st.top.n) + ')' : 'Most repeated: ' + st.top.label + ' (' + timesPhrase(st.top.n) + ')');
    if (st.topSheet) lines.push(T('أعلى تركيز للأخطاء: ' + st.topSheet, 'Most errors in: ' + st.topSheet));

    d.innerHTML =
      '<h2 style="margin:0 0 10px;font-size:19px">' + esc(T('ملفك في سطور', 'Your file in short')) + '</h2>'
      + '<ul style="margin:0 0 10px;padding-inline-start:20px;line-height:1.9">'
      + lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('')
      + '</ul>'
      + '<div style="font-weight:600;margin-bottom:14px">' + esc(T('هذا ملفك، ولا مقارنة بغيره بعد.', 'This is your file. There is no comparison with others yet.')) + '</div>'
    return d;
  }


  /* نموذج تقرير قبل الرفع: المكتب يشوف اللي هياخده قبل ما يسلّم أي ملف. */
  function sampleCard() {
    var d = document.createElement('section');
    d.className = 'card';
    d.id = 'ocSample';
    d.setAttribute('style', 'margin:0 auto 14px;max-width:820px;padding:18px 20px;border:1px solid #e3e6ee;border-radius:14px;background:#fff');
    d.innerHTML =
      '<div style="font-size:13px;color:#5b6678;margin-bottom:8px">' + esc(T('مدقّق أداة من مجموعة مسار. الملفات تُقرأ في متصفحك ولا تُرفع لأي سيرفر.', 'Mudaqqiq is a Masar Group tool. Files are read in your browser and are not uploaded to any server.')) + '</div>'
      + '<div style="font-weight:600;margin-bottom:10px">' + esc(T('شوف تقرير جاهز قبل ما ترفع', 'See a finished report before you upload')) + '</div>'
      + '<a class="btn" id="ocSampleOpen" href="madq-sample-report.pdf" target="_blank" rel="noopener">' + esc(T('افتح نموذج التقرير', 'Open the sample report')) + '</a> '
      + '<a class="btn ghost" id="ocSampleDl" href="madq-sample-report.pdf" download>' + esc(T('تحميل النموذج (PDF)', 'Download the sample (PDF)')) + '</a>'
      + '<div style="font-size:12.5px;color:#5b6678;margin-top:8px">' + esc(T('ثلاث فواتير وهمية، فيها أخطاء حقيقية: مبلغ سطر غير مطابق، رقم ضريبي ناقص، وبند مكرر.', 'Three made-up invoices with real errors: a line total that does not match, a missing tax number, and a repeated line.')) + '</div>';
    return d;
  }
  function mountSample() {
    if (document.getElementById('ocSample')) return;
    var host = document.getElementById('s-upload');
    if (!host) return;
    var box = sampleCard();
    if (host.parentNode && host.parentNode.insertBefore) host.parentNode.insertBefore(box, host);
    else if (host.insertBefore) host.insertBefore(box, host.firstChild);
  }

  function mount() {
    var st = stats();
    if (!st.invoices) { var old = document.getElementById('ocMarket'); if (old) old.remove(); return; }
    var host = document.getElementById('s-review');
    if (!host) return;
    var box = document.getElementById('ocMarket');
    var sig = [st.invoices, st.bad, st.top ? st.top.id + st.top.n : '', st.topSheet].join('|');
    if (box && box.getAttribute('data-sig') === sig) return;
    if (box) box.remove();
    box = card(st);
    box.setAttribute('data-sig', sig);
    if (host.insertBefore) host.insertBefore(box, host.firstChild); else host.appendChild(box);
  }

  function boot() { try { mountSample(); } catch (e) {} try { mount(); } catch (e) {} }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  setTimeout(boot, 1500);
  setTimeout(boot, 4000);
  window.addEventListener('load', boot);
  /* الفحص بيتم بعد اختيار الملف: نعيد المحاولة مع أي تغيير في الصفحة،
     وبمعدّل ثابت أول دقيقتين — والكارت ما بيتبنيش مرتين (بصمة على الأرقام). */
  document.addEventListener('change', function () { setTimeout(boot, 400); }, true);
  document.addEventListener('click', function () { setTimeout(boot, 400); }, true);
  var ticks = 0;
  var iv = setInterval(function () { boot(); if (++ticks > 30) clearInterval(iv); }, 2000);
  window.MQ_MARKET = { stats: stats, payload: function () { return window.__mqMarketPayload || null; } };
})();
