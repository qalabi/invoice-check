/* مدقق — مستندات الشركة والعقود: سجل محلي للعقود والاتفاقيات مع تنبيهات الانتهاء،
   وهدف الشركة (حساب بسيط من أرقامك أنت). كل البيانات في متصفح المستخدم فقط — لا يوجد رفع ولا سيرفر.
   هذا سجل وتذكير، وليس مشورة قانونية. */
(function () {
  'use strict';
  var KEY = 'madq:docs:v1';
  var GOALKEY = 'madq:goal:v1';

  var TXT = {
    ar: {
      title: 'مستندات الشركة والعقود', chip: 'في متصفحك فقط',
      intro: 'سجّل كل عقد أو اتفاقية مرة واحدة: الطرف وتاريخا البداية والنهاية. تنبّهك الأداة إلى ما انتهى أو يقترب من الانتهاء. تبقى البيانات على جهازك، ولا يُرفع منها شيء.',
      disclaimer: 'هذا سجل وتذكير، وليس مشورة قانونية ولا رأيًا في صحة العقد.',
      formHead: 'مستند جديد',
      kind: 'نوع المستند', party: 'الطرف', start: 'تاريخ البداية', end: 'تاريخ الانتهاء',
      value: 'القيمة (اختياري)', cur: 'العملة', auto: 'تجديد تلقائي', note: 'ملاحظة',
      add: 'أضف المستند', csv: 'تنزيل CSV',
      saved: 'سُجّل المستند.', need: 'اكتب نوع المستند واسم الطرف.',
      badDates: 'تاريخ الانتهاء قبل تاريخ البداية — راجع التواريخ.',
      empty: 'لا توجد مستندات بعد. ابدأ من النموذج أعلاه.',
      kEnded: 'منتهي', kSoon: 'ينتهي خلال 30 يومًا', kOpen: 'ساري', kNoEnd: 'بلا تاريخ انتهاء',
      tot: function (n, ended, soon) { return 'المستندات: ' + n + ' · منتهي: ' + ended + ' · ينتهي خلال 30 يومًا: ' + soon; },
      th: ['النوع', 'الطرف', 'البداية', 'النهاية', 'الحالة', 'القيمة', ''],
      del: 'حذف',
      goalHead: 'هدف الشركة',
      goalIntro: 'اكتب هدفك وأرقامك أنت؛ فالحساب يقوم على هذه الأرقام وحدها، ولا يُفترض أي رقم.',
      goalTarget: 'هدف الإيراد للفترة', goalDone: 'الإيراد المحقق لحد الآن', goalEnd: 'الفترة بتنتهي في',
      goalCalc: 'احسب',
      goalNeed: 'اكتب هدفًا أكبر من صفر وتاريخ نهاية.',
      goalRes: function (left, months, perMonth, pct) {
        return 'المتبقي على الهدف: ' + left + ' · الأشهر المتبقية: ' + months + ' · المطلوب شهريًا: ' + perMonth + ' · نسبة الإنجاز: ' + pct + '%';
      },
      goalDoneMsg: 'تحقق الهدف.',
      readHead: 'اقرأ مستندًا واستخرج بنوده', readIntro: 'ملف PDF نصي أو ملف نصي — يُقرأ على جهازك. أما الممسوح الضوئي (صورة) فغير مشمول هنا.',
      readBtn: 'اقرأ وحلّل', reading: 'جارٍ قراءة المستند…', readFail: 'تعذّرت قراءة هذا الملف. جرّب ملف PDF نصيًا أو ملف txt.',
      readEmpty: 'لا يوجد نص كافٍ في الملف.', fDates: 'تواريخ', fAmounts: 'مبالغ ونِسب', fDurations: 'مدد', fClauses: 'بنود محتملة',
      fNote: 'قواعد نصية: يُعرض كل بند بجملته. هذا استخراج من نص المستند، وليس رأيًا قانونيًا.',
      planHead: 'خطة الوصول لهدف الإنتاج', planNow: 'الطاقة الحالية شهريًا', planWant: 'هدف الإنتاج شهريًا', planMonths: 'الخطة على كم شهر',
      planBtn: 'احسب الخطة', planNeed: 'اكتب الطاقة الحالية والهدف، وكلاهما أكبر من صفر.',
      planDone: 'الطاقة الحالية كافية للهدف.',
      planRes: function (gap, pct, months, monthly) { return 'الفارق: ' + gap + ' وحدة شهريًا · نسبة الزيادة: ' + pct + '%' + (months > 0 ? ' · على مدى ' + months + ' شهرًا: ' + monthly + ' وحدة إضافية كل شهر' : ''); },
      kinds: ['عقد عميل', 'عقد مورد', 'اتفاقية سرية', 'عقد عمل', 'عقد إيجار', 'ترخيص', 'مستند تاني']
    },
    en: {
      title: 'Company documents and contracts', chip: 'Stays in your browser',
      intro: 'Record each contract once: the party, the start and end dates. The tool flags what has ended or ends soon. Data stays on your device; nothing is uploaded.',
      disclaimer: 'This is a register and a reminder, not legal advice and not a view on whether a contract is valid.',
      formHead: 'New document',
      kind: 'Document type', party: 'Party', start: 'Start date', end: 'End date',
      value: 'Value (optional)', cur: 'Currency', auto: 'Auto-renews', note: 'Note',
      add: 'Add document', csv: 'Download CSV',
      saved: 'Document saved.', need: 'Enter a document type and a party name.',
      badDates: 'The end date is before the start date — check the dates.',
      empty: 'No documents yet. Start with the form above.',
      kEnded: 'Ended', kSoon: 'Ends within 30 days', kOpen: 'Active', kNoEnd: 'No end date',
      tot: function (n, ended, soon) { return 'Documents: ' + n + ' · ended: ' + ended + ' · ending within 30 days: ' + soon; },
      th: ['Type', 'Party', 'Start', 'End', 'Status', 'Value', ''],
      del: 'Delete',
      goalHead: 'Company goal',
      goalIntro: 'Enter your own goal and figures — the maths uses only your numbers, nothing is assumed.',
      goalTarget: 'Revenue target for the period', goalDone: 'Revenue achieved so far', goalEnd: 'The period ends on',
      goalCalc: 'Calculate',
      goalNeed: 'Enter a target above zero and an end date.',
      goalRes: function (left, months, perMonth, pct) {
        return 'Left to target: ' + left + ' · months left: ' + months + ' · needed per month: ' + perMonth + ' · achieved: ' + pct + '%';
      },
      goalDoneMsg: 'Target reached.',
      readHead: 'Read a document and list its clauses', readIntro: 'Text PDF or a text file — read on your device. Scanned images are not handled here.',
      readBtn: 'Read and analyse', reading: 'Reading the document…', readFail: 'Could not read this file. Try a text PDF or a txt file.',
      readEmpty: 'Not enough text in the file.', fDates: 'Dates', fAmounts: 'Amounts and percentages', fDurations: 'Durations', fClauses: 'Possible clauses',
      fNote: 'Rule-based: each clause is shown with its sentence. This extracts text, it is not legal advice.',
      planHead: 'Plan to reach the production target', planNow: 'Current monthly capacity', planWant: 'Monthly production target', planMonths: 'Plan over how many months',
      planBtn: 'Calculate the plan', planNeed: 'Enter the current capacity and the target, both above zero.',
      planDone: 'Current capacity already covers the target.',
      planRes: function (gap, pct, months, monthly) { return 'Gap: ' + gap + ' units per month · increase: ' + pct + '%' + (months > 0 ? ' · over ' + months + ' months: ' + monthly + ' more units each month' : ''); },
      kinds: ['Client contract', 'Supplier contract', 'NDA', 'Employment contract', 'Lease', 'Licence', 'Other document']
    }
  };

  function isEN() { return document.documentElement.lang === 'en' || (document.body && document.body.classList.contains('en')); }
  function d() { return TXT[isEN() ? 'en' : 'ar']; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function n2(v) { var x = Number(v); if (!isFinite(x)) return '0'; return (Math.round(x * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function today() { var t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }
  function daysTo(iso) {
    if (!iso) return null;
    var p = String(iso).split('-'); if (p.length !== 3) return null;
    var a = new Date(+p[0], +p[1] - 1, +p[2]), b = new Date();
    b.setHours(0, 0, 0, 0);
    return Math.round((a - b) / 86400000);
  }
  function g(id) { return document.getElementById(id); }
  function load() { try { var s = JSON.parse(localStorage.getItem(KEY) || '{"rows":[]}'); if (!s || !Array.isArray(s.rows)) s = { rows: [] }; return s; } catch (e) { return { rows: [] }; } }
  function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  var KIND_ORDER = ['client', 'supplier', 'nda', 'employment', 'lease', 'licence', 'other'];
  function kindLabel(r) {
    var t = d(), i = KIND_ORDER.indexOf(r && r.kind);
    return i >= 0 ? t.kinds[i] : ((r && r.kind) || '');
  }

  function status(r) {
    var t = d(), dd = daysTo(r.end);
    if (!r.end) return { key: 'open', label: t.kNoEnd, cls: 'info' };
    if (dd == null) return { key: 'open', label: t.kNoEnd, cls: 'info' };
    if (dd < 0) return { key: 'ended', label: t.kEnded, cls: 'warn' };
    if (dd <= 30) return { key: 'soon', label: t.kSoon, cls: 'warn' };
    return { key: 'open', label: t.kOpen, cls: 'ok' };
  }

  function labels() {
    var t = d(), q = function (id, v) { var e = g(id); if (e) e.textContent = v; };
    q('docTitle', t.title); q('docChip', t.chip); q('docIntro', t.intro); q('docDisclaimer', t.disclaimer);
    q('docFormHead', t.formHead); q('docLblKind', t.kind); q('docLblParty', t.party);
    q('docLblStart', t.start); q('docLblEnd', t.end); q('docLblValue', t.value); q('docLblCur', t.cur);
    q('docLblAuto', t.auto); q('docLblNote', t.note); q('docAdd', t.add); q('docCsv', t.csv);
    q('readHead', t.readHead); q('readIntro', t.readIntro); q('docRead', t.readBtn);
    q('planHead', t.planHead); q('planLblNow', t.planNow); q('planLblWant', t.planWant);
    q('planLblMonths', t.planMonths); q('planCalc', t.planBtn);
    q('goalHead', t.goalHead); q('goalIntro', t.goalIntro); q('goalLblTarget', t.goalTarget);
    q('goalLblDone', t.goalDone); q('goalLblEnd', t.goalEnd); q('goalCalc', t.goalCalc);
    var sel = g('docKind');
    if (sel) { for (var i = 0; i < sel.options.length && i < t.kinds.length; i++) sel.options[i].text = t.kinds[i]; }
  }

  function render() {
    var t = d(), st = load(), out = g('docOut');
    if (!out) return;
    var ended = 0, soon = 0;
    st.rows.forEach(function (r) { var s = status(r); if (s.key === 'ended') ended++; else if (s.key === 'soon') soon++; });
    var tot = g('docTotals'); if (tot) tot.textContent = t.tot(st.rows.length, ended, soon);
    if (!st.rows.length) { out.innerHTML = '<div class="muted" style="font-size:12.5px;margin-top:10px">' + esc(t.empty) + '</div>'; return; }
    var head = '<tr>' + t.th.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>';
    var ORDER = { ended: 0, soon: 1, open: 2 };
    var idx = st.rows.map(function (r, i) { return { r: r, i: i }; });
    idx.sort(function (a, b) {
      var sa = status(a.r), sb = status(b.r);
      var ka = a.r.end ? ORDER[sa.key] : 3, kb = b.r.end ? ORDER[sb.key] : 3;
      if (ka !== kb) return ka - kb;
      var da = a.r.end ? a.r.end : '9999-99-99', db = b.r.end ? b.r.end : '9999-99-99';
      if (da !== db) return da < db ? -1 : 1;
      return a.i - b.i;
    });
    var body = idx.map(function (o) { var r = o.r, i = o.i;
      var s = status(r), idx = st.rows.length - 1 - i;
      return '<tr><td>' + esc(kindLabel(r)) + '</td><td>' + esc(r.party) + '</td>' +
        '<td dir="ltr">' + esc(r.start || '') + '</td><td dir="ltr">' + esc(r.end || '') + '</td>' +
        '<td><span class="chip ' + s.cls + '">' + esc(s.label) + '</span>' + (r.auto ? ' <span class="chip info">' + esc(t.auto) + '</span>' : '') + '</td>' +
        '<td>' + (r.value === '' || r.value == null ? '—' : n2(r.value) + (r.cur ? ' ' + esc(r.cur) : '')) + '</td>' +
        '<td><button class="btn ghost" type="button" data-doc-del="' + i + '">' + esc(t.del) + '</button></td></tr>';
    }).join('');
    out.innerHTML = '<div style="overflow:auto;margin-top:10px"><table class="tbl"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
    out.querySelectorAll('[data-doc-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = Number(b.getAttribute('data-doc-del'));
        var s2 = load(); s2.rows.splice(i, 1); save(s2); render();
      });
    });
  }

  function addDoc() {
    var t = d(), msg = g('docMsg');
    var kind = (g('docKind').value || '').trim();
    var party = (g('docParty').value || '').trim();
    var start = g('docStart').value || '';
    var end = g('docEnd').value || '';
    if (!kind || !party) { if (msg) msg.textContent = t.need; return; }
    if (start && end && end < start) { if (msg) msg.textContent = t.badDates; return; }
    var st = load();
    st.rows.push({
      kind: kind, party: party, start: start, end: end,
      value: (g('docValue').value || '').trim(), cur: (g('docCur').value || '').trim().toUpperCase(),
      auto: !!g('docAuto').checked, note: (g('docNote').value || '').trim()
    });
    save(st);
    if (msg) msg.textContent = t.saved;
    g('docParty').value = ''; g('docValue').value = ''; g('docNote').value = '';
    g('docAuto').checked = false;
    render();
  }

  function csv() {
    var st = load();
    var rows = [isEN() ? ['type', 'party', 'start', 'end', 'value', 'currency', 'auto_renews', 'note', 'status'] : ['النوع', 'الطرف', 'البداية', 'النهاية', 'القيمة', 'العملة', 'تجديد تلقائي', 'ملاحظة', 'الحالة']];
    st.rows.forEach(function (r) { rows.push([kindLabel(r), r.party, r.start, r.end, r.value, r.cur, r.auto ? (isEN() ? 'yes' : 'نعم') : (isEN() ? 'no' : 'لا'), r.note, status(r).label]); });
    var text = rows.map(function (r) { return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    var blob = new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'company-documents-' + today() + '.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }

  function goal() {
    var t = d(), out = g('goalOut');
    var target = Number(g('goalTarget').value) || 0;
    var done = Number(g('goalDone').value) || 0;
    var end = g('goalEnd').value || '';
    if (!(target > 0) || !end) { if (out) out.textContent = t.goalNeed; return; }
    var left = target - done;
    if (left <= 0) { if (out) out.textContent = t.goalDoneMsg + ' ' + t.goalRes(n2(0), 0, n2(0), n2(Math.round(done / target * 10000) / 100)); return; }
    var now = new Date(); now.setHours(0, 0, 0, 0);
    var p = end.split('-'), e = new Date(+p[0], +p[1] - 1, +p[2]);
    var months = (e.getFullYear() - now.getFullYear()) * 12 + (e.getMonth() - now.getMonth());
    if (months < 0) months = 0;
    var perMonth = months > 0 ? left / months : left;
    var pct = Math.round(done / target * 10000) / 100;
    if (out) out.textContent = t.goalRes(n2(left), months, n2(perMonth), n2(pct));
    try { localStorage.setItem(GOALKEY, JSON.stringify({ target: target, done: done, end: end })); } catch (e2) {}
  }

  function restoreGoal() {
    try {
      var gs = JSON.parse(localStorage.getItem(GOALKEY) || 'null');
      if (gs && g('goalTarget')) { g('goalTarget').value = gs.target || ''; g('goalDone').value = gs.done || ''; g('goalEnd').value = gs.end || ''; goal(); }
    } catch (e) {}
  }


  /* ============ قراءة مستند وتحليله (لوكال) ============
     قواعد نصية بسيطة: تواريخ، مبالغ، نِسب، مدد، وبنود (تجديد · إنهاء · غرامة · سرية · حصرية · سداد · تسليم).
     يُعرض كل بند مع الجملة التي ورد فيها — لا استنتاج بلا نص. ولا رفع إلى أي سيرفر. */
  var RULES = [
    { key: 'renew', ar: 'تجديد', en: 'Renewal', re: /(يتجدد|تجديد|يجدد تلقائ|renew|auto-renew)/i },
    { key: 'term', ar: 'إنهاء أو فسخ', en: 'Termination', re: /(إنهاء|انهاء|فسخ|إلغاء|terminat|cancel)/i },
    { key: 'penalty', ar: 'غرامة أو جزاء', en: 'Penalty', re: /(غرامة|جزاء|تعويض|penalt|liquidated damages)/i },
    { key: 'conf', ar: 'سرية', en: 'Confidentiality', re: /(سرية|سري|confidential|non-disclosure)/i },
    { key: 'excl', ar: 'حصرية', en: 'Exclusivity', re: /(حصرية|حصري|exclusiv)/i },
    { key: 'pay', ar: 'سداد ودفع', en: 'Payment', re: /(سداد|دفع|فاتورة|payment|invoice|due)/i },
    { key: 'deliver', ar: 'تسليم ومواعيد', en: 'Delivery', re: /(تسليم|موعد التسليم|delivery|deadline)/i },
    { key: 'notice', ar: 'إشعار', en: 'Notice', re: /(إشعار|اخطار|إخطار|notice)/i },
    { key: 'law', ar: 'قانون حاكم أو تحكيم', en: 'Governing law or arbitration', re: /(قانون|تحكيم|محكمة|arbitration|governing law|jurisdiction)/i }
  ];

  function sentences(text) {
    return String(text || '')
      .replace(/\r/g, '\n')
      .split(/(?<=[\.\!\?؟\n])\s+|\n+/)
      .map(function (s) { return s.replace(/\s+/g, ' ').trim(); })
      .filter(function (s) { return s.length > 3; });
  }

  function findDates(text) {
    var out = [], re = /(\b\d{1,4}[\/\-.]\d{1,2}[\/\-.]\d{1,4}\b)/g, m;
    while ((m = re.exec(text)) && out.length < 40) if (out.indexOf(m[1]) < 0) out.push(m[1]);
    return out;
  }

  function findAmounts(text) {
    var out = [], seen = {}, m;
    var re = /(\d[\d.,]*)\s*(USD|EUR|SAR|AED|GBP|EGP|TRY|PLN|ريال|درهم|دينار|جنيه|دولار|يورو|\$|€|£|%)?/g;
    while ((m = re.exec(text)) && out.length < 40) {
      var raw = m[1], v = raw.replace(/,/g, '').replace(/\.$/, '');
      if (!/^\d+(\.\d+)?$/.test(v)) continue;
      /* رقم داخل تاريخ (01/01/2026) ليس مبلغًا */
      var before = text.charAt(m.index - 1), after = text.charAt(m.index + raw.length);
      if (/[\/\-.]/.test(before) || /[\/\-.]/.test(after)) continue;
      if (!m[2] && v.length < 3) continue;
      var key = v + '|' + (m[2] || '');
      if (seen[key]) continue;
      seen[key] = 1;
      out.push({ value: v, unit: m[2] || '' });
    }
    return out;
  }

  function findDurations(text) {
    var out = [], seen = {}, m;
    var re = /(?<![\u0621-\u064A])(\d{1,3})?\s*(يوم|أيام|ايام|شهر|أشهر|اشهر|سنة|سنوات|سنين|days?|months?|years?)(?![\u0621-\u064A])/gi;
    while ((m = re.exec(text)) && out.length < 30) {
      var k = (m[1] ? m[1] + ' ' : '') + m[2];
      if (seen[k]) continue; seen[k] = 1; out.push(k);
    }
    return out;
  }

  function analyze(text) {
    var t = String(text || '');
    var ss = sentences(t);
    var hits = [];
    RULES.forEach(function (r) {
      var found = [];
      for (var i = 0; i < ss.length && found.length < 3; i++) if (r.re.test(ss[i])) found.push(ss[i].slice(0, 220));
      if (found.length) hits.push({ key: r.key, label: r.ar, labelEn: r.en, count: found.length, samples: found });
    });
    return {
      chars: t.length,
      sentences: ss.length,
      dates: findDates(t),
      amounts: findAmounts(t),
      durations: findDurations(t),
      clauses: hits
    };
  }

  function readFileText(file) {
    var name = (file && file.name) || '';
    if (/\.pdf$/i.test(name) && window.MADQ_PDF && window.MADQ_PDF.rows) {
      return window.MADQ_PDF.rows(file).then(function (res) {
        return (res.rows || []).map(function (r) { return r.join(' '); }).join('\n');
      });
    }
    return file.text();
  }

  function renderAnalysis(a, fileName) {
    var out = g('docAnalysisOut');
    if (!out) return;
    var t = d();
    if (!a || !a.chars) { out.innerHTML = '<div class="muted" style="font-size:12.5px">' + esc(t.readEmpty) + '</div>'; return; }
    var head = '<div class="muted" style="font-size:12.5px;margin:8px 0">' + esc(fileName || '') + ' · ' + a.chars + ' حرف · ' + a.sentences + ' جملة</div>';
    function chips(arr, cls) {
      return arr.length ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">' + arr.map(function (x) { return '<span class="chip ' + cls + '" dir="auto">' + esc(x) + '</span>'; }).join('') + '</div>' : '';
    }
    var amounts = a.amounts.map(function (x) { return x.value + (x.unit ? ' ' + x.unit : ''); });
    var clauses = a.clauses.map(function (c) {
      return '<div style="margin:8px 0"><b>' + esc(isEN() ? c.labelEn : c.label) + '</b> <span class="muted">(' + c.count + ')</span>' +
        c.samples.map(function (s) { return '<div class="muted" style="font-size:11.5px;border-inline-start:2px solid #dfe7e3;padding-inline-start:8px;margin-top:3px" dir="auto">' + esc(s) + '</div>'; }).join('') + '</div>';
    }).join('');
    out.innerHTML = head +
      (a.dates.length ? '<div style="margin-top:6px"><b>' + esc(t.fDates) + '</b>' + chips(a.dates, 'info') + '</div>' : '') +
      (amounts.length ? '<div style="margin-top:6px"><b>' + esc(t.fAmounts) + '</b>' + chips(amounts, 'info') + '</div>' : '') +
      (a.durations.length ? '<div style="margin-top:6px"><b>' + esc(t.fDurations) + '</b>' + chips(a.durations, 'info') + '</div>' : '') +
      (clauses ? '<div style="margin-top:10px"><b>' + esc(t.fClauses) + '</b>' + clauses + '</div>' : '') +
      '<div class="muted" style="font-size:11px;margin-top:8px">' + esc(t.fNote) + '</div>';
  }

  function readDoc() {
    var inp = g('docFile');
    if (!inp || !inp.files || !inp.files.length) return;
    var f = inp.files[0];
    var out = g('docAnalysisOut');
    if (out) out.innerHTML = '<div class="muted" style="font-size:12.5px">' + esc(d().reading) + '</div>';
    readFileText(f).then(function (txt) {
      renderAnalysis(analyze(txt), f.name);
    }).catch(function () {
      if (out) out.innerHTML = '<div class="muted" style="font-size:12.5px">' + esc(d().readFail) + '</div>';
    });
    inp.value = '';
  }

  /* خطة الوصول للهدف: من الطاقة الحالية وهدف الإنتاج — أرقام المستخدم فقط */
  function planGoal() {
    var t = d(), out = g('planOut');
    var now = Number(g('planNow').value) || 0;
    var want = Number(g('planWant').value) || 0;
    var months = Number(g('planMonths').value) || 0;
    if (!(now > 0) || !(want > 0)) { if (out) out.textContent = t.planNeed; return; }
    var gap = want - now;
    var pct = Math.round(gap / now * 10000) / 100;
    var monthly = months > 0 ? gap / months : gap;
    if (out) out.textContent = (gap <= 0 ? t.planDone : t.planRes(n2(gap), n2(Math.abs(pct)), months, n2(monthly)));
    try { localStorage.setItem('madq:plan:v1', JSON.stringify({ now: now, want: want, months: months })); } catch (e) {}
  }

  function restorePlan() {
    try {
      var p = JSON.parse(localStorage.getItem('madq:plan:v1') || 'null');
      if (p && g('planNow')) { g('planNow').value = p.now || ''; g('planWant').value = p.want || ''; g('planMonths').value = p.months || ''; planGoal(); }
    } catch (e) {}
  }

  function mount() {
    if (!g('docOut')) return;
    labels(); render(); restoreGoal();
    var f = g('docForm'); if (f) f.addEventListener('submit', function (e) { e.preventDefault(); addDoc(); });
    var b = g('docAdd'); if (b) b.addEventListener('click', function (e) { e.preventDefault(); addDoc(); });
    var c = g('docCsv'); if (c) c.addEventListener('click', csv);
    var gc = g('goalCalc'); if (gc) gc.addEventListener('click', goal);
    var rd = g('docRead'); if (rd) rd.addEventListener('click', function (e) { e.preventDefault(); readDoc(); });
    var pl = g('planCalc'); if (pl) pl.addEventListener('click', planGoal);
    restorePlan();
    var lb = g('mqLang');
    if (lb) lb.addEventListener('change', function () { setTimeout(function () { labels(); render(); }, 60); });
  }

  window.MQ_DOCS = { analyze: analyze, sentences: sentences, findDates: findDates, findAmounts: findAmounts, findDurations: findDurations };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
