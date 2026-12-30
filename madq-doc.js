/* ==========================================================================
   مدقّق — خلاصة مستند (عقود أولًا).
   بياخد سطور المستند (نص مستخرج من PDF نصّي أو من OCR) ويرجّع خلاصة، مش حكم صح/غلط.

   خمسة أقسام، وكل بند فيهم له سطر مصدر (n) واقتباس من النص نفسه:
     ١) النقط الأساسية
     ٢) في صالح صاحب المستند / ضده
     ٣) التناقضات (رقم بشكلين · تاريخ مش متطابق · اسم بشكلين)
     ٤) الناقص أصلًا عشان الحكم يبقى ممكن
     ٥) جودة النص: لو مش مقروء → «محتاج النسخة الأصلية»

   قاعدتان ثابتتان:
     • لا يوجد رقم أو تاريخ من غير سطر مصدر.
     • لو ما لقيناش تناقض، بنقول «ما لقيناش» — ما بنخترعش تناقض عشان التقرير يبان شغّال.
   ========================================================================== */
(function (global) {
  'use strict';

  /* ---------- تطبيع ---------- */
  var AR_D = '٠١٢٣٤٥٦٧٨٩', FA_D = '۰۱۲۳۴۵۶۷۸۹';
  function digits(s) {
    return String(s == null ? '' : s).replace(/[\u0660-\u0669\u06F0-\u06F9]/g, function (c) {
      var i = AR_D.indexOf(c); if (i < 0) i = FA_D.indexOf(c);
      return i < 0 ? c : String(i);
    });
  }
  function stripTashkeel(s) {
    return String(s).replace(/[\u064B-\u0652\u0670\u0640]/g, '');
  }
  /* للمقارنة بس — العرض بيستخدم النص الأصلي */
  function normName(s) {
    return stripTashkeel(String(s == null ? '' : s))
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\u0621-\u064A\u0660-\u0669a-zA-Z0-9 ]/g, ' ')
      .replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function num(v) { return Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function clip(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > (n || 90) ? s.slice(0, n || 90) + '…' : s; }

  /* ---------- عملات ---------- */
  var CUR = {
    EGP: ['جنيه', 'جنية', 'ج.م', 'LE', 'EGP'], USD: ['دولار', 'USD', '$', 'US$'],
    EUR: ['يورو', 'EUR', '€'], GBP: ['استرليني', 'إسترليني', 'GBP', '£'],
    SAR: ['ريال سعودي', 'SAR', 'ر.س'], AED: ['درهم', 'AED', 'د.إ'], KWD: ['دينار كويتي', 'KWD'],
    QAR: ['ريال قطري', 'QAR'], BHD: ['دينار بحريني', 'BHD'], OMR: ['ريال عماني', 'OMR'],
    JOD: ['دينار اردني', 'دينار أردني', 'JOD'], MAD: ['درهم مغربي', 'MAD'], TND: ['دينار تونسي', 'TND'],
    DZD: ['دينار جزائري', 'DZD'], IQD: ['دينار عراقي', 'IQD'], LBP: ['ليرة لبنانية', 'LBP'],
    TRY: ['ليرة تركي', 'TRY'], PKR: ['روبية', 'PKR'], INR: ['روبية هندية', 'INR'],
    CNY: ['يوان', 'CNY'], JPY: ['ين ياباني', 'JPY'], RUB: ['روبل', 'RUB'], BRL: ['ريال برازيلي', 'BRL'],
    ZAR: ['راند', 'ZAR'], NGN: ['نايرا', 'NGN'], KES: ['شلن', 'KES']
  };
  function currencyIn(s) {
    var t = stripTashkeel(digits(s));
    for (var code in CUR) {
      for (var i = 0; i < CUR[code].length; i++) {
        var k = CUR[code][i];
        var pat;
        if (/^[A-Z$€£]{1,3}$/.test(k)) pat = '(^|[^A-Za-z])' + k.replace(/\$/g, '\\$') + '([^A-Za-z]|$)';
        else pat = '(^|[^\\u0621-\\u064A])' + k + '([^\\u0621-\\u064A]|$)';
        if (new RegExp(pat).test(t)) return code;
      }
    }
    return null;
  }

  /* ---------- أرقام ---------- */
  /* 12,000 · 12.000 · 12 000 · 12000.50 · ١٢٬٠٠٠ */
  var AMT_RE = /(\d{1,3}(?:[,\u066C'\u2019 ]\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/g;
  function parseAmount(raw) {
    var t = digits(raw).replace(/[\u066C'\u2019 ]/g, '');
    /* 12.000 (فاصل آلاف) مقابل 12.50 (كسور) */
    if (/^\d{1,3}\.\d{3}$/.test(t)) t = t.replace('.', '');
    var v = Number(t.replace(/,/g, ''));
    return isFinite(v) ? v : null;
  }
  function amountsIn(line) {
    var out = [], m, t = digits(line);
    AMT_RE.lastIndex = 0;
    while ((m = AMT_RE.exec(t)) !== null) {
      var v = parseAmount(m[1]);
      if (v == null) continue;
      if (v < 1) continue;                       /* أرقام البنود (١، ٢) مش مبالغ */
      /* سنة (1900–2200) مش مبلغ، إلا لو جنبها عملة صريحة */
      if (v >= 1900 && v <= 2200 && /^\d{4}$/.test(m[1])) {
        var nearY = t.slice(Math.max(0, m.index - 25), m.index + m[0].length + 25);
        if (!currencyIn(nearY) || /[-\/]\d/.test(nearY)) continue;
      }
      if (/^\d{1,2}$/.test(m[1]) && v <= 31) {
        /* رقم صغير: بنقبله بس لو جنبه عملة أو كلمة مبلغ */
        var near = t.slice(Math.max(0, m.index - 18), m.index + m[0].length + 18);
        if (!currencyIn(near) && !/مبلغ|قيمة|اجمالي|إجمالي|سعر|amount|total|price|fee/i.test(near)) continue;
      }
      out.push({ value: v, raw: m[1], at: m.index, currency: currencyIn(t.slice(Math.max(0, m.index - 25), m.index + m[0].length + 25)) });
    }
    return out;
  }

  /* ---------- تواريخ ---------- */
  var AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'ابريل', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'اغسطس', 'أغسطس', 'سبتمبر', 'اكتوبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var EN_MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  function mkDate(y, m, d) {
    y = Number(y); m = Number(m); d = Number(d);
    if (y < 100) y += 2000;
    if (!(y >= 1900 && y <= 2200) || !(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return { y: y, m: m, d: d, iso: y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'), t: dt.getTime() };
  }
  function datesIn(line) {
    var out = [], t = stripTashkeel(digits(line)), m;
    var re1 = /(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/g;
    while ((m = re1.exec(t)) !== null) { var a = mkDate(m[1], m[2], m[3]); if (a) out.push({ d: a, raw: m[0], at: m.index, amb: false }); }
    var re2 = /(?:^|[^\d])(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})(?![\d])/g;
    while ((m = re2.exec(t)) !== null) {
      var a2 = mkDate(m[3], m[2], m[1]);
      if (a2) out.push({ d: a2, raw: m[0].trim(), at: m.index, amb: Number(m[1]) <= 12 && Number(m[2]) <= 12 });
    }
    var re3 = /(\d{1,2})\s+([\u0621-\u064A]+)\s+(\d{4})/g;
    while ((m = re3.exec(t)) !== null) {
      var mi = AR_MONTHS.indexOf(m[2]); if (mi < 0) continue;
      var a3 = mkDate(m[3], (mi % 12) + 1, m[1]); if (a3) out.push({ d: a3, raw: m[0], at: m.index, amb: false });
    }
    var re4 = /(\d{1,2})?\s*([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})/g;
    while ((m = re4.exec(line)) !== null) {
      var mi2 = EN_MONTHS.indexOf(String(m[2]).toLowerCase()); if (mi2 < 0) continue;
      var a4 = mkDate(m[4], mi2 + 1, m[1] || m[3]); if (a4) out.push({ d: a4, raw: m[0], at: m.index, amb: false });
    }
    var re5 = /([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})/g;
    while ((m = re5.exec(line)) !== null) {
      var mi3 = EN_MONTHS.indexOf(String(m[1]).toLowerCase()); if (mi3 < 0) continue;
      var a5 = mkDate(m[3], mi3 + 1, m[2]); if (a5) out.push({ d: a5, raw: m[0], at: m.index, amb: false });
    }
    return out;
  }

  /* ---------- مدد ---------- */
  function durationsIn(line) {
    var out = [], t = stripTashkeel(digits(line)), m;
    var re = /(\d+)[\s\u064B-\u0652\u0670]*(سنه|سنة|سنوات|سنين|شهر|شهور|اشهر|أشهر|يوم|ايام|أيام|months?|years?|days?)/g;
    while ((m = re.exec(t)) !== null) {
      var n = Number(m[1]), u = m[2], months = null;
      if (/سنه|سنة|سنوات|سنين|year/.test(u)) months = n * 12;
      else if (/شهر|شهور|اشهر|أشهر|month/.test(u)) months = n;
      else if (/يوم|ايام|أيام|day/.test(u)) months = n / 30;
      if (months != null) out.push({ n: n, unit: u, months: months, raw: m[0], at: m.index });
    }
    if (/سنتين|عامين/.test(t)) out.push({ n: 2, unit: 'سنتين', months: 24, raw: 'سنتين', at: t.search(/سنتين|عامين/) });
    return out;
  }
  function addMonths(d, months) {
    var y = d.y, mo = d.m - 1 + months, dy = d.d;
    var dt = new Date(Date.UTC(y, mo, dy));
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate(), iso: dt.toISOString().slice(0, 10), t: dt.getTime() };
  }

  /* ---------- أطراف ---------- */
  var PARTY_MARK = [
    /الطرف\s*الاول|الطرف\s*الأول/, /الطرف\s*الثاني/, /المالك/, /المستأجر/, /صاحب\s*العمل/, /العامل/, /الموظف/,
    /between/i, /landlord/i, /tenant/i, /employer/i, /employee/i
  ];
  function partiesIn(lines) {
    var out = [];
    lines.forEach(function (ln) {
      var t = ln.text;
      PARTY_MARK.forEach(function (re) {
        var m = t.match(re);
        if (!m) return;
        var start = m.index + m[0].length;
        var tail = t.slice(start, start + 90).replace(/^[\s:：–\-،,]+/, '');
        var cut = tail.split(/[،,.:؛;(]| ويمثل| بصفته| سجل| رقم| المقيم| الكائن| بأن | بانه | أنه | انه | بموجب | وفقا | وفقاً | حسب /)[0];
        var name = String(cut || '').replace(/^[\s:：–\-،,]+/, '').replace(/\s+/g, ' ').trim();
        if (name.length < 3) return;
        var nm = name.slice(0, 70);
        if (out.some(function (x) { return x.n === ln.n && normName(x.name) === normName(nm); })) return;
        out.push({ label: m[0], name: nm, n: ln.n, quote: clip(t, 100) });
      });
    });
    return out;
  }

  /* ---------- علامات الصالح والضد ---------- */
  var AGAINST = [
    { re: /غرامه|غرامة|penalt|forfeit/i, why: 'غرامة' },
    { re: /لا\s*يجوز|ممنوع|محظور|يُحظر|يحظر|shall not|prohibited|not permitted/i, why: 'منع/حظر' },
    { re: /يتجدد\s*تلقائ|تجديد\s*تلقائي|auto[- ]?renew/i, why: 'تجديد تلقائي' },
    { re: /يتحمل\s*(الطرف\s*الثاني|المستأجر|العامل|الموظف)/, why: 'تحميل الطرف الآخر' },
    { re: /بدون\s*اشعار|بدون\s*إشعار|without notice/i, why: 'بدون إشعار' },
    { re: /فورا|فوراً|immediately|with immediate effect/i, why: 'أثر فوري' },
    { re: /تعتبر\s*مخالف|يعتبر\s*اخلال|default|breach/i, why: 'اعتبار الإخلال' },
    { re: /حظر\s*التنازل|لا\s*يحق\s*له\s*التنازل|non[- ]?assign/i, why: 'منع التنازل' }
  ];
  var FOR = [
    { re: /يحق\s*ل(لمستأجر|لطرف\s*الثاني|لعامل|لموظف)/, why: 'حق مكتوب للطرف الآخر' },
    { re: /اشعار\s*(كتابي|مسبق)|إشعار\s*(كتابي|مسبق)|written notice|prior notice/i, why: 'إشعار مسبق' },
    { re: /مهله|مهلة|grace period/i, why: 'مهلة' },
    { re: /يحق\s*له\s*الالغاء|يحق\s*له\s*الإلغاء|حق\s*الالغاء|termination for convenience|right to terminate/i, why: 'حق الإلغاء' },
    { re: /قابل\s*للتجديد|خيار\s*التجديد|option to renew/i, why: 'خيار تجديد' },
    { re: /اصلاح|إصلاح|صيانه\s*علي|repair|maintenance by/i, why: 'التزام إصلاح' },
    { re: /يُرد|يرد\s*الوديعه|استرداد|refundable/i, why: 'قابل للرد' },
    { re: /تعويض|compensation|indemn/i, why: 'تعويض' }
  ];

  /* ---------- المحرك ---------- */
  function summarize(lines, opts) {
    opts = opts || {};
    lines = (Array.isArray(lines) ? lines : []).map(function (l, i) {
      if (typeof l === 'string') return { n: i + 1, text: l };
      return { n: (l.n != null ? l.n : i + 1), text: String(l.text == null ? '' : l.text) };
    }).filter(function (l) { return l.text.trim(); });

    /* محارف التحكم بالاتجاه اللي بتطلع من PDF عربي بتكسر الأرقام والتواريخ */
    var BIDI = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
    lines.forEach(function (l) { l.text = String(l.text).replace(BIDI, '').replace(/\u00A0/g, ' '); });

    /* النص المتصل: السطر في PDF العربي بيتقسم في نص الرقم («ولمدة 12» ثم «شهرًا»)،
       فبنقرا النص كله مرة واحدة وبنرجّع رقم السطر من موضع المطابقة. */
    var buf = [], pos = 0, lmap = [];
    lines.forEach(function (l) {
      if (pos) { buf.push(' '); pos += 1; }
      lmap.push({ start: pos, n: l.n, text: l.text });
      buf.push(l.text); pos += l.text.length;
    });
    var full = buf.join('');
    function lineAt(off) { var hit = lmap[0] || { n: null, text: '' }; for (var i = 0; i < lmap.length; i++) { if (lmap[i].start <= off) hit = lmap[i]; else break; } return hit; }
    var joined = full;
    var chars = joined.replace(/\s+/g, '').length;
    var letters = (joined.match(/[\u0621-\u064A\u0660-\u0669a-zA-Z]/g) || []).length;
    var ratio = chars ? letters / chars : 0;
    var ocrConf = (opts.ocrConfidence != null) ? Number(opts.ocrConfidence) : null;

    var res = {
      ok: true, lang: opts.lang || (/[\u0600-\u06FF]/.test(joined) ? 'ar' : 'en'),
      quality: { lines: lines.length, chars: chars, letterRatio: Math.round(ratio * 100) / 100, ocrConfidence: ocrConf },
      points: [], forYou: [], againstYou: [], contradictions: [], missing: [], needOriginal: false, reason: null
    };

    /* ٥) جودة النص أولًا: لو مش مقروء، لا يوجد خلاصة أصلًا */
    if (chars < 120 || ratio < 0.45 || (ocrConf != null && ocrConf < 55)) {
      res.ok = false; res.needOriginal = true;
      res.reason = chars < 120
        ? 'النص المستخرج قصير جدًا (' + chars + ' حرف) — الصورة أو الملف مش كفاية للحكم.'
        : (ratio < 0.45
          ? 'النص المستخرج أكثره رموز مش حروف (' + Math.round(ratio * 100) + '٪ حروف) — الطبقة النصية تالفة.'
          : 'دقة قراءة الصورة ' + ocrConf + '٪ — أقل من الحد اللي ينفع عليه الحكم.');
      return res;
    }

    /* ١) النقط الأساسية */
    var allAmounts = [], allDates = [], allDur = [];
    function stamp(arr) {
      arr.forEach(function (x) { var h = lineAt(x.at); x.n = h.n; x.line = h.text; x.atInLine = x.at - h.start; });
      return arr;
    }
    allAmounts = stamp(amountsIn(full));
    allDates = stamp(datesIn(full));
    allDur = stamp(durationsIn(full));
    var parties = partiesIn(lines);
    var curs = {};
    allAmounts.forEach(function (a) { if (a.currency) curs[a.currency] = (curs[a.currency] || 0) + 1; });
    var mainCur = Object.keys(curs).sort(function (x, y) { return curs[y] - curs[x]; })[0] || null;

    function pushPoint(label, value, src, quote) {
      if (!src.length) return;
      res.points.push({ label: label, value: value, src: src, quote: clip(quote || '', 110) });
    }
    if (parties.length) {
      pushPoint('الأطراف', parties.map(function (p) { return p.label + ': ' + p.name; }).join(' · '),
        uniq(parties.map(function (p) { return p.n; })), parties[0].quote);
    }
    if (allDates.length) {
      var ds = uniq(allDates.map(function (d) { return d.d.iso; }));
      pushPoint('التواريخ', ds.join(' · '), uniq(allDates.map(function (d) { return d.n; })), allDates[0].line);
    }
    if (allDur.length) {
      pushPoint('المدد', uniq(allDur.map(function (d) { return d.raw; })).join(' · '), uniq(allDur.map(function (d) { return d.n; })), allDur[0].line);
    }
    if (allAmounts.length) {
      var seen = {};
      var listed = [];
      allAmounts.forEach(function (a) {
        var k = a.value + '|' + (a.currency || '');
        if (seen[k]) return; seen[k] = 1;
        var slot = slotOf(a.line, a.atInLine != null ? a.atInLine : a.at) || 'مبلغ';
        listed.push({ v: num(a.value) + (a.currency ? ' ' + a.currency : ' (العملة ناقصة)'), slot: slot, n: a.n, line: a.line });
      });
      listed.slice(0, 5).forEach(function (x) {
        pushPoint('مبلغ · ' + x.slot, x.v, [x.n], x.line);
      });
      if (listed.length > 5) res.points.push({ label: 'مبالغ أخرى', value: '+' + (listed.length - 5) + ' مبلغ', src: [], quote: '' });
    }
    var headings = lines.filter(function (l) { return /^(البند|الماده|المادة|المادة|الماده|بند|Clause|Article)\b|^\d+[\.\)-]\s/.test(stripTashkeel(l.text)) && l.text.trim().length > 12; });
    if (headings.length) {
      pushPoint('بنود مرقّمة', headings.length + ' بند', uniq(headings.slice(0, 8).map(function (h) { return h.n; })), headings[0].text);
    }

    /* ٢) في صالحه / ضده */
    lines.forEach(function (ln) {
      AGAINST.forEach(function (k) { if (k.re.test(ln.text)) res.againstYou.push({ why: k.why, n: ln.n, quote: clip(ln.text, 110) }); });
      FOR.forEach(function (k) { if (k.re.test(ln.text)) res.forYou.push({ why: k.why, n: ln.n, quote: clip(ln.text, 110) }); });
    });

    /* ٣) التناقضات */
    /* (أ) نفس البند بمبلغين مختلفين */
    var bySlot = {};
    allAmounts.forEach(function (a) {
      var slot = slotOf(a.line, a.atInLine != null ? a.atInLine : a.at);
      if (!slot) return;
      (bySlot[slot] = bySlot[slot] || []).push(a);
    });
    Object.keys(bySlot).forEach(function (slot) {
      var arr = bySlot[slot], vals = uniq(arr.map(function (a) { return a.value; }));
      if (vals.length < 2) return;
      /* لو المبالغ مختلفة فعلًا (مش 12,000 و 12000) */
      res.contradictions.push({
        kind: 'amount', label: 'مبلغ «' + slot + '» بشكلين',
        a: { value: num(arr[0].value) + (arr[0].currency ? ' ' + arr[0].currency : ''), n: arr[0].n, quote: clip(arr[0].line, 110) },
        b: { value: num(arr[vals.length - 1].value) + (arr[vals.length - 1].currency ? ' ' + arr[vals.length - 1].currency : ''), n: arr[vals.length - 1].n, quote: clip(arr[vals.length - 1].line, 110) },
        note: 'نفس البند مذكور بمبلغين مختلفين — واحد منهم غالبًا تعديل مش متطبق في كل مكان.'
      });
    });

    /* (ب) تاريخ + مدة ≠ تاريخ النهاية */
    var START_RE = /يبدأ|يبدا|بدايه|بداية|من تاريخ|effective|start|commenc/gi;
    var END_RE = /ينتهي|ينتهى|نهايه|نهاية|حتي|حتى|ends|expir|until/gi;
    function lastIdx(re, t, at) { var m, best = -1; re.lastIndex = 0; while ((m = re.exec(t)) !== null) { if (m.index < at) best = m.index; } return best; }
    var starts = [], ends = [];
    allDates.forEach(function (d) {
      var si = lastIdx(START_RE, d.line, d.at), ei = lastIdx(END_RE, d.line, d.at);
      if (ei >= 0 && ei > si) ends.push(d);
      else if (si >= 0) starts.push(d);
    });
    if (starts.length && ends.length && allDur.length) {
      var s = starts[0].d, e = ends[0].d, dur = allDur[0].months;
      var calc = addMonths(s, dur);
      if (Math.abs(calc.t - e.t) > 86400000) {
        res.contradictions.push({
          kind: 'date', label: 'تاريخ البداية + المدة ≠ تاريخ النهاية',
          a: { value: s.iso + ' + ' + allDur[0].raw + ' = ' + calc.iso, n: starts[0].n, quote: clip(starts[0].line, 110) },
          b: { value: 'النهاية المكتوبة: ' + e.iso, n: ends[0].n, quote: clip(ends[0].line, 110) },
          note: 'الحساب من سطرين في المستند نفسه — الفرق ' + Math.round(Math.abs(calc.t - e.t) / 86400000) + ' يوم.'
        });
      }
    }

    /* (ج) الاسم مكتوب بشكلين */
    var nameMap = {};
    parties.forEach(function (p) { (nameMap[normName(p.name)] = nameMap[normName(p.name)] || []).push(p); });
    /* نفس الاسم مكتوب بحروف مختلفة (ة/ه · أ/ا · ى/ي) */
    Object.keys(nameMap).forEach(function (k) {
      var arr = nameMap[k], raws = uniq(arr.map(function (p) { return p.name; }));
      if (raws.length < 2) return;
      var a = arr[0], b = arr.filter(function (p) { return p.name !== a.name; })[0];
      res.contradictions.push({
        kind: 'name', label: 'اسم مكتوب بشكلين',
        a: { value: a.name, n: a.n, quote: clip(a.quote, 110) },
        b: { value: b.name, n: b.n, quote: clip(b.quote, 110) },
        note: 'نفس الطرف بحروف مختلفة — لازم الاسم الرسمي يتكتب بشكل واحد في كل العقد.'
      });
    });
    var normKeys = Object.keys(nameMap).filter(function (k) { return k.length >= 5; });
    for (var i = 0; i < normKeys.length; i++) {
      for (var j = i + 1; j < normKeys.length; j++) {
        var A = normKeys[i], B = normKeys[j];
        if (A === B) continue;
        if (Math.abs(A.length - B.length) > 3) continue;
        var d = levenshtein(A, B);
        if (d > 0 && d <= 2) {
          var pa = nameMap[A][0], pb = nameMap[B][0];
          res.contradictions.push({
            kind: 'name', label: 'اسم مكتوب بشكلين',
            a: { value: pa.name, n: pa.n, quote: clip(pa.quote, 110) },
            b: { value: pb.name, n: pb.n, quote: clip(pb.quote, 110) },
            note: 'الفرق ' + d + ' حرف — غالبًا نفس الطرف. اتأكد من الاسم الرسمي في السجل.'
          });
        }
      }
    }

    /* ٤) الناقص */
    if (!parties.length) res.missing.push({ key: 'parties', label: 'أطراف العقد (مين الطرف الأول ومين الثاني)' });
    if (!allDates.length) res.missing.push({ key: 'dates', label: 'تواريخ البداية والنهاية' });
    if (allDates.length === 1) res.missing.push({ key: 'enddate', label: 'تاريخ واحد بس — الطرف التاني من المدة ناقص' });
    if (!allDur.length && !ends.length) res.missing.push({ key: 'duration', label: 'مدة العقد' });
    if (!allAmounts.length) res.missing.push({ key: 'amount', label: 'المبلغ / المقابل' });
    if (allAmounts.length && !mainCur) res.missing.push({ key: 'currency', label: 'العملة (المبلغ مكتوب من غير عملة)' });
    if (!/توقيع|التوقيع|signature|signed/i.test(joined)) res.missing.push({ key: 'signature', label: 'خانة التوقيع' });
    if (!/قانون|محكمه|محكمة|تحكيم|jurisdiction|governing law|arbitration/i.test(joined)) res.missing.push({ key: 'law', label: 'القانون الحاكم أو جهة فض النزاع' });

    if (!res.points.length) {
      res.ok = false; res.needOriginal = true;
      res.reason = 'النص مقروء لكن لا يوجد فيه أطراف ولا تواريخ ولا مبالغ — مش عقد أو الصفحة الأولى بس.';
    }
    return res;
  }

  var ORD = '(?:الاول|الأول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|الحادي عشر|الثاني عشر)';
  function slotOf(line, at) {
    var pre = String(line).slice(Math.max(0, at - 70), at);
    pre = pre.replace(new RegExp('(?:البند|الماده|المادة|بند|Clause|Article)\\s*' + ORD + '?\\s*[:：]?\\s*', 'g'), ' ')
             .replace(new RegExp('^\\s*' + ORD + '\\s*[:：]?\\s*'), ' ')
             .replace(/[0-9٠-٩,.:؛()]/g, ' ');
    var words = pre.trim().split(/\s+/).filter(Boolean);
    var tail = words.slice(-3).join(' ');
    return tail.length >= 4 ? tail : null;
  }
  function uniq(a) { var o = [], s = {}; a.forEach(function (x) { var k = String(x); if (!s[k]) { s[k] = 1; o.push(x); } }); return o; }
  function levenshtein(a, b) {
    var m = a.length, n = b.length, prev = [], cur = [], i, j;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur = [i];
      for (j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }

  global.MadqDoc = { summarize: summarize, digits: digits, normName: normName, esc: esc };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.MadqDoc;
})(typeof window !== 'undefined' ? window : globalThis);
