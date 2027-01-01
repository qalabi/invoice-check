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
  function num(n) { try { return Number(n || 0).toLocaleString(isAr() ? 'ar-EG' : 'en-US'); } catch (e) { return String(n); } }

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
    lines.push(T(num(st.invoices) + ' فاتورة', num(st.invoices) + ' invoices'));
    if (st.invoices) lines.push(T(num(st.bad) + ' فيها خطأ (' + (isAr() ? String(st.pct).replace('.', '٫') : st.pct) + '٪)', num(st.bad) + ' with an error (' + st.pct + '%)'));
    if (st.top) lines.push(T('أكتر خطأ متكرر: ' + st.top.label + ' (' + num(st.top.n) + ' مرة)', 'Most repeated: ' + st.top.label + ' (' + num(st.top.n) + ' times)'));
    if (st.topSheet) lines.push(T('أعلى تركيز للأخطاء: ' + st.topSheet, 'Most errors in: ' + st.topSheet));

    d.innerHTML =
      '<h2 style="margin:0 0 10px;font-size:19px">' + esc(T('ملفك في سطور', 'Your file in short')) + '</h2>'
      + '<ul style="margin:0 0 10px;padding-inline-start:20px;line-height:1.9">'
      + lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('')
      + '</ul>'
      + '<div style="font-weight:600;margin-bottom:14px">' + esc(T('ده ملفك. مفيش مقارنة بغيره لسه.', 'This is your file. There is no comparison with others yet.')) + '</div>'
      + '<label style="display:flex;gap:8px;align-items:flex-start;line-height:1.7;cursor:pointer">'
      + '<input type="checkbox" id="ocConsent" style="margin-top:4px">'
      + '<span><b>' + esc(T('اسمح لنا نستخدم نتيجة الفحص مجهولة', 'Let us use the check result anonymously')) + '</b></span></label>'
      + '<div style="font-size:13px;color:#5b6678;line-height:1.8;margin:6px 0 4px">'
      + esc(T('بناخد الأرقام بس: أي قاعدة فشلت، وكام مرة، ونوع الملف، ولغتك. مش بناخد الملف، ولا اسمك، ولا اسم عميلك، ولا المبالغ.',
        'We take the numbers only: which rule failed, how often, the file type and your language. We do not take the file, your name, your clients names or the amounts.')) + '</div>'
      + '<div style="font-size:13px;color:#5b6678;line-height:1.8">'
      + esc(T('الاختيار مش بيغيّر نتيجتك.', 'The choice does not change your result.')) + '</div>'
      + '<div id="ocConsentMsg" style="font-size:12.5px;color:#5b6678;margin-top:6px"></div>';
    return d;
  }

  function wire(box, st) {
    var cb = box.querySelector('#ocConsent');
    var msg = box.querySelector('#ocConsentMsg');
    if (!cb) return;
    cb.addEventListener('change', function () {
      if (!cb.checked) { msg.textContent = ''; return; }
      var rows = [];
      Object.keys(st.rules).forEach(function (k) {
        rows.push({ rule_id: st.rules[k].id, fail_count: st.rules[k].n });
      });
      if (!rows.length) rows.push({ rule_id: 'none', fail_count: 0 });
      var payload = rows.map(function (r) {
        return {
          rule_id: r.rule_id, fail_count: r.fail_count, line_count: st.lines,
          file_type: st.fileType, locale: String(navigator.language || ''),
          lang: lang(), ts: new Date().toISOString(), session_id: sid(),
          consent: true, consent_version: CONSENT_VERSION
        };
      });
      window.__mqMarketPayload = payload;   /* للتشخيص: نفس اللي بيتبعت بالحرف */
      if (!ENDPOINT) { msg.textContent = T('الاختيار محفوظ على جهازك. الإرسال غير مفعّل بعد.', 'Your choice is kept on this device. Sending is not enabled yet.'); return; }
      msg.textContent = T('جارٍ الإرسال…', 'Sending…');
      fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: payload }) })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); msg.textContent = T('شكرًا.', 'Thank you.'); })
        .catch(function () { msg.textContent = T('الإرسال ما نجحش. اختيارك محفوظ على جهازك.', 'Sending failed. Your choice is kept on this device.'); });
    });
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
    host.appendChild(box);
    wire(box, st);
  }

  function boot() { try { mount(); } catch (e) {} }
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
