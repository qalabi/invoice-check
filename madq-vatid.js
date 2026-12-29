/* ==========================================================================
   مدقق — تحقق شكل الرقم الضريبي (VAT ID format).
   لا يوجد اتصال بأي خدمة تحقق، ولا ادعاء بأن الرقم «صالح»: اللي بنقوله هو
   هل الشكل مطابق للبنية الموثقة، أو غير مطابق، أو لا نعرف.
   البنية مأخوذة من قواعد صيغ أرقام ضريبة القيمة المضافة المنشورة علنًا
   (EU VIES: https://ec.europa.eu/taxation_customs/vies/) — وأي بادئة غير
   موجودة في الجدول تظهر «غير متحقق»، مش «صحيح».
   ========================================================================== */
(function (global) {
  'use strict';
  var SRC = 'https://ec.europa.eu/taxation_customs/vies/';

  /* البادئات كما هي في VIES: كود فقط، بدون أسماء. */
  var F = {
    AT: { re: /^U\d{8}$/, note: 'U + 8 digits' },
    BE: { re: /^0\d{9}$/, note: '0 + 9 digits' },
    BG: { re: /^\d{9,10}$/, note: '9 or 10 digits' },
    CY: { re: /^\d{8}[A-Z]$/, note: '8 digits + letter' },
    CZ: { re: /^\d{8,10}$/, note: '8 to 10 digits' },
    DE: { re: /^\d{9}$/, note: '9 digits' },
    DK: { re: /^\d{8}$/, note: '8 digits' },
    EE: { re: /^\d{9}$/, note: '9 digits' },
    ES: { re: /^[A-Z0-9]\d{7}[A-Z0-9]$/, note: 'letter/digit + 7 digits + letter/digit' },
    FI: { re: /^\d{8}$/, note: '8 digits' },
    FR: { re: /^[A-Z0-9]{2}\d{9}$/, note: '2 chars + 9 digits' },
    GR: { re: /^\d{9}$/, note: '9 digits' },
    HR: { re: /^\d{11}$/, note: '11 digits' },
    HU: { re: /^\d{8}$/, note: '8 digits' },
    IE: { re: /^\d[A-Z0-9+*]\d{5}[A-Z]$/, note: 'digit + char + 5 digits + letter' },
    IT: { re: /^\d{11}$/, note: '11 digits' },
    LT: { re: /^\d{9}(\d{3})?$/, note: '9 or 12 digits' },
    LU: { re: /^\d{8}$/, note: '8 digits' },
    LV: { re: /^\d{11}$/, note: '11 digits' },
    MT: { re: /^\d{8}$/, note: '8 digits' },
    NL: { re: /^\d{9}B\d{2}$/, note: '9 digits + B + 2 digits' },
    PL: { re: /^\d{10}$/, note: '10 digits' },
    PT: { re: /^\d{9}$/, note: '9 digits' },
    RO: { re: /^\d{2,10}$/, note: '2 to 10 digits' },
    SE: { re: /^\d{12}$/, note: '12 digits' },
    SI: { re: /^\d{8}$/, note: '8 digits' },
    SK: { re: /^\d{10}$/, note: '10 digits' }
  };

  function norm(v) {
    return String(v == null ? '' : v).toUpperCase().replace(/[\s\-.]/g, '');
  }

  /* بيرجّع: {status, prefix, note, source, why}
     status: format-ok | format-bad | unverified | empty */
  function check(value) {
    var v = norm(value);
    if (!v) return { status: 'empty', why: 'no value' };
    var pre = v.slice(0, 2);
    var body = v.slice(2);
    var f = F[pre];
    if (!f) {
      /* ممكن يكون رقم محلي بدون بادئة: مش بنقول غلط، بنقول ما نعرفش. */
      return { status: 'unverified', prefix: '', why: 'no documented prefix in this table', source: SRC };
    }
    var ok = f.re.test(body);
    return {
      status: ok ? 'format-ok' : 'format-bad',
      prefix: pre, note: f.note, source: SRC,
      why: ok ? 'matches ' + f.note : 'does not match ' + f.note
    };
  }

  global.MQ_VATID = { check: check, prefixes: Object.keys(F), source: SRC };
})(window);
