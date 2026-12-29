/* مدقق — مستندات الشركة والعقود: سجل محلي للعقود والاتفاقيات مع تنبيهات الانتهاء،
   وهدف الشركة (حساب بسيط من أرقامك أنت). كل البيانات في متصفح المستخدم فقط — لا يوجد رفع ولا سيرفر.
   ده سجل وتذكير، وليس مشورة قانونية. */
(function () {
  'use strict';
  var KEY = 'madq:docs:v1';
  var GOALKEY = 'madq:goal:v1';

  var TXT = {
    ar: {
      title: 'مستندات الشركة والعقود', chip: 'في متصفحك فقط',
      intro: 'سجّل كل عقد أو اتفاقية مرة واحدة: الطرف، تاريخ البداية والنهاية. الأداة تنبهك لللي انتهى أو قرب ينتهي. البيانات تفضل على جهازك، ومفيش أي رفع.',
      disclaimer: 'ده سجل وتذكير، مش مشورة قانونية ولا رأي في صحة العقد.',
      formHead: 'مستند جديد',
      kind: 'نوع المستند', party: 'الطرف', start: 'تاريخ البداية', end: 'تاريخ الانتهاء',
      value: 'القيمة (اختياري)', cur: 'العملة', auto: 'تجديد تلقائي', note: 'ملاحظة',
      add: 'أضف المستند', csv: 'نزّل CSV',
      saved: 'المستند اتسجل.', need: 'اكتب نوع المستند واسم الطرف.',
      badDates: 'تاريخ الانتهاء قبل تاريخ البداية — راجع التواريخ.',
      empty: 'لا يوجد مستندات لسه. ابدأ من الفورم فوق.',
      kEnded: 'منتهي', kSoon: 'بينتهي خلال 30 يوم', kOpen: 'ساري', kNoEnd: 'من غير تاريخ انتهاء',
      tot: function (n, ended, soon) { return 'المستندات: ' + n + ' · منتهي: ' + ended + ' · بينتهي خلال 30 يوم: ' + soon; },
      th: ['النوع', 'الطرف', 'البداية', 'النهاية', 'الحالة', 'القيمة', ''],
      del: 'حذف',
      goalHead: 'هدف الشركة',
      goalIntro: 'اكتب هدفك وأرقامك أنت — الحساب بيتم من الأرقام دي بس، ومفيش أي رقم مفترض.',
      goalTarget: 'هدف الإيراد للفترة', goalDone: 'الإيراد المحقق لحد الآن', goalEnd: 'الفترة بتنتهي في',
      goalCalc: 'احسب',
      goalNeed: 'اكتب هدف أكبر من صفر وتاريخ نهاية.',
      goalRes: function (left, months, perMonth, pct) {
        return 'الباقي على الهدف: ' + left + ' · الشهور الباقية: ' + months + ' · اللازم شهريًا: ' + perMonth + ' · الإنجاز: ' + pct + '%';
      },
      goalDoneMsg: 'الهدف اتحقق.',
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
    var body = st.rows.slice().reverse().map(function (r, i) {
      var s = status(r), idx = st.rows.length - 1 - i;
      return '<tr><td>' + esc(kindLabel(r)) + '</td><td>' + esc(r.party) + '</td>' +
        '<td dir="ltr">' + esc(r.start || '') + '</td><td dir="ltr">' + esc(r.end || '') + '</td>' +
        '<td><span class="chip ' + s.cls + '">' + esc(s.label) + '</span>' + (r.auto ? ' <span class="chip info">' + esc(t.auto) + '</span>' : '') + '</td>' +
        '<td>' + (r.value === '' || r.value == null ? '—' : n2(r.value) + (r.cur ? ' ' + esc(r.cur) : '')) + '</td>' +
        '<td><button class="btn ghost" type="button" data-doc-del="' + idx + '">' + esc(t.del) + '</button></td></tr>';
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
    var rows = [['kind', 'party', 'start', 'end', 'value', 'currency', 'auto_renews', 'note', 'status']];
    st.rows.forEach(function (r) { rows.push([kindLabel(r), r.party, r.start, r.end, r.value, r.cur, r.auto ? 'yes' : 'no', r.note, status(r).key]); });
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

  function mount() {
    if (!g('docOut')) return;
    labels(); render(); restoreGoal();
    var f = g('docForm'); if (f) f.addEventListener('submit', function (e) { e.preventDefault(); addDoc(); });
    var b = g('docAdd'); if (b) b.addEventListener('click', function (e) { e.preventDefault(); addDoc(); });
    var c = g('docCsv'); if (c) c.addEventListener('click', csv);
    var gc = g('goalCalc'); if (gc) gc.addEventListener('click', goal);
    var lb = g('mqLang');
    if (lb) lb.addEventListener('change', function () { setTimeout(function () { labels(); render(); }, 60); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
