/* مدقّق — تعرّف تلقائي على مصدر الفاتورة من الملف نفسه.
   بيقرا إشارات من الملف: العملة، IBAN، شكل الرقم الضريبي، العنوان/البلد، مقدمة الهاتف،
   ومعيار الفاتورة (UBL / Peppol / ZUGFeRD-Factur-X / XRechnung / FatturaPA / CII).
   لو الإشارات كفاية بيرجّع بلد واحد، ولو غير كفاية بيرجّع null — والأداة تقول
   إنها غير عارفة وتمشي على «نسبة ضريبة غير مفروضة · طول الرقم الضريبي غير مفروض» بدل ما تخمّن.
   كل الحساب في المتصفح، ولا يوجد أي شيء تُخرج من الجهاز. */
(function () {
  'use strict';

  /* بلد = اسم + إشارات. لا يوجد بلد مفروض: الافتراضي عند الأداة «نسبة ضريبة غير مفروضة · طول الرقم الضريبي غير مفروض». */
  var C = [
    { key:'sa', ar:'ضريبة قيمة مضافة 15% · طول الرقم الضريبي غير مفروض', en:'VAT 15% · tax number length not fixed', iban:'SA', cur:'SAR', vat:15,
      phone:['+966','00966'],
      tax:[[/^3\d{13}3$/, 3, 'رقم ضريبي 15 رقم يبدأ وينتهي بـ 3', '15-digit tax number starting and ending with 3']],
      names:['saudi arabia','ksa','kingdom of saudi arabia','riyadh','jeddah','ضريبة قيمة مضافة 15% · طول الرقم الضريبي غير مفروض','السعوديه','المملكة العربية ضريبة قيمة مضافة 15% · طول الرقم الضريبي غير مفروض','الرياض','جدة'] },

    { key:'ae', ar:'ضريبة قيمة مضافة 5% · طول الرقم الضريبي غير مفروض', en:'VAT 5% · tax number length not fixed', iban:'AE', cur:'AED', vat:5,
      phone:['+971','00971'],
      tax:[[/^1\d{14}$/, 3, 'رقم تسجيل ضريبي 15 رقم يبدأ بـ 1', '15-digit tax registration number starting with 1']],
      names:['united arab emirates','uae','dubai','abu dhabi','sharjah','ضريبة قيمة مضافة 5% · طول الرقم الضريبي غير مفروض','الامارات','دبي','أبوظبي','ابوظبي','الشارقة'] },

    { key:'gb', ar:'ضريبة قيمة مضافة 20% · رقم ضريبي 9 خانة', en:'VAT 20% · tax number 9 digits', iban:'GB', cur:'GBP', vat:20,
      phone:['+44','0044'],
      tax:[[/^GB\d{9}$/, 3, 'رقم ضريبي GB + 9 أرقام', 'VAT number GB + 9 digits'],
           [/^\d{12}$/, 2, 'رقم ضريبي 12 رقم', '12-digit VAT number'],
           [/^\d{9}$/, 1, '9 أرقام (شكل مشترك بين أكتر من بلد)', '9 digits (a shape shared with other countries)']],
      names:['united kingdom','great britain','england','scotland','wales','london','manchester','ضريبة قيمة مضافة 20% · رقم ضريبي 9 خانة','المملكة المتحدة','لندن','إنجلترا','انجلترا'] },

    { key:'de', ar:'ضريبة قيمة مضافة 19% · طول الرقم الضريبي غير مفروض', en:'VAT 19% · tax number length not fixed', iban:'DE', cur:'EUR', vat:19,
      phone:['+49','0049'],
      tax:[[/^DE\d{9}$/, 3, 'رقم ضريبي DE + 9 أرقام', 'VAT number DE + 9 digits'],
           [/^\d{9}$/, 1, '9 أرقام (شكل مشترك بين أكتر من بلد)', '9 digits (a shape shared with other countries)']],
      names:['germany','deutschland','berlin','munich','hamburg','ضريبة قيمة مضافة 19% · طول الرقم الضريبي غير مفروض','المانيا','برلين','ميونخ'] },

    { key:'fr', ar:'ضريبة قيمة مضافة 20% · طول الرقم الضريبي غير مفروض', en:'VAT 20% · tax number length not fixed', iban:'FR', cur:'EUR', vat:20,
      phone:['+33','0033'],
      tax:[[/^FR[A-Z0-9]{2}\d{9}$/, 3, 'رقم ضريبي FR + حرفين + 9 أرقام', 'VAT number FR + 2 characters + 9 digits'],
           [/^[A-Z]{2}\d{9}$/, 2, 'رقم ضريبي حرفين + 9 أرقام', 'VAT number: 2 characters + 9 digits']],
      names:['france','paris','lyon','marseille','ضريبة قيمة مضافة 20% · طول الرقم الضريبي غير مفروض','باريس','ليون'] },

    { key:'tr', ar:'ضريبة قيمة مضافة 20% · طول الرقم الضريبي غير مفروض', en:'VAT 20% · tax number length not fixed', iban:'TR', cur:'TRY', vat:20,
      phone:['+90','0090'],
      tax:[[/^\d{10}$/, 1, '10 أرقام (شكل مشترك مع ضريبة قيمة مضافة 23% · رقم ضريبي 10 خانة)', '10 digits (a shape shared with VAT 23% · tax number 10 digits)']],
      names:['turkey','türkiye','turkiye','istanbul','ankara','izmir','ضريبة قيمة مضافة 20% · طول الرقم الضريبي غير مفروض','اسطنبول','إسطنبول','أنقرة','انقرة'] },

    { key:'it', ar:'ضريبة قيمة مضافة 22% · رقم ضريبي 11 خانة', en:'VAT 22% · tax number 11 digits', iban:'IT', cur:'EUR', vat:22,
      phone:['+39','0039'],
      tax:[[/^IT\d{11}$/, 3, 'رقم ضريبي IT + 11 رقم', 'VAT number IT + 11 digits'],
           [/^\d{11}$/, 2, 'رقم ضريبي 11 رقم', '11-digit VAT number']],
      names:['italy','italia','rome','milan','torino','ضريبة قيمة مضافة 22% · رقم ضريبي 11 خانة','ايطاليا','روما','ميلانو'] },

    { key:'es', ar:'ضريبة قيمة مضافة 21% · طول الرقم الضريبي غير مفروض', en:'VAT 21% · tax number length not fixed', iban:'ES', cur:'EUR', vat:21,
      phone:['+34','0034'],
      tax:[[/^ES[A-Z0-9]{9}$/, 3, 'رقم ضريبي ES + 9 خانات', 'VAT number ES + 9 characters'],
           [/^[A-Z]\d{7}[A-Z0-9]$/, 2, 'رقم ضريبي 9 خانات (حرف + أرقام)', '9-character tax number (letter + digits)'],
           [/^\d{8}[A-Z]$/, 2, 'رقم ضريبي 9 خانات (أرقام + حرف)', '9-character tax number (digits + letter)']],
      names:['spain','españa','espana','madrid','barcelona','ضريبة قيمة مضافة 21% · طول الرقم الضريبي غير مفروض','اسبانيا','مدريد','برشلونة'] },

    { key:'nl', ar:'ضريبة قيمة مضافة 21% · طول الرقم الضريبي غير مفروض', en:'VAT 21% · tax number length not fixed', iban:'NL', cur:'EUR', vat:21,
      phone:['+31','0031'],
      tax:[[/^NL\d{9}B\d{2}$/, 3, 'رقم ضريبي NL + 9 أرقام + B + رقمين', 'VAT number NL + 9 digits + B + 2 digits'],
           [/^\d{9}B\d{2}$/, 2, 'رقم ضريبي 9 أرقام + B + رقمين', 'VAT number: 9 digits + B + 2 digits']],
      names:['netherlands','holland','nederland','amsterdam','rotterdam','ضريبة قيمة مضافة 21% · طول الرقم الضريبي غير مفروض','أمستردام','امستردام'] },

    { key:'pl', ar:'ضريبة قيمة مضافة 23% · رقم ضريبي 10 خانة', en:'VAT 23% · tax number 10 digits', iban:'PL', cur:'PLN', vat:23,
      phone:['+48','0048'],
      tax:[[/^PL\d{10}$/, 3, 'رقم ضريبي PL + 10 أرقام', 'VAT number PL + 10 digits'],
           [/^\d{10}$/, 1, '10 أرقام (شكل مشترك مع ضريبة قيمة مضافة 20% · طول الرقم الضريبي غير مفروض)', '10 digits (a shape shared with VAT 20% · tax number length not fixed)']],
      names:['poland','polska','warsaw','krakow','ضريبة قيمة مضافة 23% · رقم ضريبي 10 خانة','وارسو'] }
  ];

  /* معايير الفاتورة الإلكترونية — بنعرضها للمستخدم مثل ما هي، من غير ما ندّعي تصنيف ضريبي. */
  var STD = [
    { key:'fatturaPA', ar:'FatturaPA', en:'FatturaPA', country:'it',
      re:/FatturaElettronica|ivaservizi\.agenziaentrate\.gov\.it/i },
    { key:'xrechnung', ar:'XRechnung', en:'XRechnung', country:'de', re:/xrechnung/i },
    { key:'zatca', ar:'فاتورة إلكترونية UBL (ZATCA)', en:'UBL e-invoice (ZATCA)', country:'sa',
      re:/zatca|reporting:1\.0|urn:sa:/i },
    { key:'peppol', ar:'Peppol BIS Billing', en:'Peppol BIS Billing', country:null, re:/peppol/i },
    { key:'zugferd', ar:'ZUGFeRD / Factur-X', en:'ZUGFeRD / Factur-X', country:null,
      re:/crossindustryinvoice|factur-?x|zugferd/i },
    { key:'ubl', ar:'UBL 2.1', en:'UBL 2.1', country:null, re:/oasis:names:specification:ubl/i }
  ];

  /* عملة ← بلد، فقط لما العملة بتخص بلد واحد. اليورو لا لد، فبيدخل كإشارة ضعيفة لكل بلد في منطقة اليورو. */
  var CURC = { SAR:'sa', AED:'ae', GBP:'gb', TRY:'tr', PLN:'pl' };
  var EURC = ['de','fr','it','es','nl'];
  var CUR_LIST = ['USD','EUR','GBP','SAR','AED','TRY','PLN','CHF','JPY','INR','CAD','AUD','QAR','KWD','BHD','OMR',
    'JOD','MAD','TND','DZD','LYD','IQD','LBP','PKR','BDT','NGN','ZAR','SEK','NOK','DKK','CZK','HUF','RON','BGN',
    'RUB','UAH','CNY','HKD','SGD','MYR','THB','IDR','PHP','VND','KRW','BRL','MXN','ARS','CLP','COP','PEN','ILS','NZD'];
  var SYMS = [['€','EUR'],['£','GBP'],['₺','TRY'],['﷼','SAR'],['ر.س','SAR'],['د.إ','AED'],['zł','PLN'],['$','USD']];

  function byKey(k){ for (var i = 0; i < C.length; i++) if (C[i].key === k) return C[i]; return null; }

  /* فحص IBAN الرسمي (mod 97): بنقبل الرقم فقط لو عدّى الفحص، لكي ما نتوهش في أرقام شكلها IBAN. */
  function ibanOk(v){
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(v)) return false;
    var re = v.slice(4) + v.slice(0, 4), num = '';
    for (var i = 0; i < re.length; i++){
      var ch = re.charAt(i), code = ch.charCodeAt(0);
      num += (code >= 65 && code <= 90) ? String(code - 55) : ch;
    }
    var rem = 0;
    for (var j = 0; j < num.length; j++) rem = (rem * 10 + (num.charCodeAt(j) - 48)) % 97;
    return rem === 1;
  }

  function readTexts(files){
    var jobs = [];
    (files || []).forEach(function (f) {
      if (!f || !f.name) return;
      if (!/\.(xml|json|csv|txt|ubl)$/i.test(f.name)) return;
      jobs.push(new Promise(function (res) {
        try {
          var r = new FileReader();
          r.onload = function () { res({ name: f.name, text: String(r.result || '').slice(0, 400000) }); };
          r.onerror = function () { res({ name: f.name, text: '' }); };
          r.readAsText(f.slice(0, 400000));
        } catch (e) { res({ name: f.name, text: '' }); }
      }));
    });
    return Promise.all(jobs);
  }

  function detect(input){
    input = input || {};
    var texts = input.texts || [], invs = input.invs || [];
    var score = {}, why = {}, bestTax = {}, seenCur = {}, stdHit = null;

    function add(k, w, ar, en){
      if (!k || !w) return;
      score[k] = (score[k] || 0) + w;
      (why[k] = why[k] || []).push({ ar: ar, en: en, w: w });
    }

    var corpus = texts.map(function (t) { return t.text || ''; }).join('\n');
    var cells = [];
    invs.forEach(function (inv) {
      if (inv && inv.headers) cells.push(inv.headers.join(' | '));
      ((inv && inv.rowsAll) || []).slice(0, 250).forEach(function (r) {
        (r || []).slice(0, 30).forEach(function (c) {
          if (c != null && String(c).trim()) cells.push(String(c).slice(0, 120));
        });
      });
    });
    var cellTxt = cells.join('\n');
    var all = (corpus + '\n' + cellTxt).slice(0, 600000);
    var low = all.toLowerCase();
    var up = all.toUpperCase();

    /* 1) معيار الفاتورة — أقوى إشارة على الصيغة، وبيوري للمستخدم الصيغة التي اتعرّف عليها. */
    for (var i = 0; i < STD.length; i++){
      if (STD[i].re.test(all)){ stdHit = STD[i]; break; }
    }
    if (stdHit && stdHit.country) add(stdHit.country, 3, 'معيار الفاتورة: ' + stdHit.ar, 'invoice standard: ' + stdHit.en);

    /* 2) IBAN — أول حرفين بيدّوا البلد. */
    var ibans = [], m;
    var reI = /\b[A-Z]{2}\s?\d{2}(?:\s?[A-Z0-9]{4}){2,7}(?:\s?[A-Z0-9]{1,3})?\b/g;
    while ((m = reI.exec(up)) && ibans.length < 12){
      var v = m[0].replace(/\s+/g, '');
      if (v.length >= 15 && v.length <= 34 && ibanOk(v)) ibans.push(v);
    }
    var ibanDone = {};
    ibans.forEach(function (v) {
      var code = v.slice(0, 2);
      if (ibanDone[code]) return;
      ibanDone[code] = 1;
      for (var j = 0; j < C.length; j++){
        if (C[j].iban === code) add(C[j].key, 4, 'IBAN يبدأ بـ ' + code, 'IBAN starting with ' + code);
      }
    });

    /* 3) العملة — قوية لو العملة بتخص بلد واحد، وضعيفة لليورو. */
    CUR_LIST.forEach(function (code) {
      var re = new RegExp('\\b' + code + '\\b');
      if (!re.test(up)) return;
      seenCur[code] = 1;
      if (CURC[code]) add(CURC[code], 2, 'العملة ' + code, 'currency ' + code);
    });
    SYMS.forEach(function (p) {
      if (all.indexOf(p[0]) < 0) return;
      var code = p[1];
      if (seenCur[code]) return;
      seenCur[code] = 1;
      if (CURC[code]) add(CURC[code], 2, 'رمز العملة ' + code, 'currency symbol ' + code);
    });
    if (seenCur.EUR){
      EURC.forEach(function (k) { add(k, 0.5, 'العملة EUR (منطقة اليورو — لا لد لوحده)', 'currency EUR (euro area, not one country)'); });
    }

    /* 4) شكل الرقم الضريبي — بناخد أقوى تطابق لكل بلد، غير كل تطابق. */
    var toks = [], seenTok = {};
    function consider(v){
      v = String(v == null ? '' : v).trim().toUpperCase().replace(/\s+/g, '');
      if (!v || v.length < 8 || v.length > 18) return;
      if (seenTok[v]) return;
      seenTok[v] = 1;
      toks.push(v);
    }
    invs.forEach(function (inv) { if (inv && inv.hdr && inv.hdr.taxNo) consider(inv.hdr.taxNo); });
    var reT = /\b[A-Z0-9]{8,18}\b/g, mt;
    while ((mt = reT.exec(up)) && toks.length < 500) consider(mt[0]);
    toks.forEach(function (t) {
      for (var j = 0; j < C.length; j++){
        var pats = C[j].tax || [];
        for (var q = 0; q < pats.length; q++){
          if (pats[q][0].test(t)){
            var w = pats[q][1];
            if (!bestTax[C[j].key] || w > bestTax[C[j].key].w) bestTax[C[j].key] = { w: w, ar: pats[q][2], en: pats[q][3] };
            break;
          }
        }
      }
    });
    Object.keys(bestTax).forEach(function (k) {
      add(k, bestTax[k].w, 'رقم ضريبي: ' + bestTax[k].ar, 'tax number: ' + bestTax[k].en);
    });

    /* 5) اسم البلد في العنوان أو نص الملف. */
    C.forEach(function (c) {
      for (var q = 0; q < c.names.length; q++){
        var nm = c.names[q];
        var hit = /^[a-z ]+$/.test(nm)
          ? new RegExp('\\b' + nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(low)
          : low.indexOf(nm) >= 0;
        if (hit){ add(c.key, 3, 'نص الملف فيه «' + nm + '»', 'the file text mentions "' + nm + '"'); break; }
      }
    });

    /* 6) مقدمة هاتف دولية. */
    C.forEach(function (c) {
      for (var q = 0; q < c.phone.length; q++){
        if (all.indexOf(c.phone[q]) >= 0){ add(c.key, 1, 'مقدمة هاتف ' + c.phone[q], 'phone prefix ' + c.phone[q]); break; }
      }
    });

    /* 7) نسبة ضريبة قياسية ظاهرة — إشارة خفيفة فقط. */
    C.forEach(function (c) {
      var reV = new RegExp('(^|[^0-9])' + c.vat + '\\s?%');
      if (reV.test(all)) add(c.key, 1, 'نسبة ' + c.vat + '% ظاهرة في الملف', 'a ' + c.vat + '% rate appears in the file');
    });

    var order = Object.keys(score).sort(function (a, b) { return score[b] - score[a]; });
    var top = order[0] || null;
    var topScore = top ? score[top] : 0;
    var second = order[1] ? score[order[1]] : 0;
    var margin = topScore - second;
    var conf = 'none';
    if (topScore >= 5 && margin >= 2) conf = 'high';
    else if (topScore >= 3 && margin >= 1) conf = 'medium';
    else if (topScore > 0) conf = 'low';
    /* إشارات ضعيفة أو متعادلة = غير عارف. بنمشي على «نسبة ضريبة غير مفروضة · طول الرقم الضريبي غير مفروض» بدل ما نخمّن بلد. */
    if (conf === 'low' || conf === 'none') top = null;

    var reasons = top ? (why[top] || []).slice().sort(function (a, b) { return b.w - a.w; }).slice(0, 5) : [];

    return {
      country: top,
      confidence: conf,
      score: top ? topScore : 0,
      margin: margin,
      reasons: reasons,
      standard: stdHit ? { key: stdHit.key, ar: stdHit.ar, en: stdHit.en } : null,
      signals: { ibans: ibans.slice(0, 3), currencies: Object.keys(seenCur), taxTokens: toks.slice(0, 5) },
      considered: order.slice(0, 4).map(function (k) { return { key: k, score: score[k] }; })
    };
  }

  window.MADQ_DETECT = {
    countries: C,
    standards: STD,
    byKey: byKey,
    detect: detect,
    readTexts: readTexts
  };
})();
