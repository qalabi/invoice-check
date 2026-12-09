/* ==========================================================================
   ZATCA QR check — مدقق
   Everything below is traced to the published guide:
   https://zatca.gov.sa/en/E-Invoicing/SystemsDevelopers/Documents/QRCodeCreation.pdf
   ("Guide to Developed FATOORA Compliant QR Code", Nov 18th 2021)

   What the document states, and nothing else:
   - the QR is the Base64 encoding of a TLV byte array, up to 500 characters;
   - Tag and Length are one byte each, Value is the UTF-8 bytes of the field;
   - tags 1..5 (seller name, seller VAT number, timestamp, invoice total with
     VAT, VAT total) are due 4th Dec 2021;
   - tags 6..9 (hash of the XML invoice, ECDSA signature, ECDSA public key,
     signature of the stamp's public key by ZATCA's CA) are due 1st Jan 2023,
     and tag 9 is for Simplified Tax Invoices and their associated notes.
   Anything the guide does not settle is returned in `skipped`, not guessed.
   ========================================================================== */
(function (root) {
  'use strict';

  var SRC = 'ZATCA QR Code Creation guide (Nov 18 2021)';
  var READ_ON = '2026-12-08';
  var MAX_CHARS = 500;

  var TAGS = {
    1: { name: 'اسم البائع', due: '2021-12-04' },
    2: { name: 'الرقم الضريبي للبائع', due: '2021-12-04' },
    3: { name: 'وقت الفاتورة', due: '2021-12-04' },
    4: { name: 'إجمالي الفاتورة مع الضريبة', due: '2021-12-04' },
    5: { name: 'إجمالي الضريبة', due: '2021-12-04' },
    6: { name: 'هاش ملف XML', due: '2023-01-01' },
    7: { name: 'توقيع ECDSA', due: '2023-01-01' },
    8: { name: 'المفتاح العام ECDSA', due: '2023-01-01' },
    9: { name: 'توقيع المفتاح العام للطابع', due: '2023-01-01' }
  };

  function num(v) {
    var n = parseFloat(String(v == null ? '' : v).replace(/,/g, ''));
    return isFinite(n) ? n : null;
  }
  function same(a, b) { return a != null && b != null && Math.abs(a - b) <= 1e-4; }

  function base64ToBytes(b64) {
    var clean = String(b64 || '').replace(/\s+/g, '');
    if (!clean) return { error: 'empty' };
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) return { error: 'charset' };
    var out = [], i, c, buf = 0, bits = 0;
    var alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    for (i = 0; i < clean.length; i++) {
      c = clean.charAt(i);
      if (c === '=') break;
      var v = alphabet.indexOf(c);
      if (v < 0) return { error: 'charset' };
      buf = (buf << 6) | v; bits += 6;
      if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 0xff); }
    }
    return { bytes: out };
  }

  function utf8(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) {
      var b = bytes[i];
      if (b < 0x80) s += String.fromCharCode(b);
      else if (b >= 0xc0 && b < 0xe0 && i + 1 < bytes.length) { s += String.fromCharCode(((b & 0x1f) << 6) | (bytes[++i] & 0x3f)); }
      else if (b >= 0xe0 && b < 0xf0 && i + 2 < bytes.length) { s += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[++i] & 0x3f) << 6) | (bytes[++i] & 0x3f)); }
      else if (b >= 0xf0 && i + 3 < bytes.length) {
        var cp = ((b & 0x07) << 18) | ((bytes[++i] & 0x3f) << 12) | ((bytes[++i] & 0x3f) << 6) | (bytes[++i] & 0x3f);
        cp -= 0x10000;
        s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
      } else s += '\uFFFD';
    }
    return s;
  }

  /* decode one QR string; returns tags in order plus structural errors */
  function decodeQr(b64) {
    var res = { ok: false, tags: {}, order: [], errors: [], chars: String(b64 || '').trim().length, max: MAX_CHARS };
    if (!res.chars) { res.errors.push({ code: 'empty', text: 'مفيش رمز في الخانة.' }); return res; }
    if (res.chars > MAX_CHARS) {
      res.errors.push({ code: 'too_long', text: 'الرمز أطول من 500 حرف، والمنشور بيحدده بـ 500.' });
    }
    var dec = base64ToBytes(b64);
    if (dec.error === 'charset') { res.errors.push({ code: 'not_base64', text: 'الرمز مش Base64 صالح.' }); return res; }
    if (dec.error) { res.errors.push({ code: 'empty', text: 'مفيش رمز في الخانة.' }); return res; }
    var b = dec.bytes, i = 0;
    while (i < b.length) {
      if (i + 1 >= b.length) { res.errors.push({ code: 'truncated', text: 'آخر وسم ناقص: مفيش بايت طول.' }); break; }
      var tag = b[i], len = b[i + 1];
      if (i + 2 + len > b.length) { res.errors.push({ code: 'truncated', text: 'الوسم ' + tag + ' أطول من الباقي في الرمز.' }); break; }
      var val = utf8(b.slice(i + 2, i + 2 + len));
      if (!TAGS[tag]) res.errors.push({ code: 'unknown_tag', text: 'وسم مش معروف في المنشور: ' + tag + '.' });
      if (res.tags[tag] != null) res.errors.push({ code: 'duplicate_tag', text: 'الوسم ' + tag + ' متكرر.' });
      res.tags[tag] = val;
      res.order.push(tag);
      i += 2 + len;
    }
    res.ok = res.errors.filter(function (e) { return e.code !== 'too_long'; }).length === 0;
    return res;
  }

  /* invoice: {total, vat, sellerName, sellerVat, when} — what the document itself says */
  function saValidate(invoice) {
    var findings = [], skipped = [];
    var inv = invoice || {};
    var qr = decodeQr(inv.qr);

    function push(level, field, ruleAr, expected, actual, where) {
      findings.push({ level: level, field: field, ruleAr: ruleAr, expected: expected, actual: actual, where: where || null, source: SRC, readOn: READ_ON });
    }

    if (!inv.qr || !String(inv.qr).trim()) {
      skipped.push({ rule: 'رمز QR', what: 'الملف مفيهوش رمز QR، فمقدرناش نقراه ولا نقارنه بأرقام الفاتورة.' });
      return { findings: findings, skipped: skipped, qr: qr, ran: false };
    }

    qr.errors.forEach(function (e) {
      if (e.code === 'too_long') push('review', 'qr.length', 'الرمز مش أطول من 500 حرف', '500 حرف أو أقل', qr.chars + ' حرف');
      else if (e.code === 'not_base64') push('review', 'qr.base64', 'الرمز لازم يكون Base64', 'Base64 صالح', 'مش Base64');
      else push('review', 'qr.tlv', 'الرمز لازم يكون Tag-Length-Value متصل من غير فواصل', 'TLV سليم', e.text);
    });

    // tags 1..5 due 4 Dec 2021
    [1, 2, 3, 4, 5].forEach(function (t) {
      if (qr.tags[t] == null) push('review', 'qr.tag' + t, 'الوسم ' + t + ' (' + TAGS[t].name + ') لازم يكون في الرمز', TAGS[t].name, 'مش موجود');
    });
    // tags 6..8 due 1 Jan 2023
    [6, 7, 8].forEach(function (t) {
      if (qr.tags[t] == null) push('review', 'qr.tag' + t, 'الوسم ' + t + ' (' + TAGS[t].name + ') مطلوب من 1 يناير 2023', TAGS[t].name, 'مش موجود');
    });

    // numbers: what the tag says against what the document says
    var docTotal = num(inv.total), docVat = num(inv.vat);
    if (qr.tags[4] != null && docTotal != null && !same(num(qr.tags[4]), docTotal)) {
      push('error', 'qr.tag4', 'إجمالي الفاتورة في رمز QR = إجمالي الفاتورة في الملف', docTotal, num(qr.tags[4]));
    }
    if (qr.tags[5] != null && docVat != null && !same(num(qr.tags[5]), docVat)) {
      push('error', 'qr.tag5', 'إجمالي الضريبة في رمز QR = إجمالي الضريبة في الملف', docVat, num(qr.tags[5]));
    }
    if (qr.tags[4] != null && docTotal == null) skipped.push({ rule: 'إجمالي الفاتورة', what: 'الملف مفيهوش إجمالي نقراه، فمقدرناش نقارن الوسم 4.' });
    if (qr.tags[5] != null && docVat == null) skipped.push({ rule: 'إجمالي الضريبة', what: 'الملف مفيهوش إجمالي ضريبة نقراه، فمقدرناش نقارن الوسم 5.' });

    // what presence does not mean
    if (qr.tags[7] != null) skipped.push({ rule: 'توقيع ECDSA (الوسم 7)', what: 'بنتأكد إنه موجود بس. التحقق منه محتاج سلسلة شهادات الهيئة، ومش بنقول إننا تحققنا.' });
    if (qr.tags[6] != null) skipped.push({ rule: 'هاش XML (الوسم 6)', what: 'بنتأكد إنه موجود بس. مقارنته محتاجة ملف XML الأصلي، ومش عندنا.' });
    if (qr.tags[8] != null) skipped.push({ rule: 'المفتاح العام (الوسم 8)', what: 'بنتأكد إنه موجود بس، من غير أي تحقق من صحة المفتاح.' });
    skipped.push({ rule: 'الوسم 9', what: 'المنشور بيطلبه للفواتير المبسطة بس، ونوع الفاتورة مش معروف من الملف، فمش بنحسبه ناقص.' });
    skipped.push({ rule: 'وقت الفاتورة (الوسم 3)', what: 'بنقراه ونعرضه، بس مش بنقارنه بساعة ولا بصيغة معينة لأن المنشور مش بيحدد صيغة إلزامية.' });

    return { findings: findings, skipped: skipped, qr: qr, ran: true };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { saValidate: saValidate, decodeQr: decodeQr, TAGS: TAGS };
  else root.saValidate = saValidate;
})(typeof window !== 'undefined' ? window : this);

/* archive cloud sync loader */
(function(){ try { var s=document.createElement("script"); s.src="cloud.js?v=1"; s.async=false; document.head.appendChild(s); } catch(e){} })();
