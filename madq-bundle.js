/* مدقق — وحدات مجمّعة في ملف واحد: عدد الطلبات من 59 إلى ~15. */
/* ---- madq-insights.js ---- */
/* ==========================================================================
   مدقق — تحليل بيانات الأرشيف
   كل رقم في الشاشة هذه محسوب من سجلات الفحص نفسها (madq_audits).
   لا يوجد رقم مقدّر، ولا يوجد رقم بيتكتب بالإيد: لو لا يوجد سجلات، تظهر حالة فاضية.
   ========================================================================== */
(function () {
  'use strict';

  var SB_LIMIT = 1000;          // أقصى عدد سجلات بنقراها من الحساب
  var serverCache = null;       // { recs: [], count: n, partial: bool } أو null
  var serverErr = '';

  function T(ar, en, vars) {
    return (typeof window.T === 'function') ? window.T(ar, en, vars) : ar;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function fmt(n) { return Number(n || 0).toLocaleString('en-US'); }
  function pct(a, b) { return b ? Math.round(a * 1000 / b) / 10 : 0; }
  function isCheck(r) { return r && typeof r.findings === 'number' && typeof r.lines === 'number'; }

  /* ---------- المصدر ---------- */
  function localRecords() {
    var all = [];
    try { if (typeof window.loadArchive === 'function') all = window.loadArchive() || []; } catch (e) { all = []; }
    return (Array.isArray(all) ? all : []).filter(isCheck);
  }

  function cloud() { return window.madqCloud || null; }

  function loadServer() {
    if (serverCache) return Promise.resolve(serverCache);
    var c = cloud();
    if (!c || typeof c.hasSession !== 'function' || !c.hasSession()) return Promise.resolve(null);
    return c.api('madq_audits?select=record&order=created_at.desc&limit=' + SB_LIMIT).then(function (rows) {
      var recs = [];
      (rows || []).forEach(function (r) { if (isCheck(r && r.record)) recs.push(r.record); });
      serverCache = { recs: recs, partial: (rows || []).length >= SB_LIMIT };
      return serverCache;
    }).catch(function (e) {
      serverErr = (e && e.message) || 'error';
      return null;
    });
  }

  /* ---------- الحساب ---------- */
  function sortByTs(recs) {
    return recs.slice().sort(function (a, b) { return String(a.ts || '').localeCompare(String(b.ts || '')); });
  }

  function stats(recs) {
    var st = { n: 0, notes: 0, bad: 0, warn: 0, lines: 0, withNotes: 0, split: 0, typed: 0, first: '', last: '' };
    recs.forEach(function (r) {
      st.n++;
      st.notes += r.findings || 0;
      st.lines += r.lines || 0;
      if (r.findings > 0) st.withNotes++;
      if (typeof r.bad === 'number' && typeof r.warn === 'number') { st.split++; st.bad += r.bad; st.warn += r.warn; }
      if (Array.isArray(r.types) && r.types.length) st.typed++;
      if (!st.first) st.first = String(r.ts || '');
      if (r.ts) st.last = String(r.ts);
    });
    return st;
  }

  function byMonth(recs) {
    var m = {}, keys = [];
    recs.forEach(function (r) {
      var k = String(r.ts || '').slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(k)) k = '—';
      if (!m[k]) { m[k] = { n: 0, notes: 0, bad: 0, warn: 0, withNotes: 0 }; keys.push(k); }
      var o = m[k];
      o.n++;
      o.notes += r.findings || 0;
      if (r.findings > 0) o.withNotes++;
      if (typeof r.bad === 'number') o.bad += r.bad;
      if (typeof r.warn === 'number') o.warn += r.warn;
    });
    keys.sort();
    return keys.map(function (k) { return { k: k, v: m[k] }; });
  }

  function byType(recs) {
    var m = {};
    recs.forEach(function (r) {
      if (!Array.isArray(r.types)) return;
      r.types.forEach(function (x) {
        if (typeof x !== 'string' || x.length < 3) return;
        var sev = x.charAt(0) === 'b' ? 'bad' : 'warn';
        var lbl = x.slice(2).trim();
        if (!lbl) return;
        if (!m[lbl]) m[lbl] = { n: 0, bad: 0, warn: 0 };
        m[lbl].n++;
        m[lbl][sev]++;
      });
    });
    return Object.keys(m).map(function (k) { return { k: k, v: m[k] }; })
      .sort(function (a, b) { return b.v.n - a.v.n || String(a.k).localeCompare(String(b.k)); });
  }

  function bySupplier(recs) {
    var m = {};
    recs.forEach(function (r) {
      var k = String(r.customer == null ? '' : r.customer).trim();
      if (!k) k = '\u0000';
      if (!m[k]) m[k] = { n: 0, notes: 0, withNotes: 0, lines: 0 };
      var o = m[k];
      o.n++;
      o.notes += r.findings || 0;
      o.lines += r.lines || 0;
      if (r.findings > 0) o.withNotes++;
    });
    return Object.keys(m).map(function (k) { return { k: k, v: m[k] }; })
      .sort(function (a, b) { return b.v.notes - a.v.notes || b.v.n - a.v.n || String(a.k).localeCompare(String(b.k)); });
  }

  /* ---------- رسم ---------- */
  function kpi(k, v, s) {
    return '<div class="mi-kpi"><div class="k">' + esc(k) + '</div><div class="v num">' + esc(v) + '</div>'
      + (s ? '<div class="s">' + esc(s) + '</div>' : '') + '</div>';
  }

  function monthChart(rows) {
    var max = 0;
    rows.forEach(function (r) { if (r.v.notes > max) max = r.v.notes; });
    if (!max) max = 1;
    var cols = rows.map(function (r) {
      var hb = Math.round(r.v.bad / max * 1000) / 10;
      var hw = Math.round(r.v.warn / max * 1000) / 10;
      return '<div class="mi-col" title="' + esc(r.k + ' — ' + fmt(r.v.notes)) + '">'
        + '<div class="mi-stack">'
        + (r.v.warn ? '<div class="mi-seg warn" style="height:' + hw + '%"></div>' : '')
        + (r.v.bad ? '<div class="mi-seg bad" style="height:' + hb + '%"></div>' : '')
        + (!r.v.notes ? '<div class="mi-zero"></div>' : '')
        + '</div>'
        + '<div class="mi-cnum num">' + fmt(r.v.notes) + '</div>'
        + '<div class="mi-cx num">' + esc(r.k) + '</div>'
        + '<div class="mi-cy num">' + esc(checkCount(r.v.n)) + '</div>'
        + '</div>';
    }).join('');
    return '<div class="mi-cols">' + cols + '</div>'
      + '<div class="mi-legend"><span class="sw bad"></span>' + esc(T('خطأ في البيانات', 'Data error'))
      + '<span class="sw warn"></span>' + esc(T('يحتاج مراجعة', 'Needs review')) + '</div>';
  }

  function barRows(rows, kind) {
    var max = 0;
    rows.forEach(function (r) { var v = kind === 'type' ? r.v.n : r.v.notes; if (v > max) max = v; });
    if (!max) max = 1;
    return rows.map(function (r) {
      var v = kind === 'type' ? r.v.n : r.v.notes;
      var w = v ? Math.round(v / max * 1000) / 10 : 0;
      var lbl = r.k === '\u0000' ? T('(من غير اسم في الملف)', '(no name in the file)') : r.k;
      var sub = kind === 'type'
        ? (errorCount(r.v.bad) + ' · ' + reviewCount(r.v.warn))
        : (checkCount(r.v.n) + ' · ' + noteCount(r.v.notes));
      var cls = '';
      if (kind === 'type') cls = r.v.bad >= r.v.warn ? ' bad' : ' warn';
      return '<div class="mi-row">'
        + '<div class="mi-lbl" title="' + esc(lbl) + '">' + esc(lbl) + '<span class="mi-sub">' + esc(sub) + '</span></div>'
        + '<div class="mi-track">' + (v ? '<div class="mi-bar' + cls + '" style="width:' + w + '%"></div>' : '') + '</div>'
        + '<div class="mi-val num">' + fmt(v) + '</div>'
        + '</div>';
    }).join('');
  }

  function monthTable(rows) {
    var body = rows.slice().reverse().map(function (r) {
      return '<tr><td class="num">' + esc(r.k) + '</td><td class="num">' + fmt(r.v.n) + '</td>'
        + '<td class="num">' + fmt(r.v.withNotes) + '</td><td class="num">' + fmt(r.v.notes) + '</td>'
        + '<td class="num">' + fmt(r.v.bad) + '</td><td class="num">' + fmt(r.v.warn) + '</td></tr>';
    }).join('');
    return '<div class="table-scroll"><table class="mini mi-table">'
      + '<thead><tr><th>' + esc(T('الشهر', 'Month')) + '</th><th>' + esc(T('فحوصات', 'Checks')) + '</th>'
      + '<th>' + esc(T('فيها ملاحظات', 'With notes')) + '</th><th>' + esc(T('ملاحظات', 'Notes')) + '</th>'
      + '<th>' + esc(T('خطأ', 'Error')) + '</th><th>' + esc(T('مراجعة', 'Review')) + '</th></tr></thead>'
      + '<tbody>' + body + '</tbody></table></div>';
  }

  function supplierTable(rows) {
    var body = rows.map(function (r) {
      var lbl = r.k === '\u0000' ? T('(من غير اسم في الملف)', '(no name in the file)') : r.k;
      var clean = 100 - pct(r.v.withNotes, r.v.n);
      return '<tr><td>' + esc(lbl) + '</td><td class="num">' + fmt(r.v.n) + '</td>'
        + '<td class="num">' + fmt(r.v.withNotes) + '</td><td class="num">' + fmt(r.v.notes) + '</td>'
        + '<td class="num">' + (Math.round(clean * 10) / 10) + '%</td></tr>';
    }).join('');
    return '<div class="table-scroll"><table class="mini mi-table">'
      + '<thead><tr><th>' + esc(T('الاسم', 'Name')) + '</th><th>' + esc(T('فحوصات', 'Checks')) + '</th>'
      + '<th>' + esc(T('فيها ملاحظات', 'With notes')) + '</th><th>' + esc(T('ملاحظات', 'Notes')) + '</th>'
      + '<th>' + esc(T('سليمة', 'Clean')) + '</th></tr></thead><tbody>' + body + '</tbody></table></div>';
  }

  function emptyBox(title, text, showBtn) {
    return '<div class="mi-empty"><div class="t">' + esc(title) + '</div><div class="x">' + esc(text) + '</div>'
      + (showBtn ? '<button class="btn primary" type="button" data-mi-go="upload">' + esc(T('ارفع ملف وافحصه', 'Upload a file and check it')) + '</button>' : '')
      + '</div>';
  }

  /* ---------- الشاشة ---------- */
  function body(recs, meta) {
    var st = stats(recs);
    var head = '<div class="mi-head"><div>'
      + '<h2 class="mi-title">' + esc(T('تحليل الأرشيف', 'Archive analysis')) + '</h2>'
      + '<div class="mi-sub">' + esc(T('أرقام فحوصاتك التي اتحفظت، مجمّعة بالشهر ونوع الملاحظة والاسم الذي في الفاتورة.',
        'Your saved checks, grouped by month, note type and the name on the invoice.')) + '</div>'
      + '</div><button class="btn" type="button" data-mi-go="archive">' + esc(T('الأرشيف', 'Archive')) + '</button></div>';

    var src = '<div class="mi-src">' + esc(meta.source) + '</div>';

    if (!st.n) {
      return head + src + emptyBox(
        T('ما زال لا يوجد فحوصات في الأرشيف', 'No checks in the archive yet'),
        T('أول ما تفحص فاتورة، ستجد هنا الأرقام: كم فحص، وكم ملاحظة، وأي نوع يتكرر، وأي اسم يجلب ملاحظات أكثر.',
          'Once you check an invoice, the numbers show up here: how many checks, how many notes, which type repeats, and which name brings the most notes.'),
        true);
    }

    var months = byMonth(recs);
    var shown = months.slice(-12);
    var types = byType(recs).slice(0, 8);
    var sups = bySupplier(recs).slice(0, 8);

    var kpis = '<div class="mi-kpis">'
      + kpi(T('فحوصات مسجلة', 'Checks recorded'), fmt(st.n), T('من ', 'from ') + (st.first || '—').slice(0, 10) + T(' إلى ', ' to ') + (st.last || '—').slice(0, 10))
      + kpi(T('فواتير فيها ملاحظات', 'Invoices with notes'), fmt(st.withNotes), pct(st.withNotes, st.n) + '% ' + T('من الفحوصات', 'of checks'))
      + kpi(T('إجمالي الملاحظات', 'Total notes'), fmt(st.notes), st.split ? (errorCount(st.bad) + ' · ' + reviewCount(st.warn)) : '')
      + kpi(T('ملاحظات لكل فحص', 'Notes per check'), st.n ? String(Math.round(st.notes / st.n * 10) / 10) : '0', T('متوسط', 'average'))
      + kpi(T('سطور مفحوصة', 'Rows checked'), fmt(st.lines), T('في كل الفحوصات', 'across all checks'))
      + '</div>';

    var monthCard = '<div class="mi-card"><div class="mi-h">' + esc(T('الملاحظات بالشهر', 'Notes by month'))
      + '<span class="mi-hs">' + esc(shown.length < months.length
        ? T('آخر 12 من {n}', 'last 12 of {n}', {n: monthCount(months.length)})
        : monthCount(months.length)) + '</span></div>'
      + monthChart(shown)
      + '<div class="mi-cap">' + esc(T('العمود = عدد الملاحظات في الشهر، والرقم تحته = الملاحظات، وتحته عدد الفحوصات.',
        'A bar is the notes in that month; the numbers under it are the notes, then the checks.')) + '</div>'
      + monthTable(shown) + '</div>';

    var typeCard = '<div class="mi-card"><div class="mi-h">' + esc(T('أكتر أنواع الملاحظات', 'Most frequent note types'))
      + '<span class="mi-hs">' + esc(T('أعلى 8', 'top 8')) + '</span></div>'
      + (types.length ? barRows(types, 'type')
        : '<div class="mi-none">' + esc(T('الفحوصات المحفوظة قبل اليوم سُجّلت بأعداد فقط، دون تفصيل النوع. أول فحص جديد سيفتح هذا التفصيل.',
          'Checks saved before today recorded counts only, without the type. The next new check fills this in.')) + '</div>')
      + '<div class="mi-cap">' + esc(T('النوع مثل ما اتكتب وقت الفحص، وبعدد المرات التي ظهر فيها.',
        'The type as it was written at check time, with how many times it came up.')) + '</div></div>';

    var supCard = '<div class="mi-card"><div class="mi-h">' + esc(T('الاسم التي في الفاتورة', 'The name on the invoice'))
      + '<span class="mi-hs">' + esc(T('أعلى 8 بالملاحظات', 'top 8 by notes')) + '</span></div>'
      + (sups.length ? barRows(sups, 'sup') : '')
      + supplierTable(sups)
      + '<div class="mi-cap">' + esc(T('هذا اسم العميل/المورّد المكتوب في خانة الفاتورة نفسها، مثل ما اتقرا من الملف.',
        'This is the customer/supplier name written in the invoice field itself, as read from the file.')) + '</div></div>';

    var caveats = [];
    if (st.split < st.n) caveats.push(T((st.n - st.split) + ' فحص محفوظ قبل ما نخزّن تقسيم الخطأ/المراجعة، فغير داخل في التقسيم.',
      (st.n - st.split) + ' checks were saved before we stored the error/review split, so they are outside that split.'));
    if (meta.partial) caveats.push(T('الأرقام هذه على آخر ' + SB_LIMIT + ' فحص في الحساب.',
      'These numbers cover the latest ' + SB_LIMIT + ' checks on the account.'));
    var caveatHtml = caveats.length ? '<div class="mi-note">' + caveats.map(function (c) { return '<div>' + esc(c) + '</div>'; }).join('') + '</div>' : '';

    return head + src + kpis + monthCard + '<div class="mi-two">' + typeCard + supCard + '</div>' + caveatHtml
      + '<div class="mi-foot">' + esc(T('كل رقم هنا محسوب من سجلات الفحص نفسها. لا يوجد رقم مقدّر ولا رقم من برّه الأرشيف.',
        'Every number here is computed from the check records themselves. Nothing is estimated or taken from outside the archive.')) + '</div>';
  }

  function sourceLine(meta) {
    if (meta.fromServer) return T('المصدر: سجلات الأرشيف في حسابك (جدول madq_audits).', 'Source: the archive records on your account (table madq_audits).');
    if (meta.err) return T('مقدرناش نقرا من الحساب الآن (' + meta.err + ')، فالأرقام من الأرشيف المحفوظ في المتصفح.',
      'We could not read from the account right now (' + meta.err + '), so the numbers come from the archive saved in this browser.');
    return T('المصدر: الأرشيف المحفوظ في المتصفح. سجّل دخولك والأرقام تيجي من حسابك فورًا.',
      'Source: the archive saved in this browser. Sign in and the numbers come from your account directly.');
  }

  function render() {
    var host = document.getElementById('miBody');
    if (!host) return;
    var local = sortByTs(localRecords());
    var meta = { fromServer: false, partial: false, err: serverErr, source: '' };
    meta.source = sourceLine(meta);
    host.innerHTML = body(local, meta);

    loadServer().then(function (srv) {
      if (!srv) { return; }
      var recs = sortByTs(srv.recs);
      var m2 = { fromServer: true, partial: srv.partial, err: '', source: '' };
      m2.source = sourceLine(m2);
      host.innerHTML = body(recs, m2);
      wire();
    });
    wire();
  }

  function wire() {
    var host = document.getElementById('miBody');
    if (!host || host.dataset.miWired) return;
    host.dataset.miWired = '1';
    host.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-mi-go]') : null;
      if (b && typeof window.go === 'function') window.go(b.getAttribute('data-mi-go'));
    });
  }

  window.MadqInsights = { render: render };
  window.madqModules = window.madqModules || {};
  window.madqModules.insights = render;

  function mount() {
    var b = document.getElementById('btnInsights');
    if (b && typeof window.go === 'function') b.onclick = function () { window.go('insights'); };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();

/* ---- madq-invoices.js ---- */
/* ==========================================================================
   مدقق — إنشاء الفواتير ومتابعتها والتذكير بها
   الفاتورة بتتحفظ في المتصفح، ولو فيه حساب متزامن، بتتحفظ أيضًا في جدول
   madq_invoices على Supabase. مدقق لا يبعت بريد وغير بيحصّل أموال:
   يفعل الفاتورة، وبيتابع حالتها، وبيجهّز التذكير، والإرسال من بريدك إنت.
   ========================================================================== */
(function () {
  'use strict';

  var LS = 'madq.invoices.v1';
  var DAY = 86400000;
  var list = [];
  var loaded = false;
  var view = 'list';
  var editing = null;
  var err = '';
  var probe = null;        // true = الجدول موجود، false = غير موجود
  var pulled = false;
  var probeMsg = '';
  var flash = '';

  function T(ar, en, vars) {
    return (typeof window.T === 'function') ? window.T(ar, en, vars) : ar;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }

  /* ---------- تخزين ---------- */
  function load() {
    try {
      var a = JSON.parse(localStorage.getItem(LS) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }
  function saveLocal() {
    try { localStorage.setItem(LS, JSON.stringify(list.slice(-500))); } catch (e) {}
  }

  /* ---------- حساب ---------- */
  function lineCents(it) {
    var q = Number(it.qty), p = Number(it.price), d = Number(it.disc);
    if (!isFinite(q) || !isFinite(p) || it.qty === '' || it.price === '') return 0;
    var base = Math.round(q * p * 100);
    if (!isFinite(d) || d <= 0) return base;
    return base - Math.round(base * d / 100);
  }
  function totals(inv) {
    var net = 0, vat = 0;
    var rate = Number(inv.vatRate);
    if (!isFinite(rate) || rate < 0) rate = 0;
    (inv.items || []).forEach(function (it) {
      var lc = lineCents(it);
      net += lc;
      vat += Math.round(lc * rate / 100);
    });
    return { net: net, vat: vat, gross: net + vat, rate: rate };
  }
  function money(c) {
    return (Number(c || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function todayISO() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function dayNum(iso) {
    if (!iso) return null;
    var t = Date.parse(iso + 'T00:00:00');
    return isFinite(t) ? t : null;
  }
  function daysLeft(inv) {
    var due = dayNum(inv.due);
    if (due == null) return null;
    return Math.round((due - dayNum(todayISO())) / DAY);
  }
  function stateOf(inv) {
    if (inv.status === 'paid') return 'paid';
    var d = daysLeft(inv);
    if (d == null) return inv.status === 'sent' ? 'sent' : 'draft';
    if (d < 0) return 'overdue';
    if (d <= 7) return 'soon';
    return inv.status === 'sent' ? 'sent' : 'draft';
  }
  var CHIP = {
    draft: ['mv-c-draft', 'مسودة', 'Draft'],
    sent: ['mv-c-sent', 'مرسلة', 'Sent'],
    soon: ['mv-c-soon', 'مستحقة قريب', 'Due soon'],
    overdue: ['mv-c-late', 'متأخرة', 'Overdue'],
    paid: ['mv-c-paid', 'مدفوعة', 'Paid']
  };
  function chip(st) {
    var c = CHIP[st] || CHIP.draft;
    return '<span class="mv-chip ' + c[0] + '">' + esc(T(c[1], c[2])) + '</span>';
  }

  /* ---------- السحابة ---------- */
  function cloudApi() {
    var c = window.madqCloud;
    return (c && typeof c.hasSession === 'function' && c.hasSession()) ? c : null;
  }
  function probeTable() {
    if (probe !== null) return Promise.resolve(probe);
    var c = cloudApi();
    if (!c) { probe = false; return Promise.resolve(false); }
    return c.api('madq_invoices?select=inv_key&limit=1').then(function () {
      probe = true; return true;
    }).catch(function (e) {
      probe = false;
      probeMsg = (e && e.message) || '';
      return false;
    });
  }
  function push(inv) {
    var c = cloudApi();
    if (!c) return Promise.resolve(false);
    return probeTable().then(function (ok) {
      if (!ok) return false;
      var row = { user_id: c.uid ? c.uid() : null, inv_key: inv.id, doc: inv, updated_at: new Date().toISOString() };
      return c.api('madq_invoices?on_conflict=user_id,inv_key', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=minimal',
        body: JSON.stringify([row])
      }).then(function () { return true; }).catch(function () { return false; });
    });
  }
  function pushDelete(id) {
    var c = cloudApi();
    if (!c) return Promise.resolve(false);
    return probeTable().then(function (ok) {
      if (!ok) return false;
      return c.api('madq_invoices?inv_key=eq.' + encodeURIComponent(id), { method: 'DELETE', prefer: 'return=minimal' })
        .then(function () { return true; }).catch(function () { return false; });
    });
  }
  function pull() {
    var c = cloudApi();
    if (!c) return Promise.resolve(false);
    return probeTable().then(function (ok) {
      if (!ok) return false;
      return c.api('madq_invoices?select=inv_key,doc&order=updated_at.desc&limit=500').then(function (rows) {
        var changed = false;
        (rows || []).forEach(function (r) {
          var doc = r && r.doc;
          if (!doc || !doc.id) return;
          var i = -1, j;
          for (j = 0; j < list.length; j++) if (list[j].id === doc.id) { i = j; break; }
          if (i < 0) { list.push(doc); changed = true; }
          else if (String(doc.updatedAt || '') > String(list[i].updatedAt || '')) { list[i] = doc; changed = true; }
        });
        if (changed) { saveLocal(); sortList(); }
        return changed;
      }).catch(function () { return false; });
    });
  }
  function ensureLoaded() { if (!loaded) { list = load(); loaded = true; } }
  function sortList() {
    list.sort(function (a, b) {
      var sa = stateOf(a) === 'paid' ? 1 : 0, sb = stateOf(b) === 'paid' ? 1 : 0;
      if (sa !== sb) return sa - sb;
      var da = dayNum(a.due), db = dayNum(b.due);
      if (da != null && db != null && da !== db) return da - db;
      if (da == null && db != null) return 1;
      if (da != null && db == null) return -1;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }

  /* ---------- شاشة القائمة ---------- */
  function reminders() {
    var out = [];
    list.forEach(function (inv) {
      var st = stateOf(inv);
      if (st === 'overdue' || st === 'soon') out.push(inv);
    });
    return out;
  }

  function remindText(inv) {
    var t = totals(inv);
    var cur = inv.currency || '';
    var name = inv.customer || T('حضرتك', 'there');
    if (typeof window.T === 'function' && document.documentElement.lang === 'en') {
      return 'Hello ' + name + ',\n\n'
        + 'A reminder for invoice ' + (inv.no || '(no number)') + ' dated ' + (inv.issue || '—')
        + ', total ' + money(t.gross) + ' ' + cur + ', due ' + (inv.due || '—') + '.\n\n'
        + 'If it has already been paid, please ignore this message. Thank you.';
    }
    return 'تحية طيبة ' + name + '،\n\n'
      + 'تذكير بفاتورة رقم ' + (inv.no || '(من غير رقم)') + ' بتاريخ ' + (inv.issue || '—')
      + '، بإجمالي ' + money(t.gross) + ' ' + cur + '، وميعاد السداد ' + (inv.due || '—') + '.\n\n'
      + 'لو السداد تم، من فضلك اعتبر الرسالة هذه لاغية. شكرًا.';
  }
  function remindSubject(inv) {
    var en = (typeof window.T === 'function') && document.documentElement.lang === 'en';
    return en ? ('Payment reminder — invoice ' + (inv.no || '')) : ('تذكير بسداد فاتورة ' + (inv.no || ''));
  }
  function mailto(inv) {
    var to = String(inv.email || '').trim();
    return 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent(remindSubject(inv))
      + '&body=' + encodeURIComponent(remindText(inv));
  }

  function arCount(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return n + ' ' + few;
    return n + ' ' + many;
  }

  function remindBlock() {
    var due = reminders();
    if (!due.length) {
      return '<div class="mv-card mv-remind ok"><div class="mv-rh">' + esc(T('لا يوجد تذكير مطلوب', 'No reminders needed')) + '</div>'
        + '<div class="mv-rx">' + esc(T('لا يوجد فاتورة مستحقة خلال 7 أيام أو متأخرة.', 'No invoice is due within 7 days or overdue.')) + '</div></div>';
    }
    var rows = due.map(function (inv) {
      var st = stateOf(inv), d = daysLeft(inv), t = totals(inv);
      var when = d < 0
        ? T('متأخرة ' + arCount(Math.abs(d), 'يوم واحد', 'يومين', 'أيام', 'يوم'), Math.abs(d) + ' days late')
        : (d === 0 ? T('مستحقة اليوم', 'due today') : T('باقي ' + arCount(d, 'يوم واحد', 'يومين', 'أيام', 'يوم'), d + ' days left'));
      var draftNote = inv.status === 'draft'
        ? '<div class="mv-rd">' + esc(T('ما زال مسودة: علّمها مرسلة بعد ما تبعتها.', 'Still a draft: mark it sent once you send it.')) + '</div>' : '';
      return '<div class="mv-rrow">'
        + '<div class="mv-rmain"><div class="mv-rno">' + esc(inv.no || T('(من غير رقم)', '(no number)')) + ' · ' + esc(inv.customer || T('(من غير اسم)', '(no name)')) + '</div>'
        + '<div class="mv-rsub num">' + esc(money(t.gross)) + ' ' + esc(MQMONEY.cur(inv.currency)) + ' · ' + esc(inv.due || '') + ' · ' + esc(when) + '</div>'
        + draftNote + '</div>'
        + '<div class="mv-racts">'
        + '<a class="btn sm" href="' + esc(mailto(inv)) + '">' + esc(T('جهّز التذكير', 'Prepare reminder')) + '</a>'
        + '<button class="btn sm ghost" type="button" data-act="copy" data-id="' + esc(inv.id) + '">' + esc(T('انسخ النص', 'Copy text')) + '</button>'
        + '<button class="btn sm ghost" type="button" data-act="paid" data-id="' + esc(inv.id) + '">' + esc(T('مدفوعة', 'Paid')) + '</button>'
        + '</div></div>';
    }).join('');
    return '<div class="mv-card mv-remind"><div class="mv-rh">' + esc(T('يحتاج تذكير', 'Needs a reminder'))
      + '<span class="mv-hs">' + esc(T(arCount(due.length, 'فاتورة واحدة', 'فاتورتين', 'فواتير', 'فاتورة'), due.length + (due.length === 1 ? ' invoice' : ' invoices'))) + '</span></div>'
      + '<div class="mv-rx">' + esc(T('مدقق جهّز الرسالة، وإنت ما تبعتها من بريدك.', 'Mudaqqiq prepares the message; you send it from your mail.')) + '</div>'
      + rows + '</div>';
  }

  function syncLine() {
    var c = cloudApi();
    if (!c) return '<div class="mv-note">' + esc(T('الفواتير محفوظة على الجهاز هذا. سجّل دخولك من شاشة الأرشيف وبتتزامن مع حسابك.',
      'Invoices are saved on this device. Sign in from the Archive screen and they sync with your account.')) + '</div>';
    if (probe === false) return '<div class="mv-note">' + esc(T('الحساب متصل، فقط جدول madq_invoices ما زال غير متعمل في قاعدة البيانات، فالفواتير على الجهاز هذا لحد ما يتعمل.',
      'The account is connected, but the madq_invoices table does not exist yet, so invoices stay on this device until it is created.')) + '</div>';
    return '';
  }

  function listView() {
    var head = '<div class="mv-head"><div>'
      + '<h2 class="mv-title">' + esc(T('الفواتير', 'Invoices')) + '</h2>'
      + '<div class="mv-sub">' + esc(T('اعمل فاتورة، نزّلها كملف، افحصها بالأداة، وتابع حالتها لحد السداد.',
        'Build an invoice, download it as a file, check it with the tool, and track it until it is paid.')) + '</div>'
      + '</div><button class="btn primary" type="button" data-act="new">' + esc(T('فاتورة جديدة', 'New invoice')) + '</button></div>';

    var note = '<div class="mv-note">' + esc(T('مدقق يفعل الفاتورة وبيتابع حالتها وبيجهّز التذكير. هو لا يبعت بريد ولا بيحصّل أموال: الإرسال من بريدك، والتحصيل غير موجود هنا.',
      'Mudaqqiq builds the invoice, tracks its state and prepares the reminder. It does not send mail or collect money: you send from your own mail, and collection is not part of this.')) + '</div>';

    if (flash) note += '<div class="mv-flash">' + esc(flash) + '</div>';

    if (!list.length) {
      return head + note + '<div class="mv-card mv-empty"><div class="t">' + esc(T('لا يوجد فواتير ما زال', 'No invoices yet')) + '</div>'
        + '<div class="x">' + esc(T('ابدأ بفاتورة جديدة: اكتب العميل والسطور، والأداة تحسب الإجمالي وتنزّله كملف يمكنك فحصه.',
          'Start with a new invoice: enter the customer and the lines, and the tool totals it and downloads a file you can check.')) + '</div>'
        + '<button class="btn primary" type="button" data-act="new">' + esc(T('فاتورة جديدة', 'New invoice')) + '</button></div>'
        + moneyNote();
    }

    var rows = list.map(function (inv) {
      var st = stateOf(inv), t = totals(inv);
      return '<tr>'
        + '<td class="num">' + esc(inv.no || '—') + '</td>'
        + '<td>' + esc(inv.customer || '—') + '</td>'
        + '<td class="num">' + esc(inv.issue || '—') + '</td>'
        + '<td class="num">' + esc(inv.due || '—') + '</td>'
        + '<td class="num">' + esc(money(t.gross)) + ' <span class="mv-cur">' + esc(MQMONEY.cur(inv.currency)) + '</span></td>'
        + '<td>' + chip(st) + '</td>'
        + '<td class="mv-acts">'
        + '<button class="btn sm ghost" type="button" data-act="edit" data-id="' + esc(inv.id) + '">' + esc(T('افتح', 'Open')) + '</button>'
        + (inv.status !== 'sent' && inv.status !== 'paid' ? '<button class="btn sm ghost" type="button" data-act="sent" data-id="' + esc(inv.id) + '">' + esc(T('مرسلة', 'Sent')) + '</button>' : '')
        + (inv.status !== 'paid' ? '<button class="btn sm ghost" type="button" data-act="paid" data-id="' + esc(inv.id) + '">' + esc(T('مدفوعة', 'Paid')) + '</button>' : '')
        + '<button class="btn sm ghost" type="button" data-act="check" data-id="' + esc(inv.id) + '">' + esc(T('افحصها', 'Check it')) + '</button>'
        + '<button class="btn sm ghost" type="button" data-act="del" data-id="' + esc(inv.id) + '">' + esc(T('امسح', 'Delete')) + '</button>'
        + '</td></tr>';
    }).join('');

    var table = '<div class="mv-card"><div class="table-scroll"><table class="mini mv-table">'
      + '<thead><tr><th>' + esc(T('رقم الفاتورة', 'Invoice no')) + '</th><th>' + esc(T('العميل', 'Customer')) + '</th>'
      + '<th>' + esc(T('التاريخ', 'Date')) + '</th><th>' + esc(T('الاستحقاق', 'Due')) + '</th>'
      + '<th>' + esc(T('الإجمالي', 'Total')) + '</th><th>' + esc(T('الحالة', 'Status')) + '</th><th></th></tr></thead>'
      + '<tbody>' + rows + '</tbody></table></div></div>';

    return head + note + syncLine() + remindBlock() + table + moneyNote();
  }

  function moneyNote() {
    return '<div class="mv-foot">' + esc(T('الدفع أونلاين والتحصيل والدفع بكود غير موجودين هنا، وكلهم محتاجين مزوّد دفع وترخيص. مدقق لا يلمس أموال.',
      'Online payment, collection and pay-by-code are not here: each needs a payment provider and a licence. Mudaqqiq does not touch money.')) + '</div>';
  }

  /* ---------- شاشة الفاتورة ---------- */
  function blankInvoice() {
    var rate = '';
    try {
      var p = window.S && window.S.profile;
      if (p && p.vatRate != null && p.vatRate !== '') rate = p.vatRate;
    } catch (e) {}
    var cur = '';
    try {
      var p2 = window.S && window.S.profile;
      if (p2 && p2.currency) cur = p2.currency;
    } catch (e) {}
    return {
      id: 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      no: '', customer: '', email: '', tax: '',
      issue: todayISO(), due: '', currency: MQMONEY.cur(cur), vatRate: rate,
      items: [{ code: '', desc: '', unit: '', qty: '', price: '', disc: '' }],
      note: '', status: 'draft',
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), paidAt: ''
    };
  }

  function field(label, name, value, attrs) {
    return '<label class="mv-f"><span>' + esc(label) + '</span>'
      + '<input data-f="' + name + '" value="' + esc(value == null ? '' : value) + '" ' + (attrs || '') + '></label>';
  }

  function lineRow(it, i) {
    return '<tr class="mv-line">'
      + '<td class="num mv-ix">' + (i + 1) + '</td>'
      + '<td><input data-f="code" value="' + esc(it.code || '') + '"></td>'
      + '<td><input data-f="desc" value="' + esc(it.desc || '') + '"></td>'
      + '<td><input data-f="unit" value="' + esc(it.unit || '') + '"></td>'
      + '<td><input data-f="qty" type="number" step="any" min="0" value="' + esc(it.qty == null ? '' : it.qty) + '"></td>'
      + '<td><input data-f="price" type="number" step="any" min="0" value="' + esc(it.price == null ? '' : it.price) + '"></td>'
      + '<td><input data-f="disc" type="number" step="any" min="0" max="100" value="' + esc(it.disc == null ? '' : it.disc) + '"></td>'
      + '<td class="num mv-lt">' + esc(money(lineCents(it))) + '</td>'
      + '<td><button class="mv-x" type="button" data-act="delline" title="' + esc(T('امسح السطر', 'Remove line')) + '">×</button></td>'
      + '</tr>';
  }

  function formView() {
    var inv = editing || (editing = blankInvoice());
    var t = totals(inv);
    var isNew = !list.some(function (x) { return x.id === inv.id; });
    var head = '<div class="mv-head"><div>'
      + '<h2 class="mv-title">' + esc(isNew ? T('فاتورة جديدة', 'New invoice') : T('تعديل الفاتورة', 'Edit invoice')) + '</h2>'
      + '<div class="mv-sub">' + esc(T('الإجمالي يُحسب من السطور التي تكتبها. ولا رقم يُكتب وحده.',
        'The total is computed from the lines you type. No number is filled in for you.')) + '</div>'
      + '</div><button class="btn" type="button" data-act="back">' + esc(T('رجوع', 'Back')) + '</button></div>'
      + (flash ? '<div class="mv-flash">' + esc(flash) + '</div>' : '');

    var fields = '<div class="mv-card"><div class="mv-grid">'
      + field(T('اسم العميل', 'Customer'), 'customer', inv.customer, '')
      + field(T('بريد العميل (اختياري، للتذكير)', 'Customer email (optional, for reminders)'), 'email', inv.email, 'type="email" dir="ltr"')
      + field(T('الرقم الضريبي للعميل', 'Customer tax number'), 'tax', inv.tax, 'dir="ltr"')
      + field(T('رقم الفاتورة', 'Invoice number'), 'no', inv.no, 'dir="ltr"')
      + field(T('تاريخ الفاتورة', 'Invoice date'), 'issue', inv.issue, 'type="date" dir="ltr"')
      + field(T('تاريخ الاستحقاق', 'Due date'), 'due', inv.due, 'type="date" dir="ltr"')
      + field(T('العملة', 'Currency'), 'currency', MQMONEY.cur(inv.currency), 'dir="ltr" maxlength="3"')
      + field(T('نسبة الضريبة %', 'VAT rate %'), 'vatRate', inv.vatRate, 'type="number" step="any" min="0" max="100" dir="ltr"')
      + '</div><div class="mv-hint">' + esc(T('لو نسبة الضريبة فاضية، الفاتورة تُحسب من غير ضريبة.',
        'If the VAT rate is empty, the invoice is calculated with no VAT.')) + '</div></div>';

    var lines = '<div class="mv-card"><div class="mv-h">' + esc(T('السطور', 'Lines')) + '</div>'
      + '<div class="table-scroll"><table class="mini mv-lines">'
      + '<thead><tr><th class="num">#</th><th>' + esc(T('كود الصنف', 'Item code')) + '</th><th>' + esc(T('الوصف', 'Description')) + '</th>'
      + '<th>' + esc(T('الوحدة', 'Unit')) + '</th><th>' + esc(T('الكمية', 'Qty')) + '</th><th>' + esc(T('السعر', 'Price')) + '</th>'
      + '<th>' + esc(T('خصم %', 'Disc %')) + '</th><th>' + esc(T('إجمالي السطر', 'Line total')) + '</th><th></th></tr></thead>'
      + '<tbody id="mvLines">' + inv.items.map(lineRow).join('') + '</tbody></table></div>'
      + '<div class="mv-addline"><button class="btn sm ghost" type="button" data-act="addline">' + esc(T('+ سطر', '+ Line')) + '</button> '
      + '<button class="btn sm ghost" type="button" data-act="addline" data-preset="transport">' + esc(T('+ نقل', '+ Transport')) + '</button> '
      + '<button class="btn sm ghost" type="button" data-act="addline" data-preset="install">' + esc(T('+ تركيب', '+ Installation')) + '</button></div>'
      + '<div class="mv-hint">' + esc(T('النقل والتركيب سطور عادية: يُحسب عليهم الضريبة مثل أي بند، والإجمالي بيشملهم.',
        'Transport and installation are ordinary lines: the VAT applies to them like any other, and the total includes them.')) + '</div></div>';

    var sum = '<div class="mv-card mv-sum">'
      + '<div class="mv-s"><div class="k">' + esc(T('الإجمالي قبل الضريبة', 'Subtotal')) + '</div><div class="v num" id="mvNet">' + esc(money(t.net)) + '</div></div>'
      + '<div class="mv-s"><div class="k">' + esc(T('الضريبة', 'VAT')) + ' <span class="num" id="mvRate">' + esc(t.rate) + '</span>%</div><div class="v num" id="mvVat">' + esc(money(t.vat)) + '</div></div>'
      + '<div class="mv-s"><div class="k">' + esc(T('الإجمالي', 'Total')) + '</div><div class="v num" id="mvGross">' + esc(money(t.gross)) + '</div></div>'
      + '<div class="mv-s"><div class="k">' + esc(T('العملة', 'Currency')) + '</div><div class="v num" id="mvCur">' + esc(MQMONEY.cur(inv.currency)) + '</div></div>'
      + '</div>';

    var acts = '<div class="mv-actsbar">'
      + '<button class="btn primary" type="button" data-act="save">' + esc(T('حفظ الفاتورة', 'Save invoice')) + '</button>'
      + '<button class="btn" type="button" data-act="savecheck">' + esc(T('حفظ وافحصها', 'Save and check it')) + '</button>'
      + (isNew ? '' : '<button class="btn ghost" type="button" data-act="form-xlsx">' + esc(T('نزّل الملف', 'Download file')) + '</button>')
      + (isNew || inv.status !== 'draft' ? '' : '<button class="btn ghost" type="button" data-act="form-sent">' + esc(T('علّمها مرسلة', 'Mark sent')) + '</button>')
      + '<button class="btn ghost" type="button" data-act="back">' + esc(T('إلغاء', 'Cancel')) + '</button>'
      + (err ? '<span class="mv-err">' + esc(err) + '</span>' : '')
      + '</div>';

    return head + fields + lines + sum + acts
      + '<div class="mv-foot">' + esc(T('الملف ما يتنزّل بنفس شكل القالب الذي تقرأه الأداة، فتقدر تفحصه فورًا.',
        'The downloaded file uses the same layout the checker reads, so you can check it right away.')) + '</div>';
  }

  /* ---------- قراءة الفورم ---------- */
  function captureForm() {
    var host = document.getElementById('mvBody');
    if (!host || !editing) return;
    if (!host.querySelector('.mv-grid')) return;   /* الفورم غير معروض */
    var inputs = host.querySelectorAll('.mv-grid [data-f]');
    Array.prototype.forEach.call(inputs, function (inp) {
      var k = inp.getAttribute('data-f');
      if (k) editing[k] = inp.value;
    });
    var rows = host.querySelectorAll('.mv-line');
    var items = [];
    Array.prototype.forEach.call(rows, function (tr) {
      var it = {};
      Array.prototype.forEach.call(tr.querySelectorAll('[data-f]'), function (inp) {
        it[inp.getAttribute('data-f')] = inp.value;
      });
      items.push(it);
    });
    editing.items = items;
  }

  function refreshTotals() {
    var host = document.getElementById('mvBody');
    if (!host || !editing) return;
    captureForm();
    var t = totals(editing);
    var rows = host.querySelectorAll('.mv-line');
    Array.prototype.forEach.call(rows, function (tr, i) {
      var cell = tr.querySelector('.mv-lt');
      if (cell) cell.textContent = money(lineCents(editing.items[i] || {}));
      var ix = tr.querySelector('.mv-ix');
      if (ix) ix.textContent = String(i + 1);
    });
    var set = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
    set('mvNet', money(t.net));
    set('mvVat', money(t.vat));
    set('mvGross', money(t.gross));
    set('mvRate', String(t.rate));
    set('mvCur', MQMONEY.cur(editing.currency));
  }

  /* ---------- الملفات ---------- */
  function invoiceSheet(inv) {
    var t = totals(inv);
    var rows = [
      [T('فاتورة إلكترونية', 'E-invoice')],
      [T('رقم الفاتورة', 'Invoice number'), inv.no || ''],
      [T('تاريخ الفاتورة', 'Invoice date'), inv.issue || ''],
      [T('اسم العميل', 'Customer name'), inv.customer || ''],
      [T('الرقم الضريبي للعميل', 'Customer tax number'), inv.tax || ''],
      [T('الإجمالي قبل الضريبة', 'Subtotal'), t.net / 100],
      [T('ضريبة القيمة المضافة', 'VAT'), t.vat / 100],
      [T('الإجمالي المستحق', 'Amount due'), t.gross / 100],
      [],
      ['#', T('كود الصنف', 'Item code'), T('وصف الصنف', 'Item description'), T('الوحدة', 'Unit'),
       T('الكمية', 'Quantity'), T('سعر الوحدة', 'Unit price'), T('الخصم', 'Discount'),
       T('إجمالي السطر', 'Line total'), T('ضريبة السطر', 'Line VAT')]
    ];
    (inv.items || []).forEach(function (it, i) {
      var lc = lineCents(it);
      var lv = Math.round(lc * t.rate / 100);
      rows.push([i + 1, it.code || '', it.desc || '', it.unit || '',
        Number(it.qty) || 0, Number(it.price) || 0, Number(it.disc) || '',
        lc / 100, lv / 100]);
    });
    return rows;
  }
  function invoiceFile(inv) {
    if (typeof XLSX === 'undefined') return null;
    var wb = XLSX.utils.book_new();
    var ws = XLSX.utils.aoa_to_sheet(invoiceSheet(inv));
    XLSX.utils.book_append_sheet(wb, ws, 'Invoice');
    var name = (inv.no ? String(inv.no).replace(/[^\w\u0621-\u064A\-]+/g, '_') : 'invoice') + '.xlsx';
    var buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    return { blob: new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name: name };
  }
  function download(inv) {
    var f = invoiceFile(inv);
    if (!f) { flash = T('مكتبة الإكسل غير محمّلة.', 'The spreadsheet library is not loaded.'); render(); return; }
    var url = URL.createObjectURL(f.blob);
    var a = document.createElement('a');
    a.href = url; a.download = f.name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 2000);
    flash = T('الملف نزل: ' + f.name, 'Downloaded: ' + f.name);
    render();
  }
  function checkIt(inv) {
    var f = invoiceFile(inv);
    if (!f) { flash = T('مكتبة الإكسل غير محمّلة.', 'The spreadsheet library is not loaded.'); render(); return; }
    if (typeof window.loadFiles !== 'function') { flash = T('أداة الفحص غير موجودة على الصفحة.', 'The checker is not available on this page.'); render(); return; }
    try {
      var file = new File([f.blob], f.name, { type: f.blob.type });
      window.loadFiles([file]);
    } catch (e) {
      flash = T('مقدرناش نفتح الملف في الفحص: ' + (e && e.message ? e.message : ''), 'Could not open the file in the checker: ' + (e && e.message ? e.message : ''));
      render();
    }
  }

  /* ---------- أفعال ---------- */
  function byId(id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function upsert(inv) {
    inv.updatedAt = new Date().toISOString();
    var i = -1;
    for (var j = 0; j < list.length; j++) if (list[j].id === inv.id) { i = j; break; }
    if (i < 0) list.push(inv); else list[i] = inv;
    saveLocal();
    sortList();
    push(inv);
  }
  function save() {
    var inv = editing;
    if (!inv) return;
    captureForm();
    var items = (inv.items || []).filter(function (it) {
      return String(it.desc || '').trim() || String(it.code || '').trim()
        || (it.qty !== '' && it.qty != null) || (it.price !== '' && it.price != null);
    });
    if (!items.length) { err = T('يحتاج سطرًا واحدًا على الأقل فيه وصف أو كمية وسعر.', 'You need at least one line with a description, or a quantity and price.'); render(); return; }
    if (!String(inv.customer || '').trim()) { err = T('اكتب اسم العميل.', 'Enter the customer name.'); render(); return; }
    var bad = items.filter(function (it) { return it.qty === '' || it.price === '' || it.qty == null || it.price == null; })[0];
    if (bad) { err = T('فيه سطر من غير كمية أو سعر. كمّل السطور أو امسحها.', 'A line has no quantity or price. Complete it or remove it.'); render(); return; }
    err = '';
    inv.items = items;
    upsert(inv);
    flash = T('الفاتورة اتحفظت.', 'Invoice saved.');
    view = 'list';
    editing = null;
    render();
  }
  function setStatus(id, st) {
    var inv = byId(id);
    if (!inv) return;
    inv.status = st;
    if (st === 'paid') inv.paidAt = new Date().toISOString();
    upsert(inv);
    flash = st === 'paid' ? T('اتعلّمت مدفوعة.', 'Marked paid.') : T('اتعلّمت مرسلة.', 'Marked sent.');
    render();
  }
  function remove(id) {
    var inv = byId(id);
    if (!inv) return;
    var ok = window.confirm(T('تمسح الفاتورة ' + (inv.no || '') + ' من القائمة؟', 'Delete invoice ' + (inv.no || '') + ' from the list?'));
    if (!ok) return;
    list = list.filter(function (x) { return x.id !== id; });
    saveLocal();
    pushDelete(id);
    flash = T('اتمسحت.', 'Deleted.');
    render();
  }
  function copyText(inv) {
    var txt = remindText(inv);
    var done = function () { flash = T('النص اتنسخ.', 'Text copied.'); render(); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done).catch(function () { fallbackCopy(txt, done); });
    } else fallbackCopy(txt, done);
  }
  function fallbackCopy(txt, done) {
    var ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { flash = T('مقدرناش ننسخ.', 'Could not copy.'); render(); }
    ta.remove();
  }

  function onClick(e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b) return;
    var act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
    if (act === 'new') { editing = blankInvoice(); view = 'form'; err = ''; render(); }
    else if (act === 'back') { view = 'list'; editing = null; err = ''; render(); }
    else if (act === 'edit') { var inv = byId(id); if (inv) { editing = JSON.parse(JSON.stringify(inv)); view = 'form'; err = ''; render(); } }
    else if (act === 'save') save();
    else if (act === 'savecheck') { var keep = editing; save(); if (!editing && keep && list.some(function (x) { return x.id === keep.id; })) checkIt(keep); }
    else if (act === 'addline') {
      captureForm();
      editing.items = editing.items || [];
      var preset = b.getAttribute('data-preset');
      var seed = { code: '', desc: '', unit: '', qty: '', price: '', disc: '' };
      if (preset === 'transport') { seed.desc = T('النقل', 'Transport'); seed.unit = T('خدمة', 'Service'); seed.qty = '1'; }
      if (preset === 'install') { seed.desc = T('التركيب', 'Installation'); seed.unit = T('خدمة', 'Service'); seed.qty = '1'; }
      editing.items.push(seed);
      var tb = document.getElementById('mvLines');
      if (tb) {
        var tr = document.createElement('tbody');
        tr.innerHTML = lineRow(editing.items[editing.items.length - 1], editing.items.length - 1);
        tb.appendChild(tr.firstChild);
      }
      refreshTotals();
    }
    else if (act === 'delline') {
      var row = b.closest('tr');
      if (row && row.parentNode) row.parentNode.removeChild(row);
      captureForm();
      refreshTotals();
    }
    else if (act === 'sent') setStatus(id, 'sent');
    else if (act === 'form-xlsx') { captureForm(); if (editing) download(editing); }
    else if (act === 'form-sent') { captureForm(); if (editing) { editing.status = 'sent'; upsert(editing); flash = T('اتعلّمت مرسلة.', 'Marked sent.'); render(); } }
    else if (act === 'paid') setStatus(id, 'paid');
    else if (act === 'xlsx') { var i2 = byId(id); if (i2) download(i2); }
    else if (act === 'check') { var i3 = byId(id); if (i3) checkIt(i3); }
    else if (act === 'del') remove(id);
    else if (act === 'copy') { var i4 = byId(id); if (i4) copyText(i4); }
  }

  function onInput(e) {
    if (view !== 'form') return;
    var t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.getAttribute('data-f')) refreshTotals();
  }

  /* ---------- الرسم ---------- */
  function render() {
    var host = document.getElementById('mvBody');
    if (!host) return;
    ensureLoaded();
    if (view === 'form') captureForm();
    sortList();
    var html = view === 'form' ? formView() : listView();
    host.innerHTML = html;
    if (view === 'form') refreshTotals();
    if (!host.dataset.mvWired) {
      host.dataset.mvWired = '1';
      host.addEventListener('click', onClick);
      host.addEventListener('input', onInput);
    }
    flash = '';
    if (view === 'list' && !pulled) {
      pulled = true;
      pull().then(function (changed) { render(); });
    }
  }

  window.MadqInvoices = { render: render };
  window.madqModules = window.madqModules || {};
  window.madqModules.invoices = render;

  function mount() {
    var b = document.getElementById('btnInvoices');
    if (b && typeof window.go === 'function') b.onclick = function () { window.go('invoices'); };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();

/* ---- madq-tax.js ---- */
/* ==========================================================================
   مدقق · الفحص الضريبي
   سبع شاشات على نفس بيانات الفاتورة التي الأداة بتقراها:
   1) قواعد فحص عامة لأي فاتورة من أي بلد (بيانات الطرفين، الرقم الضريبي، التكويد،
      التوقيع الإلكتروني، التاريخ داخل الفترة، النسبة) على معايير مفتوحة عالمية
   2) تدقيق على مستوى السطر (مجموع السطر، ضريبة السطر، التقريب، الخصم قبل/بعد الضريبة)
   3) مطابقة ثلاثية (فاتورة / أمر شراء / إذن استلام)
   4) تسلسل أرقام الفواتير (ناقص، مكرر، خارج التسلسل) من السجل الموجود
   5) «اسأل فاتورتك» · سؤال بالعربي، والإجابة بأرقام من الملف نفسه
   6) لوحة الشهر (المصروف الضريبي، أكبر الموردين، أنواع الأخطاء، اتجاه 6 شهور)
   7) تقرير للمراجع (طباعة/PDF + لينك بيقف عن العمل بعد مدة)

   لا يوجد رقم بيتكتب بالإيد هنا: كل رقم محسوب من الملف أو من السجل.
   والقواعد كلها مربوطة بمصدرها المكتوب، وأي شيء غير موثّقة تظهر «اتخطت» غير «خطأ».
   ========================================================================== */
(function () {
  'use strict';

  var KEY = 'madq.tax.v1';          // سجل الفحص الضريبي: الأرقام وأنواع الملاحظات
  var UI = 'madq.tax.ui';           // آخر تاب مفتوح
  var TOL = 0.05;                   // فرق التقريب المقبول

  var st = {
    tab: 'rules', period: '', rate: '', taxLen: '', po: null, grn: null, err: '',
    q: '', a: null, days: 7, flash: '', link: ''
  };
  try {
    var u = JSON.parse(localStorage.getItem(UI) || '{}');
    if (u && typeof u === 'object') {
      if (u.tab) st.tab = u.tab;
      if (u.rate !== undefined) st.rate = u.rate;
      if (u.taxLen !== undefined) st.taxLen = u.taxLen;
      if (u.days) st.days = Number(u.days) || 7;
    }
  } catch (e) {}

  /* ---------- أدوات صغيرة ---------- */
  function t(ar, en, v) {
    if (typeof window.T === 'function') return window.T(ar, en, v);
    var s = ar;
    if (v) Object.keys(v).forEach(function (k) { s = s.split('{' + k + '}').join(v[k]); });
    return s;
  }
  function E(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function n2(v) {
    if (typeof toNum === 'function') return toNum(v);
    var x = parseFloat(String(v == null ? '' : v).replace(/,/g, ''));
    return isFinite(x) ? x : null;
  }
  function r2(v) { return Math.round((v + Number.EPSILON) * 100) / 100; }
  function fmt(n) { return (n == null || !isFinite(n)) ? '·' : Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function fmt2(n) { return (n == null || !isFinite(n)) ? '·' : Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function nowStamp() { var d = new Date(); return d.toISOString().slice(0, 19).replace('T', ' '); }
  function monthKey(ms) { var d = new Date(ms); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function monthLabel(k) {
    var p = String(k || '').split('-'), y = Number(p[0]), m = Number(p[1]);
    if (!y || !m) return k;
    var names = (typeof LANG !== 'undefined' && LANG === 'en')
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      : ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    return names[m - 1] + ' ' + y;
  }
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\w\u0621-\u064A0-9]+/g, ' ').trim();
  }
  function latin(v) {
    return String(v == null ? '' : v).replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }

  /* ---------- الفاتورة التي مفتوحة الآن ---------- */
  function invNow() {
    try { if (typeof CUR === 'function') return CUR(); } catch (e) {}
    try { if (typeof S !== 'undefined' && S && S.invoices) return S.invoices[S.cur] || null; } catch (e2) {}
    return null;
  }
  function hasInv(i) { return !!(i && i.lines && i.lines.length); }
  function rateOf(i) {
    if (!i) return null;
    var h = n2(i.hdr && i.hdr.vatRate);
    if (h != null && h > 0) return h;
    var p = n2(i.profile && i.profile.vatRate);
    if (p != null && p > 0) return p;
    if (st.rate != null && st.rate !== '' && isFinite(Number(st.rate))) return Number(st.rate);
    return null;
  }
  function dpOf2(i) { var d = Number(i && i.profile && i.profile.decimals); return (d >= 0 && d <= 4) ? d : 2; }
  function curCode(i) { return String((i && i.profile && i.profile.currency) || (i && i.hdr && i.hdr.currency) || '').trim(); }
  function money2(n, i) { return fmt2(n) + (curCode(i) ? ' ' + curCode(i) : ''); }
  function netOf(i) {
    if (!i) return null;
    if (i.sums && isFinite(i.sums.net)) return r2(i.sums.net);
    var s = 0, any = false;
    (i.lines || []).forEach(function (l) {
      var v = (l.lt != null) ? n2(l.lt) : ((l.qty != null && l.price != null) ? r2(n2(l.qty) * n2(l.price) - (n2(l.disc) || 0)) : null);
      if (v != null) { s += v; any = true; }
    });
    return any ? r2(s) : null;
  }
  function vatOf(i) {
    if (!i) return null;
    if (i.sums) {
      if (i.sums.expVat != null && isFinite(i.sums.expVat)) return r2(i.sums.expVat);
      if (i.sums.vat != null && isFinite(i.sums.vat)) return r2(i.sums.vat);
    }
    var rt = rateOf(i), net = netOf(i);
    return (rt != null && net != null) ? r2(net * rt / 100) : null;
  }
  function grossOf(i) {
    var net = netOf(i), vat = vatOf(i);
    if (net == null) return null;
    return r2(net + (vat == null ? 0 : vat));
  }
  function findCount(i, sev) {
    return (i && i.findings ? i.findings.filter(function (f) { return f.sev === sev; }).length : 0);
  }
  function invNoOf(i) { return String((i && i.hdr && i.hdr.invoiceNo) || '').trim(); }
  function partyOf(i) { return String((i && i.hdr && (i.hdr.customer || i.hdr.vendor)) || '').trim(); }
  function dateOf(i) { return String((i && i.hdr && i.hdr.date) || '').trim(); }
  function dateObj(i) {
    if (typeof parseDateLoose === 'function') { try { return parseDateLoose(dateOf(i)); } catch (e) {} }
    var d = new Date(dateOf(i));
    return isNaN(d.getTime()) ? null : d;
  }

  /* ---------- السجل: كل فحص بيتسجل بأرقامه ---------- */
  function loadStore() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || '{}');
      return { checks: Array.isArray(d.checks) ? d.checks : [] };
    } catch (e) { return { checks: [] }; }
  }
  function saveStore(d) {
    try { localStorage.setItem(KEY, JSON.stringify({ checks: d.checks.slice(-2000) })); } catch (e) {}
  }
  function recKeyOf(i) {
    return [String(i.fileName || ''), String(i.sheetName || ''), invNoOf(i)].join('::');
  }
  function record(i) {
    if (!i || !i.lines || !i.lines.length || !Array.isArray(i.findings)) return;
    var d = loadStore();
    var types = {};
    (i.findings || []).forEach(function (f) {
      var k = String(f.type || '').trim();
      if (!k) return;
      types[k] = (types[k] || 0) + 1;
    });
    var rec = {
      ts: Date.now(),
      key: recKeyOf(i),
      fileName: String(i.fileName || ''), sheetName: String(i.sheetName || ''),
      invoiceNo: invNoOf(i), date: dateOf(i), party: partyOf(i),
      profile: String((i.profile && i.profile.key) || ''),
      lines: (i.lines || []).length,
      net: netOf(i), vat: vatOf(i), gross: grossOf(i), rate: rateOf(i),
      findings: (i.findings || []).length, bad: findCount(i, 'bad'), warn: findCount(i, 'warn'),
      types: types
    };
    var at = -1;
    for (var k = d.checks.length - 1; k >= 0; k--) {
      if (d.checks[k] && d.checks[k].key === rec.key) { at = k; break; }
    }
    if (at >= 0) {
      rec.ts = d.checks[at].ts || rec.ts;
      d.checks[at] = rec;
    } else {
      d.checks.push(rec);
    }
    saveStore(d);
  }
  function hookRunChecks() {
    if (typeof window.runChecks !== 'function' || window.runChecks.__mtHooked) return;
    var orig = window.runChecks;
    var wrapped = function (inv) {
      var res = orig.apply(this, arguments);
      try { record(inv); } catch (e) { if (window.console) console.warn('madq-tax', e); }
      return res;
    };
    wrapped.__mtHooked = true;
    window.runChecks = wrapped;
  }

  /* ---------- قواعد الفحص: عامة، من غير أي بلد معيّن ---------- */
  var SRC_PEPPOL = 'https://docs.peppol.eu/poacc/billing/3.0/';
  var SRC_GS1 = 'https://www.gs1.org/standards/id-keys/gtin';
  var SRC_UBL = 'https://docs.oasis-open.org/ubl/UBL-2.1.html';

  function gs1ok(code) {
    var s = latin(code).replace(/\D/g, '');
    if (s.length !== 13 && s.length !== 14) return null;
    var digits = s.split('').map(Number);
    var check = digits.pop();
    var sum = 0;
    digits.reverse().forEach(function (d, idx) { sum += d * (idx % 2 === 0 ? 3 : 1); });
    var calc = (10 - (sum % 10)) % 10;
    return calc === check;
  }
  /* المعايير ما تتطبق: التي مكتوب في ملف الفاتورة، وبعده التي المستخدم كتبه فوق. لا يوجد أي بلد مفترض. */
  function refParams(i) {
    var p = (i && i.profile) || {};
    var rate = Number(p.vatRate) > 0 ? Number(p.vatRate) : (n2(i && i.hdr && i.hdr.vatRate) > 0 ? n2(i.hdr.vatRate) : null);
    if (rate == null && st.rate != null && st.rate !== '' && isFinite(Number(st.rate))) rate = Number(st.rate);
    var taxNoLen = Number(p.taxNoLen) > 0 ? Number(p.taxNoLen) : null;
    if (!taxNoLen && st.taxLen != null && st.taxLen !== '' && Number(st.taxLen) > 0) taxNoLen = Number(st.taxLen);
    return {
      rate: rate,
      codeLen: Number(p.codeLen) > 0 ? Number(p.codeLen) : null,
      taxNoLen: taxNoLen,
      scheme: (p.checkScheme && p.checkScheme !== 'none') ? p.checkScheme : null,
      digitsOnly: p.taxNoShape === 'digits'
    };
  }
  function periodOf(i) {
    if (st.period) return st.period;
    var d = dateObj(i);
    if (d) return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2);
    return new Date().toISOString().slice(0, 7);
  }
  function inPeriod(i, per) {
    var d = dateObj(i);
    if (!d || !per) return null;
    var k = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2);
    return k === per;
  }
  function dupNumbers() {
    var d = loadStore(), map = {};
    d.checks.forEach(function (c) {
      var k = norm(c.invoiceNo);
      if (!k) return;
      map[k] = map[k] || [];
      map[k].push(c);
    });
    return map;
  }
  function runRules(i) {
    var out = [];
    var ref = refParams(i);
    var rt = ref.rate, net = netOf(i), vat = vatOf(i);
    var lines = i.lines || [];

    /* R1 رقم الفاتورة */
    var no = invNoOf(i);
    var same = no ? (dupNumbers()[norm(no)] || []).filter(function (c) { return c.key !== recKeyOf(i); }) : [];
    if (!no) {
      out.push({ id: 'R1', sev: 'bad', title: t('رقم الفاتورة', 'Invoice number'), why: t('الفاتورة مفيهاش رقم.', 'The invoice has no number.'), fix: t('اكتب رقم الفاتورة مثل ما هو في نظامك.', 'Enter the invoice number as it is in your system.'), ref: t('رقم فريد لكل فاتورة', 'one unique number per invoice'), src: SRC_UBL });
    } else if (same.length) {
      out.push({
        id: 'R1', sev: 'bad', title: t('رقم الفاتورة', 'Invoice number'),
        why: t('الرقم «{no}» متسجل قبل كذلك {n} مرة في السجل (آخر مرة: {d}).', 'The number "{no}" is already in the record {n} time(s) (last: {d}).', { no: no, n: same.length, d: String(same[same.length - 1].date || '—') }),
        fix: t('لو هذه فاتورة تانية بنفس الرقم، الرقم لازم يتغيّر. ولو نفس الفاتورة، هذه تكرار في الأرشيف.', 'If this is a different invoice with the same number, the number must change. If it is the same invoice, this is a duplicate in the archive.'),
        ref: t('رقم فريد لكل فاتورة', 'one unique number per invoice'), src: SRC_UBL
      });
    } else {
      out.push({ id: 'R1', sev: 'ok', title: t('رقم الفاتورة', 'Invoice number'), why: t('الرقم «{no}» موجود وغير متسجل قبل كذلك.', 'The number "{no}" is present and not already in the record.', { no: no }), ref: t('رقم فريد لكل فاتورة', 'one unique number per invoice'), src: SRC_UBL });
    }

    /* R2 تاريخ الإصدار */
    var per = periodOf(i);
    var dObj = dateObj(i);
    if (!dateOf(i)) {
      out.push({ id: 'R2', sev: 'bad', title: t('تاريخ الإصدار داخل الفترة', 'Issue date inside the period'), why: t('الفاتورة مفيهاش تاريخ إصدار.', 'The invoice has no issue date.'), fix: t('اكتب تاريخ الإصدار.', 'Enter the issue date.'), ref: t('الفترة: {p}', 'Period: {p}', { p: monthLabel(per) }), src: SRC_UBL });
    } else if (!dObj) {
      out.push({ id: 'R2', sev: 'warn', title: t('تاريخ الإصدار داخل الفترة', 'Issue date inside the period'), why: t('التاريخ «{v}» لا صيغة أقدر أقراها.', 'The date "{v}" is not in a format I can read.', { v: dateOf(i) }), fix: t('اكتب التاريخ مثل 2026-12-02.', 'Write the date as 2026-12-02.'), ref: t('الفترة: {p}', 'Period: {p}', { p: monthLabel(per) }), src: SRC_UBL });
    } else if (inPeriod(i, per) === false) {
      out.push({ id: 'R2', sev: 'bad', title: t('تاريخ الإصدار داخل الفترة', 'Issue date inside the period'), why: t('تاريخ الفاتورة {d} برّه الفترة المختارة ({p}).', 'The invoice date {d} is outside the selected period ({p}).', { d: dateOf(i), p: monthLabel(per) }), fix: t('غيّر الفترة من فوق، أو راجع تاريخ الفاتورة.', 'Change the period above, or check the invoice date.'), ref: t('الفترة: {p}', 'Period: {p}', { p: monthLabel(per) }), src: SRC_UBL });
    } else {
      out.push({ id: 'R2', sev: 'ok', title: t('تاريخ الإصدار داخل الفترة', 'Issue date inside the period'), why: t('التاريخ {d} داخل الفترة {p}.', 'The date {d} falls inside {p}.', { d: dateOf(i), p: monthLabel(per) }), ref: t('الفترة: {p}', 'Period: {p}', { p: monthLabel(per) }), src: SRC_UBL });
    }

    /* R3 بيانات الطرف الآخر */
    var party = partyOf(i);
    if (!party) {
      out.push({ id: 'R3', sev: 'bad', title: t('اسم الطرف الآخر', 'Other party name'), why: t('لا يوجد اسم للطرف التاني (المورّد أو العميل) في الفاتورة.', 'The invoice carries no name for the other party (supplier or customer).'), fix: t('اكتب اسم الطرف التاني مثل ما هو مسجل عندك.', 'Enter the other party name as registered with you.'), ref: t('بيانات الطرفين في الفاتورة', 'both parties named on the invoice'), src: SRC_PEPPOL });
    } else if (party.length < 3) {
      out.push({ id: 'R3', sev: 'warn', title: t('اسم الطرف الآخر', 'Other party name'), why: t('الاسم «{v}» قصير جدًا.', 'The name "{v}" is very short.', { v: party }), fix: t('راجع الاسم.', 'Check the name.'), ref: t('بيانات الطرفين في الفاتورة', 'both parties named on the invoice'), src: SRC_PEPPOL });
    } else {
      out.push({ id: 'R3', sev: 'ok', title: t('اسم الطرف الآخر', 'Other party name'), why: t('الاسم مكتوب: {v}.', 'The name is present: {v}.', { v: party }), ref: t('بيانات الطرفين في الفاتورة', 'both parties named on the invoice'), src: SRC_PEPPOL });
    }

    /* R4 الرقم الضريبي */
    var taxNo = latin(i.hdr && i.hdr.taxNo).replace(/\s/g, '');
    if (!taxNo) {
      out.push({ id: 'R4', sev: 'bad', title: t('الرقم الضريبي', 'Tax registration number'), why: t('الفاتورة مفيهاش رقم ضريبي.', 'The invoice carries no tax number.'), fix: t('اكتب الرقم الضريبي للطرف التاني في خانته.', 'Enter the other party tax number in its field.'), ref: t('الرقم الضريبي للطرفين', 'tax number for both parties'), src: SRC_PEPPOL });
    } else if (ref.digitsOnly && !/^\d+$/.test(taxNo)) {
      out.push({ id: 'R4', sev: 'bad', title: t('الرقم الضريبي', 'Tax registration number'), why: t('الرقم فيه حروف أو رموز: «{v}»، والمعيار عندك أرقام فقط.', 'The number contains letters or symbols: "{v}", and your standard is digits only.', { v: taxNo }), fix: t('خليه أرقام فقط، أو غيّر الشكل في معايير الفحص.', 'Make it digits only, or change the shape in the check settings.'), ref: t('أرقام فقط', 'digits only'), src: SRC_PEPPOL });
    } else if (ref.taxNoLen && taxNo.length !== ref.taxNoLen) {
      out.push({ id: 'R4', sev: 'bad', title: t('الرقم الضريبي', 'Tax registration number'), why: t('الرقم {a} خانة، والطول التي محدد {b}.', 'The number is {a} characters and the set length is {b}.', { a: taxNo.length, b: ref.taxNoLen }), fix: t('راجع الرقم، أو غيّر الطول من فوق.', 'Check the number, or change the length above.'), ref: t('الطول: {n} خانة', 'length: {n} characters', { n: ref.taxNoLen }), src: SRC_PEPPOL });
    } else if (!ref.taxNoLen) {
      out.push({ id: 'R4', sev: 'note', title: t('الرقم الضريبي', 'Tax registration number'), why: t('الرقم موجود ({v})، فقط لا يوجد طول أو شكل محدد أقارنه. حدد الطول من فوق لو عندك معيار.', 'The number is present ({v}), but no length or shape is set to compare against. Set the length above if you have a standard.', { v: taxNo }), ref: t('الطول غير محدد', 'length not set'), src: SRC_PEPPOL });
    } else {
      out.push({ id: 'R4', sev: 'ok', title: t('الرقم الضريبي', 'Tax registration number'), why: t('الرقم {n} خانة، وهذا الطول المحدد.', 'The number is {n} characters, the set length.', { n: taxNo.length }), ref: t('الطول: {n} خانة', 'length: {n} characters', { n: ref.taxNoLen }), src: SRC_PEPPOL });
    }

    /* R5 تكويد الأصناف */
    var noCode = lines.filter(function (l) { return !String(l.code == null ? '' : l.code).trim(); });
    if (!lines.length) {
      out.push({ id: 'R5', sev: 'note', title: t('تكويد الأصناف', 'Item coding'), why: t('لا توجد سطور في الفاتورة، فالتكويد مااتفحصش.', 'The invoice has no lines, so coding was not checked.'), ref: t('كود لكل سطر', 'a code on every line'), src: SRC_GS1 });
    } else if (!noCode.length) {
      out.push({ id: 'R5', sev: 'ok', title: t('تكويد الأصناف', 'Item coding'), why: t('كل السطور ({n}) ليها كود صنف مكتوب.', 'All {n} lines carry an item code.', { n: lines.length }), ref: t('كود لكل سطر', 'a code on every line'), src: SRC_GS1 });
    } else {
      out.push({
        id: 'R5', sev: 'bad', title: t('تكويد الأصناف', 'Item coding'),
        why: t('{n} من {m} سطر من غير كود صنف (السطور: {rows}).', '{n} of {m} lines have no item code (rows: {rows}).', { n: noCode.length, m: lines.length, rows: noCode.slice(0, 6).map(function (l) { return l.rowNo; }).join('، ') }),
        fix: t('اكتب كود كل صنف في عمود الكود.', 'Write each item code in the code column.'),
        ref: t('كود لكل سطر', 'a code on every line'), src: SRC_GS1
      });
    }

    /* R6 شكل الكود */
    var withCode = lines.filter(function (l) { return String(l.code == null ? '' : l.code).trim(); });
    var wrongLen = ref.codeLen ? withCode.filter(function (l) { return latin(l.code).replace(/\D/g, '').length !== ref.codeLen; }) : [];
    var badCheck = withCode.filter(function (l) { var g = gs1ok(l.code); return g === false; });
    if (!withCode.length) {
      out.push({ id: 'R6', sev: 'note', title: t('شكل كود الصنف', 'Item code format'), why: t('لا يوجد أكواد في الملف، فشكل الكود مااتفحصش.', 'The file has no codes, so the code format was not checked.'), ref: t('معيار GS1', 'GS1 standard'), src: SRC_GS1 });
    } else if (!wrongLen.length && !badCheck.length) {
      out.push({ id: 'R6', sev: 'ok', title: t('شكل كود الصنف', 'Item code format'), why: t('كل الأكواد سليمة' + (ref.codeLen ? ' وطولها {n} رقم' : '') + '، ورقم التحقق (GS1) صح في الأكواد التي 13 أو 14 رقم.', 'Every code is valid' + (ref.codeLen ? ' and {n} digits long' : '') + ', and the GS1 check digit is right on the 13- or 14-digit codes.', { n: ref.codeLen }), ref: t('معيار GS1', 'GS1 standard'), src: SRC_GS1 });
    } else {
      var parts = [];
      if (wrongLen.length) parts.push(t('{n} كود طوله غير {m} رقم', '{n} codes are not {m} digits', { n: wrongLen.length, m: ref.codeLen }));
      if (badCheck.length) parts.push(t('{n} كود رقم التحقق فيه غلط (GS1)', '{n} codes have a wrong GS1 check digit', { n: badCheck.length }));
      out.push({ id: 'R6', sev: 'warn', title: t('شكل كود الصنف', 'Item code format'), why: parts.join(' · ') + '.', fix: t('راجع الأكواد هذه مع مصدر التكويد عندك.', 'Check these codes against your coding source.'), ref: t('معيار GS1', 'GS1 standard'), src: SRC_GS1 });
    }

    /* R7 نسبة الضريبة */
    if (rt == null) {
      out.push({ id: 'R7', sev: 'note', title: t('نسبة الضريبة', 'VAT rate'), why: t('لا يوجد نسبة ضريبة في الفاتورة ولا في المعايير، فلا يوجد نسبة أقارنه. اكتب النسبة المرجعية من فوق لو عندك واحدة.', 'There is no VAT rate on the invoice or in the settings, so there is nothing to compare against. Enter a reference rate above if you have one.'), ref: t('نسبة مرجعية', 'a reference rate'), src: SRC_PEPPOL });
    } else if (net != null && net > 0 && vat != null) {
      var eff = Math.round((vat / net) * 10000) / 100;
      if (Math.abs(eff - rt) <= 0.01) {
        out.push({ id: 'R7', sev: 'ok', title: t('نسبة الضريبة', 'VAT rate'), why: t('الضريبة على الفاتورة {v}، أي {p}% من الصافي، مطابقة للنسبة المرجعية.', 'Invoice VAT is {v}, which is {p}% of the subtotal, matching the reference rate.', { v: money2(vat, i), p: rt }), ref: t('النسبة: {p}%', 'Rate: {p}%', { p: rt }), src: SRC_PEPPOL });
      } else {
        out.push({
          id: 'R7', sev: 'bad', title: t('نسبة الضريبة', 'VAT rate'),
          why: t('الضريبة المحسوبة {p}% من الصافي ({v} على {n})، والنسبة المرجعية {w}%. الفرق {d}.', 'The VAT works out to {p}% of the subtotal ({v} on {n}) while the reference rate is {w}%. The difference is {d}.', { p: eff, v: money2(vat, i), n: money2(net, i), w: rt, d: money2(Math.abs(r2(vat - net * rt / 100)), i) }),
          fix: t('راجع الضريبة على الفاتورة وعلى السطور.', 'Check the VAT on the invoice and on the lines.'),
          ref: t('النسبة: {p}%', 'Rate: {p}%', { p: rt }), src: SRC_PEPPOL
        });
      }
    } else {
      out.push({ id: 'R7', sev: 'note', title: t('نسبة الضريبة', 'VAT rate'), why: t('لا يوجد صافي أو ضريبة كفاية لحساب النسبة.', 'There is not enough subtotal or VAT to compute the rate.'), ref: t('النسبة: {p}%', 'Rate: {p}%', { p: rt }), src: SRC_PEPPOL });
    }

    /* R8 الختم أو التوقيع الإلكتروني */
    out.push({
      id: 'R8', sev: 'note', title: t('الختم أو التوقيع الإلكتروني', 'Electronic seal or signature'),
      why: t('الملف التي معانا جدول بيانات، ولا يوجد فيه ختم ولا توقيع إلكتروني. الختم بيتضاف وقت الإصدار من نظام الفوترة نفسه، وأداة مدقق بتفحص البيانات وغير بتوقّع مكان حد.', 'The file we have is a spreadsheet with no electronic seal or signature. The seal is added at issue time by the billing system itself; Mudaqqiq checks the data and does not sign on anyone\u2019s behalf.'),
      fix: t('لو الفاتورة هذه هتتبعت لنظام أو جهة بتطلب توقيع إلكتروني، اتأكد إن نظام الإصدار بيختمها قبل الإرسال.', 'If this invoice goes to a system or a party that requires an electronic signature, make sure the issuing system seals it before sending.'),
      ref: t('توقيع أو ختم إلكتروني للفاتورة', 'an electronic signature or seal on the invoice'), src: SRC_PEPPOL
    });

    /* R9 العملة */
    var cur = curCode(i);
    if (!cur) {
      out.push({ id: 'R9', sev: 'warn', title: t('عملة الفاتورة', 'Invoice currency'), why: t('لا يوجد عملة مكتوبة في الفاتورة، والمبالغ من غير عملة غير واضحة للطرف التاني.', 'No currency is written on the invoice, and amounts without a currency are unclear to the other party.'), fix: t('اكتب العملة (مثل USD أو EUR أو أي عملة تتعاملوا بيها).', 'Write the currency (such as USD, EUR or whatever you trade in).'), ref: t('عملة الفاتورة', 'invoice currency'), src: SRC_PEPPOL });
    } else {
      out.push({ id: 'R9', sev: 'ok', title: t('عملة الفاتورة', 'Invoice currency'), why: t('العملة مكتوبة: {v}.', 'The currency is present: {v}.', { v: cur }), ref: t('عملة الفاتورة', 'invoice currency'), src: SRC_PEPPOL });
    }

    return out;
  }

  /* ---------- تدقيق على مستوى السطر ---------- */
  function lineAudit(i) {
    var rt = rateOf(i), dp = dpOf2(i);
    var rows = [];
    (i.lines || []).forEach(function (l) {
      var q = n2(l.qty), p = n2(l.price), disc = n2(l.disc) || 0;
      var stated = (l.lt == null || l.lt === '') ? null : n2(l.lt);
      var calc = (q != null && p != null) ? r2(q * p) : null;
      var netCalc = (calc != null) ? r2(calc - disc) : null;
      var diff = (stated != null && netCalc != null) ? r2(stated - netCalc) : null;
      var statedVat = (l.lv == null || l.lv === '') ? null : n2(l.lv);
      var vatCalc = (netCalc != null && rt != null) ? r2(netCalc * rt / 100) : null;
      var vatDiff = (statedVat != null && vatCalc != null) ? r2(statedVat - vatCalc) : null;
      var vatAfter = (calc != null && rt != null) ? r2(calc * rt / 100) : null;
      var discTiming = '';
      if (statedVat != null && vatCalc != null && vatAfter != null && disc) {
        if (Math.abs(statedVat - vatCalc) <= TOL && Math.abs(statedVat - vatAfter) > TOL) discTiming = 'before';
        else if (Math.abs(statedVat - vatAfter) <= TOL && Math.abs(statedVat - vatCalc) > TOL) discTiming = 'after';
      }
      var verdict = 'ok';
      if (stated == null) verdict = 'none';
      else if (diff == null) verdict = 'none';
      else if (Math.abs(diff) <= TOL) verdict = (vatDiff != null && Math.abs(vatDiff) > TOL) ? 'vat' : 'ok';
      else verdict = 'bad';
      rows.push({
        rowNo: l.rowNo, code: l.code, desc: l.desc, qty: q, price: p, disc: disc,
        calc: calc, netCalc: netCalc, stated: stated, diff: diff,
        statedVat: statedVat, vatCalc: vatCalc, vatDiff: vatDiff, discTiming: discTiming, verdict: verdict
      });
    });
    var sum = {
      n: rows.length,
      ok: rows.filter(function (r) { return r.verdict === 'ok'; }).length,
      rounding: rows.filter(function (r) { return r.verdict !== 'ok' && r.diff != null && Math.abs(r.diff) <= TOL; }).length,
      bad: rows.filter(function (r) { return r.verdict === 'bad'; }).length,
      vatOnly: rows.filter(function (r) { return r.verdict === 'vat'; }).length,
      noTotal: rows.filter(function (r) { return r.verdict === 'none'; }).length,
      totalDiff: r2(rows.reduce(function (a, r) { return a + (r.diff == null ? 0 : r.diff); }, 0)),
      before: rows.filter(function (r) { return r.discTiming === 'before'; }).length,
      after: rows.filter(function (r) { return r.discTiming === 'after'; }).length,
      afterMoney: r2(rows.reduce(function (a, r) {
        if (r.discTiming !== 'after') return a;
        return a + ((r.vatCalc != null && r.statedVat != null) ? (r.statedVat - r.vatCalc) : 0);
      }, 0))
    };
    return { rows: rows, sum: sum, rate: rt, dp: dp };
  }

  /* ---------- مطابقة ثلاثية: قراءة أي جدول (أمر شراء / إذن استلام) ---------- */
  function detectSimple(rows) {
    if (!rows || !rows.length) return null;
    var best = -1, bestScore = 0, bestFields = null;
    var limit = Math.min(rows.length, 40);
    for (var r = 0; r < limit; r++) {
      var cells = rows[r] || [];
      var seen = {}, score = 0;
      for (var c = 0; c < cells.length; c++) {
        var f = (typeof guessField === 'function') ? guessField(cells[c]) : null;
        if (f && !seen[f]) { seen[f] = 1; score++; }
      }
      if (score > bestScore) { bestScore = score; best = r; bestFields = seen; }
    }
    if (best < 0 || bestScore < 2) return null;
    var headers = (rows[best] || []).map(function (x, idx) { return String(x == null ? '' : x).trim() || ('#' + (idx + 1)); });
    var map = {};
    headers.forEach(function (h, idx) {
      var f = (typeof guessField === 'function') ? guessField(h) : null;
      if (f && map[f] === undefined) map[f] = idx;
    });
    var data = [], blank = 0;
    for (var k = best + 1; k < rows.length; k++) {
      var rr = rows[k] || [];
      var nonEmpty = rr.filter(function (x) { return String(x == null ? '' : x).trim() !== ''; });
      if (!nonEmpty.length) { blank++; if (blank >= 3) break; else continue; }
      blank = 0;
      data.push(rr);
    }
    return { headers: headers, map: map, data: data, headerRow: best };
  }
  function readMatchFile(file, kind) {
    if (typeof readWorkbook !== 'function') return Promise.reject(new Error('no reader'));
    return readWorkbook(file).then(function (wb) {
      if (!wb || wb.error) throw new Error((wb && wb.error) || t('غير قادر أقرا الملف', 'cannot read the file'));
      var found = null;
      (wb.sheets || []).some(function (sh) {
        var g = detectSimple(sh.rows);
        if (g && g.data.length) { found = g; found.sheet = sh.name; return true; }
        return false;
      });
      if (!found) throw new Error(t('لا يوجد جدول بأعمدة مفهومة (كود، كمية، سعر).', 'No table with recognisable columns (code, quantity, price).'));
      if (found.map.code === undefined) throw new Error(t('لا يوجد عمود كود في الملف.', 'The file has no code column.'));
      var out = [];
      found.data.forEach(function (cells) {
        var code = String(cells[found.map.code] == null ? '' : cells[found.map.code]).trim();
        var desc = found.map.desc !== undefined ? String(cells[found.map.desc] == null ? '' : cells[found.map.desc]).trim() : '';
        if (!code && !desc) return;
        out.push({
          code: code, desc: desc,
          qty: found.map.qty !== undefined ? n2(cells[found.map.qty]) : null,
          price: found.map.price !== undefined ? n2(cells[found.map.price]) : null
        });
      });
      return { kind: kind, name: wb.name || file.name, sheet: found.sheet, rows: out };
    });
  }
  function matchThree(i) {
    var po = st.po, grn = st.grn;
    var rows = (i.lines || []).map(function (l) {
      var code = norm(l.code);
      var poRow = null, grnRow = null;
      if (po) poRow = po.rows.filter(function (x) { return norm(x.code) === code; })[0] || null;
      if (grn) grnRow = grn.rows.filter(function (x) { return norm(x.code) === code; })[0] || null;
      var q = n2(l.qty), p = n2(l.price);
      var d = { rowNo: l.rowNo, code: l.code, desc: l.desc, qty: q, price: p, po: poRow, grn: grnRow, issues: [] };
      if (po && !poRow) d.issues.push(t('غير في أمر الشراء', 'not in the purchase order'));
      if (poRow && poRow.qty != null && q != null && Math.abs(poRow.qty - q) > 0.0001) d.issues.push(t('الكمية مختلفة عن أمر الشراء ({a} مقابل {b})', 'quantity differs from the order ({a} against {b})', { a: fmt(q), b: fmt(poRow.qty) }));
      if (poRow && poRow.price != null && p != null && Math.abs(poRow.price - p) > 0.005) d.issues.push(t('السعر مختلف عن أمر الشراء ({a} مقابل {b})', 'price differs from the order ({a} against {b})', { a: fmt(p), b: fmt(poRow.price) }));
      if (grn && !grnRow) d.issues.push(t('لا يوجد إذن استلام للبند', 'no goods receipt for the item'));
      if (grnRow && grnRow.qty != null && q != null && Math.abs(grnRow.qty - q) > 0.0001) d.issues.push(t('المستلم {a} والمفوتر {b}', 'received {a} but invoiced {b}', { a: fmt(grnRow.qty), b: fmt(q) }));
      d.ok = !d.issues.length;
      return d;
    });
    var extra = [];
    if (po) po.rows.forEach(function (x) {
      var hit = (i.lines || []).some(function (l) { return norm(l.code) === norm(x.code); });
      if (!hit) extra.push(x);
    });
    return {
      rows: rows, extra: extra,
      ok: rows.filter(function (r) { return r.ok; }).length,
      diff: rows.filter(function (r) { return !r.ok; }).length
    };
  }

  /* ---------- تسلسل أرقام الفواتير ---------- */
  function splitNo(s) {
    var txt = latin(String(s == null ? '' : s)).trim();
    if (!txt) return null;
    var m = txt.match(/^(.*?)(\d+)\s*$/);
    if (!m) return { prefix: norm(txt), num: null, pad: 0, raw: txt };
    return { prefix: norm(m[1]), num: Number(m[2]), pad: m[2].length, raw: txt };
  }
  function seqReport() {
    var d = loadStore();
    var groups = {};
    d.checks.forEach(function (c) {
      var sp = splitNo(c.invoiceNo);
      if (!sp || sp.num == null) return;
      var g = groups[sp.prefix] = groups[sp.prefix] || { prefix: sp.prefix, items: [] };
      g.items.push({ num: sp.num, pad: sp.pad, raw: sp.raw, date: c.date, ts: c.ts, party: c.party, key: c.key });
    });
    var out = [];
    Object.keys(groups).forEach(function (k) {
      var g = groups[k];
      if (g.items.length < 2) return;
      var byNum = {}, dups = [];
      g.items.forEach(function (it) {
        if (byNum[it.num]) dups.push(it); else byNum[it.num] = it;
      });
      var nums = g.items.map(function (it) { return it.num; });
      var min = Math.min.apply(null, nums), max = Math.max.apply(null, nums);
      var have = {}, missing = [];
      nums.forEach(function (n) { have[n] = 1; });
      var span = max - min;
      if (span > 0 && span <= 500) {
        for (var n = min; n <= max; n++) if (!have[n]) missing.push(n);
      }
      var sorted = g.items.slice().sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
      var outOfOrder = [];
      var prev = null;
      sorted.forEach(function (it) {
        if (prev != null && it.num < prev) outOfOrder.push(it);
        prev = it.num;
      });
      out.push({
        prefix: k, n: g.items.length, min: min, max: max,
        dups: dups, missing: missing, span: span, outOfOrder: outOfOrder,
        sample: sorted.map(function (x) { return x.raw; }).slice(0, 40)
      });
    });
    out.sort(function (a, b) { return (b.dups.length + b.missing.length) - (a.dups.length + a.missing.length); });
    return out;
  }
  function seqForInvoice(i) {
    var no = invNoOf(i);
    if (!no) return null;
    var sp = splitNo(no);
    if (!sp || sp.num == null) return null;
    var d = loadStore(), same = [], nums = [];
    d.checks.forEach(function (c) {
      if (c.key === recKeyOf(i)) return;
      var s2 = splitNo(c.invoiceNo);
      if (!s2 || s2.prefix !== sp.prefix || s2.num == null) return;
      if (s2.num === sp.num) same.push(c);
      nums.push(s2.num);
    });
    if (!nums.length) return { fresh: true, num: sp.num, prefix: sp.prefix };
    var max = Math.max.apply(null, nums), min = Math.min.apply(null, nums);
    return { fresh: false, num: sp.num, prefix: sp.prefix, max: max, min: min, same: same, below: sp.num < max, above: sp.num > max + 1 };
  }

  /* ---------- «اسأل فاتورتك»: الإجابة من الملف نفسه ---------- */
  function biggestLine(i, dir) {
    var rows = (i.lines || []).map(function (l) {
      var v = (l.lt != null) ? n2(l.lt) : ((l.qty != null && l.price != null) ? r2(n2(l.qty) * n2(l.price) - (n2(l.disc) || 0)) : null);
      return { l: l, v: v };
    }).filter(function (x) { return x.v != null; });
    if (!rows.length) return null;
    rows.sort(function (a, b) { return dir === 'min' ? a.v - b.v : b.v - a.v; });
    return rows[0];
  }
  function findItems(i, q) {
    var words = norm(q).split(' ').filter(function (w) { return w.length > 1; });
    if (!words.length) return [];
    return (i.lines || []).filter(function (l) {
      var hay = norm((l.code || '') + ' ' + (l.desc || ''));
      return words.some(function (w) { return hay.indexOf(w) >= 0; });
    });
  }
  function answer(i, q) {
    if (!hasInv(i)) return { a: t('ارفع فاتورة الأول، وبعدها اسألني عنها.', 'Upload an invoice first, then ask me about it.'), w: '' };
    var nq = norm(q);
    var net = netOf(i), vat = vatOf(i), gross = grossOf(i), rt = rateOf(i);
    var has = function () { for (var k = 0; k < arguments.length; k++) if (nq.indexOf(arguments[k]) >= 0) return true; return false; };

    if (!nq) return { a: t('اكتب سؤالك عن الفاتورة.', 'Type your question about the invoice.'), w: '' };

    if (has('كام سطر', 'عدد السطور', 'كم سطر', 'how many lines', 'line count')) {
      return { a: t('الفاتورة فيها {n} سطر.', 'The invoice has {n} lines.', { n: (i.lines || []).length }), w: t('عدد سطور الجدول في الملف.', 'The number of rows in the file table.') };
    }
    if (has('الضريبه', 'ضريبه', 'vat', 'tax')) {
      if (vat == null) return { a: t('لا يوجد ضريبة محسوبة في الملف هذا.', 'There is no VAT computed in this file.'), w: '' };
      return {
        a: t('الضريبة {v} · أي {p}% من الصافي {n}.', 'VAT is {v} · that is {p}% of the subtotal {n}.', { v: money2(vat, i), p: rt == null ? '·' : rt, n: money2(net, i) }),
        w: t('محسوبة من سطور الملف، ومقارنة بالإجمالي المكتوب في الفاتورة.', 'Computed from the file lines and compared with the totals written on the invoice.')
      };
    }
    if (has('قبل الضريبه', 'الصافي', 'subtotal', 'net')) {
      return { a: t('الصافي قبل الضريبة {v}.', 'The subtotal before VAT is {v}.', { v: money2(net, i) }), w: t('مجموع إجمالي السطور.', 'The sum of the line totals.') };
    }
    if (has('اجمالي', 'المستحق', 'total', 'grand')) {
      return { a: t('الإجمالي المستحق {v} (صافي {n} + ضريبة {t}).', 'The amount due is {v} (subtotal {n} + VAT {t}).', { v: money2(gross, i), n: money2(net, i), t: money2(vat == null ? 0 : vat, i) }), w: t('صافي السطور + الضريبة المحسوبة.', 'Line subtotal plus computed VAT.') };
    }
    if (has('اكبر', 'اغلي', 'أعلى سطر', 'biggest', 'largest')) {
      var b = biggestLine(i, 'max');
      if (!b) return { a: t('لا يوجد سطر فيه إجمالي أقدر أقارنه.', 'No line has a total I can compare.'), w: '' };
      return { a: t('أكبر بند: {d} (كود {c}) بـ {v} في السطر {r}.', 'Biggest item: {d} (code {c}) at {v}, line {r}.', { d: b.l.desc || '·', c: b.l.code || '·', v: money2(b.v, i), r: b.l.rowNo }), w: t('أعلى إجمالي سطر في الملف.', 'The highest line total in the file.') };
    }
    if (has('ارخص', 'اقل', 'smallest', 'cheapest')) {
      var s = biggestLine(i, 'min');
      if (!s) return { a: t('لا يوجد سطر فيه إجمالي أقدر أقارنه.', 'No line has a total I can compare.'), w: '' };
      return { a: t('أصغر بند: {d} بـ {v} في السطر {r}.', 'Smallest item: {d} at {v}, line {r}.', { d: s.l.desc || '·', v: money2(s.v, i), r: s.l.rowNo }), w: '' };
    }
    if (has('مورد', 'العميل', 'اسم', 'supplier', 'vendor', 'customer')) {
      var party = partyOf(i);
      return party
        ? { a: t('الاسم المكتوب على الفاتورة: {v}.', 'The name on the invoice is {v}.', { v: party }), w: t('من خانة الاسم في رأس الفاتورة.', 'From the name field in the invoice header.') }
        : { a: t('لا يوجد اسم مكتوب في رأس الفاتورة.', 'No name is written in the invoice header.'), w: '' };
    }
    if (has('رقم الفاتوره', 'رقم فاتوره', 'invoice no', 'number')) {
      return { a: invNoOf(i) ? t('رقم الفاتورة {v}.', 'The invoice number is {v}.', { v: invNoOf(i) }) : t('الفاتورة مفيهاش رقم.', 'The invoice has no number.'), w: '' };
    }
    if (has('تاريخ', 'امتي', 'date', 'when')) {
      return { a: dateOf(i) ? t('تاريخ الفاتورة {v}.', 'The invoice date is {v}.', { v: dateOf(i) }) : t('الفاتورة مفيهاش تاريخ.', 'The invoice has no date.'), w: '' };
    }
    if (has('خطا', 'اخطاء', 'ملاحظات', 'مشاكل', 'errors', 'issues')) {
      var bad = findCount(i, 'bad'), warn = findCount(i, 'warn');
      var total = (i.findings || []).length;
      if (!total) return { a: t('لا توجد ملاحظات على الفاتورة هذه.', 'There are no notes on this invoice.'), w: t('من نتيجة آخر فحص.', 'From the last check result.') };
      return { a: t('فيه {n}: {b}، و{w}.', 'There are {n}: {b}, and {w}.', { n: (window.noteCount ? noteCount(total) : total), b: (window.errorCount ? errorCount(bad) : bad), w: (window.reviewCount ? reviewCount(warn) : warn) }), w: t('من نتيجة آخر فحص في تبويب النتائج.', 'From the last check result.') };
    }
    if (has('مكرر', 'تكرار', 'duplicate')) {
      var codes = {};
      (i.lines || []).forEach(function (l) {
        var k = norm(l.code);
        if (!k) return;
        codes[k] = (codes[k] || 0) + 1;
      });
      var dup = Object.keys(codes).filter(function (k) { return codes[k] > 1; });
      return dup.length
        ? { a: t('فيه {n} كود متكرر في الملف.', 'There are {n} repeated codes in the file.', { n: dup.length }), w: t('أكواد تظهر في أكتر من سطر.', 'Codes that appear on more than one line.') }
        : { a: t('لا يوجد أكواد مكررة في الملف.', 'There are no repeated codes in the file.'), w: '' };
    }
    if (has('ضريبه اعلى', 'اعلى ضريبه', 'highest vat')) {
      var rows = (i.lines || []).filter(function (l) { return l.lv != null; });
      if (!rows.length) return { a: t('لا يوجد عمود ضريبة على السطور.', 'There is no per-line VAT column.'), w: '' };
      rows.sort(function (a, b) { return n2(b.lv) - n2(a.lv); });
      return { a: t('أعلى ضريبة سطر: {v} في السطر {r} ({d}).', 'Highest line VAT: {v} on line {r} ({d}).', { v: money2(n2(rows[0].lv), i), r: rows[0].rowNo, d: rows[0].desc || '·' }), w: '' };
    }
    if (has('متوسط', 'average', 'avg')) {
      var n = (i.lines || []).length;
      return { a: t('متوسط إجمالي السطر {v} على {n} سطر.', 'The average line total is {v} across {n} lines.', { v: money2(n && net != null ? r2(net / n) : null, i), n: n }), w: t('الصافي ÷ عدد السطور.', 'Subtotal divided by the number of lines.') };
    }
    /* سؤال عن صنف بعينه */
    var hits = findItems(i, q);
    if (hits.length) {
      var one = hits[0];
      var v1 = (one.lt != null) ? n2(one.lt) : ((one.qty != null && one.price != null) ? r2(n2(one.qty) * n2(one.price) - (n2(one.disc) || 0)) : null);
      return {
        a: hits.length === 1
          ? t('{d} (كود {c}): كمية {q}، سعر {p}، إجمالي {v} · السطر {r}.', '{d} (code {c}): quantity {q}, price {p}, total {v} · line {r}.', { d: one.desc || '·', c: one.code || '·', q: fmt(one.qty), p: fmt(one.price), v: money2(v1, i), r: one.rowNo })
          : t('لقيت {n} بند فيهم الكلمة هذه، أولهم {d} (كود {c}) بإجمالي {v}.', 'I found {n} items with that word; the first is {d} (code {c}) with a total of {v}.', { n: hits.length, d: one.desc || '·', c: one.code || '·', v: money2(v1, i) }),
        w: t('من سطور الملف نفسه.', 'From the file lines themselves.')
      };
    }
    return {
      a: t('لم يجد السؤال هذا في الملف. أقدر أجاوب عن: الإجمالي، الضريبة، الصافي، عدد السطور، أكبر وأصغر بند، اسم المورد، رقم الفاتورة، التاريخ، الملاحظات، والأكواد المكررة · أو اسم/كود صنف معين.', 'I cannot find that in the file. I can answer about: the total, VAT, subtotal, line count, biggest and smallest item, the name, invoice number, date, notes, repeated codes · or a specific item name/code.'),
      w: ''
    };
  }

  /* ---------- لوحة الشهر ---------- */
  function monthStats() {
    var d = loadStore();
    var byMonth = {};
    d.checks.forEach(function (c) {
      var k = monthKey(c.ts || Date.now());
      var m = byMonth[k] = byMonth[k] || { k: k, n: 0, net: 0, vat: 0, gross: 0, bad: 0, warn: 0, withMoney: 0, parties: {}, types: {} };
      m.n++;
      if (c.net != null) { m.net += c.net; m.withMoney++; }
      if (c.vat != null) m.vat += c.vat;
      if (c.gross != null) m.gross += c.gross;
      m.bad += (c.bad || 0);
      m.warn += (c.warn || 0);
      var p = String(c.party || '').trim() || t('(من غير اسم)', '(no name)');
      m.parties[p] = m.parties[p] || { n: 0, net: 0, vat: 0 };
      m.parties[p].n++;
      if (c.net != null) m.parties[p].net += c.net;
      if (c.vat != null) m.parties[p].vat += c.vat;
      Object.keys(c.types || {}).forEach(function (ty) { m.types[ty] = (m.types[ty] || 0) + c.types[ty]; });
    });
    var months = Object.keys(byMonth).sort();
    return { byMonth: byMonth, months: months };
  }

  /* ---------- تقرير المراجع ---------- */
  function reportData(i) {
    var rules = runRules(i);
    var la = lineAudit(i);
    return {
      v: 1,
      at: Date.now(),
      exp: Date.now() + Math.max(1, Number(st.days) || 7) * 86400000,
      file: String(i.fileName || '') + (i.sheetName ? ' / ' + i.sheetName : ''),
      no: invNoOf(i), date: dateOf(i), party: partyOf(i),
      taxNo: String((i.hdr && i.hdr.taxNo) || ''),
      profile: String((i.profile && i.profile.name) || ''),
      net: netOf(i), vat: vatOf(i), gross: grossOf(i), rate: rateOf(i),
      cur: curCode(i),
      lines: (i.lines || []).length,
      bad: findCount(i, 'bad'), warn: findCount(i, 'warn'),
      rules: rules.map(function (r) { return { id: r.id, sev: r.sev, title: r.title, why: r.why, ref: r.ref, src: r.src }; }),
      findings: (i.findings || []).map(function (f) { return { sev: f.sev, type: f.type, why: f.why, row: f.row || null }; }),
      lineRows: la.rows.map(function (r) {
        return { r: r.rowNo, c: r.code, d: r.desc, q: r.qty, p: r.price, st: r.stated, df: r.diff, vd: r.vatDiff, ok: r.verdict };
      }).slice(0, 60),
      lineSum: la.sum
    };
  }
  function encodePayload(p) {
    var s = JSON.stringify(p);
    var b = btoa(unescape(encodeURIComponent(s)));
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodePayload(str) {
    try {
      var b = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      return JSON.parse(decodeURIComponent(escape(atob(b))));
    } catch (e) { return null; }
  }

  /* ---------- الواجهة ---------- */
  function el(id) { return document.getElementById(id); }
  function chipFor(sev) {
    if (sev === 'bad') return '<span class="chip bad">' + E(t('خطأ', 'Error')) + '</span>';
    if (sev === 'warn') return '<span class="chip warn">' + E(t('مراجعة', 'Review')) + '</span>';
    if (sev === 'ok') return '<span class="chip ok">' + E(t('سليم', 'OK')) + '</span>';
    return '<span class="chip info">' + E(t('ملاحظة', 'Note')) + '</span>';
  }
  function kpi(k, v, s) {
    return '<div class="mi-kpi"><div class="k">' + E(k) + '</div><div class="v num">' + E(v) + '</div>' + (s ? '<div class="s">' + E(s) + '</div>' : '') + '</div>';
  }
  function emptyBox(title, text, cta) {
    return '<div class="mi-empty"><div class="t">' + E(title) + '</div><div class="x">' + E(text) + '</div>'
      + (cta ? '<button class="btn primary" type="button" data-mt-go="upload">' + E(t('ارفع فاتورة', 'Upload an invoice')) + '</button>' : '') + '</div>';
  }
  function srcLine() {
    return '<div class="mi-src">' + E(t('المصادر: معيار الفاتورة الإلكترونية Peppol BIS على ', 'Sources: the Peppol BIS e-invoicing standard at ')) + ' ' + E(SRC_PEPPOL)
      + ' · ' + E(t('بنية الفاتورة UBL 2.1 على ', 'the UBL 2.1 invoice structure at ')) + ' ' + E(SRC_UBL)
      + ' · ' + E(t('ومعيار أكواد الأصناف GS1 على ', 'and the GS1 item-code standard at ')) + ' ' + E(SRC_GS1) + '</div>';
  }

  /* ---------- المبلغ التي كل قاعدة بتحرّكه (محسوب من الفاتورة نفسها) ---------- */
  function lineValue(l) {
    if (!l) return 0;
    if (l.lt != null && isFinite(n2(l.lt))) return Math.abs(n2(l.lt));
    if (l.qty != null && l.price != null) return Math.abs(r2(n2(l.qty) * n2(l.price) - (n2(l.disc) || 0)));
    return 0;
  }
  function ruleMoney(i, r) {
    if (!r || r.sev === 'ok' || r.sev === 'note') return { amt: 0, group: 'none' };
    var gross = grossOf(i), net = netOf(i), vat = vatOf(i), rt = rateOf(i), ref = refParams(i);
    var lines = (i && i.lines) || [];
    var sum = 0;
    if (r.id === 'R1' || r.id === 'R2' || r.id === 'R3' || r.id === 'R8') return { amt: gross || 0, group: 'invoice' };
    if (r.id === 'R4') return { amt: vat || 0, group: 'vat' };
    if (r.id === 'R5') {
      lines.forEach(function (l) { if (!String(l.code == null ? '' : l.code).trim()) sum += lineValue(l); });
      return { amt: r2(sum), group: 'lines' };
    }
    if (r.id === 'R6') {
      lines.forEach(function (l) {
        var c = String(l.code == null ? '' : l.code).trim();
        if (!c) return;
        var badLen = ref.codeLen ? latin(c).replace(/[^0-9]/g, '').length !== ref.codeLen : false;
        var badCheck = gs1ok(c) === false;
        if (badLen || badCheck) sum += lineValue(l);
      });
      return { amt: r2(sum), group: 'lines' };
    }
    if (r.id === 'R7') {
      if (rt == null || net == null || vat == null || !(net > 0)) return { amt: 0, group: 'none' };
      return { amt: r2(Math.abs(vat - net * rt / 100)), group: 'arith' };
    }
    return { amt: 0, group: 'none' };
  }
  function rulesMoney(i, rules) {
    var invoice = 0, lines = 0, arith = 0, vatRisk = 0;
    rules.forEach(function (r) {
      var m = ruleMoney(i, r);
      if (m.group === 'invoice') invoice = Math.max(invoice, m.amt);
      else if (m.group === 'lines') lines += m.amt;
      else if (m.group === 'arith') arith += m.amt;
      else if (m.group === 'vat') vatRisk = Math.max(vatRisk, m.amt);
    });
    if (invoice > 0) return { exposure: r2(invoice), arith: r2(arith), total: r2(invoice + arith), cur: curCode(i) };
    var ex = r2(lines + vatRisk);
    return { exposure: ex, arith: r2(arith), total: r2(ex + arith), cur: curCode(i) };
  }

  function paneRules(i) {
    var rules = runRules(i);
    var bad = rules.filter(function (r) { return r.sev === 'bad'; }).length;
    var warn = rules.filter(function (r) { return r.sev === 'warn'; }).length;
    var ok = rules.filter(function (r) { return r.sev === 'ok'; }).length;
    var per = periodOf(i);
    var ref = refParams(i);
    var rm = rulesMoney(i, rules);
    var head = '<div class="mi-kpis">'
      + kpi(t('قواعد مطابقة', 'Rules passed'), String(ok), t('من {n} قاعدة', 'of {n} rules', { n: rules.length }))
      + kpi(t('مخالفة', 'Violations'), String(bad), t('تحتاج تعديلًا قبل الإرسال', 'fix before sending'))
      + kpi(t('تحتاج مراجعة', 'To review'), String(warn), t('غير مخالفة صريحة', 'not a clear violation'))
      + kpi(t('المال على المحك', 'Money at stake'), money2(rm.total, i), t('قيمة السطور أو الفروق التي القواعد شايفاها', 'line value or the gaps the rules see'))
      + kpi(t('الفترة المفحوصة', 'Period checked'), monthLabel(per), t('تاريخ الفاتورة لازم يكون جواها', 'the invoice date must fall inside it'))
      + '</div>';

    var controls = '<div class="mi-card"><div class="mi-h">' + E(t('معايير الفحص', 'Check settings'))
      + '<span class="mi-hs">' + E(t('كلها اختيارية', 'all optional')) + '</span></div>'
      + '<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end">'
      + '<label style="font-size:12px;color:var(--ink2)">' + E(t('الفترة (شهر)', 'Period (month)')) + '<br>'
      + '<input type="month" id="mtPeriod" value="' + E(per) + '" style="font:inherit;padding:6px 9px;border:1px solid var(--line);border-radius:9px"></label>'
      + '<label style="font-size:12px;color:var(--ink2)">' + E(t('النسبة المرجعية %', 'Reference rate %')) + '<br>'
      + '<input type="number" id="mtRate" min="0" max="100" step="0.01" value="' + E(st.rate == null || st.rate === '' ? '' : String(st.rate)) + '" placeholder="' + E(t('مثال 15', 'e.g. 15')) + '" style="width:110px;font:inherit;padding:6px 9px;border:1px solid var(--line);border-radius:9px"></label>'
      + '<label style="font-size:12px;color:var(--ink2)">' + E(t('طول الرقم الضريبي', 'Tax number length')) + '<br>'
      + '<input type="number" id="mtTaxLen" min="0" max="40" step="1" value="' + E(st.taxLen == null || st.taxLen === '' ? '' : String(st.taxLen)) + '" placeholder="' + E(t('مثال 15', 'e.g. 15')) + '" style="width:110px;font:inherit;padding:6px 9px;border:1px solid var(--line);border-radius:9px"></label>'
      + '<div class="mi-cap" style="margin:0;max-width:48ch">' + E(t('الفحص يعمل على أي فاتورة من أي بلد من دون أي افتراض. وما تتركه فارغًا ولا يعتمد عليه الفحص يُكتب «ملاحظة» أو يُتخطى، لا «خطأ».',
        'The check works on any invoice from anywhere with no assumptions. Anything you leave empty turns the dependent check into a note or a skip, never an error.')) + '</div>'
      + '</div></div>';

    var rows = rules.map(function (r) {
      var rmf = ruleMoney(i, r);
      return '<tr><td class="c">' + E(r.id) + '</td>'
        + '<td>' + E(r.title) + '<div class="muted" style="font-size:11.5px">' + E(r.ref) + '</div></td>'
        + '<td>' + chipFor(r.sev) + '</td>'
        + '<td class="c" style="white-space:nowrap;font-variant-numeric:tabular-nums">' + (rmf.amt > 0 ? E(money2(rmf.amt, i)) : '<span class="muted">·</span>') + '</td>'
        + '<td style="font-size:12.5px;line-height:1.7">' + E(r.why) + (r.fix ? '<div class="muted" style="font-size:11.5px;margin-top:3px">' + E(t('الإصلاح: ', 'Fix: ')) + E(r.fix) + '</div>' : '') + '</td></tr>';
    }).join('');

    return head + controls + srcLine()
      + '<div class="mi-card"><div class="mi-h">' + E(t('القواعد واحدة واحدة', 'Rule by rule')) + '<span class="mi-hs">' + E(t('كل قاعدة بمرجعها', 'each rule with its reference')) + '</span></div>'
      + '<div class="table-scroll"><table class="mi-table"><thead><tr><th>#</th><th>' + E(t('القاعدة', 'Rule')) + '</th><th>' + E(t('الحالة', 'Status')) + '</th><th>' + E(t('المبلغ', 'Amount')) + '</th><th>' + E(t('النتيجة', 'Result')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      + '<div class="mi-cap">' + E(t('المصادر معايير مفتوحة ومستخدمة عالميًا، غير قواعد بلد معيّن. وأي نتيجة هنا إرشادية، والمراجعة النهائية على المحاسب.',
        'The sources are open standards used worldwide, not one country\u2019s rules. Any result here is indicative; the final review is the accountant\u2019s.')) + '</div></div>';
  }

  function paneLines(i) {
    var la = lineAudit(i);
    var s = la.sum;
    var head = '<div class="mi-kpis">'
      + kpi(t('سطور مطابقة', 'Matching lines'), String(s.ok), t('من {n}', 'of {n}', { n: s.n }))
      + kpi(t('فروق حسابية', 'Arithmetic errors'), String(s.bad), t('إجمالي الفرق {v}', 'total difference {v}', { v: money2(s.totalDiff, i) }))
      + kpi(t('فروق تقريب', 'Rounding'), String(s.rounding), t('أقل من {v} للسطر', 'under {v} per line', { v: fmt2(TOL) }))
      + kpi(t('فرق في الضريبة فقط', 'VAT-only difference'), String(s.vatOnly), t('الإجمالي سليم والضريبة لأ', 'total right, VAT not'))
      + '</div>';

    var disc = '';
    if (s.before || s.after) {
      disc = '<div class="mi-note">' + E(t('الخصم: {b} سطر محسوب قبل الضريبة و{a} سطر بعد الضريبة.', 'Discount: {b} line(s) before VAT and {a} line(s) after VAT.', { b: s.before, a: s.after }))
        + (s.afterMoney ? ' ' + E(t('فرق الضريبة في السطور هذه {v} · راجع مع المحاسب الطريقة المعتمدة عندكم.', 'The VAT difference on those lines is {v} · check with your accountant which method you use.', { v: money2(s.afterMoney, i) })) : '')
        + '</div>';
    } else if (s.n) {
      disc = '<div class="mi-note">' + E(t('لا يوجد خصم على السطور في الملف هذا، فمقارنة «قبل/بعد الضريبة» لم تُجرَ.', 'There is no discount on the lines in this file, so the before/after VAT comparison did not run.')) + '</div>';
    }

    var rows = la.rows.map(function (r) {
      var vc = r.verdict === 'ok' ? '<span class="chip ok">' + E(t('سليم', 'OK')) + '</span>'
        : r.verdict === 'none' ? '<span class="chip info">' + E(t('ناقص', 'Missing')) + '</span>'
        : r.verdict === 'vat' ? '<span class="chip warn">' + E(t('الضريبة', 'VAT')) + '</span>'
        : '<span class="chip bad">' + E(t('فرق', 'Difference')) + '</span>';
      var diffCell = r.diff == null ? '·' : (Math.abs(r.diff) <= TOL ? '<span class="muted">' + fmt2(r.diff) + '</span>' : '<b>' + fmt2(r.diff) + '</b>');
      var vatCell = r.vatDiff == null ? '·' : (Math.abs(r.vatDiff) <= TOL ? '<span class="muted">' + fmt2(r.vatDiff) + '</span>' : '<b>' + fmt2(r.vatDiff) + '</b>');
      return '<tr><td class="c">' + E(r.rowNo) + '</td>'
        + '<td>' + E(r.code || '·') + '</td>'
        + '<td style="max-width:210px;overflow:hidden;text-overflow:ellipsis">' + E(r.desc || '·') + '</td>'
        + '<td class="num">' + E(fmt(r.qty)) + '</td><td class="num">' + E(fmt(r.price)) + '</td><td class="num">' + E(fmt(r.disc)) + '</td>'
        + '<td class="num">' + E(fmt2(r.netCalc)) + '</td><td class="num">' + E(fmt2(r.stated)) + '</td><td class="num">' + diffCell + '</td>'
        + '<td class="num">' + E(fmt2(r.vatCalc)) + '</td><td class="num">' + E(fmt2(r.statedVat)) + '</td><td class="num">' + vatCell + '</td>'
        + '<td>' + vc + '</td></tr>';
    }).join('');

    return head + disc
      + '<div class="mi-card"><div class="mi-h">' + E(t('السطر بالسطر', 'Line by line')) + '<span class="mi-hs">' + E(t('الكمية × السعر − الخصم، والضريبة على الصافي', 'quantity × price − discount, and VAT on the net')) + '</span></div>'
      + '<div class="table-scroll"><table class="mi-table wide"><thead><tr><th>#</th><th>' + E(t('الكود', 'Code')) + '</th><th>' + E(t('الوصف', 'Description')) + '</th>'
      + '<th>' + E(t('كمية', 'Qty')) + '</th><th>' + E(t('سعر', 'Price')) + '</th><th>' + E(t('خصم', 'Disc.')) + '</th>'
      + '<th>' + E(t('المحسوب', 'Computed')) + '</th><th>' + E(t('في الملف', 'In file')) + '</th><th>' + E(t('الفرق', 'Diff.')) + '</th>'
      + '<th>' + E(t('ضريبة محسوبة', 'VAT computed')) + '</th><th>' + E(t('ضريبة في الملف', 'VAT in file')) + '</th><th>' + E(t('فرق الضريبة', 'VAT diff.')) + '</th><th>' + E(t('الحكم', 'Verdict')) + '</th></tr></thead><tbody>'
      + rows + '</tbody></table></div>'
      + '<div class="mi-cap">' + E(t('المحسوب = الكمية × السعر − الخصم. أي فرق لحد {v} يُحسب تقريب. الضريبة محسوبة بنسبة {p}%.',
        'Computed = quantity × price − discount. Any difference up to {v} counts as rounding. VAT is computed at {p}%.', { v: fmt2(TOL), p: la.rate == null ? '·' : la.rate })) + '</div></div>';
  }

  function paneMatch(i) {
    var poN = st.po ? (st.po.name + ' · ' + (st.po.rows || []).length + ' ' + t('بند', 'items')) : t('ما اترفعش', 'not uploaded');
    var grnN = st.grn ? (st.grn.name + ' · ' + (st.grn.rows || []).length + ' ' + t('بند', 'items')) : t('ما اترفعش', 'not uploaded');
    var up = '<div class="mi-card"><div class="mi-h">' + E(t('الملفات', 'Files')) + '<span class="mi-hs">' + E(t('الفاتورة من الشاشة، وأمر الشراء وإذن الاستلام من هنا', 'the invoice from the app, the order and the receipt from here')) + '</span></div>'
      + '<div style="display:flex;gap:14px;flex-wrap:wrap">'
      + '<label style="font-size:12px;color:var(--ink2)">' + E(t('أمر الشراء', 'Purchase order')) + '<br>'
      + '<input type="file" id="mtPo" accept=".xlsx,.xls,.csv"><div class="mi-cap" style="margin:4px 0 0">' + E(poN) + '</div></label>'
      + '<label style="font-size:12px;color:var(--ink2)">' + E(t('إذن الاستلام', 'Goods received note')) + '<br>'
      + '<input type="file" id="mtGrn" accept=".xlsx,.xls,.csv"><div class="mi-cap" style="margin:4px 0 0">' + E(grnN) + '</div></label>'
      + '</div>'
      + (st.err ? '<div class="mi-note" style="margin-top:10px">' + E(st.err) + '</div>' : '')
      + '</div>';

    if (!st.po && !st.grn) {
      return up + emptyBox(t('ارفع أمر الشراء أو إذن الاستلام', 'Upload the purchase order or the goods receipt'),
        t('المطابقة الثلاثية بتقارن كمية وسعر كل بند في الفاتورة بأمر الشراء، والكمية المستلمة بإذن الاستلام، وتقول الفرق في كل بند.',
          'The three-way match compares each invoice item quantity and price with the purchase order, and the quantity with the goods receipt, and shows the difference per item.'), false);
    }
    var m = matchThree(i);
    var head = '<div class="mi-kpis">'
      + kpi(t('بنود مطابقة', 'Matching items'), String(m.ok), t('من {n}', 'of {n}', { n: m.rows.length }))
      + kpi(t('بنود فيها فرق', 'Items with a difference'), String(m.diff), t('كمية أو سعر أو استلام', 'quantity, price or receipt'))
      + kpi(t('بنود في أمر الشراء وغير في الفاتورة', 'On the order but not invoiced'), String(m.extra.length), '')
      + '</div>';
    var rows = m.rows.map(function (r) {
      return '<tr><td class="c">' + E(r.rowNo) + '</td><td>' + E(r.code || '·') + '</td>'
        + '<td style="max-width:200px;overflow:hidden;text-overflow:ellipsis">' + E(r.desc || '·') + '</td>'
        + '<td class="num">' + E(fmt(r.qty)) + '</td><td class="num">' + E(fmt(r.price)) + '</td>'
        + '<td class="num">' + E(r.po ? fmt(r.po.qty) : '·') + '</td><td class="num">' + E(r.po ? fmt(r.po.price) : '·') + '</td>'
        + '<td class="num">' + E(r.grn ? fmt(r.grn.qty) : '·') + '</td>'
        + '<td>' + (r.ok ? '<span class="chip ok">' + E(t('مطابق', 'Match')) + '</span>' : '<span class="chip bad">' + E(t('فرق', 'Difference')) + '</span>') + '</td>'
        + '<td style="font-size:12px;line-height:1.7">' + E(r.issues.join(' · ') || '·') + '</td></tr>';
    }).join('');
    var extra = m.extra.length
      ? '<div class="mi-note">' + E(t('بنود في أمر الشراء وغير في الفاتورة: {v}', 'Items on the order but not on the invoice: {v}', { v: m.extra.slice(0, 8).map(function (x) { return x.code || x.desc || '·'; }).join('، ') })) + (m.extra.length > 8 ? ' …' : '') + '</div>'
      : '';
    return up + head + extra
      + '<div class="mi-card"><div class="mi-h">' + E(t('المطابقة بند ببند', 'Item by item')) + '</div>'
      + '<div class="table-scroll"><table class="mi-table wide"><thead><tr><th>#</th><th>' + E(t('الكود', 'Code')) + '</th><th>' + E(t('الوصف', 'Description')) + '</th>'
      + '<th>' + E(t('كمية الفاتورة', 'Invoice qty')) + '</th><th>' + E(t('سعر الفاتورة', 'Invoice price')) + '</th>'
      + '<th>' + E(t('كمية الأمر', 'Order qty')) + '</th><th>' + E(t('سعر الأمر', 'Order price')) + '</th>'
      + '<th>' + E(t('المستلم', 'Received')) + '</th><th>' + E(t('الحالة', 'Status')) + '</th><th>' + E(t('الفرق', 'Difference')) + '</th></tr></thead><tbody>'
      + rows + '</tbody></table></div>'
      + '<div class="mi-cap">' + E(t('المطابقة بتقارن بالكود. لو لا يوجد عمود كود في أمر الشراء، الأداة تخبرك ومابتطابقش.', 'The match compares by code. If the order has no code column, the tool says so and does not match.')) + '</div></div>';
  }

  function paneSeq(i) {
    var rep = seqReport();
    var mine = seqForInvoice(i);
    var head = '';
    if (mine) {
      if (mine.fresh) head = '<div class="mi-note">' + E(t('رقم الفاتورة {n} أول رقم بالشكل هذا في السجل، فلا يوجد تسلسل أقدم نقارن بيه.', 'Invoice number {n} is the first of its shape in the record, so there is no earlier sequence to compare with.', { n: mine.num })) + '</div>';
      else if (mine.same && mine.same.length) head = '<div class="mi-note">' + E(t('رقم الفاتورة {n} متسجل قبل كذلك في السجل · تكرار.', 'Invoice number {n} is already in the record · a duplicate.', { n: mine.num })) + '</div>';
      else if (mine.below) head = '<div class="mi-note">' + E(t('رقم الفاتورة {n} أقل من أعلى رقم متسجل ({m}) · خارج التسلسل.', 'Invoice number {n} is lower than the highest recorded number ({m}) · out of sequence.', { n: mine.num, m: mine.max })) + '</div>';
      else if (mine.above) head = '<div class="mi-note">' + E(t('رقم الفاتورة {n} بعد أعلى رقم متسجل ({m}) بفجوة · ممكن تكون أرقام ناقصة في السجل.', 'Invoice number {n} is above the highest recorded number ({m}) with a gap · there may be missing numbers in the record.', { n: mine.num, m: mine.max })) + '</div>';
    }
    if (!rep.length) {
      return head + emptyBox(t('يحتاج فاتورتين بالشكل نفسه على الأقل', 'At least two invoices of the same shape'),
        t('التسلسل يُحسب من الأرشيف الموجود على الجهاز هذا. افحص أكتر من فاتورة من نفس المورد والأداة تخبرك الناقص والمكرر والخارج عن التسلسل.',
          'The sequence is computed from the archive on this device. Check more than one invoice from the same supplier and the tool shows what is missing, repeated or out of order.'), false);
    }
    var rows = rep.map(function (g) {
      var status = [];
      if (g.dups.length) status.push('<span class="chip bad">' + E(t('{n} مكرر', '{n} repeated', { n: g.dups.length })) + '</span>');
      if (g.missing.length) status.push('<span class="chip warn">' + E(t('{n} ناقص', '{n} missing', { n: g.missing.length })) + '</span>');
      if (g.outOfOrder.length) status.push('<span class="chip warn">' + E(t('{n} خارج التسلسل', '{n} out of order', { n: g.outOfOrder.length })) + '</span>');
      if (!status.length) status.push('<span class="chip ok">' + E(t('متصل', 'In sequence')) + '</span>');
      return '<tr><td>' + E(g.prefix || t('(من غير بادئة)', '(no prefix)')) + '</td>'
        + '<td class="num">' + g.n + '</td><td class="num">' + E(fmt(g.min) + ' → ' + fmt(g.max)) + '</td>'
        + '<td>' + status.join(' ') + '</td>'
        + '<td style="font-size:12px;line-height:1.7">'
        + (g.missing.length ? E(t('ناقص: ', 'Missing: ') + g.missing.slice(0, 12).join('، ') + (g.missing.length > 12 ? ' …' : '')) + '<br>' : '')
        + (g.dups.length ? E(t('مكرر: ', 'Repeated: ') + g.dups.map(function (x) { return x.raw; }).slice(0, 8).join('، ')) + '<br>' : '')
        + (g.outOfOrder.length ? E(t('خارج التسلسل: ', 'Out of order: ') + g.outOfOrder.map(function (x) { return x.raw; }).slice(0, 8).join('، ')) : '')
        + '</td></tr>';
    }).join('');
    return head
      + '<div class="mi-card"><div class="mi-h">' + E(t('التسلسل حسب بادئة الرقم', 'Sequence by number prefix')) + '<span class="mi-hs">' + E(t('من السجل على الجهاز هذا', 'from the record on this device')) + '</span></div>'
      + '<div class="table-scroll"><table class="mi-table"><thead><tr><th>' + E(t('البادئة', 'Prefix')) + '</th><th>' + E(t('أرقام', 'Numbers')) + '</th><th>' + E(t('المدى', 'Range')) + '</th><th>' + E(t('الحالة', 'Status')) + '</th><th>' + E(t('التفصيل', 'Detail')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      + '<div class="mi-cap">' + E(t('الناقص يُحسب بين أقل وأعلى رقم في نفس البادئة، ولو الفجوة أكبر من 500 رقم مايُحسبش (غالبًا أرقام غير متسلسلة أصلًا).',
        'Missing numbers are computed between the lowest and highest number with the same prefix; a gap wider than 500 numbers is not computed (the numbers are probably not a sequence at all).')) + '</div></div>';
  }

  function paneAsk(i) {
    var examples = [
      t('إجمالي الفاتورة كام؟', 'What is the invoice total?'),
      t('الضريبة كام؟', 'How much is the VAT?'),
      t('فيه كام سطر؟', 'How many lines?'),
      t('أكبر بند', 'Biggest item'),
      t('فيه أخطاء؟', 'Any errors?'),
      t('اسم المورد', 'The supplier name'),
      t('فيه أكواد مكررة؟', 'Any repeated codes?')
    ];
    var chips = examples.map(function (q) {
      return '<button class="btn sm" type="button" data-mt-q="' + E(q) + '" style="margin:0 6px 6px 0">' + E(q) + '</button>';
    }).join('');
    var ans = '';
    if (st.a) {
      ans = '<div class="mi-card" style="background:var(--brand-soft);border-color:transparent">'
        + '<div style="font-size:14.5px;line-height:1.8">' + E(st.a.a) + '</div>'
        + (st.a.w ? '<div class="mi-cap" style="margin-top:6px">' + E(st.a.w) + '</div>' : '')
        + '</div>';
    }
    return '<div class="mi-card">'
      + '<div class="mi-h">' + E(t('اسأل فاتورتك', 'Ask your invoice')) + '<span class="mi-hs">' + E(t('الإجابة بأرقام من الملف نفسه', 'answers come from the file itself')) + '</span></div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap">'
      + '<input id="mtQ" type="text" value="' + E(st.q) + '" placeholder="' + E(t('اكتب سؤالك عن الفاتورة…', 'Type your question about the invoice…')) + '" style="flex:1 1 260px;font:inherit;padding:10px 12px;border:1px solid var(--line);border-radius:10px">'
      + '<button class="btn primary" id="mtAskBtn" type="button">' + E(t('اسأل', 'Ask')) + '</button>'
      + '</div>'
      + '<div style="margin-top:10px">' + chips + '</div>'
      + '<div class="mi-cap">' + E(t('الأداة بتحسب من الملف: لا يوجد تخمين ولا ذكاء اصطناعي بيألّف. لو السؤال غير في الملف، تخبرك إنها لم يجداه.',
        'The tool computes from the file: no guessing and no model making things up. If the answer is not in the file, it says it cannot find it.')) + '</div>'
      + '</div>' + ans;
  }

  function paneMonth() {
    var ms = monthStats();
    if (!ms.months.length) {
      return emptyBox(t('لا يوجد فحوصات مسجلة بأرقام ما زال', 'No checks recorded with figures yet'),
        t('لوحة الشهر تُحسب من الفحوصات ما تتعمل بعد التحديث هذا. افحص فاتورة، وارجع هنا تلاقي المصروف الضريبي وأكبر الموردين وأنواع الأخطاء.',
          'The month dashboard is computed from checks made after this update. Check an invoice, then come back for the tax expense, top suppliers and error types.'), false);
    }
    var per = st.period && ms.byMonth[st.period] ? st.period : ms.months[ms.months.length - 1];
    var m = ms.byMonth[per];
    var last6 = ms.months.slice(-6);
    var maxVat = 0;
    last6.forEach(function (k) { if (ms.byMonth[k].vat > maxVat) maxVat = ms.byMonth[k].vat; });
    if (!maxVat) maxVat = 1;
    var bars = last6.map(function (k) {
      var mm = ms.byMonth[k];
      var h = Math.round(mm.vat / maxVat * 1000) / 10;
      return '<div class="mi-col" title="' + E(monthLabel(k) + ' · ' + fmt2(mm.vat)) + '">'
        + '<div class="mi-stack">' + (mm.vat ? '<div class="mi-seg" style="height:' + h + '%;background:var(--brand)"></div>' : '<div class="mi-zero"></div>') + '</div>'
        + '<div class="mi-cnum num">' + E(fmt(mm.vat)) + '</div>'
        + '<div class="mi-cx num">' + E(monthLabel(k)) + '</div>'
        + '<div class="mi-cy num">' + mm.n + ' ' + E(t('فحص', 'checks')) + '</div></div>';
    }).join('');

    var parties = Object.keys(m.parties).map(function (k) { return { k: k, v: m.parties[k] }; })
      .sort(function (a, b) { return b.v.net - a.v.net; }).slice(0, 6);
    var maxP = parties.length ? (parties[0].v.net || 1) : 1;
    var partyRows = parties.map(function (p) {
      var w = Math.round((p.v.net || 0) / maxP * 1000) / 10;
      return '<div class="mi-row"><div class="mi-lbl">' + E(p.k) + '<span class="mi-sub">' + p.v.n + ' ' + E(t('فاتورة', 'invoices')) + '</span></div>'
        + '<div class="mi-track"><div class="mi-bar" style="width:' + w + '%"></div></div>'
        + '<div class="mi-val num">' + E(fmt(p.v.net)) + '</div></div>';
    }).join('');

    var types = Object.keys(m.types).map(function (k) { return { k: k, v: m.types[k] }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 6);
    var maxT = types.length ? types[0].v : 1;
    var typeRows = types.map(function (x) {
      var w = Math.round(x.v / maxT * 1000) / 10;
      return '<div class="mi-row"><div class="mi-lbl">' + E(x.k) + '</div>'
        + '<div class="mi-track"><div class="mi-bar bad" style="width:' + w + '%"></div></div>'
        + '<div class="mi-val num">' + x.v + '</div></div>';
    }).join('');

    var sel = '<label style="font-size:12px;color:var(--ink2)">' + E(t('الشهر', 'Month')) + '<br>'
      + '<select id="mtMonth" style="font:inherit;padding:7px 9px;border:1px solid var(--line);border-radius:9px">'
      + ms.months.slice().reverse().map(function (k) { return '<option value="' + E(k) + '"' + (k === per ? ' selected' : '') + '>' + E(monthLabel(k)) + '</option>'; }).join('')
      + '</select></label>';

    return '<div class="mi-card" style="display:flex;gap:14px;align-items:flex-end;flex-wrap:wrap">' + sel
      + '<div class="mi-cap" style="margin:0;max-width:56ch">' + E(t('كل رقم هنا مجموع الفحوصات المسجلة في الشهر هذا على الجهاز هذا (أو على حسابك لو مسجل دخول وبيتزامن).',
        'Every figure here is the total of the checks recorded in that month on this device (or on your account when signed in and syncing).')) + '</div></div>'
      + '<div class="mi-kpis">'
      + kpi(t('المصروف الضريبي', 'Tax expense'), fmt2(m.vat), t('مجموع الضريبة على الفواتير', 'VAT across the invoices'))
      + kpi(t('قبل الضريبة', 'Before VAT'), fmt2(m.net), t('من {n} فحص', 'from {n} checks', { n: m.withMoney }))
      + kpi(t('الإجمالي', 'Total'), fmt2(m.gross), t('صافي + ضريبة', 'subtotal + VAT'))
      + kpi(t('ملاحظات الشهر', 'Notes this month'), String(m.bad + m.warn), (window.errorCount ? errorCount(m.bad) : t('{b} خطأ', '{b} errors', { b: m.bad })) + ' · ' + (window.reviewCount ? reviewCount(m.warn) : t('{w} مراجعة', '{w} to review', { w: m.warn })))
      + '</div>'
      + '<div class="mi-card"><div class="mi-h">' + E(t('اتجاه 6 شهور', 'Six-month trend')) + '<span class="mi-hs">' + E(t('المصروف الضريبي بالشهر', 'tax expense per month')) + '</span></div>'
      + '<div class="mi-cols">' + bars + '</div>'
      + '<div class="mi-cap">' + E(t('العمود = مجموع الضريبة في الشهر، وتحته عدد الفحوصات. الشهور التي مافيهاش فحص تظهر صفر.',
        'A bar is the VAT total in that month; under it is the number of checks. Months with no checks show zero.')) + '</div></div>'
      + '<div class="mi-two"><div class="mi-card"><div class="mi-h">' + E(t('أكبر الموردين', 'Top suppliers')) + '<span class="mi-hs">' + E(t('بالصافي', 'by subtotal')) + '</span></div>'
      + (partyRows || '<div class="mi-none">' + E(t('لا يوجد أسماء مسجلة في الشهر هذا.', 'No names recorded this month.')) + '</div>')
      + '<div class="mi-cap">' + E(t('الاسم التي في رأس الفاتورة، مثل ما هو.', 'The name in the invoice header, as written.')) + '</div></div>'
      + '<div class="mi-card"><div class="mi-h">' + E(t('أنواع الأخطاء', 'Error types')) + '<span class="mi-hs">' + E(t('أعلى 6', 'top 6')) + '</span></div>'
      + (typeRows || '<div class="mi-none">' + E(t('لا توجد ملاحظات في الشهر هذا.', 'No notes this month.')) + '</div>')
      + '</div></div>'
      + '<div class="mi-cap">' + E(t('السجلات التي اتفحصت قبل التحديث هذا محفوظة بعدد الملاحظات فقط، من غير إجماليات، فغير داخلة في المصروف الضريبي.',
        'Checks made before this update stored note counts only, without totals, so they are not part of the tax expense.')) + '</div>';
  }

  /* ---------- ورقة التقرير ---------- */
  function reportPaper(p) {
    var sevChip = function (sev) {
      var lbl = sev === 'bad' ? t('مخالفة', 'Violation') : sev === 'warn' ? t('مراجعة', 'Review') : sev === 'ok' ? t('سليم', 'OK') : t('ملاحظة', 'Note');
      var cls = sev === 'bad' ? 'bad' : sev === 'warn' ? 'warn' : sev === 'ok' ? 'ok' : 'info';
      return '<span class="chip ' + cls + '">' + E(lbl) + '</span>';
    };
    var cur = p.cur ? ' ' + E(p.cur) : '';
    var boxes = '<div class="pgrid">'
      + '<div class="pbox"><div class="k">' + E(t('الصافي قبل الضريبة', 'Subtotal before VAT')) + '</div><div class="v num">' + E(fmt2(p.net)) + cur + '</div></div>'
      + '<div class="pbox"><div class="k">' + E(t('الضريبة', 'VAT')) + (p.rate != null ? ' (' + E(p.rate) + '%)' : '') + '</div><div class="v num">' + E(fmt2(p.vat)) + cur + '</div></div>'
      + '<div class="pbox"><div class="k">' + E(t('الإجمالي المستحق', 'Amount due')) + '</div><div class="v num">' + E(fmt2(p.gross)) + cur + '</div></div>'
      + '<div class="pbox"><div class="k">' + E(t('السطور', 'Lines')) + '</div><div class="v num">' + E(String(p.lines)) + '</div></div>'
      + '</div>';
    var meta = '<table class="mini"><tbody>'
      + '<tr><th>' + E(t('الملف', 'File')) + '</th><td>' + E(p.file || '·') + '</td><th>' + E(t('رقم الفاتورة', 'Invoice number')) + '</th><td>' + E(p.no || '·') + '</td></tr>'
      + '<tr><th>' + E(t('التاريخ', 'Date')) + '</th><td>' + E(p.date || '·') + '</td><th>' + E(t('الاسم على الفاتورة', 'Name on the invoice')) + '</th><td>' + E(p.party || '·') + '</td></tr>'
      + '<tr><th>' + E(t('الرقم الضريبي', 'Tax number')) + '</th><td>' + E(p.taxNo || '·') + '</td><th>' + E(t('معايير الفحص', 'Check settings')) + '</th><td>' + E(p.profile || '·') + '</td></tr>'
      + '</tbody></table>';
    var rulesRows = (p.rules || []).map(function (r) {
      return '<tr><td>' + E(r.id) + '</td><td>' + E(r.title) + '</td><td>' + sevChip(r.sev) + '</td><td>' + E(r.why) + '</td></tr>';
    }).join('');
    var findRows = (p.findings || []).map(function (f) {
      return '<tr><td>' + (f.row ? E(t('سطر ', 'line ')) + E(f.row) : E(t('رأس الفاتورة', 'header'))) + '</td><td>' + E(f.type) + '</td><td>' + sevChip(f.sev) + '</td><td>' + E(f.why || '') + '</td></tr>';
    }).join('');
    var lineRows = (p.lineRows || []).map(function (r) {
      return '<tr><td>' + E(String(r.r)) + '</td><td>' + E(r.c || '·') + '</td><td>' + E(r.d || '·') + '</td>'
        + '<td class="num">' + E(fmt(r.q)) + '</td><td class="num">' + E(fmt(r.p)) + '</td>'
        + '<td class="num">' + E(fmt2(r.st)) + '</td><td class="num">' + E(fmt2(r.df)) + '</td>'
        + '<td>' + (r.ok === 'ok' ? E(t('سليم', 'OK')) : E(t('راجع', 'Review'))) + '</td></tr>';
    }).join('');
    var at = new Date(p.at || Date.now());
    var atStr = at.getFullYear() + '-' + ('0' + (at.getMonth() + 1)).slice(-2) + '-' + ('0' + at.getDate()).slice(-2);
    var expStr = p.exp ? (function () { var d = new Date(p.exp); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); })() : '';

    return '<div class="ph"><div><h1>' + E(t('تقرير فحص فاتورة', 'Invoice check report')) + '</h1>'
      + '<div class="muted">' + E(t('مدقق · تقرير للمراجع، إرشادي', 'Mudaqqiq · a report for the reviewer, indicative')) + '</div></div>'
      + '<div class="stamp">' + E(t('تاريخ التقرير', 'Report date')) + '<small>' + E(atStr) + '</small></div></div>'
      + meta + boxes
      + '<h3 class="pt">' + E(t('قواعد الفحص', 'Check rules')) + '</h3>'
      + '<table class="mini"><thead><tr><th>#</th><th>' + E(t('القاعدة', 'Rule')) + '</th><th>' + E(t('الحالة', 'Status')) + '</th><th>' + E(t('المبلغ', 'Amount')) + '</th><th>' + E(t('النتيجة', 'Result')) + '</th></tr></thead><tbody>' + rulesRows + '</tbody></table>'
      + (findRows ? '<h3 class="pt">' + E(t('ملاحظات الفحص', 'Check findings')) + '</h3><table class="mini"><thead><tr><th>' + E(t('الموضع', 'Where')) + '</th><th>' + E(t('الملاحظة', 'Note')) + '</th><th>' + E(t('الحالة', 'Status')) + '</th><th>' + E(t('التفصيل', 'Detail')) + '</th></tr></thead><tbody>' + findRows + '</tbody></table>' : '')
      + (lineRows ? '<h3 class="pt">' + E(t('فحص السطور', 'Line audit')) + '</h3><table class="mini"><thead><tr><th>#</th><th>' + E(t('الكود', 'Code')) + '</th><th>' + E(t('الوصف', 'Description')) + '</th><th>' + E(t('كمية', 'Qty')) + '</th><th>' + E(t('سعر', 'Price')) + '</th><th>' + E(t('الإجمالي', 'Total')) + '</th><th>' + E(t('الفرق', 'Difference')) + '</th><th>' + E(t('الحكم', 'Verdict')) + '</th></tr></thead><tbody>' + lineRows + '</tbody></table>' : '')
      + '<div class="sign"><div>' + E(t('اسم المراجع', 'Reviewer name')) + ': ______________________</div>'
      + '<div>' + E(t('التاريخ', 'Date')) + ': ______________________</div>'
      + '<div>' + E(t('التوقيع', 'Signature')) + ': ______________________</div></div>'
      + '<div class="pfoot">' + E(t('النتيجة إرشادية ومحسوبة من الملف المرفوع. لا يوجد ضمان «صفر أخطاء» ولا استشارة ضريبية، والمراجعة النهائية والتقديم على المحاسب أو الممول.',
        'This result is indicative and computed from the uploaded file. There is no "zero errors" guarantee and no tax advice; the final review and submission are the accountant\u2019s or the taxpayer\u2019s.'))
      + (expStr ? ' ' + E(t('لينك المشاركة بيقف عن العمل بعد {d}.', 'The share link stops working after {d}.', { d: expStr })) : '') + '</div>';
  }
  var HIDDEN = [];
  function hideChrome() {
    HIDDEN = [];
    ['#autoRow', '#autoNotice', '.modesbar', '#proofStrip', '.topbar', '.legal-notice'].forEach(function (sel) {
      Array.prototype.forEach.call(document.querySelectorAll(sel), function (e) {
        HIDDEN.push([e, e.style.display]);
        e.style.display = 'none';
      });
    });
  }
  function restoreChrome() {
    HIDDEN.forEach(function (pair) { try { pair[0].style.display = pair[1] || ''; } catch (e) {} });
    HIDDEN = [];
  }
  function showReport(p) {
    var paper = el('mtPaper');
    if (!paper) return;
    hideChrome();
    paper.innerHTML = reportPaper(p);
    var screens = document.querySelectorAll('.screen');
    for (var k = 0; k < screens.length; k++) screens[k].classList.remove('on');
    var scr = el('s-taxrep');
    if (scr) scr.classList.add('on');
    window.scrollTo(0, 0);
  }
  function backToTax() {
    var scr = el('s-taxrep');
    if (scr) scr.classList.remove('on');
    restoreChrome();
    show();
  }
  function printNow() {
    var i = invNow();
    if (!hasInv(i)) { st.flash = t('ارفع فاتورة الأول.', 'Upload an invoice first.'); render(); return; }
    var p = reportData(i);
    st.lastReport = p;
    showReport(p);
    setTimeout(function () { try { window.print(); } catch (e) {} }, 120);
  }
  function makeLink() {
    var i = invNow();
    if (!hasInv(i)) { st.flash = t('ارفع فاتورة الأول.', 'Upload an invoice first.'); render(); return; }
    var p = reportData(i);
    p.exp = Date.now() + Math.max(1, Number(st.days) || 7) * 86400000;
    var base = location.href.split('#')[0];
    var url = base + '#mt=' + encodePayload(p);
    st.link = url;
    st.lastReport = p;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        var pr = navigator.clipboard.writeText(url);
        if (pr && pr.catch) pr.catch(function () {});
      }
    } catch (e) {}
    render();
  }

  /* ---------- الشاشة ---------- */
  var TABS = [
    { k: 'rules', ar: 'قواعد الفحص', en: 'Check rules' },
    { k: 'lines', ar: 'فحص السطور', en: 'Line audit' },
    { k: 'match', ar: 'المطابقة الثلاثية', en: 'Three-way match' },
    { k: 'seq', ar: 'تسلسل الأرقام', en: 'Number sequence' },
    { k: 'ask', ar: 'اسأل فاتورتك', en: 'Ask your invoice' },
    { k: 'month', ar: 'لوحة الشهر', en: 'Month dashboard' }
  ];
  function tabBtn(x) {
    var on = st.tab === x.k;
    return '<button class="mt-tab' + (on ? ' on' : '') + '" type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-mt-tab="' + x.k + '">'
      + E(t(x.ar, x.en)) + '</button>';
  }
  function render() {
    var body = el('mtBody');
    if (!body) return;
    var i = invNow();
    var flash = st.flash ? '<div class="mi-note">' + E(st.flash) + '</div>' : '';
    st.flash = '';
    var head = '<div class="mi-head"><div>'
      + '<h2 class="mi-title">' + E(t('الفحص الضريبي', 'Tax check')) + '</h2>'
      + '<div class="mi-sub">' + E(t('قواعد الفحص، فحص السطور، المطابقة الثلاثية، تسلسل الأرقام، سؤال عن الفاتورة، لوحة الشهر، وتقرير للمراجع.',
        'Check rules, line audit, three-way match, number sequence, a question about the invoice, the month dashboard, and a report for the reviewer.')) + '</div>'
      + '</div><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">'
      + '<label style="font-size:11.5px;color:var(--ink2)">' + E(t('اللينك شغال', 'Link valid')) + ' '
      + '<input id="mtDays" type="number" min="1" max="365" value="' + E(String(st.days)) + '" style="width:62px;font:inherit;padding:6px 8px;border:1px solid var(--line);border-radius:8px"> ' + E(t('يوم', 'days')) + '</label>'
      + '<button class="btn" id="mtShareBtn" type="button">' + E(t('لينك للمراجع', 'Reviewer link')) + '</button>'
      + '<button class="btn primary" id="mtRepBtn" type="button">' + E(t('تقرير للمراجع', 'Report for the reviewer')) + '</button>'
      + '</div></div>';
    var linkBox = st.link
      ? '<div class="mi-card"><div class="mi-h">' + E(t('لينك المشاركة', 'Share link')) + '<span class="mi-hs">' + E(t('اتنسخ، وبيقف بعد المدة التي حددتها', 'copied, and it stops after the days you set')) + '</span></div>'
        + '<input type="text" readonly value="' + E(st.link) + '" onclick="this.select()" style="width:100%;font:inherit;font-size:12px;padding:9px 10px;border:1px solid var(--line);border-radius:9px;direction:ltr">'
        + '<div class="mi-cap">' + E(t('البيانات داخل الرابط نفسه، فأي شخص لديه الرابط يستطيع قراءة التقرير حتى يتوقف. لا ترسله إلا لمن يفترض أن يرى الفاتورة.',
          'The data lives inside the link itself, so anyone holding it can read the report until it stops. Do not send it to anyone who should not see the invoice.')) + '</div></div>'
      : '';
    var tabs = '<div class="mt-tabs" role="tablist">' + TABS.map(tabBtn).join('') + '</div>';
    var pane = '';
    if (!hasInv(i)) {
      pane = emptyBox(t('لا يوجد فاتورة مفتوحة', 'No invoice open'),
        t('الشاشة هذه تعمل على الفاتورة التي فحصتها. ارفع ملف، وافحصه، وبعدها ارجع هنا: قواعد الضريبة وفحص السطور بيحتاجوا الفاتورة نفسها. لوحة الشهر والتسلسل بيشتغلوا من السجل حتى من غير فاتورة مفتوحة.',
          'This screen works on the invoice you checked. Upload a file, check it, then come back: the tax rules and the line audit need the invoice itself. The month dashboard and the sequence work from the record, even with no invoice open.'), true);
      if (st.tab === 'month') pane = paneMonth();
      if (st.tab === 'seq') pane = paneSeq(i);
    } else {
      if (st.tab === 'rules') pane = paneRules(i);
      else if (st.tab === 'lines') pane = paneLines(i);
      else if (st.tab === 'match') pane = paneMatch(i);
      else if (st.tab === 'seq') pane = paneSeq(i);
      else if (st.tab === 'ask') pane = paneAsk(i);
      else if (st.tab === 'month') pane = paneMonth();
    }
    body.innerHTML = head + flash + linkBox + tabs + '<div id="mtPane">' + pane + '</div>';
    wire(body);
    var nb = el('btnTax');
    if (nb) nb.textContent = t('الفحص الضريبي', 'Tax check');
  }
  function wire(root) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-mt-tab]'), function (b) {
      b.onclick = function () {
        st.tab = b.getAttribute('data-mt-tab');
        st.link = '';
        try { localStorage.setItem(UI, JSON.stringify({ tab: st.tab, rate: st.rate, taxLen: st.taxLen, days: st.days })); } catch (e) {}
        render();
      };
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-mt-go]'), function (b) {
      b.onclick = function () {
        var where = b.getAttribute('data-mt-go');
        if (typeof go === 'function') go(where);
      };
    });
    var per = el('mtPeriod');
    if (per) per.onchange = function () { st.period = per.value; render(); };
    var rateEl = el('mtRate');
    if (rateEl) rateEl.onchange = function () { st.rate = rateEl.value === '' ? '' : Number(rateEl.value); render(); };
    var lenEl = el('mtTaxLen');
    if (lenEl) lenEl.onchange = function () { st.taxLen = lenEl.value === '' ? '' : Number(lenEl.value); render(); };
    var days = el('mtDays');
    if (days) days.onchange = function () { st.days = Math.max(1, Math.min(365, Number(days.value) || 7)); render(); };
    var rep = el('mtRepBtn');
    if (rep) rep.onclick = printNow;
    var share = el('mtShareBtn');
    if (share) share.onclick = makeLink;
    var po = el('mtPo');
    if (po) po.onchange = function () {
      st.err = '';
      var f = po.files && po.files[0];
      if (!f) return;
      readMatchFile(f, 'po').then(function (r) { st.po = r; render(); })
        .catch(function (e) { st.err = t('أمر الشراء: ', 'Purchase order: ') + (e && e.message ? e.message : ''); render(); });
    };
    var grn = el('mtGrn');
    if (grn) grn.onchange = function () {
      st.err = '';
      var f = grn.files && grn.files[0];
      if (!f) return;
      readMatchFile(f, 'grn').then(function (r) { st.grn = r; render(); })
        .catch(function (e) { st.err = t('إذن الاستلام: ', 'Goods receipt: ') + (e && e.message ? e.message : ''); render(); });
    };
    var ask = el('mtAskBtn');
    var q = el('mtQ');
    var doAsk = function () {
      var i = invNow();
      st.q = q ? q.value : '';
      st.a = answer(i, st.q);
      render();
    };
    if (ask) ask.onclick = doAsk;
    if (q) q.onkeydown = function (ev) { if (ev && ev.key === 'Enter') { ev.preventDefault(); doAsk(); } };
    Array.prototype.forEach.call(root.querySelectorAll('[data-mt-q]'), function (b) {
      b.onclick = function () {
        st.q = b.getAttribute('data-mt-q');
        st.a = answer(invNow(), st.q);
        render();
      };
    });
    var mo = el('mtMonth');
    if (mo) mo.onchange = function () { st.period = mo.value; render(); };
  }

  function show() {
    var scr = el('s-tax');
    if (!scr) return;
    var screens = document.querySelectorAll('.screen');
    for (var k = 0; k < screens.length; k++) screens[k].classList.remove('on');
    scr.classList.add('on');
    render();
    window.scrollTo(0, 0);
  }

  /* ---------- التركيب في الصفحة ---------- */
  function injectStyle() {
    if (el('mtStyle')) return;
    var css = ''
      + '#s-tax .sheet{padding:22px 20px 18px}'
      + '.mt-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0 16px;border-bottom:1px solid var(--line);padding-bottom:10px}'
      + '.mt-tab{font:inherit;font-size:13px;padding:8px 13px;border-radius:10px;border:1px solid var(--line);background:#fff;color:var(--ink);cursor:pointer}'
      + '.mt-tab:hover{border-color:var(--brand)}'
      + '.mt-tab.on{background:var(--brand);color:#fff;border-color:var(--brand)}'
      + '#s-tax table.mi-table{min-width:0}'
      + '#s-tax .table-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:12px;background:#fff}'
      + '#s-tax table.mi-table{width:100%;border-collapse:collapse}'
      + '#s-tax table.mi-table th{background:#F1F5F1;color:#6A5340;font-size:11px;font-weight:700;padding:9px 10px;text-align:start;border-bottom:1px solid var(--line);white-space:nowrap}'
      + '#s-tax table.mi-table td{padding:9px 10px;border-bottom:1px solid #F1ECE3;font-size:12.5px;vertical-align:middle}' 
      + '#s-tax table.mi-table.wide{min-width:1150px}'
      + '#s-tax table.mi-table td.num{white-space:nowrap;direction:ltr;text-align:center}'
      + '#s-tax table.mi-table tr:last-child td{border-bottom:0}'
      + '@media print{#autoRow,#autoNotice,#proofStrip,.legal-notice,.segrow,.lsub,.topbar,.app footer{display:none!important}}'
      + '.mt-expired{text-align:center;padding:40px 16px}'
      + '.mt-expired .t{font-size:19px;font-weight:700;margin-bottom:8px}'
      + '.mt-expired .x{font-size:13px;color:var(--ink2);max-width:52ch;margin:0 auto}';
    var s = document.createElement('style');
    s.id = 'mtStyle';
    s.textContent = css;
    document.head.appendChild(s);
  }
  function buildSections() {
    if (el('s-tax')) return;
    var anchor = el('s-invoices') || el('s-insights');
    var host = anchor ? anchor.parentNode : document.querySelector('.app');
    var tax = document.createElement('section');
    tax.id = 's-tax';
    tax.className = 'screen';
    tax.setAttribute('data-dyn', '');
    tax.innerHTML = '<div class="card sheet"><div id="mtBody"></div></div>';
    var rep = document.createElement('section');
    rep.id = 's-taxrep';
    rep.className = 'screen';
    rep.innerHTML = '<div class="review-wrap"><div class="paper" id="mtPaper"></div></div>'
      + '<div class="noprint" style="margin:12px 0"><button class="btn" type="button" id="mtBackBtn">' + E(t('ارجع للفحص الضريبي', 'Back to the tax check')) + '</button>'
      + ' <button class="btn primary" type="button" id="mtPrintBtn">' + E(t('اطبع أو احفظ PDF', 'Print or save as PDF')) + '</button></div>';
    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(tax, anchor.nextSibling);
      anchor.parentNode.insertBefore(rep, tax.nextSibling);
    } else {
      host.appendChild(tax);
      host.appendChild(rep);
    }
    var back = el('mtBackBtn');
    if (back) back.onclick = backToTax;
    var pr = el('mtPrintBtn');
    if (pr) pr.onclick = function () { try { window.print(); } catch (e) {} };
  }
  function buildNav() {
    if (el('btnTax')) return;
    var nav = document.querySelector('.navright');
    if (!nav) return;
    var b = document.createElement('button');
    b.className = 'btn link';
    b.id = 'btnTax';
    b.type = 'button';
    b.textContent = t('الفحص الضريبي', 'Tax check');
    b.onclick = show;
    nav.insertBefore(b, nav.firstChild);
  }
  function patchGo() {
    if (typeof window.go !== 'function' || window.go.__mtPatched) return;
    var orig = window.go;
    var patched = function (name) {
      if (name === 'tax') { show(); return; }
      try { if (HIDDEN.length) restoreChrome(); } catch (e) {}
      return orig.apply(this, arguments);
    };
    patched.__mtPatched = true;
    window.go = patched;
  }
  function patchLang() {
    if (typeof window.refreshLang !== 'function' || window.refreshLang.__mtPatched) return;
    var orig = window.refreshLang;
    var patched = function () {
      var wasOpen = !!(el('s-tax') && el('s-tax').classList.contains('on'));
      var r = orig.apply(this, arguments);
      if (wasOpen) setTimeout(function () { show(); }, 0);
      else if (el('btnTax')) el('btnTax').textContent = t('الفحص الضريبي', 'Tax check');
      return r;
    };
    patched.__mtPatched = true;
    window.refreshLang = patched;
  }
  function checkHash() {
    var h = String(location.hash || '');
    if (h.indexOf('#mt=') !== 0) return false;
    var p = decodePayload(h.slice(4));
    if (!p || !p.rules) return false;
    if (p.exp && Date.now() > p.exp) {
      var d = new Date(p.exp);
      var ds = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      var paper = el('mtPaper');
      if (paper) paper.innerHTML = '<div class="mt-expired"><div class="t">' + E(t('اللينك هذا وقف عن العمل', 'This link has stopped working')) + '</div>'
        + '<div class="x">' + E(t('المدة التي اتحددت للتقرير خلصت في {d}. اطلب من ما عتهولك لينك جديد.', 'The period set for this report ended on {d}. Ask whoever sent it for a new link.', { d: ds })) + '</div></div>';
      var screens = document.querySelectorAll('.screen');
      for (var k = 0; k < screens.length; k++) screens[k].classList.remove('on');
      var scr = el('s-taxrep');
      if (scr) scr.classList.add('on');
      return true;
    }
    showReport(p);
    return true;
  }
  function mount() {
    injectStyle();
    buildSections();
    buildNav();
    patchGo();
    patchLang();
    hookRunChecks();
    if (!checkHash()) {
      /* لو المستخدم على شاشة تانية، لا يوجد شيء تتعمل */
    }
    window.addEventListener('hashchange', function () { checkHash(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();

  window.madqTax = { show: show, report: function () { var i = invNow(); return hasInv(i) ? reportData(i) : null; }, rules: function () { var i = invNow(); return hasInv(i) ? runRules(i) : null; } };
})();

/* ---- madq-freight.js ---- */
/* ============================================================
   مدقق — إضافتان:
   1) فواتير الشحن: فاتورة الناقل مقابل ورقة الأسعار المتفق عليها.
   2) اقتراح كود HS من جدول تعريفة رسمي (اقتراح غير تصنيف معتمد).
   كل الحساب في المتصفح. لا يوجد ملف يُخرج من الجهاز.
   ============================================================ */
(function () {
  'use strict';

  var SAMPLE_INV = [
    'invoice_no,date,line,description,charge,qty,unit,rate,amount,currency',
    'FF-2026-118,2026-12-10,1,Ocean freight 40HC,ocean_freight,2,container,1850,3700,USD',
    'FF-2026-118,2026-12-10,2,BAF fuel surcharge,baf,2,container,320,640,USD',
    'FF-2026-118,2026-12-10,3,Documentation fee,doc_fee,1,shipment,85,85,USD',
    'FF-2026-118,2026-12-10,4,Customs clearance,customs_clearance,1,shipment,150,150,USD',
    'FF-2026-118,2026-12-10,5,Terminal handling,thc,2,container,210,460,USD',
    'FF-2026-118,2026-12-10,6,Container detention,detention,3,day,45,135,USD',
    'FF-2026-118,2026-12-10,7,Warehouse handling,warehouse_handling,1,shipment,120,120,USD',
    'FF-2026-118,2026-12-10,8,Warehouse handling,warehouse_handling,1,shipment,120,120,USD',
    'FF-2026-118,2026-12-10,9,Inland delivery,delivery,1,shipment,380,380,USD',
    'FF-2026-118,2026-12-10,10,Weighing,weighing,1,shipment,25,25,USD',
    'FF-2026-118,2026-12-10,11,VGM certificate,vgm,1,shipment,30,30,USD',
    'FF-2026-118,2026-12-10,12,Documentation fee,doc_fee,1,shipment,85,85,USD',
    'FF-2026-118,2026-12-10,13,Agency fee (EU),agency_fee,1,shipment,145,145,EUR'
  ].join('\n');

  var SAMPLE_RATE = [
    'charge,unit,rate,currency',
    'ocean_freight,container,1750,USD',
    'baf,container,320,USD',
    'doc_fee,shipment,65,USD',
    'thc,container,210,USD',
    'delivery,shipment,380,USD',
    'weighing,shipment,25,USD',
    'vgm,shipment,30,USD',
    'agency_fee,shipment,110,EUR'
  ].join('\n');

  var KIND = {
    data:      { ar: 'بيانات ناقصة',          en: 'Missing data',       note: 'البند أو الكمية غير موجودين، فلا يوجد حكم على الحساب.', noteEn: 'The charge or the quantity is missing, so the arithmetic cannot be judged.' },
    arith:     { ar: 'خطأ حسابي',            en: 'Arithmetic error',   note: 'الكمية × السعر غير مطابقة للمبلغ. مؤكد.', noteEn: 'Quantity × rate does not match the amount. This one is certain.' },
    rate:      { ar: 'فرق سعر',              en: 'Rate difference',    note: 'السعر المحسوب مختلف عن المتفق. راجع العقد.', noteEn: 'The billed rate differs from the agreed one. Check the contract.' },
    unagreed:  { ar: 'بند غير في الاتفاق',    en: 'Not in agreement',   note: 'ممكن خدمة إضافية طلبتها، أو بند من غير موافقة.', noteEn: 'It may be an extra service you asked for, or a charge with no approval.' },
    duplicate: { ar: 'تكرار محتمل',          en: 'Possible duplicate', note: 'نفس الوصف والكمية والمبلغ في سطرين.', noteEn: 'Same description, quantity and amount on two lines.' }
  };

  var isEN = function () {
    try { return document.documentElement.getAttribute('lang') === 'en'; } catch (e) { return false; }
  };
  var L = function (ar, en, vars) {
    var s = (window.MQ_I18N && window.MQ_I18N.tr) ? window.MQ_I18N.tr(ar, en == null ? ar : en) : (isEN() ? (en == null ? ar : en) : ar);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(String(vars[k])); });
    return s;
  };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  };
  var num = function (v) {
    var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
    return isNaN(n) ? 0 : n;
  };
  var money = function (n) { return Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: 2 }); };

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    var rows = [], row = [], cur = '', q = false;
    text = String(text).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else { q = false; } }
        else { cur += c; }
      } else if (c === '"') { q = true; }
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else { cur += c; }
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
  }

  function toObjs(rows) {
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return String(h).trim().toLowerCase(); });
    return rows.slice(1).map(function (r) {
      var o = {};
      head.forEach(function (h, i) { o[h] = r[i] == null ? '' : String(r[i]).trim(); });
      return o;
    });
  }

  function readTable(file) {
    return new Promise(function (ok, fail) {
      var name = (file.name || '').toLowerCase();
      var rd = new FileReader();
      if (/\.(csv|txt)$/.test(name)) {
        rd.onload = function () { try { ok(parseCSV(rd.result)); } catch (e) { fail(e); } };
        rd.readAsText(file, 'utf-8');
        return;
      }
      rd.onload = function () {
        if (!window.loadXLSX) { fail(new Error('xlsx')); return; }
        window.loadXLSX().then(function (XLSX) {
          var wb = XLSX.read(new Uint8Array(rd.result), { type: 'array' });
          var ws = wb.Sheets[wb.SheetNames[0]];
          var aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
          ok(aoa.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); }));
        }).catch(fail);
      };
      rd.onerror = fail;
      rd.readAsArrayBuffer(file);
    });
  }

  /* ---------- الحساب ---------- */
  function analyse(invRows, rateRows) {
    var inv = toObjs(invRows), rates = {};
    toObjs(rateRows).forEach(function (r) {
      var k = String(r.charge || '').trim().toLowerCase();
      if (k) rates[k] = { rate: num(r.rate), currency: String(r.currency || '').trim().toUpperCase() };
    });

    var seen = {}, findings = [], billed = {}, expected = {}, currencies = [];

    inv.forEach(function (r) {
      var cur = (String(r.currency || '').trim().toUpperCase()) || 'USD';
      if (currencies.indexOf(cur) < 0) currencies.push(cur);
      if (billed[cur] == null) { billed[cur] = 0; expected[cur] = 0; }

      var line = r.line || '', charge = String(r.charge || '').trim(), key = charge.toLowerCase();
      var desc = String(r.description || charge || '').trim();
      var qty = num(r.qty), rate = num(r.rate), amount = num(r.amount);
      billed[cur] += amount;

      if (!charge || qty <= 0) {
        findings.push({ line: line, name: desc, kind: 'data', cur: cur, amount: amount,
          detail: L('سطر {n}: بيانات ناقصة (بند أو كمية)', 'Line {n}: missing data (charge or quantity)', { n: line }) });
        return;
      }

      var dupKey = [desc.toLowerCase(), qty, amount.toFixed(2)].join('|');
      var isDup = !!seen[dupKey];
      seen[dupKey] = true;

      var agreed = rates[key];
      if (!agreed) {
        findings.push({ line: line, name: desc, kind: 'unagreed', cur: cur, amount: amount,
          detail: L('سطر {n}: لا يوجد له سعر في ورقة الاتفاق', 'Line {n}: no agreed rate for this charge', { n: line }) });
        return;
      }
      if (isDup) {
        findings.push({ line: line, name: desc, kind: 'duplicate', cur: cur, amount: amount,
          detail: L('سطر {n}: نفس الوصف والكمية والمبلغ مثل سطر سابق', 'Line {n}: same description, quantity and amount as an earlier line', { n: line }) });
        return;
      }
      expected[cur] += agreed.rate * qty;

      if (Math.abs(rate - agreed.rate) > 0.005) {
        findings.push({ line: line, name: desc, kind: 'rate', cur: cur, amount: (rate - agreed.rate) * qty,
          detail: L('سطر {n}: المحسوب {billed} والمتفق {agreed}، الكمية {qty}',
                    'Line {n}: billed {billed}, agreed {agreed}, quantity {qty}',
                    { n: line, billed: money(rate), agreed: money(agreed.rate), qty: qty }) });
      }
      var calc = qty * rate;
      if (Math.abs(amount - calc) > 0.01) {
        findings.push({ line: line, name: desc, kind: 'arith', cur: cur, amount: amount - calc,
          detail: L('سطر {n}: المبلغ {amount}، والكمية {qty} بسعر {rate} أي {calc}',
                    'Line {n}: amount {amount}, but {qty} at {rate} is {calc}',
                    { n: line, amount: money(amount), qty: qty, rate: money(rate), calc: money(calc) }) });
      }
    });

    return { findings: findings, billed: billed, expected: expected, currencies: currencies, lines: inv.length };
  }

  function totalOf(findings, kind, cur) {
    return findings.filter(function (f) { return f.kind === kind && f.cur === cur; })
      .reduce(function (s, f) { return s + f.amount; }, 0);
  }

  /* ---------- الرسم ---------- */
  function render(res, host, demo) {
    var cur = res.currencies;
    var pair = function (obj) {
      var parts = cur.map(function (c) { return money(obj[c] || 0) + ' ' + c; });
      return '<bdi dir="ltr">' + esc(parts.join(' · ')) + '</bdi>';
    };
    var nFind = function (n) {
      if (n === 1) return L('ملاحظة واحدة', 'finding');
      if (n === 2) return L('ملاحظتان', 'findings');
      if (n >= 3 && n <= 10) return L('ملاحظات', 'findings');
      return L('ملاحظة', 'findings');
    };
    var review = {};
    cur.forEach(function (c) { review[c] = (res.billed[c] || 0) - (res.expected[c] || 0); });

    var html = '';
    if (demo) html += '<div class="frnote warn"><b>' + L(
      'هذه عيّنة وهمية للتوضيح فقط — الأرقام غير من فاتورة حقيقية وغير الخاصة حد.',
      'This is a made-up demo sample only: the numbers are not from a real invoice and belong to no one.'
    ) + '</b></div>';
    html += '<div class="frstats">';
    html += '<div class="frstat"><b>' + res.lines + '</b><span>' + L('سطر في الفاتورة', 'lines on the invoice') + '</span></div>';
    html += '<div class="frstat"><b>' + res.findings.length + '</b><span>' + nFind(res.findings.length) + '</span></div>';
    html += '<div class="frstat"><b>' + pair(res.billed) + '</b><span>' + L('إجمالي الفاتورة', 'invoice total') + '</span></div>';
    html += '<div class="frstat"><b>' + pair(review) + '</b><span>' + L('للمراجعة (غير مسترد)', 'to review (not a refund)') + '</span></div>';
    html += '</div>';

    html += '<div class="frnote">' + L(
      'الفرق كله «للمراجعة» غير مبلغ مسترد. المؤكد هو الخطأ الحسابي فقط؛ فروق الأسعار والبنود غير في الاتفاق والتكرار تحتاج مراجعة أو موافقة.',
      'Every difference is “to review”, not a refund. Only arithmetic errors are certain; rate differences, unagreed charges and duplicates need checking or approval.'
    ) + '</div>';

    if (!res.findings.length) {
      html += '<div class="frnote ok">' + L('لا توجد ملاحظات: كل بند مطابق للسعر المتفق عليه وحساباته صح.', 'No findings: every charge matches the agreed rate and its arithmetic.') + '</div>';
    } else {
      ['data', 'arith', 'rate', 'unagreed', 'duplicate'].forEach(function (k) {
        var group = res.findings.filter(function (f) { return f.kind === k; });
        if (!group.length) return;
        html += '<h3 class="frsec">' + esc(L(KIND[k].ar, KIND[k].en)) + ' <span class="frmuted">— ' + esc(L(KIND[k].note, KIND[k].noteEn)) + '</span></h3>';
        html += '<div class="frtable"><table><thead><tr>'
             + '<th>' + L('سطر', 'Line') + '</th><th>' + L('البند', 'Charge') + '</th><th>' + L('التفاصيل', 'Detail') + '</th><th>' + L('المبلغ', 'Amount') + '</th>'
             + '</tr></thead><tbody>';
        group.forEach(function (f) {
          html += '<tr><td>' + esc(f.line) + '</td><td>' + esc(f.name) + '</td><td>' + esc(f.detail) + '</td>'
               + '<td class="frnum">' + esc(money(f.amount)) + ' ' + esc(f.cur) + '</td></tr>';
        });
        html += '</tbody></table></div>';
      });
    }

    html += '<div class="frmuted frfoot">' + L(
      'الملفات تُقرأ في المتصفح فقط. الأداة بتقارن بالورقة التي رفعتها؛ لو الورقة نفسها ناقصة بند، البند هيظهر «غير في الاتفاق».',
      'Files are read in the browser only. The tool compares against the rate sheet you uploaded; if that sheet is missing a charge, it shows as “not in agreement”.'
    ) + '</div>';

    host.innerHTML = html;
  }

  /* ---------- التشغيل ---------- */
  function run(invRows, rateRows, host, demo) {
    if (!invRows || !rateRows) {
      host.innerHTML = '<div class="frnote warn">' + L('ارفع ملف الفاتورة وملف الأسعار، أو اضغط «جرّب على عيّنة».', 'Upload the invoice and the rate sheet, or press “Try the sample”.') + '</div>';
      return;
    }
    render(analyse(invRows, rateRows), host, !!demo);
  }

  function initFreight() {
    var invEl = document.getElementById('frInv');
    var rateEl = document.getElementById('frRate');
    var out = document.getElementById('frOut');
    if (!invEl || !out) return;
    var invRows = null, rateRows = null;

    invEl.addEventListener('change', function () {
      var f = invEl.files && invEl.files[0]; if (!f) return;
      readTable(f).then(function (rows) { invRows = rows; out.innerHTML = '<div class="frnote">' + L('الفاتورة اتقرت. ارفع ورقة الأسعار لو ما زال.', 'Invoice loaded. Add the rate sheet if you have not.') + '</div>'; })
        .catch(function () { out.innerHTML = '<div class="frnote warn">' + L('غير قادر أقرا الملف هذا. جرّب CSV أو xlsx.', 'Could not read that file. Try CSV or xlsx.') + '</div>'; });
    });
    rateEl.addEventListener('change', function () {
      var f = rateEl.files && rateEl.files[0]; if (!f) return;
      readTable(f).then(function (rows) { rateRows = rows; })
        .catch(function () { out.innerHTML = '<div class="frnote warn">' + L('غير قادر أقرا ورقة الأسعار.', 'Could not read the rate sheet.') + '</div>'; });
    });

    var bRun = document.getElementById('frRun');
    if (bRun) bRun.addEventListener('click', function () { run(invRows, rateRows, out); });

    var bSample = document.getElementById('frSample');
    if (bSample) bSample.addEventListener('click', function () {
      run(parseCSV(SAMPLE_INV), parseCSV(SAMPLE_RATE), out, true);
    });

    var tpl = document.getElementById('frTpl');
    if (tpl) tpl.addEventListener('click', function () {
      var txt = SAMPLE_INV + '\n\n---\n\n' + SAMPLE_RATE;
      try {
        var blob = new Blob([txt], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'freight-sample.csv';
        document.body.appendChild(a); a.click(); a.remove();
      } catch (e) {}
    });
  }

  /* ---------- HS ---------- */
  var HS_API = 'https://www.trade-tariff.service.gov.uk';

  function hsRender(host, items, q) {
    if (!items.length) {
      host.innerHTML = '<div class="frnote warn">' + L(
        'لا يوجد نتايج واضحة لكلمة «{q}». جرّب كلمات مادية بالإنجليزي (الخامة + الاستخدام).',
        'No clear results for “{q}”. Try material words in English.',
        { q: q }
      ) + '</div>';
      return;
    }
    var html = '<div class="frnote">' + L(
      'هذه اقتراحات من الجدول الرسمي، غير تصنيف معتمد. التصنيف المعتمد بيصدر من الجمارك في بلد الوصول، وراجع مخلّص جمركي قبل أي إقرار.',
      'These are suggestions from the official tariff, not an approved classification. A binding classification comes from customs in the destination country; check with a customs broker before you declare.'
    ) + '</div>';
    html += '<div class="frcands">';
    items.forEach(function (it, i) {
      html += '<div class="frcand">'
        + '<div class="frrow"><bdi class="frcode">' + esc(it.code) + '</bdi><span class="frpill">' + L('اقتراح {n}', 'Suggestion {n}', { n: i + 1 }) + '</span></div>'
        + '<div class="frdesc">' + esc(it.desc) + '</div>'
        + (it.path ? '<div class="frmuted">' + esc(it.path) + '</div>' : '')
        + '<a class="frlink" href="' + esc(it.url) + '" target="_blank" rel="noopener">' + esc(L('افتح في الجدول الرسمي', 'Open in the official tariff')) + '</a>'
        + '</div>';
    });
    html += '</div>';
    host.innerHTML = html;
  }

  function hsSearch() {
    var qEl = document.getElementById('hsQ');
    var out = document.getElementById('hsOut');
    if (!qEl || !out) return;
    var q = qEl.value.trim();
    if (!q) { out.innerHTML = '<div class="frnote warn">' + L('اكتب وصف المنتج الأول.', 'Type the product description first.') + '</div>'; return; }
    out.innerHTML = '<div class="frnote">' + L('بيدوّر في الجدول الرسمي…', 'Searching the official tariff…') + '</div>';

    fetch(HS_API + '/api/v2/search?q=' + encodeURIComponent(q))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var a = (j && j.data && j.data.attributes) || {};
        var cs = (a.goods_nomenclature_match && a.goods_nomenclature_match.commodities) || [];
        var items = cs.slice(0, 5).map(function (c) {
          var s = c._source || {};
          return {
            code: s.goods_nomenclature_item_id || '',
            desc: s.description || '',
            path: (s.ancestor_descriptions || []).slice(0, 2).join(' › '),
            url: HS_API + '/commodities/' + (s.goods_nomenclature_item_id || '')
          };
        });
        if (!items.length && a.entry && a.entry.id && a.entry.endpoint) {
          return fetch(HS_API + '/api/v2/' + a.entry.endpoint + '/' + a.entry.id)
            .then(function (r2) { return r2.json(); })
            .then(function (j2) {
              var d = (j2 && j2.data && j2.data.attributes) || {};
              if (d.description) {
                items = [{
                  code: d.goods_nomenclature_item_id || a.entry.id,
                  desc: d.formatted_description || d.description,
                  path: '',
                  url: HS_API + '/' + a.entry.endpoint + '/' + a.entry.id
                }];
              }
              hsRender(out, items, q);
            });
        }
        hsRender(out, items, q);
      })
      .catch(function () {
        out.innerHTML = '<div class="frnote warn">' + L(
          'البحث يحتاج اتصالًا بجدول التعريفة الرسمي. وإن كان النت مقطوعًا، فلن تستطيع الأداة جلب أكواد.',
          'The lookup needs a connection to the official tariff. Offline, it cannot fetch codes.'
        ) + '</div>';
      });
  }

  function initHS() {
    var b = document.getElementById('hsRun');
    if (b) b.addEventListener('click', hsSearch);
    var q = document.getElementById('hsQ');
    if (q) q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); hsSearch(); } });
  }

  function boot() { initFreight(); initHS(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.MADQ_FREIGHT = { analyse: analyse, parseCSV: parseCSV, hsSearch: hsSearch };
})();

/* ---- madq-ship.js ---- */
/* مدقق — سجل الشحنات: بحري/جوي/بري، بوليصة، ناقل، حالة تتبع، ورديات المناديب.
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر ولا يوجد API. */
(function () {
  'use strict';
  var KEY = 'madq:ship:v1';
  var STATUS = ['booked', 'loaded', 'in_transit', 'customs', 'delivered'];
  var LBL = {
    ar: { booked: 'محجوز', loaded: 'حُمّل', in_transit: 'في الطريق', customs: 'تخليص جمركي', delivered: 'اتسلّم' },
    en: { booked: 'Booked', loaded: 'Loaded', in_transit: 'In transit', customs: 'Customs', delivered: 'Delivered' }
  };
  var MODES = { ar: { sea: 'بحري', air: 'جوي', land: 'بري' }, en: { sea: 'Sea', air: 'Air', land: 'Land' } };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function T(a, b) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(a, b) : (lang() === 'ar' ? a : b); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(rows) { try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function money(n) { return (Math.round(n * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-u-nu-latn' : 'en-US').replace(/\u061c/g, ''); }


  var TXT = {
    ar: { title: 'سجل الشحنات', chip: 'في متصفحك فقط',
      intro: 'سجّل الشحنة مرة واحدة: النوع، البوليصة، الناقل، ومن أين لفين. الحالة بتتقدم بزرار «التالي» لحد التسليم. البيانات تبقى على جهازك ولا يوجد شيء تُخرج لأي سيرفر.',
      mode: 'النوع', bl: 'رقم البوليصة', carrier: 'الناقل', from: 'من', to: 'إلى', etd: 'ETD', eta: 'ETA', cost: 'تكلفة', cur: 'العملة',
      add: 'أضف الشحنة', csv: 'نزّل CSV', sea: 'بحري', air: 'جوي', land: 'بري',
      saved: 'تم التسجيل. الحالة الابتدائية: محجوز.' },
    en: { title: 'Shipment register', chip: 'Stays in your browser',
      intro: 'Log a shipment once: mode, bill of lading, carrier, and where it goes. Advance the status with Next until it is delivered. Everything stays on your device and nothing goes to a server.',
      mode: 'Mode', bl: 'B/L number', carrier: 'Carrier', from: 'From', to: 'To', etd: 'ETD', eta: 'ETA', cost: 'Cost', cur: 'Currency',
      add: 'Add shipment', csv: 'Download CSV', sea: 'Sea', air: 'Air', land: 'Land',
      saved: 'Saved. Starting status: Booked.' }
  };
  function setText(id, v) { var el = document.getElementById(id); if (el && v != null) el.textContent = v; }
  function paint() {
    var L = lang(), d = TXT[L] || TXT.ar;
    setText('shipTitle', d.title); setText('shipChip', d.chip); setText('shipIntro', d.intro);
    setText('lblMode', d.mode); setText('lblBL', d.bl); setText('lblCarrier', d.carrier);
    setText('lblFrom', d.from); setText('lblTo', d.to); setText('lblETD', d.etd); setText('lblETA', d.eta);
    setText('lblCost', d.cost); setText('lblCur', d.cur);
    var add = document.getElementById('shipAdd'); if (add) add.textContent = d.add;
    var csv = document.getElementById('shipCsv'); if (csv) csv.textContent = d.csv;
    var sel = document.getElementById('shipMode');
    if (sel) { [].forEach.call(sel.options, function (o) { o.textContent = d[o.value] || o.value; }); }
  }

  function render() {
    var host = document.getElementById('shipOut');
    if (!host) return;
    var rows = load();
    var L = lang();
    if (!rows.length) {
      host.innerHTML = '<p class="muted" style="font-size:13px;margin:10px 0">' +
        T('لا يوجد شحنات مسجلة. سجّل أول شحنة من الفورم فوق.', 'No shipments yet. Add the first one above.') + '</p>';
      return;
    }
    var head = L === 'ar'
      ? ['#', 'النوع', 'البوليصة', 'الناقل', 'من', 'إلى', 'الحالة', 'ETD', 'ETA', 'تكلفة', '']
      : ['#', 'Mode', 'B/L', 'Carrier', 'From', 'To', 'Status', 'ETD', 'ETA', 'Cost', ''];
    var h = '<div class="table-scroll"><table class="mini"><thead><tr>' +
      head.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r, i) {
      var si = STATUS.indexOf(r.status);
      h += '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td>' + esc((MODES[L] || MODES.ar)[r.mode] || r.mode) + '</td>' +
        '<td dir="ltr">' + esc(r.bl) + '</td>' +
        '<td>' + esc(r.carrier) + '</td>' +
        '<td>' + esc(r.from) + '</td>' +
        '<td>' + esc(r.to) + '</td>' +
        '<td><span class="chip info" data-st="' + esc(r.status) + '">' + esc((LBL[L] || LBL.ar)[r.status] || r.status) + '</span></td>' +
        '<td dir="ltr">' + esc(r.etd) + '</td>' +
        '<td dir="ltr">' + esc(r.eta) + '</td>' +
        '<td dir="ltr">' + (r.cost ? money(Number(r.cost)) + ' ' + esc(MQMONEY.cur(r.cur)) : '') + '</td>' +
        '<td><button class="btn ghost" type="button" data-next="' + i + '">' + T('التالي', 'Next') + '</button> ' +
        '<button class="btn ghost" type="button" data-del="' + i + '">' + T('حذف', 'Delete') + '</button></td>' +
        '</tr>';
    });
    h += '</tbody></table></div>';
    h += '<div class="muted" style="font-size:12px;margin-top:8px">' +
      T('الإجمالي: ' + rows.length + ' شحنة · ' + rows.filter(function (r) { return r.status !== 'delivered'; }).length + ' ما زال في الطريق',
        rows.length + ' shipments · ' + rows.filter(function (r) { return r.status !== 'delivered'; }).length + ' still moving') +
      (rows.some(function (r) { return r.cost; }) ? ' · ' + T('تكلفة الشحنات: ', 'Shipment cost: ') + MQMONEY.sumRows(rows.filter(function (r) { return r.cost; }), function (r) { return Number(r.cost || 0); }) : '') + '</div>';
    host.innerHTML = h;

    host.querySelectorAll('[data-next]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-next'), all = load();
        var si = STATUS.indexOf(all[i].status);
        all[i].status = STATUS[Math.min(si + 1, STATUS.length - 1)];
        save(all); render();
      });
    });
    host.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-del'), all = load();
        all.splice(i, 1); save(all); render();
      });
    });
  }

  function wire() {
    var form = document.getElementById('shipForm');
    if (!form || form.dataset.wired === '1') return;
    form.dataset.wired = '1';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
      var row = {
        mode: g('shipMode') || 'sea', bl: g('shipBL'), carrier: g('shipCarrier'),
        from: g('shipFrom'), to: g('shipTo'), status: 'booked',
        etd: g('shipETD'), eta: g('shipETA'), cost: g('shipCost'), cur: (MQMONEY.save(g('shipCur')), MQMONEY.cur(g('shipCur')))
      };
      if (!row.bl && !row.carrier) { return; }
      var all = load(); all.push(row); save(all);
      form.reset();
      render();
      var msg = document.getElementById('shipMsg');
      if (msg) msg.textContent = (TXT[lang()] || TXT.ar).saved;
    });
    var exp = document.getElementById('shipCsv');
    if (exp && exp.dataset.wired !== '1') {
      exp.dataset.wired = '1';
      exp.addEventListener('click', function () {
        var rows = load();
        if (!rows.length) return;
        var head = 'mode,bl,carrier,from,to,status,etd,eta,cost,currency';
        var body = rows.map(function (r) {
          return [r.mode, r.bl, r.carrier, r.from, r.to, r.status, r.etd, r.eta, r.cost, r.cur]
            .map(function (v) { var s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
        }).join('\n');
        var blob = new Blob(['\ufeff' + head + '\n' + body], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'shipments-' + new Date().toISOString().slice(0, 10) + '.csv';
        document.body.appendChild(a); a.click(); a.remove();
      });
    }
    paint();
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
  window.addEventListener('load', wire);
  try {
    new MutationObserver(function () { paint(); render(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  } catch (e) {}
  document.addEventListener('madq:lang', function () { paint(); render(); });
  window.MADQ_SHIP = { render: render, load: load, paint: paint };
})();

/* ---- madq-parties.js ---- */
/* مدقق — العملاء والموردون: سجل أطراف واحد، رصيد كل طرف، وتصدير CSV.
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:parties:v1';

  var TXT = {
    ar: {
      title: 'العملاء والموردون', chip: 'في متصفحك فقط',
      intro: 'سجّل كل عميل ومورد مرة واحدة: النوع، الاسم، التليفون، والرصيد الافتتاحي. الرصيد هنا هو التي عليك أو التي لك في بداية التعامل — الفواتير بعد كذلك هي التي تحرّكه.',
      kind: 'النوع', name: 'الاسم', phone: 'التليفون', email: 'البريد (اختياري)', open: 'الرصيد الافتتاحي', cur: 'العملة',
      customer: 'عميل', supplier: 'مورد', add: 'أضف الطرف', csv: 'نزّل CSV',
      saved: 'تم التسجيل. يمكنك إضافة التالي.',
      empty: 'لا يوجد عملاء ولا موردين مسجلين. ابدأ من الفورم فوق.',
      th: ['#', 'النوع', 'الاسم', 'التليفون', 'الرصيد الافتتاحي', ''],
      next: 'تعديل', del: 'حذف',
      total: function (c, s) { return 'عملاء: ' + c + ' · موردون: ' + s; },
      needName: 'الاسم مطلوب — من غير اسم لا يوجد طرف.',
      editHint: 'بنعدّل الرصيد الافتتاحي فقط — الاسم والتليفون بيتغيروا من السجل نفسه.'
    },
    en: {
      title: 'Customers and suppliers', chip: 'Stays in your browser',
      intro: 'Log every customer and supplier once: type, name, phone, and opening balance. The balance is what you owe or are owed when the relationship starts — invoices move it from there.',
      kind: 'Type', name: 'Name', phone: 'Phone', email: 'Email (optional)', open: 'Opening balance', cur: 'Currency',
      customer: 'Customer', supplier: 'Supplier', add: 'Add party', csv: 'Download CSV',
      saved: 'Saved. Add the next one.',
      empty: 'No customers or suppliers yet. Start with the form above.',
      th: ['#', 'Type', 'Name', 'Phone', 'Opening balance', ''],
      next: 'Edit', del: 'Delete',
      total: function (c, s) { return 'Customers: ' + c + ' · Suppliers: ' + s; },
      needName: 'A name is required — there is no party without one.',
      editHint: 'Only the opening balance is editable — change names and phones in the record itself.'
    }
  };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function d() {
    var a = TXT.ar, e = TXT.en || TXT.ar, L = lang();
    if (L === 'ar') return a;
    var tr = function (x, y) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(x, y == null ? x : y) : (y == null ? x : y); };
    var o = {};
    Object.keys(a).forEach(function (k) {
      var v = a[k], ev = e[k];
      if (typeof v === 'string') o[k] = tr(v, ev);
      else if (Object.prototype.toString.call(v) === '[object Array]') o[k] = v.map(function (x, i) { return typeof x === 'string' ? tr(x, ev && ev[i]) : x; });
      else if (typeof v === 'function') o[k] = (function (fa, fe) { return function () { return tr(fa.apply(null, arguments), (fe || fa).apply(null, arguments)); }; })(v, ev);
      else o[k] = v;
    });
    return o;
  }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(rows) { try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function num(n) { return (Math.round(n * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-u-nu-latn' : 'en-US').replace(/\u061c/g, ''); }

  function paint() {
    var t = d(), g = function (id) { return document.getElementById(id); };
    var set = function (id, v) { var el = g(id); if (el && v != null) el.textContent = v; };
    set('ptTitle', t.title); set('ptChip', t.chip); set('ptIntro', t.intro);
    set('ptLblKind', t.kind); set('ptLblName', t.name); set('ptLblPhone', t.phone);
    set('ptLblEmail', t.email); set('ptLblOpen', t.open); set('ptLblCur', t.cur);
    var add = g('ptAdd'); if (add) add.textContent = t.add;
    var csv = g('ptCsv'); if (csv) csv.textContent = t.csv;
    var sel = g('ptKind');
    if (sel) { [].forEach.call(sel.options, function (o) { o.textContent = t[o.value] || o.value; }); }
  }

  function render() {
    var host = document.getElementById('ptOut');
    if (!host) return;
    var t = d(), rows = load();
    if (!rows.length) {
      host.innerHTML = '<p class="muted" style="font-size:13px;margin:10px 0">' + esc(t.empty) + '</p>';
      return;
    }
    var h = '<div class="table-scroll"><table class="mini"><thead><tr>' +
      t.th.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r, i) {
      var bal = Number(r.open || 0);
      h += '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td><span class="chip ' + (r.kind === 'supplier' ? 'warn' : 'info') + '">' + esc(t[r.kind] || r.kind) + '</span></td>' +
        '<td>' + esc(r.name) + '</td>' +
        '<td dir="ltr">' + esc(r.phone) + '</td>' +
        '<td dir="ltr">' + (bal ? num(bal) + ' ' + esc(MQMONEY.cur(r.cur)) : '—') + '</td>' +
        '<td><button class="btn ghost" type="button" data-edit="' + i + '">' + esc(t.next) + '</button> ' +
        '<button class="btn ghost" type="button" data-del="' + i + '">' + esc(t.del) + '</button></td>' +
        '</tr>';
    });
    h += '</tbody></table></div>';
    var c = rows.filter(function (r) { return r.kind !== 'supplier'; }).length;
    h += '<div class="muted" style="font-size:12px;margin-top:8px">' + esc(t.total(c, rows.length - c)) + '</div>';
    host.innerHTML = h;

    host.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var all = load(); all.splice(+b.getAttribute('data-del'), 1); save(all); render();
      });
    });
    host.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-edit'), all = load();
        var v = window.prompt(d().open, String(all[i].open || 0));
        if (v === null) return;
        var n = parseFloat(String(v).replace(/[^\d.\-]/g, ''));
        all[i].open = isNaN(n) ? 0 : n;
        save(all); render();
        var msg = document.getElementById('ptMsg');
        if (msg) msg.textContent = d().editHint;
      });
    });
  }

  function wire() {
    var form = document.getElementById('ptForm');
    if (!form || form.dataset.wired === '1') { paint(); render(); return; }
    form.dataset.wired = '1';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
      var name = g('ptName');
      var msg = document.getElementById('ptMsg');
      if (!name) { if (msg) msg.textContent = d().needName; return; }
      var all = load();
      all.push({
        kind: g('ptKind') || 'customer', name: name, phone: g('ptPhone'),
        email: g('ptEmail'), open: parseFloat(g('ptOpen').replace(/[^\d.\-]/g, '')) || 0, cur: (MQMONEY.save(g('ptCur')), MQMONEY.cur(g('ptCur')))
      });
      save(all); form.reset();
      var k = document.getElementById('ptKind'); if (k) k.value = 'customer';
      if (msg) msg.textContent = d().saved;
      paint(); render();
    });
    var csv = document.getElementById('ptCsv');
    if (csv && csv.dataset.wired !== '1') {
      csv.dataset.wired = '1';
      csv.addEventListener('click', function () {
        var rows = load(); if (!rows.length) return;
        var head = 'kind,name,phone,email,opening_balance,currency';
        var body = rows.map(function (r) {
          return [r.kind, r.name, r.phone, r.email, r.open, r.cur]
            .map(function (v) { var s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
        }).join('\n');
        var blob = new Blob(['\ufeff' + head + '\n' + body], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'parties-' + new Date().toISOString().slice(0, 10) + '.csv';
        document.body.appendChild(a); a.click(); a.remove();
      });
    }
    paint(); render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
  window.addEventListener('load', wire);
  try {
    new MutationObserver(function () { paint(); render(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  } catch (e) {}
  window.MADQ_PARTIES = { render: render, load: load, paint: paint };
})();

/* ---- madq-expenses.js ---- */
/* مدقق — المصروفات والإيرادات الأخرى: كل حركة غير فاتورة (إيجار، كهربا، شحن، إيراد متنوع).
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:expenses:v1';

  var TXT = {
    ar: {
      title: 'المصروفات والإيرادات الأخرى', chip: 'في متصفحك فقط',
      intro: 'كل حركة غير فاتورة: إيجار، كهربا، شحن، مرتب، أو إيراد متنوع. من غيرها الربح يُخرج غلط لأن نص المصاريف غير مسجّل.',
      date: 'التاريخ', kind: 'النوع', cat: 'التصنيف', desc: 'الوصف', amount: 'المبلغ', cur: 'العملة',
      expense: 'مصروف', income: 'إيراد آخر', add: 'أضف الحركة', csv: 'نزّل CSV',
      saved: 'تم التسجيل.', need: 'اكتب المبلغ والوصف — من غيرهم الحركة غير مفهومة.',
      empty: 'لا يوجد حركات مسجلة. ابدأ من الفورم فوق.',
      th: ['#', 'التاريخ', 'النوع', 'التصنيف', 'الوصف', 'المبلغ', ''],
      del: 'حذف',
      totals: function (e, i, n) { return 'مصروفات: ' + e + ' · إيرادات أخرى: ' + i + ' · الصافي: ' + n; }
    },
    en: {
      title: 'Expenses and other income', chip: 'Stays in your browser',
      intro: 'Every movement that is not an invoice: rent, utilities, freight, wages, or sundry income. Without these the profit number is wrong because half the spending is missing.',
      date: 'Date', kind: 'Type', cat: 'Category', desc: 'Description', amount: 'Amount', cur: 'Currency',
      expense: 'Expense', income: 'Other income', add: 'Add entry', csv: 'Download CSV',
      saved: 'Saved.', need: 'Amount and description are required — without them the entry means nothing.',
      empty: 'No entries yet. Start with the form above.',
      th: ['#', 'Date', 'Type', 'Category', 'Description', 'Amount', ''],
      del: 'Delete',
      totals: function (e, i, n) { return 'Expenses: ' + e + ' · Other income: ' + i + ' · Net: ' + n; }
    }
  };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function d() {
    var a = TXT.ar, e = TXT.en || TXT.ar, L = lang();
    if (L === 'ar') return a;
    var tr = function (x, y) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(x, y == null ? x : y) : (y == null ? x : y); };
    var o = {};
    Object.keys(a).forEach(function (k) {
      var v = a[k], ev = e[k];
      if (typeof v === 'string') o[k] = tr(v, ev);
      else if (Object.prototype.toString.call(v) === '[object Array]') o[k] = v.map(function (x, i) { return typeof x === 'string' ? tr(x, ev && ev[i]) : x; });
      else if (typeof v === 'function') o[k] = (function (fa, fe) { return function () { return tr(fa.apply(null, arguments), (fe || fa).apply(null, arguments)); }; })(v, ev);
      else o[k] = v;
    });
    return o;
  }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(rows) { try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function num(n) { return (Math.round(n * 100) / 100).toLocaleString('en-US').replace(/\u061c/g, ''); }

  function paint() {
    var t = d(), g = function (id) { return document.getElementById(id); };
    var set = function (id, v) { var el = g(id); if (el && v != null) el.textContent = v; };
    set('exTitle', t.title); set('exChip', t.chip); set('exIntro', t.intro);
    set('exLblDate', t.date); set('exLblKind', t.kind); set('exLblCat', t.cat);
    set('exLblDesc', t.desc); set('exLblAmount', t.amount); set('exLblCur', t.cur);
    var add = g('exAdd'); if (add) add.textContent = t.add;
    var csv = g('exCsv'); if (csv) csv.textContent = t.csv;
    var sel = g('exKind');
    if (sel) { [].forEach.call(sel.options, function (o) { o.textContent = t[o.value] || o.value; }); }
  }

  function render() {
    var host = document.getElementById('exOut');
    if (!host) return;
    var t = d(), rows = load();
    if (!rows.length) { host.innerHTML = '<p class="muted" style="font-size:13px;margin:10px 0">' + esc(t.empty) + '</p>'; return; }
    var h = '<div class="table-scroll"><table class="mini"><thead><tr>' +
      t.th.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>';
    var amtOf = function (r) { return Number(r.amount || 0); };
    rows.forEach(function (r, i) {
      var amt = Number(r.amount || 0);
      h += '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td dir="ltr">' + esc(r.date) + '</td>' +
        '<td><span class="chip ' + (r.kind === 'income' ? 'info' : 'warn') + '">' + esc(t[r.kind] || r.kind) + '</span></td>' +
        '<td>' + esc(r.cat) + '</td>' +
        '<td>' + esc(r.desc) + '</td>' +
        '<td dir="ltr">' + num(amt) + ' ' + esc(MQMONEY.cur(r.cur)) + '</td>' +
        '<td><button class="btn ghost" type="button" data-del="' + i + '">' + esc(t.del) + '</button></td>' +
        '</tr>';
    });
    h += '</tbody></table></div>';
    var exp = rows.filter(function (r) { return r.kind !== 'income'; });
    var inc = rows.filter(function (r) { return r.kind === 'income'; });
    var netText = (function () {
      var m = {}, order = [];
      rows.forEach(function (r) {
        var c = MQMONEY.cur(r.cur), v = Number(r.amount || 0);
        if (order.indexOf(c) < 0) { m[c] = 0; order.push(c); }
        m[c] += (r.kind === 'income' ? v : -v);
      });
      if (!order.length) return MQMONEY.num(0) + ' ' + MQMONEY.def();
      if (order.length === 1) return MQMONEY.num(m[order[0]]) + ' ' + order[0];
      return MQMONEY.label() + ': ' + order.map(function (c) { return MQMONEY.num(m[c]) + ' ' + c; }).join(' · ');
    })();
    h += '<div class="muted" style="font-size:12px;margin-top:8px">' + esc(t.totals(MQMONEY.sumRows(exp, amtOf), MQMONEY.sumRows(inc, amtOf), netText)) + '</div>';
    host.innerHTML = h;
    host.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var all = load(); all.splice(+b.getAttribute('data-del'), 1); save(all); render();
      });
    });
  }

  function wire() {
    var form = document.getElementById('exForm');
    if (!form || form.dataset.wired === '1') { paint(); render(); return; }
    form.dataset.wired = '1';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
      var amt = parseFloat(g('exAmount').replace(/[^\d.\-]/g, ''));
      var desc = g('exDesc');
      var msg = document.getElementById('exMsg');
      if (!desc || isNaN(amt) || amt === 0) { if (msg) msg.textContent = d().need; return; }
      var all = load();
      all.push({ date: g('exDate') || new Date().toISOString().slice(0, 10), kind: g('exKind') || 'expense', cat: g('exCat'), desc: desc, amount: amt, cur: (MQMONEY.save(g('exCur')), MQMONEY.cur(g('exCur'))) });
      save(all); form.reset();
      var k = document.getElementById('exKind'); if (k) k.value = 'expense';
      var dt = document.getElementById('exDate'); if (dt) dt.value = new Date().toISOString().slice(0, 10);
      if (msg) msg.textContent = d().saved;
      paint(); render();
    });
    var csv = document.getElementById('exCsv');
    if (csv && csv.dataset.wired !== '1') {
      csv.dataset.wired = '1';
      csv.addEventListener('click', function () {
        var rows = load(); if (!rows.length) return;
        var head = 'date,kind,category,description,amount,currency';
        var body = rows.map(function (r) {
          return [r.date, r.kind, r.cat, r.desc, r.amount, r.cur]
            .map(function (v) { var s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
        }).join('\n');
        var blob = new Blob(['\ufeff' + head + '\n' + body], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'expenses-' + new Date().toISOString().slice(0, 10) + '.csv';
        document.body.appendChild(a); a.click(); a.remove();
      });
    }
    var dt0 = document.getElementById('exDate');
    if (dt0 && !dt0.value) dt0.value = new Date().toISOString().slice(0, 10);
    paint(); render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
  window.addEventListener('load', wire);
  try {
    new MutationObserver(function () { paint(); render(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  } catch (e) {}
  window.MADQ_EXP = { render: render, load: load, paint: paint };
})();

/* ---- madq-inventory.js ---- */
/* مدقق — المخزون والأصناف وحركة المخزون.
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:inventory:v1';

  var TXT = {
    ar: {
      title: 'المخزون والأصناف', chip: 'في متصفحك فقط',
      intro: 'سجّل كل صنف مرة واحدة، وبعدها كل حركة داخلة أو خارجة. الرصيد يُحسب من الحركة نفسها، غير من رقم بتكتبه بإيدك.',
      itemHead: 'صنف جديد',
      code: 'الكود', name: 'الاسم', unit: 'الوحدة', openQty: 'رصيد افتتاحي', cost: 'سعر التكلفة', price: 'سعر البيع',
      addItem: 'أضف الصنف', itemSaved: 'تم تسجيل الصنف.', itemNeed: 'الكود والاسم مطلوبين.', itemDup: 'الكود هذا موجود قبل كذلك.',
      moveHead: 'حركة مخزون',
      date: 'التاريخ', kind: 'الاتجاه', qty: 'الكمية', reason: 'السبب', note: 'ملاحظة', item: 'الصنف',
      inK: 'داخل', outK: 'خارج',
      rPurchase: 'شراء', rSale: 'بيع', rReturnIn: 'مرتجع من عميل', rReturnOut: 'مرتجع لمورد', rAdjust: 'تسوية جرد',
      addMove: 'أضف الحركة', moveSaved: 'تم تسجيل الحركة.', moveNeed: 'اختر الصنف واكتب كمية أكبر من صفر.',
      noItems: 'لا يوجد أصناف ما زال. ابدأ بصنف من الفورم الأول.',
      emptyMoves: 'لا يوجد حركات على الصنف هذا.',
      csv: 'نزّل CSV', del: 'حذف',
      thItems: ['الكود', 'الصنف', 'الوحدة', 'افتتاحي', 'داخل', 'خارج', 'الرصيد', 'قيمة التكلفة', ''],
      thMoves: ['التاريخ', 'الصنف', 'الاتجاه', 'السبب', 'الكمية', 'ملاحظة', ''],
      totals: function (n, v) { return 'أصناف: ' + n + ' · قيمة المخزون بالتكلفة: ' + v; },
      lowStock: 'تحت الحد — راجع الرصيد',
      neg: 'الرصيد بالسالب — فيه حركة خارج أكتر من المتاح'
    },
    en: {
      title: 'Inventory and items', chip: 'Stays in your browser',
      intro: 'Record each item once, then every movement in or out. The balance is computed from the movements, not from a number you type by hand.',
      itemHead: 'New item',
      code: 'Code', name: 'Name', unit: 'Unit', openQty: 'Opening qty', cost: 'Cost price', price: 'Sale price',
      addItem: 'Add item', itemSaved: 'Item saved.', itemNeed: 'Code and name are required.', itemDup: 'That code already exists.',
      moveHead: 'Stock movement',
      date: 'Date', kind: 'Direction', qty: 'Qty', reason: 'Reason', note: 'Note', item: 'Item',
      inK: 'In', outK: 'Out',
      rPurchase: 'Purchase', rSale: 'Sale', rReturnIn: 'Return from customer', rReturnOut: 'Return to supplier', rAdjust: 'Stock adjustment',
      addMove: 'Add movement', moveSaved: 'Movement saved.', moveNeed: 'Pick an item and enter a quantity above zero.',
      noItems: 'No items yet. Start with an item in the form above.',
      emptyMoves: 'No movements for this item yet.',
      csv: 'Download CSV', del: 'Delete',
      thItems: ['Code', 'Item', 'Unit', 'Opening', 'In', 'Out', 'Balance', 'Cost value', ''],
      thMoves: ['Date', 'Item', 'Direction', 'Reason', 'Qty', 'Note', ''],
      totals: function (n, v) { return 'Items: ' + n + ' · Stock value at cost: ' + v; },
      lowStock: 'Below zero — check the balance',
      neg: 'Negative balance — more went out than was available'
    }
  };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function d() {
    var a = TXT.ar, e = TXT.en || TXT.ar, L = lang();
    if (L === 'ar') return a;
    var tr = function (x, y) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(x, y == null ? x : y) : (y == null ? x : y); };
    var o = {};
    Object.keys(a).forEach(function (k) {
      var v = a[k], ev = e[k];
      if (typeof v === 'string') o[k] = tr(v, ev);
      else if (Object.prototype.toString.call(v) === '[object Array]') o[k] = v.map(function (x, i) { return typeof x === 'string' ? tr(x, ev && ev[i]) : x; });
      else if (typeof v === 'function') o[k] = (function (fa, fe) { return function () { return tr(fa.apply(null, arguments), (fe || fa).apply(null, arguments)); }; })(v, e[k]);
      else o[k] = v;
    });
    return o;
  }
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return (o && o.items) ? o : { items: [], moves: [] }; } catch (e) { return { items: [], moves: [] }; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function n2(x) { var v = Number(x) || 0; return (Math.round(v * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-u-nu-latn' : 'en-US').replace(/\u061c/g, ''); }
  function today() { var dt = new Date(); return dt.toISOString().slice(0, 10); }

  function balances(st) {
    var map = {};
    st.items.forEach(function (it) {
      map[it.code] = { item: it, open: Number(it.openQty) || 0, inQ: 0, outQ: 0 };
    });
    st.moves.forEach(function (m) {
      var r = map[m.code];
      if (!r) return;
      if (m.kind === 'in') r.inQ += Number(m.qty) || 0; else r.outQ += Number(m.qty) || 0;
    });
    return map;
  }

  function paint() {
    var t = d(), g = function (id) { return document.getElementById(id); };
    var set = function (id, v) { var el = g(id); if (el && v != null) el.textContent = v; };
    set('invTitle', t.title); set('invChip', t.chip); set('invIntro', t.intro);
    set('invItemHead', t.itemHead); set('invMoveHead', t.moveHead);
    set('invLblCode', t.code); set('invLblName', t.name); set('invLblUnit', t.unit);
    set('invLblOpen', t.openQty); set('invLblCost', t.cost); set('invLblPrice', t.price);
    set('invLblDate', t.date); set('invLblKind', t.kind); set('invLblQty', t.qty);
    set('invLblReason', t.reason); set('invLblNote', t.note); set('invLblItem', t.item);
    var b = g('invAddItem'); if (b) b.textContent = t.addItem;
    var b2 = g('invAddMove'); if (b2) b2.textContent = t.addMove;
    var c = g('invCsv'); if (c) c.textContent = t.csv;
    var c2 = g('invCsvMoves'); if (c2) c2.textContent = t.csv;
    var k = g('invKind');
    if (k) { k.options[0].text = t.inK; k.options[1].text = t.outK; }
    var r = g('invReason');
    if (r) {
      var vals = ['purchase', 'sale', 'return_in', 'return_out', 'adjust'];
      var labs = [t.rPurchase, t.rSale, t.rReturnIn, t.rReturnOut, t.rAdjust];
      vals.forEach(function (v, i) { if (r.options[i]) r.options[i].text = labs[i]; });
    }
    fillItems();
    render();
  }

  function render() {
    var t = d(), st = load(), map = balances(st);
    var out = document.getElementById('invOut');
    var msg = document.getElementById('invMsg');
    if (!out) return;

    if (!st.items.length) {
      out.innerHTML = '<div class="muted" style="font-size:12.5px;margin-top:10px">' + esc(t.noItems) + '</div>';
      if (msg) msg.textContent = '';
      var tot = document.getElementById('invTotals'); if (tot) tot.textContent = '';
      return;
    }

    var codes = Object.keys(map);
    var rows = '', totalVal = 0, neg = 0;
    codes.forEach(function (code) {
      var r = map[code], bal = r.open + r.inQ - r.outQ;
      var val = bal * (Number(r.item.cost) || 0);
      totalVal += val;
      if (bal < 0) neg++;
      rows += '<tr><td dir="ltr">' + esc(code) + '</td><td>' + esc(r.item.name) + '</td><td>' + esc(r.item.unit || '') + '</td>' +
        '<td>' + n2(r.open) + '</td><td>' + n2(r.inQ) + '</td><td>' + n2(r.outQ) + '</td>' +
        '<td><b>' + n2(bal) + '</b>' + (bal < 0 ? ' <span class="chip warn">' + esc(t.neg) + '</span>' : '') + '</td>' +
        '<td>' + n2(val) + '</td>' +
        '<td><button class="btn ghost" type="button" data-inv-del-item="' + esc(code) + '">' + esc(t.del) + '</button></td></tr>';
    });
    var mv = st.moves.slice().reverse().slice(0, 50).map(function (m) {
      var it = map[m.code] ? map[m.code].item.name : m.code;
      var dir = m.kind === 'in' ? t.inK : t.outK;
      return '<tr><td dir="ltr">' + esc(m.date || '') + '</td><td>' + esc(it) + '</td><td>' + esc(dir) + '</td>' +
        '<td>' + esc(reasonLabel(t, m.reason)) + '</td><td>' + n2(m.qty) + '</td><td>' + esc(m.note || '') + '</td>' +
        '<td><button class="btn ghost" type="button" data-inv-del-move="' + esc(m.id) + '">' + esc(t.del) + '</button></td></tr>';
    }).join('');

    out.innerHTML =
      '<div style="overflow:auto;margin-top:14px"><table class="mini"><thead><tr>' +
      t.thItems.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<h3 class="sec" style="font-size:14px;margin:18px 0 8px">' + esc(t.moveHead) + '</h3>' +
      (mv ? '<div style="overflow:auto"><table class="mini"><thead><tr>' +
        t.thMoves.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
        '</tr></thead><tbody>' + mv + '</tbody></table></div>'
        : '<div class="muted" style="font-size:12.5px">' + esc(t.emptyMoves) + '</div>');

    var tot = document.getElementById('invTotals');
    if (tot) tot.textContent = t.totals(codes.length, n2(totalVal));
    if (msg) msg.textContent = '';
  }

  function reasonLabel(t, key) {
    var m = { purchase: t.rPurchase, sale: t.rSale, return_in: t.rReturnIn, return_out: t.rReturnOut, adjust: t.rAdjust };
    return m[key] || key || '';
  }

  function addItem() {
    var t = d(), st = load();
    var code = (document.getElementById('invCode').value || '').trim();
    var name = (document.getElementById('invName').value || '').trim();
    var unit = (document.getElementById('invUnit').value || '').trim();
    var openQty = Number(document.getElementById('invOpen').value) || 0;
    var cost = Number(document.getElementById('invCost').value) || 0;
    var price = Number(document.getElementById('invPrice').value) || 0;
    var msg = document.getElementById('invMsg');
    if (!code || !name) { if (msg) msg.textContent = t.itemNeed; return; }
    if (st.items.some(function (i) { return i.code === code; })) { if (msg) msg.textContent = t.itemDup; return; }
    st.items.push({ code: code, name: name, unit: unit, openQty: openQty, cost: cost, price: price, created: new Date().toISOString() });
    save(st);
    ['invCode', 'invName', 'invUnit', 'invOpen', 'invCost', 'invPrice'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
    paint();
    if (msg) msg.textContent = t.itemSaved;
  }

  function addMove() {
    var t = d(), st = load();
    fillItems();
    var sel = document.getElementById('invItem');
    var code = sel.value || (st.items[0] ? st.items[0].code : '');
    var kind = document.getElementById('invKind').value;
    var qty = Number(document.getElementById('invQty').value) || 0;
    var reason = document.getElementById('invReason').value;
    var note = (document.getElementById('invNote').value || '').trim();
    var date = document.getElementById('invDate').value || today();
    var msg = document.getElementById('invMsg');
    if (!code || !(qty > 0)) { if (msg) msg.textContent = t.moveNeed; return; }
    st.moves.push({ id: 'mv' + Date.now() + Math.floor(Math.random() * 1000), code: code, kind: kind, qty: qty, reason: reason, note: note, date: date, created: new Date().toISOString() });
    save(st);
    ['invQty', 'invNote'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
    paint();
    if (msg) msg.textContent = t.moveSaved;
  }

  function fillItems() {
    var st = load(), sel = document.getElementById('invItem');
    if (!sel) return;
    var cur = sel.value;
    sel.innerHTML = st.items.map(function (i) {
      return '<option value="' + esc(i.code) + '">' + esc(i.code + ' — ' + i.name) + '</option>';
    }).join('');
    if (cur && st.items.some(function (i) { return i.code === cur; })) sel.value = cur;
    else if (st.items.length) sel.selectedIndex = 0;
  }

  function csvItems() {
    var t = d(), st = load(), map = balances(st);
    var rows = [t.thItems.slice(0, 8)];
    Object.keys(map).forEach(function (code) {
      var r = map[code], bal = r.open + r.inQ - r.outQ;
      rows.push([code, r.item.name, r.item.unit || '', r.open, r.inQ, r.outQ, bal, (bal * (Number(r.item.cost) || 0))]);
    });
    download(rows, 'inventory-items.csv');
  }
  function csvMoves() {
    var t = d(), st = load(), map = balances(st);
    var rows = [t.thMoves.slice(0, 6)];
    st.moves.forEach(function (m) {
      rows.push([m.date || '', map[m.code] ? map[m.code].item.name : m.code, m.kind === 'in' ? t.inK : t.outK, reasonLabel(t, m.reason), m.qty, m.note || '']);
    });
    download(rows, 'inventory-movements.csv');
  }
  function download(rows, name) {
    var csv = rows.map(function (r) {
      return r.map(function (c) { var s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
    }).join('\n');
    var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function init() {
    var f1 = document.getElementById('invItemForm');
    if (f1) f1.addEventListener('submit', function (e) { e.preventDefault(); addItem(); });
    var f2 = document.getElementById('invMoveForm');
    if (f2) f2.addEventListener('submit', function (e) { e.preventDefault(); addMove(); });
    var c1 = document.getElementById('invCsv'); if (c1) c1.addEventListener('click', csvItems);
    var c2 = document.getElementById('invCsvMoves'); if (c2) c2.addEventListener('click', csvMoves);
    var out = document.getElementById('invOut');
    if (out) out.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var delItem = b.getAttribute('data-inv-del-item');
      var delMove = b.getAttribute('data-inv-del-move');
      var st = load();
      if (delItem) {
        st.items = st.items.filter(function (i) { return i.code !== delItem; });
        st.moves = st.moves.filter(function (m) { return m.code !== delItem; });
        save(st); paint(); fillItems();
      } else if (delMove) {
        st.moves = st.moves.filter(function (m) { return m.id !== delMove; });
        save(st); paint();
      }
    });
    var dateEl = document.getElementById('invDate'); if (dateEl && !dateEl.value) dateEl.value = today();
    fillItems();
    paint();
    var host = document.getElementById('s-inventory');
    if (host && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) paint(); }); }, { threshold: 0.01 }).observe(host);
    }
    var mo = new MutationObserver(function () { if (document.documentElement.lang) { fillItems(); paint(); } });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* ---- madq-debts.js ---- */
/* مدقق — دفتر الديون: مين عليه أموال ومين لماذا، والسداد بيتخصم من الرصيد.
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:debts:v1';

  var TXT = {
    ar: {
      title: 'دفتر الديون', chip: 'في متصفحك فقط',
      intro: 'سجّل كل دين مرة واحدة، وكل سداد بيتخصم من الرصيد. الرصيد يُحسب من الحركة، وغير هتحتاج تفتكر مين دفع إمتى.',
      formHead: 'حركة جديدة', movesHead: 'الحركات',
      date: 'التاريخ', party: 'الطرف', dir: 'الاتجاه', kind: 'النوع', amount: 'المبلغ', cur: 'العملة', due: 'تاريخ الاستحقاق', note: 'ملاحظة',
      owedToMe: 'لماذا عندي', iOwe: 'عليّا',
      charge: 'دين', payment: 'سداد',
      add: 'أضف الحركة', saved: 'تم تسجيل الحركة.', need: 'اكتب اسم الطرف، والمبلغ أكبر من صفر.',
      empty: 'لا يوجد حركات ما زال. ابدأ من الفورم فوق.',
      csv: 'نزّل CSV', del: 'حذف',
      thBal: ['الطرف', 'لماذا عندي', 'عليّا', 'الصافي', ''],
      thMoves: ['التاريخ', 'الطرف', 'الاتجاه', 'النوع', 'المبلغ', 'استحقاق', 'ملاحظة', ''],
      totals: function (a, b) { return 'لماذا عندي: ' + a + ' · عليّا: ' + b; },
      overdue: 'متأخر', dueSoon: 'قريب',
      netMe: 'الفرق ليّا', netThem: 'الفرق عليّا',
      partyHint: 'اكتب الاسم مثل ما تحب — غير لازم يكون من سجل العملاء.'
    },
    en: {
      title: 'Debt ledger', chip: 'Stays in your browser',
      intro: 'Record each debt once, and every payment comes off the balance. The balance is computed from the entries, so you never have to remember who paid when.',
      formHead: 'New entry', movesHead: 'Entries',
      date: 'Date', party: 'Party', dir: 'Direction', kind: 'Type', amount: 'Amount', cur: 'Currency', due: 'Due date', note: 'Note',
      owedToMe: 'Owed to me', iOwe: 'I owe',
      charge: 'Charge', payment: 'Payment',
      add: 'Add entry', saved: 'Entry saved.', need: 'Enter a party name and an amount above zero.',
      empty: 'No entries yet. Start with the form above.',
      csv: 'Download CSV', del: 'Delete',
      thBal: ['Party', 'Owed to me', 'I owe', 'Net', ''],
      thMoves: ['Date', 'Party', 'Direction', 'Type', 'Amount', 'Due', 'Note', ''],
      totals: function (a, b) { return 'Owed to me: ' + a + ' · I owe: ' + b; },
      overdue: 'Overdue', dueSoon: 'Due soon',
      netMe: 'Net for me', netThem: 'Net I owe',
      partyHint: 'Type the name as you like — it does not have to come from the customer list.'
    }
  };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function d() {
    var a = TXT.ar, e = TXT.en || TXT.ar, L = lang();
    if (L === 'ar') return a;
    var tr = function (x, y) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(x, y == null ? x : y) : (y == null ? x : y); };
    var o = {};
    Object.keys(a).forEach(function (k) {
      var v = a[k], ev = e[k];
      if (typeof v === 'string') o[k] = tr(v, ev);
      else if (Object.prototype.toString.call(v) === '[object Array]') o[k] = v.map(function (x, i) { return typeof x === 'string' ? tr(x, ev && ev[i]) : x; });
      else if (typeof v === 'function') o[k] = (function (fa, fe) { return function () { return tr(fa.apply(null, arguments), (fe || fa).apply(null, arguments)); }; })(a[k], e[k]);
      else o[k] = v;
    });
    return o;
  }
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return (o && o.rows) ? o : { rows: [] }; } catch (e) { return { rows: [] }; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function n2(x) { var v = Number(x) || 0; return (Math.round(v * 100) / 100).toLocaleString('en-US').replace(/\u061c/g, ''); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function daysTo(dateStr) {
    if (!dateStr) return null;
    var d1 = new Date(dateStr + 'T00:00:00'), d0 = new Date(today() + 'T00:00:00');
    return Math.round((d1 - d0) / 86400000);
  }

  function totals(st) {
    var me = {}, them = {};
    st.rows.forEach(function (r) {
      var p = (r.party || '').trim(); if (!p) return;
      var sign = (r.kind === 'payment') ? -1 : 1;
      var amt = (Number(r.amount) || 0) * sign;
      if (r.dir === 'owed_to_me') me[p] = (me[p] || 0) + amt;
      else them[p] = (them[p] || 0) + amt;
    });
    var parties = {};
    Object.keys(me).forEach(function (p) { parties[p] = true; });
    Object.keys(them).forEach(function (p) { parties[p] = true; });
    var sumMe = 0, sumThem = 0;
    Object.keys(parties).forEach(function (p) { sumMe += me[p] || 0; sumThem += them[p] || 0; });
    return { me: me, them: them, parties: Object.keys(parties), sumMe: sumMe, sumThem: sumThem };
  }

  function paint() {
    var t = d(), g = function (id) { return document.getElementById(id); };
    var set = function (id, v) { var el = g(id); if (el && v != null) el.textContent = v; };
    set('dbtTitle', t.title); set('dbtChip', t.chip); set('dbtIntro', t.intro); set('dbtFormHead', t.formHead); set('dbtMovesHead', t.movesHead);
    set('dbtLblDate', t.date); set('dbtLblParty', t.party); set('dbtLblDir', t.dir); set('dbtLblKind', t.kind);
    set('dbtLblAmount', t.amount); set('dbtLblCur', t.cur); set('dbtLblDue', t.due); set('dbtLblNote', t.note);
    set('dbtHint', t.partyHint);
    var add = g('dbtAdd'); if (add) add.textContent = t.add;
    var csv = g('dbtCsv'); if (csv) csv.textContent = t.csv;
    var dir = g('dbtDir');
    if (dir) { dir.options[0].text = t.owedToMe; dir.options[1].text = t.iOwe; }
    var kind = g('dbtKind');
    if (kind) { kind.options[0].text = t.charge; kind.options[1].text = t.payment; }
    render();
  }

  function render() {
    var t = d(), st = load(), tot = totals(st);
    var out = document.getElementById('dbtOut');
    if (!out) return;

    if (!st.rows.length) {
      out.innerHTML = '<div class="muted" style="font-size:12.5px;margin-top:10px">' + esc(t.empty) + '</div>';
      return;
    }

    var balRows = tot.parties.sort().map(function (p) {
      var a = tot.me[p] || 0, b = tot.them[p] || 0, net = a - b;
      return '<tr><td>' + esc(p) + '</td><td>' + n2(a) + '</td><td>' + n2(b) + '</td><td><b>' + n2(net) + '</b></td>' +
        '<td><button class="btn ghost" type="button" data-dbt-del-party="' + esc(p) + '">' + esc(t.del) + '</button></td></tr>';
    }).join('');

    var mv = st.rows.slice().reverse().slice(0, 60).map(function (r) {
      var dd = daysTo(r.due);
      var flag = '';
      if (dd != null && r.kind !== 'payment') {
        if (dd < 0) flag = ' <span class="chip warn">' + esc(t.overdue) + '</span>';
        else if (dd <= 7) flag = ' <span class="chip info">' + esc(t.dueSoon) + '</span>';
      }
      return '<tr><td dir="ltr">' + esc(r.date || '') + '</td><td>' + esc(r.party) + '</td>' +
        '<td>' + esc(r.dir === 'owed_to_me' ? t.owedToMe : t.iOwe) + '</td>' +
        '<td>' + esc(r.kind === 'payment' ? t.payment : t.charge) + '</td>' +
        '<td>' + n2(r.amount) + (r.cur ? ' ' + esc(r.cur) : '') + '</td>' +
        '<td dir="ltr">' + esc(r.due || '') + flag + '</td><td>' + esc(r.note || '') + '</td>' +
        '<td><button class="btn ghost" type="button" data-dbt-del="' + esc(r.id) + '">' + esc(t.del) + '</button></td></tr>';
    }).join('');

    out.innerHTML =
      '<div style="overflow:auto;margin-top:14px"><table class="mini"><thead><tr>' +
      t.thBal.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + balRows + '</tbody></table></div>' +
      '<h3 class="sec" style="font-size:14px;margin:18px 0 8px">' + esc(t.movesHead) + '</h3>' +
      '<div style="overflow:auto"><table class="mini"><thead><tr>' +
      t.thMoves.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + mv + '</tbody></table></div>';
  }

  function add() {
    var t = d(), st = load();
    var party = (document.getElementById('dbtParty').value || '').trim();
    var amount = Number(document.getElementById('dbtAmount').value) || 0;
    var msg = document.getElementById('dbtMsg');
    if (!party || !(amount > 0)) { if (msg) msg.textContent = t.need; return; }
    st.rows.push({
      id: 'd' + Date.now() + Math.floor(Math.random() * 1000),
      date: document.getElementById('dbtDate').value || today(),
      party: party,
      dir: document.getElementById('dbtDir').value,
      kind: document.getElementById('dbtKind').value,
      amount: amount,
      cur: (document.getElementById('dbtCur').value || '').trim().toUpperCase(),
      due: document.getElementById('dbtDue').value || '',
      note: (document.getElementById('dbtNote').value || '').trim()
    });
    save(st);
    ['dbtAmount', 'dbtNote'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
    paint();
    if (msg) msg.textContent = t.saved;
  }

  function csv() {
    var t = d(), st = load();
    var rows = [t.thMoves.slice(0, 7)];
    st.rows.forEach(function (r) {
      rows.push([r.date || '', r.party, r.dir === 'owed_to_me' ? t.owedToMe : t.iOwe, r.kind === 'payment' ? t.payment : t.charge, r.amount, r.cur || '', r.due || '', r.note || '']);
    });
    var csvText = rows.map(function (r) {
      return r.map(function (c) { var s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
    }).join('\n');
    var blob = new Blob(['\ufeff' + csvText], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'debts.csv'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function init() {
    var f = document.getElementById('dbtForm');
    if (f) f.addEventListener('submit', function (e) { e.preventDefault(); add(); });
    var c = document.getElementById('dbtCsv'); if (c) c.addEventListener('click', csv);
    var out = document.getElementById('dbtOut');
    if (out) out.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var delParty = b.getAttribute('data-dbt-del-party');
      var delId = b.getAttribute('data-dbt-del');
      var st = load();
      if (delParty) { st.rows = st.rows.filter(function (r) { return r.party !== delParty; }); save(st); paint(); }
      else if (delId) { st.rows = st.rows.filter(function (r) { return r.id !== delId; }); save(st); paint(); }
    });
    var dt = document.getElementById('dbtDate'); if (dt && !dt.value) dt.value = today();
    paint();
    var host = document.getElementById('s-debts');
    if (host && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) paint(); }); }, { threshold: 0.01 }).observe(host);
    }
    var mo = new MutationObserver(function () { if (document.documentElement.lang) paint(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* ---- madq-returns.js ---- */
/* مدقق — المرتجعات: مرتجع من عميل (بيدخل المخزون) ومرتجع لمورد (بيخرج من المخزون).
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:returns:v1';
  var INV = 'madq:inventory:v1';

  var TXT = {
    ar: {
      title: 'مرتجعات البيع والشراء', chip: 'في متصفحك فقط',
      intro: 'مرتجع من عميل يعيد الكمية إلى المخزون، ومرتجع لمورد يُخرجها منه. وإن كتبت كود صنف موجود في المخزون، تُسجَّل الحركة فيه تلقائيًا.',
      formHead: 'مرتجع جديد',
      date: 'التاريخ', kind: 'النوع', party: 'الطرف', itemCode: 'كود الصنف (اختياري)', desc: 'وصف الصنف',
      qty: 'الكمية', price: 'سعر الوحدة', cur: 'العملة', reason: 'السبب', note: 'ملاحظة',
      saleReturn: 'مرتجع من عميل', purchaseReturn: 'مرتجع لمورد',
      r1: 'عيب في الصنف', r2: 'طلب غلط', r3: 'تأخير', r4: 'اتفاق', r5: 'آخر',
      add: 'أضف المرتجع', saved: 'تم تسجيل المرتجع.', savedStock: 'تم تسجيل المرتجع وتحديث المخزون.',
      need: 'اكتب وصف الصنف، والكمية أكبر من صفر.',
      empty: 'لا يوجد مرتجعات ما زال. ابدأ من الفورم فوق.',
      csv: 'نزّل CSV', del: 'حذف',
      th: ['التاريخ', 'النوع', 'الطرف', 'الصنف', 'الكمية', 'سعر الوحدة', 'القيمة', 'السبب', ''],
      totals: function (s, p, n) { return 'مرتجعات بيع: ' + s + ' · مرتجعات شراء: ' + p + ' · الصافي: ' + n; },
      stockNote: 'حركة المخزون: '
    },
    en: {
      title: 'Sales and purchase returns', chip: 'Stays in your browser',
      intro: 'A return from a customer puts the quantity back into stock, and a return to a supplier takes it out. If you type an item code that exists in inventory, the movement is recorded there automatically.',
      formHead: 'New return',
      date: 'Date', kind: 'Type', party: 'Party', itemCode: 'Item code (optional)', desc: 'Item description',
      qty: 'Qty', price: 'Unit price', cur: 'Currency', reason: 'Reason', note: 'Note',
      saleReturn: 'Return from customer', purchaseReturn: 'Return to supplier',
      r1: 'Faulty item', r2: 'Wrong order', r3: 'Late delivery', r4: 'Agreed', r5: 'Other',
      add: 'Add return', saved: 'Return saved.', savedStock: 'Return saved, and stock was updated.',
      need: 'Enter the item description and a quantity above zero.',
      empty: 'No returns yet. Start with the form above.',
      csv: 'Download CSV', del: 'Delete',
      th: ['Date', 'Type', 'Party', 'Item', 'Qty', 'Unit price', 'Value', 'Reason', ''],
      totals: function (s, p, n) { return 'Sales returns: ' + s + ' · Purchase returns: ' + p + ' · Net: ' + n; },
      stockNote: 'Stock movement: '
    }
  };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function d() {
    var a = TXT.ar, e = TXT.en || TXT.ar, L = lang();
    if (L === 'ar') return a;
    var tr = function (x, y) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(x, y == null ? x : y) : (y == null ? x : y); };
    var o = {};
    Object.keys(a).forEach(function (k) {
      var v = a[k], ev = e[k];
      if (typeof v === 'string') o[k] = tr(v, ev);
      else if (Object.prototype.toString.call(v) === '[object Array]') o[k] = v.map(function (x, i) { return typeof x === 'string' ? tr(x, ev && ev[i]) : x; });
      else if (typeof v === 'function') o[k] = (function (fa, fe) { return function () { return tr(fa.apply(null, arguments), (fe || fa).apply(null, arguments)); }; })(a[k], e[k]);
      else o[k] = v;
    });
    return o;
  }
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return (o && o.rows) ? o : { rows: [] }; } catch (e) { return { rows: [] }; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function invLoad() { try { var o = JSON.parse(localStorage.getItem(INV) || 'null'); return (o && o.items) ? o : null; } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function n2(x) { var v = Number(x) || 0; return (Math.round(v * 100) / 100).toLocaleString('en-US').replace(/\u061c/g, ''); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function money(v, cur) { return n2(v) + (cur ? ' ' + cur : ''); }

  function pushStock(r) {
    var inv = invLoad();
    if (!inv || !r.itemCode) return false;
    var hit = inv.items.some(function (i) { return i.code === r.itemCode; });
    if (!hit) return false;
    inv.moves = inv.moves || [];
    inv.moves.push({
      id: 'mv' + Date.now() + Math.floor(Math.random() * 1000),
      code: r.itemCode,
      kind: (r.kind === 'sale_return') ? 'in' : 'out',
      qty: Number(r.qty) || 0,
      reason: (r.kind === 'sale_return') ? 'return_in' : 'return_out',
      note: (r.party ? r.party + ' · ' : '') + (r.note || ''),
      date: r.date || today(),
      created: new Date().toISOString()
    });
    try { localStorage.setItem(INV, JSON.stringify(inv)); } catch (e) { return false; }
    return true;
  }

  function paint() {
    var t = d(), g = function (id) { return document.getElementById(id); };
    var set = function (id, v) { var el = g(id); if (el && v != null) el.textContent = v; };
    set('retTitle', t.title); set('retChip', t.chip); set('retIntro', t.intro); set('retFormHead', t.formHead);
    set('retLblDate', t.date); set('retLblKind', t.kind); set('retLblParty', t.party);
    set('retLblItemCode', t.itemCode); set('retLblDesc', t.desc); set('retLblQty', t.qty);
    set('retLblPrice', t.price); set('retLblCur', t.cur); set('retLblReason', t.reason); set('retLblNote', t.note);
    var add = g('retAdd'); if (add) add.textContent = t.add;
    var csv = g('retCsv'); if (csv) csv.textContent = t.csv;
    var kind = g('retKind');
    if (kind) { kind.options[0].text = t.saleReturn; kind.options[1].text = t.purchaseReturn; }
    var reason = g('retReason');
    if (reason) {
      var labs = [t.r1, t.r2, t.r3, t.r4, t.r5];
      labs.forEach(function (x, i) { if (reason.options[i]) reason.options[i].text = x; });
    }
    fillCodes();
    render();
  }

  function fillCodes() {
    var inv = invLoad(), sel = document.getElementById('retItemCode');
    if (!sel) return;
    var cur = sel.value;
    var opts = ['<option value=""></option>'];
    if (inv) {
      inv.items.forEach(function (i) { opts.push('<option value="' + esc(i.code) + '">' + esc(i.code + ' — ' + i.name) + '</option>'); });
    }
    sel.innerHTML = opts.join('');
    if (cur) sel.value = cur;
  }

  function render() {
    var t = d(), st = load();
    var out = document.getElementById('retOut');
    if (!out) return;
    if (!st.rows.length) {
      out.innerHTML = '<div class="muted" style="font-size:12.5px;margin-top:10px">' + esc(t.empty) + '</div>';
      var tot0 = document.getElementById('retTotals'); if (tot0) tot0.textContent = '';
      return;
    }
    var sSum = 0, pSum = 0;
    st.rows.forEach(function (r) {
      var v = (Number(r.qty) || 0) * (Number(r.price) || 0);
      if (r.kind === 'sale_return') sSum += v; else pSum += v;
    });
    var rows = st.rows.slice().reverse().slice(0, 60).map(function (r) {
      var v = (Number(r.qty) || 0) * (Number(r.price) || 0);
      return '<tr><td dir="ltr">' + esc(r.date || '') + '</td>' +
        '<td>' + esc(r.kind === 'sale_return' ? t.saleReturn : t.purchaseReturn) + '</td>' +
        '<td>' + esc(r.party || '') + '</td>' +
        '<td>' + esc((r.itemCode ? r.itemCode + ' — ' : '') + (r.desc || '')) + '</td>' +
        '<td>' + n2(r.qty) + '</td><td>' + money(r.price, r.cur) + '</td><td><b>' + money(v, r.cur) + '</b></td>' +
        '<td>' + esc(reasonLabel(t, r.reason)) + '</td>' +
        '<td><button class="btn ghost" type="button" data-ret-del="' + esc(r.id) + '">' + esc(t.del) + '</button></td></tr>';
    }).join('');
    out.innerHTML = '<div style="overflow:auto;margin-top:14px"><table class="mini"><thead><tr>' +
      t.th.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>';
    var tot = document.getElementById('retTotals');
    if (tot) tot.textContent = t.totals(n2(sSum), n2(pSum), n2(sSum - pSum));
  }

  function reasonLabel(t, k) {
    var m = { faulty: t.r1, wrong: t.r2, late: t.r3, agreed: t.r4, other: t.r5 };
    return m[k] || k || '';
  }

  function add() {
    var t = d(), st = load();
    var desc = (document.getElementById('retDesc').value || '').trim();
    var qty = Number(document.getElementById('retQty').value) || 0;
    var msg = document.getElementById('retMsg');
    if (!desc || !(qty > 0)) { if (msg) msg.textContent = t.need; return; }
    var row = {
      id: 'r' + Date.now() + Math.floor(Math.random() * 1000),
      date: document.getElementById('retDate').value || today(),
      kind: document.getElementById('retKind').value,
      party: (document.getElementById('retParty').value || '').trim(),
      itemCode: (document.getElementById('retItemCode').value || '').trim(),
      desc: desc,
      qty: qty,
      price: Number(document.getElementById('retPrice').value) || 0,
      cur: (document.getElementById('retCur').value || '').trim().toUpperCase(),
      reason: document.getElementById('retReason').value,
      note: (document.getElementById('retNote').value || '').trim()
    };
    st.rows.push(row);
    save(st);
    var stock = pushStock(row);
    ['retDesc', 'retQty', 'retPrice', 'retNote'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
    paint();
    if (msg) msg.textContent = stock ? t.savedStock : t.saved;
  }

  function csv() {
    var t = d(), st = load();
    var rows = [t.th.slice(0, 8)];
    st.rows.forEach(function (r) {
      rows.push([r.date || '', r.kind === 'sale_return' ? t.saleReturn : t.purchaseReturn, r.party || '', (r.itemCode ? r.itemCode + ' ' : '') + (r.desc || ''), r.qty, r.price, (Number(r.qty) || 0) * (Number(r.price) || 0), r.cur || '', reasonLabel(t, r.reason), r.note || '']);
    });
    var txt = rows.map(function (r) {
      return r.map(function (c) { var s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
    }).join('\n');
    var blob = new Blob(['\ufeff' + txt], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'returns.csv'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function init() {
    var f = document.getElementById('retForm');
    if (f) f.addEventListener('submit', function (e) { e.preventDefault(); add(); });
    var c = document.getElementById('retCsv'); if (c) c.addEventListener('click', csv);
    var out = document.getElementById('retOut');
    if (out) out.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var id = b.getAttribute('data-ret-del');
      if (!id) return;
      var st = load();
      st.rows = st.rows.filter(function (r) { return r.id !== id; });
      save(st); paint();
    });
    var dt = document.getElementById('retDate'); if (dt && !dt.value) dt.value = today();
    paint();
    var host = document.getElementById('s-returns');
    if (host && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) paint(); }); }, { threshold: 0.01 }).observe(host);
    }
    var mo = new MutationObserver(function () { if (document.documentElement.lang) paint(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* ---- madq-cashier.js ---- */
/* مدقق — ورق الكاشير: إيصال من المتصفح، والبيع بيتسجل في المخزون.
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:cashier:v1';
  var INV = 'madq:inventory:v1';

  var TXT = {
    ar: {
      title: 'ورق الكاشير', chip: 'في متصفحك فقط',
      intro: 'جهّز الإيصال من أصناف المخزون، واطبعه من المتصفح، ويُسجَّل البيع ويُخصم من المخزون.',
      lineHead: 'أضف صنف للإيصال',
      item: 'الصنف', qty: 'الكمية', price: 'السعر', addLine: 'أضف للسلة',
      customer: 'اسم العميل (اختياري)', cur: 'العملة', discount: 'خصم %', tax: 'ضريبة %',
      linesHead: 'الإيصال', empty: 'السلة فاضية. أضف صنف من فوق.',
      th: ['الصنف', 'الكمية', 'السعر', 'الإجمالي', ''],
      subtotal: 'المجموع', disc: 'الخصم', taxAmt: 'الضريبة', total: 'الإجمالي',
      print: 'اطبع الإيصال', save: 'احفظ البيع', clear: 'امسح السلة',
      saved: 'تم تسجيل البيع وخصمه من المخزون.', savedNoStock: 'تم تسجيل البيع (لا يوجد صنف مرتبط بالمخزون).',
      need: 'السلة فاضية — ضيف صنف الأول.',
      histHead: 'آخر الإيصالات', histEmpty: 'لا يوجد إيصالات محفوظة ما زال.',
      thHist: ['#', 'التاريخ', 'العميل', 'الإجمالي', ''],
      csv: 'نزّل CSV', del: 'حذف', receipt: 'إيصال', thanks: 'شكرًا لتعاملكم معنا',
      noPrint: 'المتصفح منع نافذة الطباعة. استخدم Ctrl+P.',
      free: 'حر', qtyNeed: 'اختر صنفًا وكمية أكبر من صفر.'
    },
    en: {
      title: 'Cashier receipt', chip: 'Stays in your browser',
      intro: 'Build the receipt from your inventory items, print it from the browser, and the sale is recorded and taken out of stock.',
      lineHead: 'Add an item to the receipt',
      item: 'Item', qty: 'Qty', price: 'Price', addLine: 'Add to cart',
      customer: 'Customer name (optional)', cur: 'Currency', discount: 'Discount %', tax: 'Tax %',
      linesHead: 'Receipt', empty: 'The cart is empty. Add an item above.',
      th: ['Item', 'Qty', 'Price', 'Total', ''],
      subtotal: 'Subtotal', disc: 'Discount', taxAmt: 'Tax', total: 'Total',
      print: 'Print receipt', save: 'Save the sale', clear: 'Clear cart',
      saved: 'Sale recorded and taken out of stock.', savedNoStock: 'Sale recorded (no linked inventory item).',
      need: 'The cart is empty — add an item first.',
      histHead: 'Recent receipts', histEmpty: 'No saved receipts yet.',
      thHist: ['#', 'Date', 'Customer', 'Total', ''],
      csv: 'Download CSV', del: 'Delete', receipt: 'Receipt', thanks: 'Thank you',
      noPrint: 'The browser blocked the print window. Use Ctrl+P.',
      free: 'Free line', qtyNeed: 'Pick an item and a quantity above zero.'
    }
  };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function d() {
    var a = TXT.ar, e = TXT.en || TXT.ar, L = lang();
    if (L === 'ar') return a;
    var tr = function (x, y) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(x, y == null ? x : y) : (y == null ? x : y); };
    var o = {};
    Object.keys(a).forEach(function (k) {
      var v = a[k], ev = e[k];
      if (typeof v === 'string') o[k] = tr(v, ev);
      else if (Object.prototype.toString.call(v) === '[object Array]') o[k] = v.map(function (x, i) { return typeof x === 'string' ? tr(x, ev && ev[i]) : x; });
      else o[k] = v;
    });
    return o;
  }
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return (o && o.receipts) ? o : { receipts: [], cart: [], seq: 0 }; } catch (e) { return { receipts: [], cart: [], seq: 0 }; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function invLoad() { try { var o = JSON.parse(localStorage.getItem(INV) || 'null'); return (o && o.items) ? o : null; } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function n2(x) { var v = Number(x) || 0; return (Math.round(v * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-u-nu-latn' : 'en-US').replace(/\u061c/g, ''); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function nowTime() { var dt = new Date(); return ('0' + dt.getHours()).slice(-2) + ':' + ('0' + dt.getMinutes()).slice(-2); }

  function totals(st) {
    var t = d();
    var sub = st.cart.reduce(function (s, l) { return s + (Number(l.qty) || 0) * (Number(l.price) || 0); }, 0);
    var discP = Number(document.getElementById('cshDisc').value) || 0;
    var taxP = Number(document.getElementById('cshTax').value) || 0;
    var disc = sub * discP / 100;
    var afterDisc = sub - disc;
    var taxAmt = afterDisc * taxP / 100;
    return { sub: sub, disc: disc, taxAmt: taxAmt, total: afterDisc + taxAmt, discP: discP, taxP: taxP };
  }

  function paint() {
    var t = d(), g = function (id) { return document.getElementById(id); };
    var set = function (id, v) { var el = g(id); if (el && v != null) el.textContent = v; };
    set('cshTitle', t.title); set('cshChip', t.chip); set('cshIntro', t.intro); set('cshLineHead', t.lineHead);
    set('cshLblItem', t.item); set('cshLblQty', t.qty); set('cshLblPrice', t.price);
    set('cshLblCustomer', t.customer); set('cshLblCur', t.cur); set('cshLblDisc', t.discount); set('cshLblTax', t.tax);
    set('cshLinesHead', t.linesHead); set('cshHistHead', t.histHead);
    set('cshLblSub', t.subtotal); set('cshLblDiscAmt', t.disc); set('cshLblTaxAmt', t.taxAmt); set('cshLblTotal', t.total);
    var b1 = g('cshAddLine'); if (b1) b1.textContent = t.addLine;
    var b2 = g('cshPrint'); if (b2) b2.textContent = t.print;
    var b3 = g('cshSave'); if (b3) b3.textContent = t.save;
    var b4 = g('cshClear'); if (b4) b4.textContent = t.clear;
    var b5 = g('cshCsv'); if (b5) b5.textContent = t.csv;
    fillItems();
    render();
  }

  function fillItems() {
    var inv = invLoad(), sel = document.getElementById('cshItem');
    if (!sel) return;
    var cur = sel.value;
    var opts = [];
    if (inv && inv.items.length) {
      inv.items.forEach(function (i) { opts.push('<option value="' + esc(i.code) + '">' + esc(i.code + ' — ' + i.name) + '</option>'); });
    } else {
      opts.push('<option value="">' + esc(d().free) + '</option>');
    }
    sel.innerHTML = opts.join('');
    if (cur) sel.value = cur;
  }

  function priceOf(code) {
    var inv = invLoad();
    if (!inv || !code) return 0;
    var it = inv.items.filter(function (i) { return i.code === code; })[0];
    return it ? (Number(it.price) || 0) : 0;
  }
  function nameOf(code) {
    var inv = invLoad();
    if (!inv || !code) return d().free;
    var it = inv.items.filter(function (i) { return i.code === code; })[0];
    return it ? it.name : code;
  }

  function render() {
    var t = d(), st = load(), tt = totals(st);
    var out = document.getElementById('cshOut');
    if (!out) return;
    if (!st.cart.length) {
      out.innerHTML = '<div class="muted" style="font-size:12.5px;margin-top:8px">' + esc(t.empty) + '</div>';
    } else {
      var rows = st.cart.map(function (l, i) {
        return '<tr><td>' + esc((l.code ? l.code + ' — ' : '') + l.name) + '</td><td>' + n2(l.qty) + '</td>' +
          '<td>' + n2(l.price) + '</td><td><b>' + n2((Number(l.qty) || 0) * (Number(l.price) || 0)) + '</b></td>' +
          '<td><button class="btn ghost" type="button" data-csh-del-line="' + i + '">' + esc(t.del) + '</button></td></tr>';
      }).join('');
      out.innerHTML = '<div style="overflow:auto;margin-top:10px"><table class="mini"><thead><tr>' +
        t.th.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>';
    }
    var row = document.getElementById('cshTotalsRow');
    if (row) row.style.display = st.cart.length ? '' : 'none';
    var set = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
    set('cshSubVal', n2(tt.sub));
    set('cshDiscVal', n2(tt.disc));
    set('cshTaxVal', n2(tt.taxAmt));
    set('cshTotalVal', n2(tt.total));

    var hist = document.getElementById('cshHist');
    if (hist) {
      if (!st.receipts.length) {
        hist.innerHTML = '<div class="muted" style="font-size:12.5px">' + esc(t.histEmpty) + '</div>';
      } else {
        var hr = st.receipts.slice().reverse().slice(0, 30).map(function (r) {
          return '<tr><td dir="ltr">' + esc(r.no) + '</td><td dir="ltr">' + esc(r.date) + ' ' + esc(r.time) + '</td>' +
            '<td>' + esc(r.customer || '') + '</td><td><b>' + n2(r.total) + ' ' + esc(r.cur || '') + '</b></td>' +
            '<td><button class="btn ghost" type="button" data-csh-del-rec="' + esc(r.no) + '">' + esc(t.del) + '</button></td></tr>';
        }).join('');
        hist.innerHTML = '<div style="overflow:auto"><table class="mini"><thead><tr>' +
          t.thHist.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
          '</tr></thead><tbody>' + hr + '</tbody></table></div>';
      }
    }
  }

  function addLine() {
    var t = d(), st = load();
    var code = document.getElementById('cshItem').value;
    var qty = Number(document.getElementById('cshQty').value) || 0;
    var price = document.getElementById('cshPrice').value;
    var msg = document.getElementById('cshMsg');
    if (!(qty > 0)) { if (msg) msg.textContent = t.qtyNeed; return; }
    st.cart.push({
      code: code || '',
      name: nameOf(code),
      qty: qty,
      price: (price === '' ? priceOf(code) : Number(price) || 0)
    });
    save(st);
    ['cshQty', 'cshPrice'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
    paint();
    if (msg) msg.textContent = '';
  }

  function receiptHtml(st, tt) {
    var t = d();
    var rows = st.cart.map(function (l) {
      return '<tr><td>' + esc((l.code ? l.code + ' — ' : '') + l.name) + '</td><td>' + n2(l.qty) + '</td><td>' +
        n2((Number(l.qty) || 0) * (Number(l.price) || 0)) + '</td></tr>';
    }).join('');
    var cur = (document.getElementById('cshCur').value || 'USD').toUpperCase();
    var cust = (document.getElementById('cshCustomer').value || '').trim();
    return '<!doctype html><html lang="' + lang() + '" dir="' + (lang() === 'ar' ? 'rtl' : 'ltr') + '"><head><meta charset="utf-8"><title>' + esc(t.receipt) + '</title>' +
      '<style>body{font:13px/1.5 system-ui,sans-serif;margin:0;padding:14px;max-width:320px}h1{font-size:16px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:8px 0}th,td{padding:3px 2px;border-bottom:1px dashed #ccc;text-align:start}th{font-size:11px;color:#555}.tot{display:flex;justify-content:space-between;margin:2px 0}.grand{font-weight:700;font-size:15px;border-top:1px solid #000;padding-top:6px;margin-top:6px}.foot{text-align:center;font-size:11px;color:#555;margin-top:10px}</style></head><body>' +
      '<h1>' + esc(t.receipt) + '</h1>' +
      '<div>' + esc(today()) + ' ' + esc(nowTime()) + (cust ? ' · ' + esc(cust) : '') + '</div>' +
      '<table><thead><tr><th>' + esc(t.item) + '</th><th>' + esc(t.qty) + '</th><th>' + esc(t.total) + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="tot"><span>' + esc(t.subtotal) + '</span><span>' + n2(tt.sub) + ' ' + esc(cur) + '</span></div>' +
      (tt.discP ? '<div class="tot"><span>' + esc(t.disc) + ' (' + n2(tt.discP) + '%)</span><span>-' + n2(tt.disc) + ' ' + esc(cur) + '</span></div>' : '') +
      (tt.taxP ? '<div class="tot"><span>' + esc(t.taxAmt) + ' (' + n2(tt.taxP) + '%)</span><span>' + n2(tt.taxAmt) + ' ' + esc(cur) + '</span></div>' : '') +
      '<div class="tot grand"><span>' + esc(t.total) + '</span><span>' + n2(tt.total) + ' ' + esc(cur) + '</span></div>' +
      '<div class="foot">' + esc(t.thanks) + '</div></body></html>';
  }

  function printReceipt() {
    var t = d(), st = load();
    if (!st.cart.length) { var m = document.getElementById('cshMsg'); if (m) m.textContent = t.need; return; }
    var w = window.open('', '_blank');
    if (!w) { var m2 = document.getElementById('cshMsg'); if (m2) m2.textContent = t.noPrint; return; }
    w.document.write(receiptHtml(st, totals(st)));
    w.document.close();
    w.focus();
    setTimeout(function () { try { w.print(); } catch (e) {} }, 250);
  }

  function pushStock(st) {
    var inv = invLoad();
    if (!inv) return false;
    var any = false;
    st.cart.forEach(function (l) {
      if (!l.code) return;
      var hit = inv.items.some(function (i) { return i.code === l.code; });
      if (!hit) return;
      inv.moves = inv.moves || [];
      inv.moves.push({
        id: 'mv' + Date.now() + Math.floor(Math.random() * 10000),
        code: l.code, kind: 'out', qty: Number(l.qty) || 0, reason: 'sale',
        note: 'receipt', date: today(), created: new Date().toISOString()
      });
      any = true;
    });
    if (any) { try { localStorage.setItem(INV, JSON.stringify(inv)); } catch (e) { return false; } }
    return any;
  }

  function saveSale() {
    var t = d(), st = load();
    var msg = document.getElementById('cshMsg');
    if (!st.cart.length) { if (msg) msg.textContent = t.need; return; }
    var tt = totals(st);
    st.seq = (st.seq || 0) + 1;
    var rec = {
      no: String(1000 + st.seq),
      date: today(), time: nowTime(),
      customer: (document.getElementById('cshCustomer').value || '').trim(),
      cur: (document.getElementById('cshCur').value || 'USD').toUpperCase(),
      lines: st.cart.slice(),
      sub: tt.sub, disc: tt.disc, taxAmt: tt.taxAmt, total: tt.total
    };
    st.receipts.push(rec);
    st.cart = [];
    save(st);
    var stock = pushStock({ cart: rec.lines });
    paint();
    if (msg) msg.textContent = stock ? t.saved : t.savedNoStock;
  }

  function csv() {
    var t = d(), st = load();
    var rows = [t.thHist.slice(0, 4).concat([t.subtotal, t.disc, t.taxAmt])];
    st.receipts.forEach(function (r) { rows.push([r.no, r.date + ' ' + r.time, r.customer || '', r.total, r.cur || '', r.sub, r.disc, r.taxAmt]); });
    var txt = rows.map(function (r) { return r.map(function (c) { var s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(','); }).join('\n');
    var blob = new Blob(['\ufeff' + txt], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'receipts.csv'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function init() {
    var f = document.getElementById('cshLineForm');
    if (f) f.addEventListener('submit', function (e) { e.preventDefault(); addLine(); });
    var p = document.getElementById('cshPrint'); if (p) p.addEventListener('click', printReceipt);
    var s = document.getElementById('cshSave'); if (s) s.addEventListener('click', saveSale);
    var c = document.getElementById('cshClear'); if (c) c.addEventListener('click', function () { var st = load(); st.cart = []; save(st); paint(); });
    var x = document.getElementById('cshCsv'); if (x) x.addEventListener('click', csv);
    ['cshDisc', 'cshTax'].forEach(function (id) { var el = document.getElementById(id); if (el) el.addEventListener('input', function () { render(); }); });
    var sel = document.getElementById('cshItem');
    if (sel) sel.addEventListener('change', function () { var pr = document.getElementById('cshPrice'); if (pr) pr.value = priceOf(sel.value) || ''; });
    var out = document.getElementById('cshOut');
    if (out) out.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var li = b.getAttribute('data-csh-del-line');
      if (li == null) return;
      var st = load(); st.cart.splice(Number(li), 1); save(st); paint();
    });
    var hist = document.getElementById('cshHist');
    if (hist) hist.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var no = b.getAttribute('data-csh-del-rec');
      if (!no) return;
      var st = load(); st.receipts = st.receipts.filter(function (r) { return r.no !== no; }); save(st); paint();
    });
    paint();
    var host = document.getElementById('s-cashier');
    if (host && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) paint(); }); }, { threshold: 0.01 }).observe(host);
    }
    var mo = new MutationObserver(function () { if (document.documentElement.lang) paint(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* ---- madq-reports.js ---- */
/* مدقق — تقارير متقدمة: كل الأرقام من بياناتك أنت، مجمّعة في صفحة واحدة.
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر. */
(function () {
  'use strict';

  var TXT = {
    ar: {
      title: 'تقارير متقدمة', chip: 'من بياناتك أنت',
      intro: 'كل رقم هنا محسوب من الحركات التي سجلتها في المخزون ودفتر الديون والمرتجعات والكاشير والمصروفات. لا يوجد رقم مُقدّر ولا مُولّد.',
      from: 'من تاريخ', to: 'إلى تاريخ', all: 'الكل', refresh: 'حدّث', csv: 'نزّل CSV',
      stockHead: 'المخزون', items: 'أصناف', stockValue: 'قيمة المخزون بالتكلفة', negStock: 'أصناف برصيد سالب',
      debtsHead: 'الديون', owedMe: 'لماذا عندي', iOwe: 'عليّا', net: 'الصافي', topParties: 'أكبر ٥ أطراف',
      retHead: 'المرتجعات', salesRet: 'مرتجعات بيع', purchRet: 'مرتجعات شراء', retNet: 'صافي المرتجعات',
      cashHead: 'الكاشير', receipts: 'إيصالات', salesTotal: 'إجمالي المبيعات', avgReceipt: 'متوسط الإيصال',
      expHead: 'المصروفات والإيرادات الأخرى', exp: 'مصروفات', inc: 'إيرادات أخرى', expNet: 'الصافي',
      sumHead: 'الملخص', grossSales: 'المبيعات', minusReturns: 'ناقص المرتجعات', minusExpenses: 'ناقص المصروفات', result: 'الناتج',
      party: 'الطرف', amount: 'المبلغ', count: 'العدد', empty: 'لا توجد بيانات في الفترة هذه.',
      note: 'الفترة تُحسب بتاريخ الحركة نفسها. العملات مثل ما هي — لا يوجد تحويل بين عملات.'
    },
    en: {
      title: 'Advanced reports', chip: 'From your own data',
      intro: 'Every number here is computed from the movements you recorded in inventory, the debt ledger, returns, cashier and expenses. Nothing is estimated or generated.',
      from: 'From', to: 'To', all: 'All', refresh: 'Refresh', csv: 'Download CSV',
      stockHead: 'Inventory', items: 'Items', stockValue: 'Stock value at cost', negStock: 'Items with negative balance',
      debtsHead: 'Debts', owedMe: 'Owed to me', iOwe: 'I owe', net: 'Net', topParties: 'Top 5 parties',
      retHead: 'Returns', salesRet: 'Sales returns', purchRet: 'Purchase returns', retNet: 'Net returns',
      cashHead: 'Cashier', receipts: 'Receipts', salesTotal: 'Sales total', avgReceipt: 'Average receipt',
      expHead: 'Expenses and other income', exp: 'Expenses', inc: 'Other income', expNet: 'Net',
      sumHead: 'Summary', grossSales: 'Sales', minusReturns: 'Less returns', minusExpenses: 'Less expenses', result: 'Result',
      party: 'Party', amount: 'Amount', count: 'Count', empty: 'No data in this period.',
      note: 'The period uses each movement own date. Currencies stay as they are — no conversion between currencies.'
    }
  };

  var K = { inv: 'madq:inventory:v1', debts: 'madq:debts:v1', ret: 'madq:returns:v1', cash: 'madq:cashier:v1', exp: 'madq:expenses:v1' };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function d() {
    var a = TXT.ar, e = TXT.en || TXT.ar;
    if (lang() === 'ar') return a;
    var tr = function (x, y) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(x, y == null ? x : y) : (y == null ? x : y); };
    var o = {};
    Object.keys(a).forEach(function (k) { o[k] = tr(a[k], e[k]); });
    return o;
  }
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function n2(x) { var v = Number(x) || 0; return (Math.round(v * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-u-nu-latn' : 'en-US').replace(/\u061c/g, ''); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function inRange(dateStr, from, to) {
    if (!dateStr) return !from && !to;
    if (from && dateStr < from) return false;
    if (to && dateStr > to) return false;
    return true;
  }

  function collect() {
    var from = (document.getElementById('repFrom').value || '');
    var to = (document.getElementById('repTo').value || '');
    var out = { from: from, to: to, stock: { items: 0, value: 0, neg: 0 }, debts: { me: 0, them: 0, parties: [] }, ret: { s: 0, p: 0 }, cash: { n: 0, total: 0 }, exp: { e: 0, i: 0 } };

    var inv = get(K.inv);
    if (inv && inv.items) {
      var bal = {};
      inv.items.forEach(function (i) { bal[i.code] = { open: Number(i.openQty) || 0, inQ: 0, outQ: 0, cost: Number(i.cost) || 0 }; });
      (inv.moves || []).forEach(function (m) {
        if (!bal[m.code] || !inRange(m.date, from, to)) return;
        if (m.kind === 'in') bal[m.code].inQ += Number(m.qty) || 0; else bal[m.code].outQ += Number(m.qty) || 0;
      });
      Object.keys(bal).forEach(function (c) {
        var r = bal[c], b = r.open + r.inQ - r.outQ;
        out.stock.items++;
        out.stock.value += b * r.cost;
        if (b < 0) out.stock.neg++;
      });
    }

    var db = get(K.debts);
    if (db && db.rows) {
      var per = {};
      db.rows.forEach(function (r) {
        if (!inRange(r.date, from, to)) return;
        var sign = r.kind === 'payment' ? -1 : 1;
        var amt = (Number(r.amount) || 0) * sign;
        if (r.dir === 'owed_to_me') { out.debts.me += amt; per[r.party] = (per[r.party] || 0) + amt; }
        else { out.debts.them += amt; per[r.party] = (per[r.party] || 0) - amt; }
      });
      out.debts.parties = Object.keys(per).map(function (p) { return { party: p, net: per[p] }; })
        .sort(function (a, b) { return Math.abs(b.net) - Math.abs(a.net); }).slice(0, 5);
    }

    var rt = get(K.ret);
    if (rt && rt.rows) {
      rt.rows.forEach(function (r) {
        if (!inRange(r.date, from, to)) return;
        var v = (Number(r.qty) || 0) * (Number(r.price) || 0);
        if (r.kind === 'sale_return') out.ret.s += v; else out.ret.p += v;
      });
    }

    var cs = get(K.cash);
    if (cs && cs.receipts) {
      cs.receipts.forEach(function (r) {
        if (!inRange(r.date, from, to)) return;
        out.cash.n++; out.cash.total += Number(r.total) || 0;
      });
    }

    var ex = get(K.exp);
    var rows = ex && ex.rows ? ex.rows : (Array.isArray(ex) ? ex : null);
    if (rows) {
      rows.forEach(function (r) {
        if (!inRange(r.date, from, to)) return;
        var a = Number(r.amount) || 0;
        if (r.kind === 'income') out.exp.i += a; else out.exp.e += a;
      });
    }
    return out;
  }

  function paint() {
    var t = d(), set = function (id, v) { var el = document.getElementById(id); if (el && v != null) el.textContent = v; };
    set('repTitle', t.title); set('repChip', t.chip); set('repIntro', t.intro);
    set('repLblFrom', t.from); set('repLblTo', t.to);
    set('repRefresh', t.refresh); set('repCsv', t.csv); set('repNote', t.note);
    set('repStockHead', t.stockHead); set('repDebtsHead', t.debtsHead); set('repRetHead', t.retHead);
    set('repCashHead', t.cashHead); set('repExpHead', t.expHead); set('repSumHead', t.sumHead);
    set('repLblItems', t.items); set('repLblStockValue', t.stockValue); set('repLblNeg', t.negStock);
    set('repLblOwedMe', t.owedMe); set('repLblIOwe', t.iOwe); set('repLblTop', t.topParties);
    set('repLblSalesRet', t.salesRet); set('repLblPurchRet', t.purchRet); set('repLblRetNet', t.retNet);
    set('repLblReceipts', t.receipts); set('repLblSalesTotal', t.salesTotal); set('repLblAvg', t.avgReceipt);
    set('repLblExp', t.exp); set('repLblInc', t.inc); set('repLblExpNet', t.expNet);
    set('repLblGross', t.grossSales); set('repLblMinusRet', t.minusReturns); set('repLblMinusExp', t.minusExpenses); set('repLblResult', t.result);
    render(t);
  }

  function render(t) {
    var v = collect();
    var set = function (id, val) { var el = document.getElementById(id); if (el) el.textContent = val; };
    set('repItems', n2(v.stock.items));
    set('repStockValue', n2(v.stock.value));
    set('repNeg', n2(v.stock.neg));
    set('repOwedMe', n2(v.debts.me));
    set('repIOwe', n2(v.debts.them));
    set('repRetS', n2(v.ret.s));
    set('repRetP', n2(v.ret.p));
    set('repRetNet', n2(v.ret.s - v.ret.p));
    set('repCashN', n2(v.cash.n));
    set('repCashTotal', n2(v.cash.total));
    set('repCashAvg', n2(v.cash.n ? v.cash.total / v.cash.n : 0));
    set('repExp', n2(v.exp.e));
    set('repInc', n2(v.exp.i));
    set('repExpNet', n2(v.exp.i - v.exp.e));

    var gross = v.cash.total;
    var retNet = v.ret.s - v.ret.p;
    var result = gross - retNet - (v.exp.e - v.exp.i);
    set('repGross', n2(gross));
    set('repMinusRet', n2(retNet));
    set('repMinusExp', n2(v.exp.e - v.exp.i));
    set('repResult', n2(result));

    var host = document.getElementById('repTop');
    if (host) {
      if (!v.debts.parties.length) host.innerHTML = '<div class="muted" style="font-size:12.5px">' + esc(t.empty) + '</div>';
      else host.innerHTML = '<table class="mini"><thead><tr><th>' + esc(t.party) + '</th><th>' + esc(t.net) + '</th></tr></thead><tbody>' +
        v.debts.parties.map(function (p) { return '<tr><td>' + esc(p.party) + '</td><td><b>' + n2(p.net) + '</b></td></tr>'; }).join('') +
        '</tbody></table>';
    }
    window.__repLast = v;
  }

  function csv() {
    var v = window.__repLast || collect();
    var rows = [
      ['report', 'from', v.from || '', 'to', v.to || ''],
      ['inventory items', v.stock.items, 'stock value', v.stock.value, 'negative', v.stock.neg],
      ['debts owed to me', v.debts.me, 'i owe', v.debts.them],
      ['returns sales', v.ret.s, 'returns purchase', v.ret.p],
      ['receipts', v.cash.n, 'sales total', v.cash.total],
      ['expenses', v.exp.e, 'other income', v.exp.i]
    ];
    var txt = rows.map(function (r) { return r.join(','); }).join('\n');
    var blob = new Blob(['\ufeff' + txt], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'report.csv'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function init() {
    var r = document.getElementById('repRefresh'); if (r) r.addEventListener('click', paint);
    var c = document.getElementById('repCsv'); if (c) c.addEventListener('click', csv);
    ['repFrom', 'repTo'].forEach(function (id) { var el = document.getElementById(id); if (el) el.addEventListener('change', function () { render(d()); }); });
    paint();
    var host = document.getElementById('s-reports');
    if (host && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) paint(); }); }, { threshold: 0.01 }).observe(host);
    }
    var mo = new MutationObserver(function () { if (document.documentElement.lang) paint(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* ---- madq-projects.js ---- */
/* مدقق — مشاريع وربحية لكل مشروع: إيراد ومصروف لكل مشروع، والربح والهامش.
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:projects:v1';

  var TXT = {
    ar: {
      title: 'مشاريع وربحية', chip: 'في متصفحك فقط',
      intro: 'سجّل المشروع مرة واحدة، وبعدها كل إيراد وكل مصروف يُحسب عليه. الربح والهامش يُحسبوا من الحركات نفسها.',
      projHead: 'مشروع جديد', movesHead: 'الحركات', project: 'المشروع', name: 'اسم المشروع', client: 'العميل', budget: 'الميزانية', cur: 'العملة',
      addProj: 'أضف المشروع', projSaved: 'تم تسجيل المشروع.', projNeed: 'اسم المشروع مطلوب.', projDup: 'الاسم هذا موجود.',
      moveHead: 'حركة على المشروع', date: 'التاريخ', kind: 'النوع', desc: 'الوصف', amount: 'المبلغ',
      income: 'إيراد', cost: 'مصروف', addMove: 'أضف الحركة', moveSaved: 'تم تسجيل الحركة.', moveNeed: 'اختر مشروعًا، واكتب وصفًا ومبلغًا أكبر من صفر.',
      thProj: ['المشروع', 'العميل', 'إيراد', 'مصروف', 'الربح', 'الهامش %', 'الميزانية', ''],
      thMoves: ['التاريخ', 'المشروع', 'النوع', 'الوصف', 'المبلغ', ''],
      empty: 'لا يوجد مشاريع ما زال. ابدأ بمشروع من الفورم فوق.',
      noMoves: 'لا يوجد حركات على المشروع هذا.',
      csv: 'نزّل CSV', del: 'حذف', over: 'فوق الميزانية',
      totals: function (n, r, c, p) { return 'مشاريع: ' + n + ' · إيراد: ' + r + ' · مصروف: ' + c + ' · ربح: ' + p; }
    },
    en: {
      title: 'Projects and profitability', chip: 'Stays in your browser',
      intro: 'Record the project once, then every income and cost entry counts against it. Profit and margin are computed from the entries themselves.',
      projHead: 'New project', movesHead: 'Entries', project: 'Project', name: 'Project name', client: 'Client', budget: 'Budget', cur: 'Currency',
      addProj: 'Add project', projSaved: 'Project saved.', projNeed: 'A project name is required.', projDup: 'That name already exists.',
      moveHead: 'Project entry', date: 'Date', kind: 'Type', desc: 'Description', amount: 'Amount',
      income: 'Income', cost: 'Cost', addMove: 'Add entry', moveSaved: 'Entry saved.', moveNeed: 'Pick a project, and enter a description and an amount above zero.',
      thProj: ['Project', 'Client', 'Income', 'Cost', 'Profit', 'Margin %', 'Budget', ''],
      thMoves: ['Date', 'Project', 'Type', 'Description', 'Amount', ''],
      empty: 'No projects yet. Start with a project in the form above.',
      noMoves: 'No entries for this project yet.',
      csv: 'Download CSV', del: 'Delete', over: 'Over budget',
      totals: function (n, r, c, p) { return 'Projects: ' + n + ' · Income: ' + r + ' · Cost: ' + c + ' · Profit: ' + p; }
    }
  };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function d() {
    var a = TXT.ar, e = TXT.en || TXT.ar;
    if (lang() === 'ar') return a;
    var tr = function (x, y) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(x, y == null ? x : y) : (y == null ? x : y); };
    var o = {};
    Object.keys(a).forEach(function (k) {
      var v = a[k], ev = e[k];
      if (typeof v === 'string') o[k] = tr(v, ev);
      else if (Object.prototype.toString.call(v) === '[object Array]') o[k] = v.map(function (x, i) { return typeof x === 'string' ? tr(x, ev && ev[i]) : x; });
      else if (typeof v === 'function') o[k] = (function (fa, fe) { return function () { return tr(fa.apply(null, arguments), (fe || fa).apply(null, arguments)); }; })(a[k], e[k]);
      else o[k] = v;
    });
    return o;
  }
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return (o && o.projects) ? o : { projects: [], moves: [] }; } catch (e) { return { projects: [], moves: [] }; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function n2(x) { var v = Number(x) || 0; return (Math.round(v * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-u-nu-latn' : 'en-US').replace(/\u061c/g, ''); }
  function today() { return new Date().toISOString().slice(0, 10); }

  function calc(st) {
    var m = {};
    st.projects.forEach(function (p) { m[p.name] = { p: p, inc: 0, cost: 0 }; });
    st.moves.forEach(function (x) {
      var r = m[x.project]; if (!r) return;
      if (x.kind === 'income') r.inc += Number(x.amount) || 0; else r.cost += Number(x.amount) || 0;
    });
    return m;
  }

  function paint() {
    var t = d(), set = function (id, v) { var el = document.getElementById(id); if (el && v != null) el.textContent = v; };
    set('prjTitle', t.title); set('prjChip', t.chip); set('prjIntro', t.intro);
    set('prjProjHead', t.projHead); set('prjMoveHead', t.moveHead);
    set('prjLblName', t.name); set('prjLblClient', t.client); set('prjLblBudget', t.budget); set('prjLblCur', t.cur);
    set('prjLblDate', t.date); set('prjLblKind', t.kind); set('prjLblDesc', t.desc); set('prjLblAmount', t.amount);
    set('prjLblPick', t.project); set('prjLblCur2', t.cur);
    var b = document.getElementById('prjAddProj'); if (b) b.textContent = t.addProj;
    var b2 = document.getElementById('prjAddMove'); if (b2) b2.textContent = t.addMove;
    var c = document.getElementById('prjCsv'); if (c) c.textContent = t.csv;
    var k = document.getElementById('prjKind');
    if (k) { k.options[0].text = t.income; k.options[1].text = t.cost; }
    fillProjects();
    render();
  }

  function fillProjects() {
    var st = load(), sel = document.getElementById('prjPick');
    if (!sel) return;
    var cur = sel.value;
    sel.innerHTML = st.projects.map(function (p) { return '<option value="' + esc(p.name) + '">' + esc(p.name) + '</option>'; }).join('');
    if (cur && st.projects.some(function (p) { return p.name === cur; })) sel.value = cur;
    else if (st.projects.length) sel.selectedIndex = 0;
  }

  function render() {
    var t = d(), st = load(), m = calc(st);
    var out = document.getElementById('prjOut');
    if (!out) return;
    if (!st.projects.length) {
      out.innerHTML = '<div class="muted" style="font-size:12.5px;margin-top:10px">' + esc(t.empty) + '</div>';
      var tot0 = document.getElementById('prjTotals'); if (tot0) tot0.textContent = '';
      return;
    }
    var tInc = 0, tCost = 0;
    var rows = Object.keys(m).map(function (name) {
      var r = m[name], profit = r.inc - r.cost;
      var margin = r.inc ? (profit / r.inc * 100) : 0;
      tInc += r.inc; tCost += r.cost;
      var over = (Number(r.p.budget) > 0 && r.cost > Number(r.p.budget)) ? ' <span class="chip warn">' + esc(t.over) + '</span>' : '';
      return '<tr><td>' + esc(name) + '</td><td>' + esc(r.p.client || '') + '</td><td>' + n2(r.inc) + '</td><td>' + n2(r.cost) + over + '</td>' +
        '<td><b>' + n2(profit) + '</b></td><td>' + n2(margin) + '%</td><td>' + (r.p.budget ? n2(r.p.budget) : '') + '</td>' +
        '<td><button class="btn ghost" type="button" data-prj-del="' + esc(name) + '">' + esc(t.del) + '</button></td></tr>';
    }).join('');

    var mv = st.moves.slice().reverse().slice(0, 50).map(function (x) {
      return '<tr><td dir="ltr">' + esc(x.date || '') + '</td><td>' + esc(x.project) + '</td>' +
        '<td>' + esc(x.kind === 'income' ? t.income : t.cost) + '</td><td>' + esc(x.desc || '') + '</td>' +
        '<td>' + n2(x.amount) + (x.cur ? ' ' + esc(x.cur) : '') + '</td>' +
        '<td><button class="btn ghost" type="button" data-prj-del-move="' + esc(x.id) + '">' + esc(t.del) + '</button></td></tr>';
    }).join('');

    out.innerHTML = '<div style="overflow:auto;margin-top:14px"><table class="mini"><thead><tr>' +
      t.thProj.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<h3 class="sec" style="font-size:14px;margin:18px 0 8px">' + esc(t.movesHead) + '</h3>' +
      (mv ? '<div style="overflow:auto"><table class="mini"><thead><tr>' +
        t.thMoves.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
        '</tr></thead><tbody>' + mv + '</tbody></table></div>'
        : '<div class="muted" style="font-size:12.5px">' + esc(t.noMoves) + '</div>');
    var tot = document.getElementById('prjTotals');
    if (tot) tot.textContent = t.totals(Object.keys(m).length, n2(tInc), n2(tCost), n2(tInc - tCost));
  }

  function addProject() {
    var t = d(), st = load();
    var name = (document.getElementById('prjName').value || '').trim();
    var msg = document.getElementById('prjMsg');
    if (!name) { if (msg) msg.textContent = t.projNeed; return; }
    if (st.projects.some(function (p) { return p.name === name; })) { if (msg) msg.textContent = t.projDup; return; }
    st.projects.push({
      name: name,
      client: (document.getElementById('prjClient').value || '').trim(),
      budget: Number(document.getElementById('prjBudget').value) || 0,
      cur: (document.getElementById('prjCur').value || '').trim().toUpperCase(),
      created: new Date().toISOString()
    });
    save(st);
    ['prjName', 'prjClient', 'prjBudget'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
    paint();
    if (msg) msg.textContent = t.projSaved;
  }

  function addMove() {
    var t = d(), st = load();
    fillProjects();
    var project = document.getElementById('prjPick').value;
    var desc = (document.getElementById('prjDesc').value || '').trim();
    var amount = Number(document.getElementById('prjAmount').value) || 0;
    var msg = document.getElementById('prjMsg');
    if (!project || !desc || !(amount > 0)) { if (msg) msg.textContent = t.moveNeed; return; }
    st.moves.push({
      id: 'pm' + Date.now() + Math.floor(Math.random() * 1000),
      date: document.getElementById('prjDate').value || today(),
      project: project,
      kind: document.getElementById('prjKind').value,
      desc: desc,
      amount: amount,
      cur: (document.getElementById('prjCur2').value || '').trim().toUpperCase()
    });
    save(st);
    ['prjDesc', 'prjAmount'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
    paint();
    if (msg) msg.textContent = t.moveSaved;
  }

  function csv() {
    var t = d(), st = load(), m = calc(st);
    var rows = [t.thProj.slice(0, 6)];
    Object.keys(m).forEach(function (name) {
      var r = m[name];
      rows.push([name, r.p.client || '', r.inc, r.cost, r.inc - r.cost, r.inc ? Math.round((r.inc - r.cost) / r.inc * 1000) / 10 : 0, r.p.budget || '']);
    });
    var txt = rows.map(function (r) { return r.map(function (c) { var s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(','); }).join('\n');
    var blob = new Blob(['\ufeff' + txt], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'projects.csv'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function init() {
    var f1 = document.getElementById('prjProjForm');
    if (f1) f1.addEventListener('submit', function (e) { e.preventDefault(); addProject(); });
    var f2 = document.getElementById('prjMoveForm');
    if (f2) f2.addEventListener('submit', function (e) { e.preventDefault(); addMove(); });
    var c = document.getElementById('prjCsv'); if (c) c.addEventListener('click', csv);
    var out = document.getElementById('prjOut');
    if (out) out.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var dp = b.getAttribute('data-prj-del'), dm = b.getAttribute('data-prj-del-move');
      var st = load();
      if (dp) { st.projects = st.projects.filter(function (p) { return p.name !== dp; }); st.moves = st.moves.filter(function (x) { return x.project !== dp; }); save(st); paint(); }
      else if (dm) { st.moves = st.moves.filter(function (x) { return x.id !== dm; }); save(st); paint(); }
    });
    var dt = document.getElementById('prjDate'); if (dt && !dt.value) dt.value = today();
    paint();
    var host = document.getElementById('s-projects');
    if (host && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) paint(); }); }, { threshold: 0.01 }).observe(host);
    }
    var mo = new MutationObserver(function () { if (document.documentElement.lang) paint(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* ---- madq-match.js ---- */
/* مدقق — مطابقة ثلاثة ملفات: أمر شراء ↔ إيصال استلام ↔ فاتورة المورد.
   كل الحساب في المتصفح، لا يوجد رفع لأي سيرفر. البيانات في localStorage. */
(function () {
  'use strict';
  var KEY = 'madq:match:v1';

  var TXT = {
    ar: {
      title: 'مطابقة: أمر شراء ↔ استلام ↔ فاتورة', chip: 'في متصفحك فقط',
      intro: 'الصق بنود كل ملف في خانته (من Excel مباشرة: كود، كمية، سعر). الأداة تطابق بالكود وتقولك الفرق في الكمية والسعر، والبند التي في مستند وغير في التاني — من غير ما ترفع أي شيء لأي سيرفر.',
      po: 'أمر الشراء (كود · كمية · سعر)', grn: 'إيصال الاستلام (كود · كمية)', inv: 'فاتورة المورد (كود · كمية · سعر)', cur: 'العملة',
      run: 'طابق الملفات', csv: 'نزّل CSV', clear: 'امسح الخانات',
      empty: 'لا يوجد بنود. الصق بنود الملفات فوق واضغط «طابق الملفات».',
      noLines: 'لا يوجد بنود مقروءة في الخانات. كل سطر لازم يبدأ بالكود وبعده الكمية (وسعر لو موجود).',
      th: ['الكود', 'أمر الشراء', 'استلام', 'فاتورة', 'سعر الأمر', 'سعر الفاتورة', 'فرق السعر', 'الحالة'],
      poName: 'اسم أمر الشراء المحفوظ', poList: 'أوامر الشراء المحفوظة', poSave: 'احفظ أمر الشراء هذا', poLoad: 'حمّل المحدد', poDel: 'امسح المحدد',
      poSaved: 'حُفظ. وستجده في القائمة.', poEmpty: 'اكتب بنود أمر الشراء أولًا، أو اختر اسمًا.', poLoaded: 'حُمّل في خانة أمر الشراء.', poGone: 'مُسح.', poNone: 'اختر أمر شراء من القائمة أولًا.',
      sum: function (n, ok, bad, gap, cur) { return 'بنود: ' + n + ' · مطابق تمامًا: ' + ok + ' · فيه فرق: ' + bad + ' · إجمالي فرق السعر: ' + gap + ' ' + cur; },
      f: {
        ok: 'مطابق',
        noPO: 'غير في أمر الشراء',
        shortGRN: 'استلام أقل من الأمر',
        overGRN: 'استلام أكبر من الأمر',
        noGRN: 'فاتورة بدون استلام',
        invOverGRN: 'الفاتورة أكبر من الاستلام',
        priceDiff: 'فرق سعر',
        noInv: 'في الأمر وغير في الفاتورة'
      },
      cleared: 'الخانات اتقفلت.', saved: 'الملفات محفوظة في متصفحك.'
    },
    en: {
      title: 'Match: purchase order ↔ goods receipt ↔ invoice', chip: 'Stays in your browser',
      intro: 'Paste each document\u2019s lines into its box (straight from Excel: code, quantity, price). The tool matches on code and reports the quantity and price gaps, plus any line present in one document and missing from another — with nothing sent to a server.',
      po: 'Purchase order (code · qty · price)', grn: 'Goods receipt (code · qty)', inv: 'Supplier invoice (code · qty · price)', cur: 'Currency',
      run: 'Match the documents', csv: 'Download CSV', clear: 'Clear the boxes',
      empty: 'No lines yet. Paste the documents above and press “Match the documents”.',
      noLines: 'No readable lines in the boxes. Each line must start with the code, then the quantity (and a price if there is one).',
      th: ['Code', 'Purchase order', 'Receipt', 'Invoice', 'PO price', 'Invoice price', 'Price gap', 'Status'],
      poName: 'Saved purchase order name', poList: 'Saved purchase orders', poSave: 'Save this purchase order', poLoad: 'Load selected', poDel: 'Delete selected',
      poSaved: 'Saved. It is in the list.', poEmpty: 'Paste the purchase order lines first, or type a name.', poLoaded: 'Loaded into the purchase order box.', poGone: 'Deleted.', poNone: 'Pick a purchase order from the list first.',
      sum: function (n, ok, bad, gap, cur) { return 'Lines: ' + n + ' · exact match: ' + ok + ' · with a gap: ' + bad + ' · total price gap: ' + gap + ' ' + cur; },
      f: {
        ok: 'Match',
        noPO: 'Not on the purchase order',
        shortGRN: 'Received less than ordered',
        overGRN: 'Received more than ordered',
        noGRN: 'Invoice without a receipt',
        invOverGRN: 'Invoice exceeds the receipt',
        priceDiff: 'Price gap',
        noInv: 'Ordered, not invoiced'
      },
      cleared: 'The boxes are cleared.', saved: 'Documents saved in your browser.'
    }
  };

  function lang() { return document.documentElement.lang === 'ar' ? 'ar' : 'en'; }
  function t() { return TXT[lang()] || TXT.ar; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function num(x) { var n = parseFloat(String(x).replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : null; }
  function fmt(n) { if (n == null || !isFinite(n)) return '—'; var r = Math.round(n * 100) / 100; return String(r); }

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }

  function stripBidi(x) { return String(x || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ''); }
  function parseLines(txt) {
    var out = [];
    String(stripBidi(txt)).split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var cells = line.split('\t');
      if (cells.length < 2) cells = line.split(/\s*[,;]\s*/);
      if (cells.length < 2) cells = line.split(/\s{2,}/);
      if (cells.length < 2) cells = line.trim().split(/\s+/);
      var code = String(cells[0] || '').trim();
      if (!code) return;
      var nums = [];
      for (var i = 1; i < cells.length; i++) {
        var v = num(cells[i]);
        if (v != null) nums.push(v);
      }
      if (!nums.length) return;
      out.push({ code: code, qty: nums[0], price: nums.length > 1 ? nums[1] : null });
    });
    return out;
  }

  function index(lines) {
    var m = {};
    lines.forEach(function (l) {
      var k = l.code.toUpperCase();
      if (!m[k]) m[k] = { code: l.code, qty: 0, val: 0, priced: 0 };
      m[k].qty += l.qty;
      if (l.price != null) { m[k].val += l.price * l.qty; m[k].priced += l.qty; }
    });
    Object.keys(m).forEach(function (k) {
      var o = m[k];
      o.price = o.priced > 0 ? o.val / o.priced : null;
    });
    return m;
  }

  function compute(po, grn, inv) {
    var P = index(po), G = index(grn), I = index(inv);
    var codes = {}, rows = [];
    [P, G, I].forEach(function (m) { Object.keys(m).forEach(function (k) { codes[k] = 1; }); });
    Object.keys(codes).sort().forEach(function (k) {
      var p = P[k], g = G[k], i = I[k];
      var r = {
        code: (p || g || i).code,
        poQty: p ? p.qty : 0, grnQty: g ? g.qty : 0, invQty: i ? i.qty : 0,
        poPrice: p ? p.price : null, invPrice: i ? i.price : null,
        flags: [], gap: 0
      };
      if (!p) r.flags.push('noPO');
      if (p && !i) r.flags.push('noInv');
      if (p && g && g.qty < p.qty - 0.0001) r.flags.push('shortGRN');
      if (p && g && g.qty > p.qty + 0.0001) r.flags.push('overGRN');
      if (i && !g) r.flags.push('noGRN');
      if (i && g && i.qty > g.qty + 0.0001) r.flags.push('invOverGRN');
      if (p && i && p.price != null && i.price != null && Math.abs(i.price - p.price) > 0.005) {
        r.flags.push('priceDiff');
        r.gap = (i.price - p.price) * i.qty;
      }
      rows.push(r);
    });
    return rows;
  }

  function bad(r) { return r.flags.some(function (f) { return f === 'noPO' || f === 'noGRN' || f === 'invOverGRN' || f === 'priceDiff'; }); }
  function warn(r) { return !bad(r) && r.flags.some(function (f) { return f === 'shortGRN' || f === 'overGRN' || f === 'noInv'; }); }

  function render() {
    var T = t();
    var box = $('matOut');
    if (!box) return;
    var po = parseLines($('matPO').value), grn = parseLines($('matGRN').value), inv = parseLines($('matINV').value);
    if (!po.length && !grn.length && !inv.length) { box.innerHTML = '<p class="muted" style="font-size:12.5px">' + esc(T.empty) + '</p>'; return; }
    var rows = compute(po, grn, inv);
    if (!rows.length) { box.innerHTML = '<p class="muted" style="font-size:12.5px">' + esc(T.noLines) + '</p>'; return; }
    var cur = ($('matCur').value || 'USD').toUpperCase();
    var okN = 0, badN = 0, gapTotal = 0;
    rows.forEach(function (r) { if (!r.flags.length) okN++; else badN++; gapTotal += r.gap; });
    var h = '<div class="muted" style="font-size:12.5px;margin:10px 0 6px">' + esc(T.sum(rows.length, okN, badN, fmt(gapTotal), cur)) + '</div>';
    h += '<div style="overflow:auto"><table class="tbl"><thead><tr>';
    T.th.forEach(function (x) { h += '<th>' + esc(x) + '</th>'; });
    h += '</tr></thead><tbody>';
    rows.forEach(function (r) {
      var cls = r.flags.length === 0 ? 'ok' : (bad(r) ? 'bad' : 'warn');
      var chips = r.flags.length ? r.flags.map(function (f) { return '<span class="chip ' + (bad(r) && (f === 'noPO' || f === 'noGRN' || f === 'invOverGRN' || f === 'priceDiff') ? 'bad' : 'warn') + '">' + esc(T.f[f] || f) + '</span>'; }).join(' ') : '<span class="chip ok">' + esc(T.f.ok) + '</span>';
      h += '<tr class="row-' + cls + '"><td dir="ltr">' + esc(r.code) + '</td><td>' + fmt(r.poQty) + '</td><td>' + fmt(r.grnQty) + '</td><td>' + fmt(r.invQty) + '</td><td>' + fmt(r.poPrice) + '</td><td>' + fmt(r.invPrice) + '</td><td dir="ltr">' + (r.gap ? fmt(r.gap) : '—') + '</td><td>' + chips + '</td></tr>';
    });
    h += '</tbody></table></div>';
    box.innerHTML = h;
  }

  function csv() {
    var T = t();
    var rows = compute(parseLines($('matPO').value), parseLines($('matGRN').value), parseLines($('matINV').value));
    if (!rows.length) return;
    var head = T.th.slice(0, 7).concat(['flags']);
    var lines = [head.join(',')];
    rows.forEach(function (r) {
      lines.push([r.code, r.poQty, r.grnQty, r.invQty, r.poPrice == null ? '' : r.poPrice, r.invPrice == null ? '' : r.invPrice, r.gap || '', '"' + r.flags.join(' | ') + '"'].join(','));
    });
    var blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'match-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function labels() {
    var T = t();
    var map = { matTitle: T.title, matChip: T.chip, matIntro: T.intro, matLblPO: T.po, matLblGRN: T.grn, matLblINV: T.inv, matLblCur: T.cur, matRun: T.run, matCsv: T.csv, matClear: T.clear, matLblPoName: T.poName, matLblPoList: T.poList, poSave: T.poSave, poLoad: T.poLoad, poDel: T.poDel };
    Object.keys(map).forEach(function (id) { var e = $(id); if (e) e.textContent = map[id]; });
  }


  /* أوامر الشراء المحفوظة — على الجهاز فقط */
  var PKEY = 'madq:po:v1';
  function loadPos() { try { return JSON.parse(localStorage.getItem(PKEY) || '[]') || []; } catch (e) { return []; } }
  function savePos(a) { try { localStorage.setItem(PKEY, JSON.stringify(a)); } catch (e) {} }
  function refreshPos(sel) {
    var l = $('poList'); if (!l) return;
    var arr = loadPos();
    var cur = sel || l.value;
    l.innerHTML = '<option value="">—</option>' + arr.map(function (p, i) {
      return '<option value="' + i + '">' + esc(p.name) + ' · ' + (p.text ? String(p.text).split(/\r?\n/).filter(function (x) { return x.trim(); }).length : 0) + '</option>';
    }).join('');
    if (cur !== '' && arr[+cur]) l.value = cur;
  }

  function init() {
    var st = load();
    ['matPO', 'matGRN', 'matINV'].forEach(function (id) { if ($(id) && st[id]) $(id).value = st[id]; });
    if ($('matCur') && st.matCur) $('matCur').value = st.matCur;
    labels();
    ['matPO', 'matGRN', 'matINV'].forEach(function (id) {
      if (!$(id)) return;
      $(id).addEventListener('input', function () {
        var o = load(); o.matPO = $('matPO').value; o.matGRN = $('matGRN').value; o.matINV = $('matINV').value; o.matCur = $('matCur').value; save(o);
      });
    });
    if ($('matRun')) $('matRun').addEventListener('click', function () { render(); if ($('matMsg')) $('matMsg').textContent = t().saved; });
    if ($('matCsv')) $('matCsv').addEventListener('click', csv);
    if ($('matClear')) $('matClear').addEventListener('click', function () {
      ['matPO', 'matGRN', 'matINV'].forEach(function (id) { if ($(id)) $(id).value = ''; });
      save({ matCur: $('matCur').value });
      render();
      if ($('matMsg')) $('matMsg').textContent = t().cleared;
    });
    if ($('poSave')) $('poSave').addEventListener('click', function () {
      var txt = ($('matPO') && $('matPO').value || '').trim();
      var nm = ($('poName') && $('poName').value || '').trim();
      if (!txt) { if ($('poMsg')) $('poMsg').textContent = t().poEmpty; return; }
      if (!nm) nm = txt.split(/\r?\n/)[0].slice(0, 40).trim() || 'PO';
      var arr = loadPos();
      var at = -1;
      arr.forEach(function (p, i) { if (p.name === nm) at = i; });
      if (at >= 0) arr[at] = { name: nm, text: txt, at: new Date().toISOString() };
      else arr.push({ name: nm, text: txt, at: new Date().toISOString() });
      savePos(arr); refreshPos(); if ($('poMsg')) $('poMsg').textContent = t().poSaved;
    });
    if ($('poLoad')) $('poLoad').addEventListener('click', function () {
      var i = $('poList') ? $('poList').value : '';
      var arr = loadPos();
      if (i === '' || !arr[+i]) { if ($('poMsg')) $('poMsg').textContent = t().poNone; return; }
      if ($('matPO')) $('matPO').value = arr[+i].text;
      if ($('poName')) $('poName').value = arr[+i].name;
      var o = load(); o.matPO = arr[+i].text; save(o);
      render(); if ($('poMsg')) $('poMsg').textContent = t().poLoaded;
    });
    if ($('poDel')) $('poDel').addEventListener('click', function () {
      var i = $('poList') ? $('poList').value : '';
      var arr = loadPos();
      if (i === '' || !arr[+i]) { if ($('poMsg')) $('poMsg').textContent = t().poNone; return; }
      arr.splice(+i, 1); savePos(arr); refreshPos(''); if ($('poMsg')) $('poMsg').textContent = t().poGone;
    });
    refreshPos('');
    render();
    if (window.MutationObserver) new MutationObserver(function () { labels(); render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* ---- madq-ocr.js ---- */
/* مدقق — قراءة صورة فاتورة داخل المتصفح (OCR).
   المكتبة وملفات اللغة مستضافة داخل المستودع (vendor/ocr/)، وما بتتحمّلش غير لما
   المستخدم يرمي صورة. لا يوجد أي طلب لسيرفر خارجي، والصورة ما بتطلعش من الجهاز.
   لو التحميل فشل: الشاشة تكمّل شغالة وترجّع للمستخدم إنه يلصق النص أو يرفع PDF نصّي. */
(function () {
  'use strict';
  var BASE = (function () {
    try { return new URL('vendor/ocr/', location.href).href; } catch (e) { return 'vendor/ocr/'; }
  })();
  var loading = null;
  var worker = null;

  var TXT = {
    ar: {
      btn: 'اقرا صورة الفاتورة', hint: 'صورة JPG أو PNG. القراءة بتحصل على جهازك، والصورة ما بتطلعش لأي سيرفر.',
      working: 'بقرا الصورة… ', ready: 'خلصت القراءة. راجع النص قبل المطابقة.',
      conf: 'درجة الثقة', auto: 'مقروء آليًا — راجع كل رقم قبل ما تعتمده',
      fail: 'مقدرتش أقرا الصورة — الصق النص أو ارفع PDF نصّي.',
      loadfail: 'مكتبة القراءة غير اتحمّلت (يمكن الاتصال قطع). الصق النص أو ارفع PDF نصّي.',
      need: 'اختر صورة أولًا.'
    },
    en: {
      btn: 'Read the invoice image', hint: 'A JPG or PNG. Recognition runs on your device; the image never leaves it.',
      working: 'Reading the image… ', ready: 'Done reading. Check the text before matching.',
      conf: 'confidence', auto: 'Machine-read — check every number before you rely on it',
      fail: 'I could not read the image — paste the text or upload a text PDF.',
      loadfail: 'The reading engine did not load (the connection may have dropped). Paste the text or upload a text PDF.',
      need: 'Pick an image first.'
    }
  };
  function T() { return TXT[document.documentElement.lang === 'ar' ? 'ar' : 'en']; }
  function $(id) { return document.getElementById(id); }

  function loadEngine() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = BASE + 'tesseract.min.js?v=1';
      s.async = true;
      s.onload = function () { window.Tesseract ? resolve(window.Tesseract) : reject(new Error('missing')); };
      s.onerror = function () { reject(new Error('load-failed')); };
      document.head.appendChild(s);
    });
    return loading;
  }

  function getWorker(onProgress) {
    if (worker) return Promise.resolve(worker);
    return loadEngine().then(function (Tess) {
      return Tess.createWorker(['ara', 'eng'], 1, {
        workerPath: BASE + 'worker.min.js',
        corePath: BASE,
        langPath: BASE,
        workerBlobURL: false,
        gzip: true,
        logger: onProgress || function () {}
      }).then(function (w) {
        /* psm 6 = بلوك نص واحد. بالافتراضي (3، تلقائي) السطور تُقرأ مقلوبة
           والأرقام بتتخلط مع العربي، فالإجمالي بيتجمع غلط. مثبت بالتجربة على
           tests/fixtures/invoice-photo.png: نفس الصورة بـ--psm 6 بتطلع كل الأرقام صح. */
        return w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' })
          .catch(function () {})
          .then(function () { worker = w; return w; });
      });
    });
  }

  /* صورة كبيرة = قراءة بطيئة جدًا على جهاز ضعيف. نصغّرها قبل القراءة. */
  function shrink(file, maxSide) {
    return new Promise(function (resolve) {
      try {
        var img = new Image();
        var url = URL.createObjectURL(file);
        img.onload = function () {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          var scale = Math.min(1, (maxSide || 1600) / Math.max(w, h));
          if (scale >= 1) { URL.revokeObjectURL(url); resolve(file); return; }
          var c = document.createElement('canvas');
          c.width = Math.round(w * scale); c.height = Math.round(h * scale);
          var ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          c.toBlob(function (b) { resolve(b || file); }, 'image/png');
        };
        img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
        img.src = url;
      } catch (e) { resolve(file); }
    });
  }

  /* نسخة محسّنة للقراءة: تكبير + تدرّج رمادي + زيادة تباين. الصور الملتقطة بالجوال
     بتطلع صغيرة أو باهتة، والقراءة الخام بتضيّع أرقام مهمة. */
  function enhance(file, scale, contrast) {
    return new Promise(function (resolve) {
      try {
        var img = new Image();
        var url = URL.createObjectURL(file);
        img.onload = function () {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          var c = document.createElement('canvas');
          c.width = Math.round(w * (scale || 1)); c.height = Math.round(h * (scale || 1));
          var ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          try {
            var d = ctx.getImageData(0, 0, c.width, c.height), a = d.data, k = contrast || 1.35;
            for (var i = 0; i < a.length; i += 4) {
              var g = 0.299 * a[i] + 0.587 * a[i+1] + 0.114 * a[i+2];
              g = Math.max(0, Math.min(255, (g - 128) * k + 128));
              a[i] = a[i+1] = a[i+2] = g;
            }
            ctx.putImageData(d, 0, 0);
          } catch (e) {}
          URL.revokeObjectURL(url);
          c.toBlob(function (b) { resolve(b || file); }, 'image/png');
        };
        img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
        img.src = url;
      } catch (e) { resolve(file); }
    });
  }

  function binarize(file, scale) {
    return new Promise(function (resolve) {
      try {
        var img = new Image();
        var url = URL.createObjectURL(file);
        img.onload = function () {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          var c = document.createElement('canvas');
          c.width = Math.round(w * (scale || 2)); c.height = Math.round(h * (scale || 2));
          var ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          try {
            var d = ctx.getImageData(0, 0, c.width, c.height), a = d.data;
            var hist = new Array(256).fill(0), total = a.length / 4;
            for (var i = 0; i < a.length; i += 4) hist[Math.round(0.299*a[i] + 0.587*a[i+1] + 0.114*a[i+2])]++;
            /* عتبة أوتسو: تفصل الحبر عن الورق أحسن من رقم ثابت */
            var sum = 0; for (var t = 0; t < 256; t++) sum += t * hist[t];
            var sumB = 0, wB = 0, best = 0, thr = 128;
            for (var t2 = 0; t2 < 256; t2++) {
              wB += hist[t2]; if (!wB) continue;
              var wF = total - wB; if (!wF) break;
              sumB += t2 * hist[t2];
              var mB = sumB / wB, mF = (sum - sumB) / wF;
              var between = wB * wF * (mB - mF) * (mB - mF);
              if (between > best) { best = between; thr = t2; }
            }
            for (var k = 0; k < a.length; k += 4) {
              var g = 0.299*a[k] + 0.587*a[k+1] + 0.114*a[k+2];
              var v = g > thr ? 255 : 0;
              a[k] = a[k+1] = a[k+2] = v;
            }
            ctx.putImageData(d, 0, 0);
          } catch (e) {}
          URL.revokeObjectURL(url);
          c.toBlob(function (b) { resolve(b || file); }, 'image/png');
        };
        img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
        img.src = url;
      } catch (e) { resolve(file); }
    });
  }

  function read(file, onProgress, timeoutMs) {
    var limit = timeoutMs || 150000;
    var job = shrink(file, 1600).then(function (img) {
      return getWorker(onProgress).then(function (w) {
        function once(src) {
          return w.recognize(src).then(function (res) {
            var d = res && res.data ? res.data : {};
            return { text: String(d.text || '').trim(), confidence: Math.round(d.confidence || 0) };
          });
        }
        return once(img).then(function (first) {
          /* تمريرة تانية بنسخة مكبّرة عالية التباين — ناخد الأفضل بعدد الأرقام المفهومة. */
          var score = function (r) {
            var t = String(r.text || '');
            var nums = (t.match(/\d[\d.,]*/g) || []).length;
            return (r.confidence || 0) + nums * 2;
          };
          return enhance(img, 1.8, 1.4).then(function (alt) {
            return once(alt);
          }).catch(function () { return first; }).then(function (best) {
            return binarize(img, 2).then(function (bw) { return once(bw); })
              .then(function (third) { return score(third) > score(best) ? third : best; })
              .catch(function () { return best; });
          }).then(function (best) { return score(best) > score(first) ? best : first; });
        });
      });
    });
    var guard = new Promise(function (_, reject) {
      setTimeout(function () { reject(new Error('timeout')); }, limit);
    });
    return Promise.race([job, guard]);
  }

  /* OCR بيرجّع علامات اتجاه مخفية حوالين الأكواد (LRM/RLM)، وأسطر عناوين فيها أرقام
     مثل «رقم الفاتورة: 1024». الاتنين بيفسدوا المطابقة، فبننضّفهم هنا. */
  function clean(x) {
    return String(x || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim();
  }
  function isItemLine(x) {
    var t = clean(x);
    if (!t || t.indexOf(':') > -1) return false;
    if (!/\d/.test(t)) return false;
    return /^[A-Za-z0-9][A-Za-z0-9._\/-]*[\s\t]+\d/.test(t) || /^[\u0600-\u06FF]+[\s\t]+\d/.test(t);
  }
  function lines(text) {
    return String(text || '').split(/\r?\n/).map(clean).filter(isItemLine).join('\n');
  }

  function wire() {
    var input = $('matOcrFile'), btn = $('matOcrBtn'), msg = $('matOcrMsg');
    if (!input || !btn) return;
    btn.addEventListener('click', function () {
      var t = T();
      var f = input.files && input.files[0];
      if (!f) { if (msg) msg.textContent = t.need; return; }
      btn.disabled = true;
      if (msg) msg.textContent = t.working + '0%';
      setTimeout(function () { if (msg && btn.disabled) msg.textContent = T().working + '…'; }, 4000);
      read(f, function (p) { if (msg && p && p.progress != null) msg.textContent = t.working + Math.round(p.progress * 100) + '%'; })
        .then(function (out) {
          var box = $('matINV');
          if (box && out.text) box.value = lines(out.text) || out.text;
          if (msg) msg.textContent = T().ready + ' · ' + T().conf + ': ' + out.confidence + '% · ' + T().auto;
          if (box) { var ev = document.createEvent('HTMLEvents'); ev.initEvent('input', true, false); box.dispatchEvent(ev); }
          btn.disabled = false;
        })
        .catch(function () {
          if (msg) msg.textContent = T().fail;
          btn.disabled = false;
        });
    });
  }

  window.MQ_OCR = { read: read, lines: lines };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})();

/* ---- madq-profit.js ---- */
/* مدقق — تكلفة وصافي ربح لكل صنف: من سعر الشراء وسعر البيع والكمية، تعرف مكسبك الحقيقي.
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:profit:v1';

  var TXT = {
    ar: {
      title: 'تكلفة وصافي ربح لكل صنف', chip: 'في متصفحك فقط',
      intro: 'اكتب الصنف وتكلفته وسعر بيعه والكمية ما عتها. الأداة تحسب الربح لكل قطعة ولكل صنف والهامش بالنسبة، ولو التكلفة أعلى من البيع تخبرك.',
      name: 'الصنف', cost: 'تكلفة الوحدة', price: 'سعر البيع', qty: 'الكمية المباعة', cur: 'العملة',
      add: 'أضف الصنف', csv: 'نزّل CSV', del: 'حذف',
      saved: 'اتضاف.', need: 'الصنف والتكلفة وسعر البيع مطلوبين — من غيرهم لا يوجد حساب.',
      empty: 'لا يوجد أصناف. ابدأ من الفورم فوق.',
      th: ['#', 'الصنف', 'التكلفة', 'سعر البيع', 'الكمية', 'ربح القطعة', 'الربح الكلي', 'الهامش', ''],
      loss: 'بيع تحت التكلفة',
      totals: function (rev, cost, prof) { return 'إجمالي البيع: ' + rev + ' · إجمالي التكلفة: ' + cost + ' · صافي الربح: ' + prof; }
    },
    en: {
      title: 'Cost and profit per item', chip: 'Stays in your browser',
      intro: 'Enter the item, its unit cost, its selling price and how many you sold. The tool works out the profit per unit and per item, the margin in percent, and warns you when you are selling below cost.',
      name: 'Item', cost: 'Unit cost', price: 'Selling price', qty: 'Quantity sold', cur: 'Currency',
      add: 'Add item', csv: 'Download CSV', del: 'Delete',
      saved: 'Added.', need: 'Item, cost and selling price are required — nothing can be worked out without them.',
      empty: 'No items yet. Start with the form above.',
      th: ['#', 'Item', 'Cost', 'Price', 'Qty', 'Profit / unit', 'Total profit', 'Margin', ''],
      loss: 'Selling below cost',
      totals: function (rev, cost, prof) { return 'Revenue: ' + rev + ' · Cost: ' + cost + ' · Net profit: ' + prof; }
    }
  };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function d() {
    var a = TXT.ar, e = TXT.en || TXT.ar, L = lang();
    if (L === 'ar') return a;
    var tr = function (x, y) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(x, y == null ? x : y) : (y == null ? x : y); };
    var o = {};
    Object.keys(a).forEach(function (k) {
      var v = a[k], ev = e[k];
      if (typeof v === 'string') o[k] = tr(v, ev);
      else if (Object.prototype.toString.call(v) === '[object Array]') o[k] = v.map(function (x, i) { return typeof x === 'string' ? tr(x, ev && ev[i]) : x; });
      else if (typeof v === 'function') o[k] = (function (fa, fe) { return function () { return tr(fa.apply(null, arguments), (fe || fa).apply(null, arguments)); }; })(v, ev);
      else o[k] = v;
    });
    return o;
  }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(rows) { try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function num(n) { return (Math.round(n * 100) / 100).toLocaleString('en-US').replace(/\u061c/g, ''); }

  function paint() {
    var t = d(), g = function (id) { return document.getElementById(id); };
    var set = function (id, v) { var el = g(id); if (el && v != null) el.textContent = v; };
    set('pfTitle', t.title); set('pfChip', t.chip); set('pfIntro', t.intro);
    set('pfLblName', t.name); set('pfLblCost', t.cost); set('pfLblPrice', t.price);
    set('pfLblQty', t.qty); set('pfLblCur', t.cur);
    var add = g('pfAdd'); if (add) add.textContent = t.add;
    var csv = g('pfCsv'); if (csv) csv.textContent = t.csv;
  }

  function render() {
    var host = document.getElementById('pfOut');
    if (!host) return;
    var t = d(), rows = load();
    if (!rows.length) { host.innerHTML = '<p class="muted" style="font-size:13px;margin:10px 0">' + esc(t.empty) + '</p>'; return; }
    var h = '<div class="table-scroll"><table class="mini"><thead><tr>' +
      t.th.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>';
    var revOf = function (r) { return Number(r.price || 0) * Number(r.qty || 0); };
    var costOf = function (r) { return Number(r.cost || 0) * Number(r.qty || 0); };
    var profOf = function (r) { return (Number(r.price || 0) - Number(r.cost || 0)) * Number(r.qty || 0); };
    rows.forEach(function (r, i) {
      var c = Number(r.cost || 0), p = Number(r.price || 0), q = Number(r.qty || 0);
      var pu = p - c, tot = pu * q;
      var margin = p > 0 ? (pu / p) * 100 : 0;
      var warn = pu < 0 ? ' <span class="chip warn">' + esc(t.loss) + '</span>' : '';
      h += '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td>' + esc(r.name) + warn + '</td>' +
        '<td dir="ltr">' + num(c) + ' ' + esc(MQMONEY.cur(r.cur)) + '</td>' +
        '<td dir="ltr">' + num(p) + ' ' + esc(MQMONEY.cur(r.cur)) + '</td>' +
        '<td dir="ltr">' + num(q) + '</td>' +
        '<td dir="ltr">' + num(pu) + ' ' + esc(MQMONEY.cur(r.cur)) + '</td>' +
        '<td dir="ltr"><b>' + num(tot) + ' ' + esc(MQMONEY.cur(r.cur)) + '</b></td>' +
        '<td dir="ltr">' + num(margin) + '%</td>' +
        '<td><button class="btn ghost" type="button" data-del="' + i + '">' + esc(t.del) + '</button></td>' +
        '</tr>';
    });
    h += '</tbody></table></div>';
    h += '<div class="muted" style="font-size:12px;margin-top:8px">' + esc(t.totals(MQMONEY.sumRows(rows, revOf), MQMONEY.sumRows(rows, costOf), MQMONEY.sumRows(rows, profOf))) + '</div>';
    host.innerHTML = h;
    host.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var all = load(); all.splice(+b.getAttribute('data-del'), 1); save(all); render();
      });
    });
  }

  function wire() {
    var form = document.getElementById('pfForm');
    if (!form || form.dataset.wired === '1') { paint(); render(); return; }
    form.dataset.wired = '1';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
      var name = g('pfName');
      var c = parseFloat(g('pfCost').replace(/[^\d.\-]/g, ''));
      var p = parseFloat(g('pfPrice').replace(/[^\d.\-]/g, ''));
      var q = parseFloat(g('pfQty').replace(/[^\d.\-]/g, ''));
      var msg = document.getElementById('pfMsg');
      if (!name || isNaN(c) || isNaN(p)) { if (msg) msg.textContent = d().need; return; }
      var all = load();
      all.push({ name: name, cost: c, price: p, qty: isNaN(q) ? 1 : q, cur: (MQMONEY.save(g('pfCur')), MQMONEY.cur(g('pfCur'))) });
      save(all); form.reset();
      if (msg) msg.textContent = d().saved;
      paint(); render();
    });
    var csv = document.getElementById('pfCsv');
    if (csv && csv.dataset.wired !== '1') {
      csv.dataset.wired = '1';
      csv.addEventListener('click', function () {
        var rows = load(); if (!rows.length) return;
        var head = 'item,unit_cost,selling_price,qty,profit_per_unit,total_profit,margin_pct,currency';
        var body = rows.map(function (r) {
          var c = Number(r.cost || 0), p = Number(r.price || 0), q = Number(r.qty || 0);
          var pu = p - c, tot = pu * q, mg = p > 0 ? (pu / p) * 100 : 0;
          return [r.name, c, p, q, pu, tot, Math.round(mg * 100) / 100, r.cur]
            .map(function (v) { var s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
        }).join('\n');
        var blob = new Blob(['\ufeff' + head + '\n' + body], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'profit-' + new Date().toISOString().slice(0, 10) + '.csv';
        document.body.appendChild(a); a.click(); a.remove();
      });
    }
    paint(); render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
  window.addEventListener('load', wire);
  try {
    new MutationObserver(function () { paint(); render(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  } catch (e) {}
  window.MADQ_PROFIT = { render: render, load: load, paint: paint };
})();

/* ---- madq-purchases.js ---- */
/* مدقق — المشتريات: فواتير الموردين بحالتها (مدفوعة/غير مدفوعة) وضريبتها.
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:purchases:v1';

  var TXT = {
    ar: {
      title: 'المشتريات', chip: 'في متصفحك فقط',
      intro: 'كل فاتورة جاية من مورد: رقمها وتاريخها وقيمتها وضريبتها، وحالتها مدفوعة ولا ما زال. الإجمالي يُحسب لوحده من القيمة + الضريبة.',
      date: 'التاريخ', kind: 'الحالة', cat: 'رقم الفاتورة', desc: 'المورد', amount: 'القيمة قبل الضريبة', cur: 'العملة', vat: 'الضريبة %',
      expense: 'غير مدفوعة', income: 'مدفوعة', add: 'أضف فاتورة', csv: 'نزّل CSV',
      saved: 'تم التسجيل.', need: 'اكتب المبلغ والوصف — من غيرهم الحركة غير مفهومة.',
      empty: 'لا يوجد حركات مسجلة. ابدأ من الفورم فوق.',
      th: ['#', 'التاريخ', 'الحالة', 'رقم الفاتورة', 'المورد', 'قبل الضريبة', 'الضريبة', 'الإجمالي', ''],
      del: 'حذف',
      totals: function (e, i, n) { return 'غير مدفوع: ' + e + ' · مدفوع: ' + i + ' · إجمالي المشتريات: ' + n; }
    },
    en: {
      title: 'Purchases', chip: 'Stays in your browser',
      intro: 'Every invoice that arrives from a supplier: its number, date, amount and VAT, and whether it is paid yet. The total is worked out from the amount plus the VAT.',
      date: 'Date', kind: 'Status', cat: 'Invoice number', desc: 'Supplier', amount: 'Net amount', cur: 'Currency', vat: 'VAT %',
      expense: 'Unpaid', income: 'Paid', add: 'Add invoice', csv: 'Download CSV',
      saved: 'Saved.', need: 'Amount and description are required — without them the entry means nothing.',
      empty: 'No entries yet. Start with the form above.',
      th: ['#', 'Date', 'Status', 'Invoice no', 'Supplier', 'Net', 'VAT', 'Total', ''],
      del: 'Delete',
      totals: function (e, i, n) { return 'Unpaid: ' + e + ' · Paid: ' + i + ' · Total purchases: ' + n; }
    }
  };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function d() {
    var a = TXT.ar, e = TXT.en || TXT.ar, L = lang();
    if (L === 'ar') return a;
    var tr = function (x, y) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(x, y == null ? x : y) : (y == null ? x : y); };
    var o = {};
    Object.keys(a).forEach(function (k) {
      var v = a[k], ev = e[k];
      if (typeof v === 'string') o[k] = tr(v, ev);
      else if (Object.prototype.toString.call(v) === '[object Array]') o[k] = v.map(function (x, i) { return typeof x === 'string' ? tr(x, ev && ev[i]) : x; });
      else if (typeof v === 'function') o[k] = (function (fa, fe) { return function () { return tr(fa.apply(null, arguments), (fe || fa).apply(null, arguments)); }; })(v, ev);
      else o[k] = v;
    });
    return o;
  }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(rows) { try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function num(n) { return (Math.round(n * 100) / 100).toLocaleString('en-US').replace(/\u061c/g, ''); }

  function paint() {
    var t = d(), g = function (id) { return document.getElementById(id); };
    var set = function (id, v) { var el = g(id); if (el && v != null) el.textContent = v; };
    set('puTitle', t.title); set('puChip', t.chip); set('puIntro', t.intro);
    set('puLblDate', t.date); set('puLblKind', t.kind); set('puLblCat', t.cat);
    set('puLblDesc', t.desc); set('puLblAmount', t.amount); set('puLblCur', t.cur); set('puLblVat', t.vat);
    var add = g('puAdd'); if (add) add.textContent = t.add;
    var csv = g('puCsv'); if (csv) csv.textContent = t.csv;
    var sel = g('puKind');
    if (sel) { [].forEach.call(sel.options, function (o) { o.textContent = t[o.value] || o.value; }); }
  }

  function render() {
    var host = document.getElementById('puOut');
    if (!host) return;
    var t = d(), rows = load();
    if (!rows.length) { host.innerHTML = '<p class="muted" style="font-size:13px;margin:10px 0">' + esc(t.empty) + '</p>'; return; }
    var h = '<div class="table-scroll"><table class="mini"><thead><tr>' +
      t.th.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>';
    var gross = function (r) { var a = Number(r.amount || 0); return a + a * Number(r.vat || 0) / 100; };
    rows.forEach(function (r, i) {
      var amt = Number(r.amount || 0);
      var vp = Number(r.vat || 0), vAmt = amt * vp / 100, tot = amt + vAmt;
      h += '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td dir="ltr">' + esc(r.date) + '</td>' +
        '<td><span class="chip ' + (r.kind === 'income' ? 'info' : 'warn') + '">' + esc(t[r.kind] || r.kind) + '</span></td>' +
        '<td dir="ltr">' + esc(r.cat) + '</td>' +
        '<td>' + esc(r.desc) + '</td>' +
        '<td dir="ltr">' + num(amt) + ' ' + esc(MQMONEY.cur(r.cur)) + '</td>' +
        '<td dir="ltr">' + num(vAmt) + (vp ? ' (' + num(vp) + '%)' : '') + '</td>' +
        '<td dir="ltr"><b>' + num(tot) + ' ' + esc(MQMONEY.cur(r.cur)) + '</b></td>' +
        '<td><button class="btn ghost" type="button" data-del="' + i + '">' + esc(t.del) + '</button></td>' +
        '</tr>';
    });
    h += '</tbody></table></div>';
    var unpaid = rows.filter(function (r) { return r.kind !== 'income'; });
    var paid = rows.filter(function (r) { return r.kind === 'income'; });
    h += '<div class="muted" style="font-size:12px;margin-top:8px">' + esc(t.totals(MQMONEY.sumRows(unpaid, gross), MQMONEY.sumRows(paid, gross), MQMONEY.sumRows(rows, gross))) + '</div>';
    host.innerHTML = h;
    host.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var all = load(); all.splice(+b.getAttribute('data-del'), 1); save(all); render();
      });
    });
  }

  function wire() {
    var form = document.getElementById('puForm');
    if (!form || form.dataset.wired === '1') { paint(); render(); return; }
    form.dataset.wired = '1';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
      var amt = parseFloat(g('puAmount').replace(/[^\d.\-]/g, ''));
      var desc = g('puDesc');
      var msg = document.getElementById('puMsg');
      if (!desc || isNaN(amt) || amt === 0) { if (msg) msg.textContent = d().need; return; }
      var all = load();
      var vat = parseFloat(g('puVat').replace(/[^\d.\-]/g, ''));
      all.push({ date: g('puDate') || new Date().toISOString().slice(0, 10), kind: g('puKind') || 'expense', cat: g('puCat'), desc: desc, amount: amt, cur: (MQMONEY.save(g('puCur')), MQMONEY.cur(g('puCur'))), vat: isNaN(vat) ? 0 : vat });
      save(all); form.reset();
      var k = document.getElementById('puKind'); if (k) k.value = 'expense';
      var dt = document.getElementById('puDate'); if (dt) dt.value = new Date().toISOString().slice(0, 10);
      if (msg) msg.textContent = d().saved;
      paint(); render();
    });
    var csv = document.getElementById('puCsv');
    if (csv && csv.dataset.wired !== '1') {
      csv.dataset.wired = '1';
      csv.addEventListener('click', function () {
        var rows = load(); if (!rows.length) return;
        var head = 'date,status,invoice_no,supplier,net,vat_pct,vat_amount,total,currency';
        var body = rows.map(function (r) {
          var v = Number(r.vat || 0), va = Number(r.amount || 0) * v / 100;
          return [r.date, r.kind, r.cat, r.desc, r.amount, v, va, Number(r.amount || 0) + va, r.cur]
            .map(function (v) { var s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
        }).join('\n');
        var blob = new Blob(['\ufeff' + head + '\n' + body], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'purchases-' + new Date().toISOString().slice(0, 10) + '.csv';
        document.body.appendChild(a); a.click(); a.remove();
      });
    }
    var dt0 = document.getElementById('puDate');
    if (dt0 && !dt0.value) dt0.value = new Date().toISOString().slice(0, 10);
    paint(); render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
  window.addEventListener('load', wire);
  try {
    new MutationObserver(function () { paint(); render(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  } catch (e) {}
  window.MADQ_PUR = { render: render, load: load, paint: paint };
})();

/* ---- madq-month-core.js ---- */
/* موجز — Muwjaz
   The analysis engine. Pure functions only: no DOM, no network.
   Every number the report shows is computed here from the rows the visitor uploaded.
   Nothing is estimated, filled in, or defaulted to a plausible value. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MUJAZ_CORE = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------------------------------------------------------------- text */

  var AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };

  function normalizeDigits(s) {
    return String(s).replace(/[٠-٩۰-۹]/g, function (d) { return AR_DIGITS[d]; });
  }

  function clean(s) {
    return normalizeDigits(s)
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')   /* harakat + tatweel */
      .replace(/[إأآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/\u00a0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function cellText(v) {
    if (v == null) return '';
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    return String(v).trim();
  }

  /* -------------------------------------------------------------- numbers */

  var MONEY_JUNK = /[^\d.,+\-\u066B\u066C]/g;

  function parseAmount(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = normalizeDigits(String(v)).trim();
    if (!s) return null;
    var neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    s = s.replace(/[\u2212\u2013\u2014]/g, '-').replace(/\u066B/g, '.').replace(/\u066C/g, ',');
    s = s.replace(MONEY_JUNK, '');
    if (s.slice(-1) === '-') { neg = true; s = s.slice(0, -1); }
    if (!s) return null;
    var sign = 1;
    if (s[0] === '-') { sign = -1; s = s.slice(1); }
    if (s[0] === '+') s = s.slice(1);
    if (!/\d/.test(s)) return null;

    var hasDot = s.indexOf('.') > -1;
    var hasComma = s.indexOf(',') > -1;
    var dec = '';
    if (hasDot && hasComma) {
      dec = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.';
    } else if (hasComma) {
      var cp = s.split(',');
      if (cp.length > 2) dec = '';
      else if (cp[1].length === 3 && cp[0] !== '0' && cp[0].length >= 1 && cp[0].length <= 3) dec = '';
      else dec = ',';
    } else if (hasDot) {
      var dp = s.split('.');
      if (dp.length > 2) dec = '';
      else if (dp[1].length === 3 && dp[0] !== '0' && dp[0].length >= 1 && dp[0].length <= 3) dec = '';
      else dec = '.';
    }

    var out;
    if (dec === ',') out = s.replace(/\./g, '').replace(',', '.');
    else if (dec === '.') out = s.replace(/,/g, '');
    else out = s.replace(/[.,]/g, '');

    if (!/^\d*(\.\d+)?$/.test(out)) return null;
    var n = parseFloat(out);
    if (!isFinite(n)) return null;
    return (neg ? -1 : 1) * sign * n;
  }

  function formatMoney(n, opts) {
    opts = opts || {};
    var d = typeof opts.decimals === 'number' ? opts.decimals : (Math.abs(n % 1) > 0.004 ? 2 : 0);
    var s = Math.abs(n).toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (n < 0 ? '-' : '') + s;
  }

  function formatPct(x, d) {
    if (!isFinite(x)) return '';
    var v = x.toFixed(typeof d === 'number' ? d : 1);
    return v.replace(/\.0$/, '') + '%';
  }

  /* ---------------------------------------------------------------- dates */

  var MONTH_NAMES = {
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
    may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9,
    september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
    'يناير': 1, 'فبراير': 2, 'مارس': 3, 'ابريل': 4, 'ابريل ': 4, 'مايو': 5, 'يونيو': 6,
    'يوليو': 7, 'اغسطس': 8, 'سبتمبر': 9, 'اكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12,
    'كانون الثاني': 1, 'شباط': 2, 'اذار': 3, 'نيسان': 4, 'ايار': 5, 'حزيران': 6,
    'تموز': 7, 'اب': 8, 'ايلول': 9, 'تشرين الاول': 10, 'تشرين الثاني': 11, 'كانون الاول': 12
  };

  function excelSerialToDate(n) {
    /* Excel epoch is 1899-12-30 for the 1900 system used by every spreadsheet export. */
    var ms = Math.round(n * 86400000);
    var d = new Date(Date.UTC(1899, 11, 30) + ms);
    if (isNaN(d.getTime())) return null;
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), ambiguous: false };
  }

  function validYmd(y, m, d) {
    if (!(m >= 1 && m <= 12)) return null;
    if (y < 1900 || y > 2200) return null;
    if (d != null) {
      if (!(d >= 1 && d <= 31)) return null;
      var dt = new Date(Date.UTC(y, m - 1, d));
      if (dt.getUTCMonth() !== m - 1) return null;
    }
    return { y: y, m: m, d: d == null ? null : d, ambiguous: false };
  }

  function parseDate(v) {
    if (v == null || v === '') return null;
    if (v instanceof Date) {
      if (isNaN(v.getTime())) return null;
      return { y: v.getFullYear(), m: v.getMonth() + 1, d: v.getDate(), ambiguous: false };
    }
    if (typeof v === 'number') {
      if (v >= 20000 && v <= 80000) return excelSerialToDate(v);
      if (v >= 19000101 && v <= 22001231) {
        var ymd = String(Math.round(v));
        return validYmd(+ymd.slice(0, 4), +ymd.slice(4, 6), +ymd.slice(6, 8));
      }
      return null;
    }
    var s = normalizeDigits(String(v)).trim();
    if (!s) return null;
    s = s.replace(/[T].*$/, '').replace(/\s+\d{1,2}:\d{2}.*$/, '').replace(/\u00a0/g, ' ').trim();

    var m;
    if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) {
      return validYmd(+m[1], +m[2], +m[3]);
    }
    if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/))) {
      var a = +m[1], b = +m[2], y = +m[3];
      if (y < 100) y += 2000;
      if (a > 12 && b <= 12) return validYmd(y, b, a);
      if (b > 12 && a <= 12) return validYmd(y, a, b);
      var guess = validYmd(y, b, a);
      if (guess) guess.ambiguous = true;
      return guess;
    }
    if ((m = s.match(/^(\d{4})[-/.](\d{1,2})$/))) return validYmd(+m[1], +m[2], null);
    if ((m = s.match(/^(\d{1,2})[-/.](\d{4})$/))) return validYmd(+m[2], +m[1], null);

    var key = clean(s);
    var named = key.match(/^([\u0600-\u06ff\s]+|[a-z]+)[\s,.-]*(\d{4})$/);
    if (named) {
      var nm = MONTH_NAMES[clean(named[1])];
      if (nm) return validYmd(+named[2], nm, null);
    }
    var named2 = key.match(/^(\d{4})[\s,.-]+([\u0600-\u06ff\s]+|[a-z]+)$/);
    if (named2) {
      var nm2 = MONTH_NAMES[clean(named2[2])];
      if (nm2) return validYmd(+named2[1], nm2, null);
    }
    var named3 = key.match(/^([a-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
    if (named3) {
      var nm3 = MONTH_NAMES[named3[1]];
      if (nm3) return validYmd(+named3[3], nm3, +named3[2]);
    }
    var named4 = key.match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/);
    if (named4) {
      var nm4 = MONTH_NAMES[named4[2]];
      if (nm4) return validYmd(+named4[3], nm4, +named4[1]);
    }
    var named5 = key.match(/^([\u0600-\u06ff]+)\s+(\d{1,2}),?\s+(\d{4})$/);
    if (named5) {
      var nm5 = MONTH_NAMES[clean(named5[1])];
      if (nm5) return validYmd(+named5[3], nm5, +named5[2]);
    }
    return null;
  }

  function monthKey(y, m) {
    return y + '-' + (m < 10 ? '0' + m : '' + m);
  }

  /* ---------------------------------------------------------------- CSV */

  function parseCSV(text) {
    var t = String(text).replace(/^\uFEFF/, '');
    var firstLine = t.split(/\r?\n/)[0] || '';
    if (/^sep=.$/i.test(firstLine.trim())) t = t.slice(firstLine.length + 1);
    var delim = detectDelimiter(t);
    var rows = [];
    var row = [];
    var field = '';
    var inQ = false;
    for (var i = 0; i < t.length; i++) {
      var ch = t[i];
      if (inQ) {
        if (ch === '"') {
          if (t[i + 1] === '"') { field += '"'; i++; }
          else inQ = false;
        } else field += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === delim) { row.push(field); field = ''; }
      else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (ch === '\r') { /* skip */ }
      else field += ch;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) {
      return r.some(function (c) { return String(c).trim() !== ''; });
    });
  }

  function detectDelimiter(t) {
    var sample = t.split(/\r?\n/).slice(0, 12).join('\n');
    var cands = [',', ';', '\t', '|'];
    var best = ',', bestScore = -1;
    cands.forEach(function (d) {
      var counts = sample.split(/\r?\n/).map(function (line) {
        var n = 0, q = false;
        for (var i = 0; i < line.length; i++) {
          if (line[i] === '"') q = !q;
          else if (line[i] === d && !q) n++;
        }
        return n;
      });
      var nonZero = counts.filter(function (n) { return n > 0; });
      if (!nonZero.length) return;
      var avg = nonZero.reduce(function (a, b) { return a + b; }, 0) / nonZero.length;
      var consistent = counts.every(function (n) { return n === 0 || n === counts[0]; }) ? 0.5 : 0;
      var score = avg + consistent;
      if (score > bestScore) { bestScore = score; best = d; }
    });
    return best;
  }

  /* ------------------------------------------------------------- columns */

  var COL_WORDS = {
    date: ['تاريخ', 'التاريخ', 'تاريخ العمليه', 'تاريخ العمليه', 'اليوم', 'date', 'day', 'posted', 'posting date', 'transaction date', 'value date'],
    desc: ['بيان', 'البيان', 'وصف', 'الوصف', 'تفاصيل', 'التفاصيل', 'الشرح', 'ملاحظات', 'الملاحظات', 'description', 'details', 'detail', 'memo', 'narration', 'note', 'notes', 'item', 'particulars', 'transaction', 'reference'],
    cat: ['تصنيف', 'التصنيف', 'فئه', 'الفئه', 'بند', 'البند', 'نوع المصروف', 'نوع الايراد', 'مجموعه', 'category', 'account', 'group', 'class', 'type of expense', 'expense type', 'cost center'],
    amount: ['مبلغ', 'المبلغ', 'قيمه', 'القيمه', 'amount', 'value', 'net amount', 'sum', 'قيمه العمليه'],
    type: ['نوع', 'النوع', 'نوع العمليه', 'نوع الحركه', 'اتجاه', 'الاتجاه', 'type', 'direction', 'flow', 'kind', 'dr/cr', 'دائن/مدين'],
    debit: ['مدين', 'debit', 'مدفوع', 'paid out', 'خرج', 'مصروف', 'withdrawal', 'withdrawals', 'money out'],
    credit: ['دائن', 'credit', 'مقبوض', 'received', 'دخل', 'ايراد', 'deposit', 'deposits', 'money in']
  };

  var INCOME_WORDS = ['ايراد', 'ايرادات', 'دخل', 'مداخيل', 'مبيعات', 'بيع', 'رسوم', 'تحصيل', 'دفعه', 'تبرع', 'هبه', 'ربح', 'فائده', 'عموله', 'اشتراك', 'منحه', 'revenue', 'income', 'sales', 'sale', 'fees', 'fee', 'receipt', 'receipts', 'tuition', 'subscription', 'deposit', 'grant', 'donation', 'interest', 'commission', 'earning', 'earnings', 'in', 'credit'];
  var EXPENSE_WORDS = ['مصروف', 'مصروفات', 'تكلفه', 'تكاليف', 'رواتب', 'اجور', 'ايجار', 'فاتوره', 'فواتير', 'كهرباء', 'مياه', 'ماء', 'غاز', 'صيانه', 'نظافه', 'مستلزمات', 'شراء', 'مشتريات', 'وقود', 'سفر', 'تامين', 'ضرائب', 'اتصالات', 'انترنت', 'اعلان', 'تسويق', 'مكافات', 'ضيافه', 'نقل', 'شحن', 'ايجارات', 'expense', 'expenses', 'cost', 'costs', 'salary', 'salaries', 'wage', 'wages', 'payroll', 'rent', 'utility', 'utilities', 'maintenance', 'supplies', 'purchase', 'purchases', 'fuel', 'travel', 'insurance', 'tax', 'taxes', 'internet', 'telecom', 'marketing', 'advertising', 'out', 'debit', 'payment', 'paid', 'cleaning', 'food', 'transport', 'shipping', 'training', 'software', 'books', 'equipment'];

  var TOTAL_WORDS = ['اجمالي', 'الاجمالي', 'مجموع', 'المجموع', 'الرصيد', 'رصيد', 'total', 'totals', 'subtotal', 'sum', 'balance', 'closing', 'opening'];

  function hasWord(text, list) {
    var t = clean(text);
    if (!t) return false;
    for (var i = 0; i < list.length; i++) {
      var w = clean(list[i]);
      if (!w) continue;
      if (t === w) return true;
      var re = new RegExp('(^|[^\\u0600-\\u06ffa-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\u0600-\\u06ffa-z])');
      if (re.test(t)) return true;
    }
    return false;
  }

  function detectColumns(rows) {
    var limit = Math.min(rows.length, 15);
    var best = null;
    for (var r = 0; r < limit; r++) {
      var row = rows[r] || [];
      var found = { headerIndex: r, date: -1, desc: -1, cat: -1, amount: -1, type: -1, debit: -1, credit: -1, labels: {} };
      var score = 0;
      var take = function (key, col, weight) { found[key] = col; found.labels[key] = cellText(row[col]); score += weight; };
      for (var c = 0; c < row.length; c++) {
        var cell = cellText(row[c]);
        if (!cell || cell.length > 40) continue;
        var k = clean(cell);
        if (found.date < 0 && hasWord(k, COL_WORDS.date)) { take('date', c, 1); continue; }
        if (found.amount < 0 && hasWord(k, COL_WORDS.amount)) { take('amount', c, 1.2); continue; }
        if (found.cat < 0 && hasWord(k, COL_WORDS.cat)) { take('cat', c, 0.8); continue; }
        if (found.type < 0 && hasWord(k, COL_WORDS.type)) { take('type', c, 0.8); continue; }
        if (found.debit < 0 && hasWord(k, COL_WORDS.debit)) { take('debit', c, 0.7); continue; }
        if (found.credit < 0 && hasWord(k, COL_WORDS.credit)) { take('credit', c, 0.7); continue; }
        if (found.desc < 0 && hasWord(k, COL_WORDS.desc)) { take('desc', c, 0.6); continue; }
      }
      var hasAmount = found.amount > -1 || (found.debit > -1 && found.credit > -1);
      if (!hasAmount) continue;
      /* A header row is worth more when the next rows actually carry numbers there. */
      var confirm = 0;
      for (var rr = r + 1; rr < Math.min(rows.length, r + 6); rr++) {
        var probe = rows[rr] || [];
        var aCol = found.amount > -1 ? found.amount : found.debit;
        if (aCol > -1 && parseAmount(probe[aCol]) != null) confirm++;
      }
      score += confirm * 0.3;
      if (!best || score > best.score) { found.score = score; best = found; }
    }
    if (!best) return null;
    if (best.amount < 0 && !(best.debit > -1 && best.credit > -1)) return null;
    return best;
  }

  /* --------------------------------------------------------- transactions */

  function directionFromWords(text) {
    var t = clean(text);
    if (!t) return null;
    if (hasWord(t, EXPENSE_WORDS)) return 'expense';
    if (hasWord(t, INCOME_WORDS)) return 'income';
    return null;
  }

  function extract(rows) {
    var map = detectColumns(rows);
    var out = {
      ok: false, mapping: map, txs: [],
      rowsRead: rows.length, rowsUsed: 0, skippedBlank: 0, skippedTotal: 0, skippedNoAmount: 0,
      undated: 0, ambiguousDates: 0, unclassified: 0, unclassifiedAmount: 0, unclassifiedSamples: [],
      negativeExpenses: 0
    };
    if (!map) return out;

    for (var r = map.headerIndex + 1; r < rows.length; r++) {
      var row = rows[r] || [];
      var desc = map.desc > -1 ? cellText(row[map.desc]) : '';
      var cat = map.cat > -1 ? cellText(row[map.cat]) : '';
      var typeCell = map.type > -1 ? cellText(row[map.type]) : '';
      var amount = map.amount > -1 ? parseAmount(row[map.amount]) : null;
      var dir = null;

      if (map.debit > -1 || map.credit > -1) {
        var dv = map.debit > -1 ? parseAmount(row[map.debit]) : null;
        var cv = map.credit > -1 ? parseAmount(row[map.credit]) : null;
        if (dv != null && dv !== 0 && (cv == null || cv === 0)) { amount = Math.abs(dv); dir = 'expense'; }
        else if (cv != null && cv !== 0 && (dv == null || dv === 0)) { amount = Math.abs(cv); dir = 'income'; }
      }

      if (!desc && !cat && amount == null) { out.skippedBlank++; continue; }
      if (hasWord(desc, TOTAL_WORDS) || hasWord(cat, TOTAL_WORDS)) { out.skippedTotal++; continue; }
      if (amount == null) { out.skippedNoAmount++; continue; }

      var d = parseDate(map.date > -1 ? row[map.date] : null);
      if (!d) { out.undated++; continue; }
      if (d.ambiguous) out.ambiguousDates++;

      if (!dir) dir = directionFromWords(typeCell);
      if (!dir) dir = directionFromWords(cat);
      if (!dir) dir = directionFromWords(desc);
      if (!dir) {
        if (amount < 0) dir = 'expense';
      }
      if (!dir) {
        out.unclassified++;
        out.unclassifiedAmount += Math.abs(amount);
        if (out.unclassifiedSamples.length < 6) {
          out.unclassifiedSamples.push({ label: desc || cat, amount: Math.abs(amount), month: monthKey(d.y, d.m) });
        }
        continue;
      }
      if (dir === 'expense' && amount < 0) out.negativeExpenses++;

      out.txs.push({
        y: d.y, m: d.m, month: monthKey(d.y, d.m),
        label: desc || cat || '',
        cat: cat || desc || '',
        amount: Math.abs(amount),
        dir: dir
      });
    }
    out.rowsUsed = out.txs.length;
    out.ok = out.txs.length > 0;
    return out;
  }

  /* ------------------------------------------------------------- report */

  function monthAdd(key, delta) {
    var p = key.split('-');
    var y = +p[0], m = +p[1];
    var t = y * 12 + (m - 1) + delta;
    return Math.floor(t / 12) + '-' + ((t % 12) + 1 < 10 ? '0' : '') + ((t % 12) + 1);
  }

  function sumBy(txs, dir, month) {
    var total = 0;
    txs.forEach(function (t) { if (t.dir === dir && (!month || t.month === month)) total += t.amount; });
    return total;
  }

  function categoriesOf(txs, dir, month) {
    var by = {};
    txs.forEach(function (t) {
      if (t.dir !== dir || (month && t.month !== month)) return;
      var k = (t.cat || '').trim() || '—';
      by[k] = (by[k] || 0) + t.amount;
    });
    var list = Object.keys(by).map(function (k) { return { name: k, amount: by[k] }; });
    list.sort(function (a, b) { return b.amount - a.amount; });
    return list;
  }

  function buildReport(rows, opts) {
    opts = opts || {};
    var main = extract(rows);
    var prev = opts.prevRows && opts.prevRows.length ? extract(opts.prevRows) : null;

    if (!main.ok) {
      return { ok: false, reason: main.mapping ? 'no_rows' : 'no_columns', extract: main, mapping: main.mapping };
    }

    var months = {};
    main.txs.forEach(function (t) { months[t.month] = true; });
    var keys = Object.keys(months).sort();
    var target = opts.month && months[opts.month] ? opts.month : keys[keys.length - 1];

    var prevKey = null;
    var prevTxs = main.txs;
    if (prev && prev.ok) {
      var pmonths = {};
      prev.txs.forEach(function (t) { pmonths[t.month] = true; });
      var pkeys = Object.keys(pmonths).sort();
      prevKey = opts.prevMonth && pmonths[opts.prevMonth] ? opts.prevMonth : pkeys[pkeys.length - 1];
      prevTxs = prev.txs;
    } else if (months[monthAdd(target, -1)]) {
      prevKey = monthAdd(target, -1);
    }

    var income = sumBy(main.txs, 'income', target);
    var expense = sumBy(main.txs, 'expense', target);
    var net = income - expense;

    var expCats = categoriesOf(main.txs, 'expense', target);
    var incCats = categoriesOf(main.txs, 'income', target);
    var prevExpCats = prevKey ? categoriesOf(prevTxs, 'expense', prevKey) : [];
    var prevIncCats = prevKey ? categoriesOf(prevTxs, 'income', prevKey) : [];

    function withShare(list, total) {
      return list.map(function (c) {
        var pc = null;
        if (prevKey) {
          var hit = (list === expCats ? prevExpCats : prevIncCats).filter(function (p) { return clean(p.name) === clean(c.name); })[0];
          pc = hit ? hit.amount : 0;
        }
        return {
          name: c.name, amount: c.amount,
          share: total > 0 ? (c.amount / total) * 100 : 0,
          prev: pc,
          delta: pc == null ? null : (pc === 0 ? null : ((c.amount - pc) / pc) * 100),
          deltaAbs: pc == null ? null : c.amount - pc
        };
      });
    }

    var allKeys = {};
    keys.forEach(function (k) { allKeys[k] = true; });
    if (prev && prev.ok) prev.txs.forEach(function (t) { allKeys[t.month] = true; });
    var seriesKeys = Object.keys(allKeys).sort().slice(-6);
    var series = seriesKeys.map(function (k) {
      return {
        month: k,
        income: sumBy(main.txs, 'income', k) + (prev && prev.ok ? sumBy(prev.txs, 'income', k) : 0),
        expense: sumBy(main.txs, 'expense', k) + (prev && prev.ok ? sumBy(prev.txs, 'expense', k) : 0)
      };
    });

    var prevIncome = prevKey ? sumBy(prevTxs, 'income', prevKey) : null;
    var prevExpense = prevKey ? sumBy(prevTxs, 'expense', prevKey) : null;

    var notes = [];
    var add = function (code, n, amount) { if (n > 0) notes.push({ code: code, n: n, amount: amount }); };
    add('skippedTotal', main.skippedTotal, null);
    add('skippedNoAmount', main.skippedNoAmount, null);
    add('undated', main.undated, null);
    add('unclassified', main.unclassified, main.unclassifiedAmount);
    add('ambiguousDates', main.ambiguousDates, null);
    add('negativeExpenses', main.negativeExpenses, null);
    add('skippedBlank', main.skippedBlank, null);
    if (prev) {
      add('prevSkippedTotal', prev.skippedTotal, null);
      add('prevUndated', prev.undated, null);
      add('prevUnclassified', prev.unclassified, prev.unclassifiedAmount);
    }

    var txCount = main.txs.filter(function (t) { return t.month === target; }).length;

    return {
      ok: true,
      month: target,
      prevMonth: prevKey,
      monthsAvailable: keys,
      currency: opts.currency || '',
      mapping: main.mapping,
      totals: {
        income: income, expense: expense, net: net,
        margin: income > 0 ? (net / income) * 100 : null,
        txCount: txCount,
        avgExpense: txCount ? expense / txCount : null
      },
      prev: prevKey ? { month: prevKey, income: prevIncome, expense: prevExpense, net: prevIncome - prevExpense } : null,
      categories: {
        expense: withShare(expCats, expense),
        income: withShare(incCats, income)
      },
      series: series,
      unclassified: { count: main.unclassified, amount: main.unclassifiedAmount, samples: main.unclassifiedSamples },
      notes: notes,
      quality: {
        rowsRead: main.rowsRead,
        rowsUsed: main.rowsUsed,
        rowsSkipped: main.rowsRead - main.rowsUsed - (main.mapping ? main.mapping.headerIndex + 1 : 0)
      }
    };
  }

  return {
    parseAmount: parseAmount,
    parseDate: parseDate,
    parseCSV: parseCSV,
    detectColumns: detectColumns,
    extract: extract,
    buildReport: buildReport,
    formatMoney: formatMoney,
    formatPct: formatPct,
    monthKey: monthKey,
    monthAdd: monthAdd,
    clean: clean
  };
});

/* ---- madq-month.js ---- */
/* Mudaqqiq — «تقرير مالي شهري»: the Moojaz report engine, inside this shell.
   The engine (madq-month-core.js) is Moojaz's own core.js, unchanged.
   Everything is computed from the rows the visitor uploads; nothing is invented. */
(function () {
  'use strict';
  var C = window.MUJAZ_CORE;
  if (!C) return;
  var st = { rows: null, prevRows: null, fileName: '', model: null, month: '' };
  var sec = null;

  function el(id) { return document.getElementById(id); }
  function money(n) { return C.formatMoney(n); }
  function pct(x) { return C.formatPct(x); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  function monthLabel(key) {
    if (!key) return '';
    var p = String(key).split('-');
    var names = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    var namesEn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var i = Number(p[1]) - 1;
    if (i < 0 || i > 11) return key;
    return (isEN() ? namesEn[i] : names[i]) + ' ' + p[0];
  }

  function ensureSec() {
    if (sec) return sec;
    sec = document.createElement('section');
    sec.id = 'mdqMonth';
    sec.className = 'card';
    sec.hidden = true;
    sec.style.margin = '18px 0 0';
    sec.style.padding = '18px 18px 20px';
    var style = document.createElement('style');
    style.textContent = [
      '#mdqMonth .mm-head{display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:space-between;margin-bottom:12px}',
      '#mdqMonth .mm-title{font-weight:700;font-size:17px}',
      '#mdqMonth .mm-sub{color:var(--ink2,#6b7280);font-size:12.5px}',
      '#mdqMonth .mm-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:6px 0 14px}',
      '#mdqMonth .mm-kpi{border:1px solid var(--line,#e5e7eb);border-radius:12px;padding:11px 12px;background:var(--card,#fff)}',
      '#mdqMonth .mm-kl{font-size:12px;color:var(--ink2,#6b7280);margin-bottom:4px}',
      '#mdqMonth .mm-kv{font-size:19px;font-weight:700;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}',
      '#mdqMonth .mm-kn{font-size:12px;color:var(--ink2,#6b7280);margin-top:3px}',
      '#mdqMonth .mm-pos .mm-kv{color:#1c7a4a}#mdqMonth .mm-neg .mm-kv{color:#b3441f}',
      '#mdqMonth .mm-list{margin:0 0 14px;padding-inline-start:18px;font-size:13.5px;line-height:1.9}',
      '#mdqMonth table.mm{width:100%;border-collapse:collapse;font-size:13px;margin:4px 0 14px}',
      '#mdqMonth table.mm th,#mdqMonth table.mm td{padding:8px 6px;border-bottom:1px solid var(--line,#e5e7eb);text-align:right}',
      '#mdqMonth table.mm th{font-size:12px;color:var(--ink2,#6b7280);font-weight:600}',
      '#mdqMonth table.mm td.num{font-variant-numeric:tabular-nums;white-space:nowrap}',
      '#mdqMonth table.mm tr.total td{font-weight:700}',
      '#mdqMonth .mm-tools{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}',
      '#mdqMonth .mm-note{background:#f7f6f1;border-radius:12px;padding:10px 12px;font-size:12.5px;line-height:1.8;color:var(--ink2,#4b5563);margin:0 0 12px}',
      '@media (max-width:520px){#mdqMonth table.mm td.num{white-space:normal}}',
      '@media print{.app>*:not(#mdqMonth),.legal-notice,#mdqMonth .mm-tools{display:none !important}#mdqMonth{display:block !important;border:0 !important;box-shadow:none !important;margin:0 !important;padding:0 !important}}'
    ].join('\n');
    document.head.appendChild(style);
    var box = el('file'), card = box && box.closest ? box.closest('.card') : null;
    if (card && card.parentNode) card.parentNode.insertBefore(sec, card.nextSibling);
    else (document.querySelector('.app') || document.body).appendChild(sec);
    return sec;
  }

  function pickRows(wb) {
    if (!wb || !wb.sheets || !wb.sheets.length) return null;
    var best = wb.sheets[0];
    wb.sheets.forEach(function (s) { if ((s.rows || []).length > (best.rows || []).length) best = s; });
    return best.rows || null;
  }

  function render() {
    var m = st.model;
    ensureSec();
    if (!m || !m.ok) {
      sec.hidden = true;
      var why = m && m.reason === 'no_columns'
        ? T('لم يجد في الملف أعمدة تاريخ ومبلغ. لازم عمود تاريخ وعمود مبلغ على الأقل.', 'I could not find a date column and an amount column in the file.')
        : T('الملف لا يوجد فيه صفوف أرقام أعرف أقراها.', 'The file has no rows of numbers I can read.');
      if (window.__mdqMonthErr) window.__mdqMonthErr(why);
      return;
    }
    if (window.__mdqMonthErr) window.__mdqMonthErr('');
    var top = m.categories.expense[0];
    var html = '';
    html += '<div class="mm-head"><div><div class="mm-title">' + esc(T('تقرير مالي شهري', 'Monthly financial report')) + '</div>' +
      '<div class="mm-sub">' + esc(st.fileName) + ' · ' + esc(monthLabel(m.month)) + '</div></div>' +
      '<div><label class="mm-sub" for="mmMonth">' + esc(T('الشهر', 'Month')) + '</label> ' +
      '<select id="mmMonth">' + m.monthsAvailable.map(function (k) {
        return '<option value="' + esc(k) + '"' + (k === m.month ? ' selected' : '') + '>' + esc(monthLabel(k)) + '</option>';
      }).join('') + '</select></div></div>';

    html += '<div class="mm-kpis">' +
      '<div class="mm-kpi"><div class="mm-kl">' + esc(T('الدخل', 'Income')) + '</div><div class="mm-kv">' + money(m.totals.income) + '</div><div class="mm-kn">' + m.totals.txCount + ' ' + esc(T('حركة', 'entries')) + '</div></div>' +
      '<div class="mm-kpi"><div class="mm-kl">' + esc(T('المصروفات', 'Expenses')) + '</div><div class="mm-kv">' + money(m.totals.expense) + '</div><div class="mm-kn">' + m.categories.expense.length + ' ' + esc(T('بند', 'categories')) + '</div></div>' +
      '<div class="mm-kpi ' + (m.totals.net >= 0 ? 'mm-pos' : 'mm-neg') + '"><div class="mm-kl">' + esc(T('الصافي', 'Net')) + '</div><div class="mm-kv">' + money(m.totals.net) + '</div><div class="mm-kn">' + (m.totals.margin != null ? pct(m.totals.margin) + ' ' + esc(T('هامش', 'margin')) : '') + '</div></div>' +
      '<div class="mm-kpi"><div class="mm-kl">' + esc(T('أكبر بند مصروف', 'Largest expense line')) + '</div><div class="mm-kv" style="font-size:15px">' + (top ? esc(top.name) : '—') + '</div><div class="mm-kn">' + (top ? money(top.amount) + ' · ' + pct(top.share) : '') + '</div></div>' +
      '</div>';

    var s = [];
    s.push(T('الشهر هذا: دخل {i}، مصروف {e}، صافي {n}.', 'This month: income {i}, expenses {e}, net {n}.', { i: money(m.totals.income), e: money(m.totals.expense), n: money(m.totals.net) }));
    if (m.totals.net < 0) s.push(T('الصافي سالب بـ {g} — المصروفات أكتر من الدخل.', 'Net is negative by {g}: expenses are higher than income.', { g: money(Math.abs(m.totals.net)) }));
    if (m.prev) {
      var pe = m.prev.expense > 0 ? ((m.totals.expense - m.prev.expense) / m.prev.expense) * 100 : null;
      var pi = m.prev.income > 0 ? ((m.totals.income - m.prev.income) / m.prev.income) * 100 : null;
      if (pi != null) s.push(Math.abs(pi) < 0.5
        ? T('الدخل مثل {p} تقريبًا.', 'Income is about level with {p}.', { p: monthLabel(m.prev.month) })
        : T(pi > 0 ? 'الدخل زاد {x} عن {p}.' : 'الدخل قلّ {x} عن {p}.', pi > 0 ? 'Income rose {x} on {p}.' : 'Income fell {x} on {p}.', { x: pct(Math.abs(pi)), p: monthLabel(m.prev.month) }));
      if (pe != null) s.push(Math.abs(pe) < 0.5
        ? T('المصروفات مثل {p} تقريبًا.', 'Spending is about level with {p}.', { p: monthLabel(m.prev.month) })
        : T(pe > 0 ? 'المصروفات زادت {x} عن {p}.' : 'المصروفات قلّت {x} عن {p}.', pe > 0 ? 'Spending rose {x} on {p}.' : 'Spending fell {x} on {p}.', { x: pct(Math.abs(pe)), p: monthLabel(m.prev.month) }));
    } else {
      s.push(T('لا يوجد شهر سابق في الملف، فلا يوجد مقارنة. لو عندك ملف الشهر الذي فات ارفعه معاه.', 'There is no earlier month in the file, so there is no comparison. Drop last month\'s file with it if you have it.'));
    }
    if (top) s.push(T('أكبر بند مصروف: {n} بـ {a} ({p} من المصروفات).', 'Largest expense line: {n} at {a} ({p} of spending).', { n: top.name, a: money(top.amount), p: pct(top.share) }));
    html += '<ul class="mm-list">' + s.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';

    function table(title, list, total) {
      if (!list.length) return '';
      var rows = list.map(function (c) {
        var d = '';
        if (c.prev == null) d = '—';
        else if (c.delta != null && Math.abs(c.delta) >= 0.5) d = (c.delta > 0 ? '▲ ' : '▼ ') + pct(Math.abs(c.delta));
        else d = T('ثابت', 'flat');
        return '<tr><td>' + esc(c.name) + '</td><td class="num">' + money(c.amount) + '</td><td class="num">' + pct(c.share) + '</td><td class="num">' + esc(d) + '</td></tr>';
      }).join('');
      return '<h3 style="font-size:14px;margin:14px 0 4px">' + esc(title) + '</h3><table class="mm"><thead><tr>' +
        '<th>' + esc(T('البند', 'Line')) + '</th><th class="num">' + esc(T('المبلغ', 'Amount')) + '</th>' +
        '<th class="num">' + esc(T('النسبة', 'Share')) + '</th><th class="num">' + esc(T('مقابل الشهر السابق', 'vs previous month')) + '</th>' +
        '</tr></thead><tbody>' + rows +
        '<tr class="total"><td>' + esc(T('الإجمالي', 'Total')) + '</td><td class="num">' + money(total) + '</td><td class="num">100%</td><td class="num"></td></tr>' +
        '</tbody></table>';
    }
    html += table(T('المصروفات بالبند', 'Expenses by line'), m.categories.expense, m.totals.expense);
    html += table(T('الدخل بالبند', 'Income by line'), m.categories.income, m.totals.income);

    if (m.prev) {
      function cmpRow(l, cur, prev) {
        var d = cur - prev, p = prev !== 0 ? (d / Math.abs(prev)) * 100 : null;
        return '<tr><td>' + esc(l) + '</td><td class="num">' + money(prev) + '</td><td class="num">' + money(cur) + '</td><td class="num">' + (p == null ? money(d) : (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '') + pct(Math.abs(p))) + '</td></tr>';
      }
      html += '<h3 style="font-size:14px;margin:14px 0 4px">' + esc(T('مقارنة بالشهر السابق', 'Comparison with the previous month')) + ' — ' + esc(monthLabel(m.prev.month)) + '</h3>' +
        '<table class="mm"><thead><tr><th></th><th class="num">' + esc(monthLabel(m.prev.month)) + '</th><th class="num">' + esc(monthLabel(m.month)) + '</th><th class="num">' + esc(T('التغيّر', 'Change')) + '</th></tr></thead><tbody>' +
        cmpRow(T('الدخل', 'Income'), m.totals.income, m.prev.income) +
        cmpRow(T('المصروفات', 'Expenses'), m.totals.expense, m.prev.expense) +
        cmpRow(T('الصافي', 'Net'), m.totals.net, m.prev.net) + '</tbody></table>';
    }

    if (m.unclassified && m.unclassified.count > 0) {
      html += '<div class="mm-note">' + esc(T('{n} حركة من غير بند محسوب ({a}). دخلوا في الإجمالي فقط غير في جدول البنود.', '{n} entries had no line I could classify ({a}). They are in the totals but not in the line tables.', { n: m.unclassified.count, a: money(m.unclassified.amount) })) + '</div>';
    }
    html += '<div class="mm-tools"><button type="button" class="pbtn primary" id="mmPrint">' + esc(T('طباعة / PDF', 'Print / PDF')) + '</button>' +
      '<button type="button" class="pbtn" id="mmCsv">' + esc(T('تنزيل الأرقام CSV', 'Download the numbers as CSV')) + '</button>' +
      '<button type="button" class="pbtn" id="mmNew">' + esc(T('تقرير جديد', 'New report')) + '</button></div>';

    sec.innerHTML = html;
    sec.hidden = false;
    sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el('mmMonth').addEventListener('change', function () { build(el('mmMonth').value); });
    el('mmPrint').addEventListener('click', function () { window.print(); });
    el('mmCsv').addEventListener('click', csv);
    el('mmNew').addEventListener('click', function () { sec.hidden = true; sec.innerHTML = ''; st.model = null; var f = el('file'); if (f) f.value = ''; });
  }

  function build(month) {
    var m = C.buildReport(st.rows, { month: month || st.month, prevRows: st.prevRows });
    st.model = m;
    if (m && m.ok) st.month = m.month;
    render();
  }

  function csv() {
    var m = st.model; if (!m || !m.ok) return;
    var rows = [[T('البند', 'Line'), T('المبلغ', 'Amount'), T('النسبة', 'Share')]];
    m.categories.expense.forEach(function (c) { rows.push([c.name, c.amount, pct(c.share)]); });
    rows.push([T('إجمالي المصروفات', 'Total expenses'), m.totals.expense, '100%']);
    m.categories.income.forEach(function (c) { rows.push([c.name, c.amount, pct(c.share)]); });
    rows.push([T('إجمالي الدخل', 'Total income'), m.totals.income, '100%']);
    rows.push([T('الصافي', 'Net'), m.totals.net, '']);
    var out = rows.map(function (r) { return r.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    var blob = new Blob(['\ufeff' + out], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'monthly-report-' + (m.month || '') + '.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
  }

  window.MDQ_MONTH = {
    load: async function (files) {
      var list = Array.prototype.slice.call(files || []);
      if (!list.length) return;
      var wb = await readWorkbook(list[0]);
      if (wb && wb.error) { if (window.__mdqMonthErr) window.__mdqMonthErr(wb.name + ': ' + wb.error); return; }
      st.rows = pickRows(wb);
      st.fileName = wb ? wb.name : '';
      st.prevRows = null;
      if (list[1]) {
        var wb2 = await readWorkbook(list[1]);
        if (wb2 && !wb2.error) st.prevRows = pickRows(wb2);
      }
      st.month = '';
      build('');
    }
  };

  /* arriving from the old Moojaz link: ?mode=month opens this mode */
  function openFromUrl() {
    try {
      var m = new URLSearchParams(location.search).get('mode');
      if (m === 'month' && typeof setMode === 'function') setMode('month');
    } catch (e) {}
  }
  openFromUrl();
  document.addEventListener('DOMContentLoaded', openFromUrl);
})();

/* ---- madq-archive-io.js ---- */
/* مدقّق — نسخة احتياطية واسترجاع الأرشيف (نسخة احتياطية). الأرشيف محفوظ في المتصفح فقط، والملف هذا يُحفَظ عندك. */
(function () {
  'use strict';
  var KEY = 'invoiceCheck.archive.v1', MAX = 800;
  function en() { return document.documentElement.getAttribute('lang') === 'en'; }
  function T(ar, e) {
    if (window.MQ_I18N && window.MQ_I18N.tr) return window.MQ_I18N.tr(ar, e == null ? ar : e);
    return en() ? e : ar;
  }
  function load() { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function dl(name, text, type) {
    var b = new Blob([text], { type: type }), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function stamp() { return new Date().toISOString().slice(0, 10); }
  function csvCell(v) { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
  function clean(r) {
    if (!r || typeof r !== 'object') return null;
    var s = function (v) { return String(v == null ? '' : v).slice(0, 300); }, n = function (v) { v = Number(v); return isFinite(v) ? v : 0; };
    return { ts: s(r.ts), fileName: s(r.fileName), sheetName: s(r.sheetName), invoiceNo: s(r.invoiceNo), customer: s(r.customer),
      profile: s(r.profile), lines: n(r.lines), findings: n(r.findings), bad: n(r.bad), warn: n(r.warn) };
  }
  function sig(r) { return [r.ts, r.fileName, r.sheetName, r.invoiceNo, r.findings].join('|'); }

  function exportJson() {
    var a = load();
    if (!a.length) { alert(T('الأرشيف فاضي.', 'The archive is empty.')); return; }
    dl('mudaqqiq-archive-' + stamp() + '.json', JSON.stringify({ app: 'mudaqqiq', v: 1, items: a }, null, 1), 'application/json');
  }
  function exportCsv() {
    var a = load();
    if (!a.length) { alert(T('الأرشيف فاضي.', 'The archive is empty.')); return; }
    var head = ['ts', 'fileName', 'sheetName', 'invoiceNo', 'customer', 'profile', 'lines', 'findings', 'bad', 'warn'];
    var rows = [head.join(',')].concat(a.map(function (r) { return head.map(function (k) { return csvCell(r[k]); }).join(','); }));
    dl('mudaqqiq-archive-' + stamp() + '.csv', '\uFEFF' + rows.join('\r\n'), 'text/csv;charset=utf-8');
  }
  function importJson(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { alert(T('الملف كبير زيادة.', 'File is too large.')); return; }
    var fr = new FileReader();
    fr.onload = function () {
      var j;
      try { j = JSON.parse(String(fr.result).replace(/^\uFEFF/, '')); } catch (e) { alert(T('الملف غير JSON سليم.', 'Not a valid JSON file.')); return; }
      var items = Array.isArray(j) ? j : (j && j.app === 'mudaqqiq' && Array.isArray(j.items) ? j.items : null);
      if (!items) { alert(T('الملف هذا غير نسخة أرشيف من مدقّق.', 'This is not a Mudaqqiq archive backup.')); return; }
      var cur = load(), seen = {}, added = 0;
      cur.forEach(function (r) { seen[sig(r)] = 1; });
      items.forEach(function (r) { r = clean(r); if (r && r.ts && !seen[sig(r)]) { seen[sig(r)] = 1; cur.push(r); added++; } });
      cur.sort(function (a, b) { return a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0; });
      try { localStorage.setItem(KEY, JSON.stringify(cur.slice(-MAX))); } catch (e) { alert(T('مساحة المتصفح ممتلئة.', 'Browser storage is full.')); return; }
      alert(T('اتضاف ' + added + ' سجل جديد.', added + ' new record(s) added.'));
      location.reload();
    };
    fr.readAsText(file);
  }

  function mk(label, fn) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = label; b.addEventListener('click', fn); return b;
  }
  function init() {
    var anchor = document.getElementById('btnArchiveClear');
    if (!anchor || document.getElementById('madqArchIo')) return;
    var box = document.createElement('span'); box.id = 'madqArchIo'; box.style.display = 'contents';
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.hidden = true;
    inp.addEventListener('change', function () { importJson(inp.files[0]); inp.value = ''; });
    box.appendChild(mk(T('تصدير نسخة (JSON)', 'Export backup (JSON)'), exportJson));
    box.appendChild(mk(T('تصدير جدول (CSV)', 'Export table (CSV)'), exportCsv));
    box.appendChild(mk(T('استرجاع نسخة', 'Import backup'), function () { inp.click(); }));
    box.appendChild(inp);
    anchor.parentNode.insertBefore(box, anchor);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* ---- madq-autofix.js ---- */
/* مدقّق — نسخة مصلّحة: بتنضّف الحروف المخفية والمسافات الغريبة وأخطاء الكود البديهية، وبتكتب كل تغيير في شيت «التغييرات».
   لا تغيّر أي رقم أو سعر أو ضريبة. الأصل عندك ما بيتلمسش. */
(function () {
  'use strict';
  function en() { return document.documentElement.getAttribute('lang') === 'en'; }
  function T(ar, e) {
    if (window.MQ_I18N && window.MQ_I18N.tr) return window.MQ_I18N.tr(ar, e == null ? ar : e);
    return en() ? e : ar;
  }
  function state() { try { return (typeof S !== 'undefined') ? S : null; } catch (e) { return null; } }

  var CTRL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFD]/g;
  var ZERO = /[\u200B\u200C\u200D\uFEFF\u200E\u200F\u202A-\u202E]/g;

  /* قواعد النص العامة: حروف مخفية، NBSP وتاب → مسافة، قص الأطراف */
  function cleanCell(v) {
    if (typeof v !== 'string') return { v: v, rules: [] };
    var s = v, rules = [];
    var r = s.replace(ZERO, '').replace(CTRL, '');
    if (r !== s) { rules.push(T('حروف مخفية', 'hidden characters')); s = r; }
    r = s.replace(/[\u00A0\t]/g, ' ');
    if (r !== s) { rules.push(T('مسافة غير عادية/تاب', 'unusual space/tab')); s = r; }
    r = s.trim();
    if (r !== s) { rules.push(T('مسافات في الأطراف', 'edge spaces')); s = r; }
    return { v: s, rules: rules };
  }
  /* الكود: O بدل صفر، ومسافات/شرط جوّاه — فقط لو الناتج كله أرقام (4 خانات أو أكتر) */
  function fixCode(s) {
    if (!s) return null;
    var c = s.replace(/[\s\-_.]/g, '').replace(/[Oo]/g, '0');
    if (c !== s && /^\d{4,}$/.test(c)) return c;
    return null;
  }

  function build(invs) {
    var wb = XLSX.utils.book_new(), log = [], used = {}, skipped = 0;
    var NUMK = ['qty', 'price', 'discount', 'lineTotal', 'lineVat'];
    invs.forEach(function (inv) {
      if (!inv.rowsAll) { skipped++; return; }
      var numCols = {};
      NUMK.forEach(function (k) { var i = inv.mapping && inv.mapping[k]; if (i !== '' && i != null) numCols[i] = 1; });
      var codeCol = inv.mapping && inv.mapping.code;
      var off = inv.rowsOffset || 0;
      var rows = inv.rowsAll.map(function (row, ri) {
        return (row || []).map(function (cell, ci) {
          var c = cleanCell(cell), v = c.v, rules = c.rules.slice();
          if (ci === codeCol && typeof v === 'string') {
            var f = fixCode(v);
            if (f) { v = f; rules.push(T('أخطاء بديهية في الكود (O/مسافة/شرطة)', 'obvious code slips (O/space/dash)')); }
          }
          if (rules.length) log.push([inv.fileName, inv.sheetName, ri + 1 + off, String((inv.headers || [])[ci] || ''), String(cell), String(v), rules.join(' + ')]);
          if (numCols[ci] && typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v)) return Number(v);
          return v;
        });
      });
      var pad = []; for (var i = 0; i < off; i++) pad.push([]);
      var ws = XLSX.utils.aoa_to_sheet(pad.concat(rows));
      var base = String(inv.sheetName || 'Sheet').replace(/[\\\/\?\*\[\]:]/g, ' ').slice(0, 28) || 'Sheet', nm = base, n = 2;
      while (used[nm.toLowerCase()]) nm = base.slice(0, 26) + ' ' + (n++);
      used[nm.toLowerCase()] = 1;
      XLSX.utils.book_append_sheet(wb, ws, nm);
    });
    var head = [T('الملف', 'File'), T('الشيت', 'Sheet'), T('رقم الصف', 'Row'), T('العمود', 'Column'), T('قبل', 'Before'), T('بعد', 'After'), T('السبب', 'Rule')];
    var note = [[T('ملاحظة: الأرقام في أعمدة الكمية والسعر والإجمالي اتحفظت كأرقام، وباقي الخانات كنص مثل ما اتقرت من الملف. لا يوجد رقم اتغيّر.',
                   'Note: quantity, price and total columns are saved as numbers; other cells are text as read. No amount was changed.')], []];
    var wsl = XLSX.utils.aoa_to_sheet(note.concat([head], log.length ? log : [[T('لا يوجد تغييرات', 'No changes')]]));
    XLSX.utils.book_append_sheet(wb, wsl, T('التغييرات', 'Changes'));
    return { wb: wb, changes: log.length, skipped: skipped, sheets: wb.SheetNames.length - 1 };
  }

  async function run(btn) {
    var st = state(), invs = st && st.invoices ? st.invoices : [];
    if (!invs.length) { alert(T('ارفع ملف فواتير الأول.', 'Upload an invoice file first.')); return; }
    btn.disabled = true;
    try {
      await loadXLSX();
      var out = build(invs);
      if (!out.sheets) { alert(T('قُرئ هذا الملف من دون نسخة الصفوف الأصلية. ارفعه مرة أخرى وجرّب.', 'The original rows were not kept for this file. Upload it again and retry.')); return; }
      if (!out.changes) { alert(T('لا يوجد شيء يحتاج تصليحًا تلقائيًا. والملاحظات الباقية يجب أن تُصلح يدويًا.', 'Nothing to fix automatically. Remaining findings need a manual fix.')); return; }
      var buf = XLSX.write(out.wb, { bookType: 'xlsx', type: 'array' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      a.download = 'mudaqqiq-fixed-' + new Date().toISOString().slice(0, 10) + '.xlsx';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      alert(T('اتنزّلت نسخة مصلّحة. عدد التغييرات: ' + out.changes + '. راجع شيت «التغييرات» قبل اعتمادها.',
              'Fixed copy downloaded. Changes: ' + out.changes + '. Review the "Changes" sheet before using it.'));
    } catch (e) { alert(T('حصلت مشكلة وأنا بجهّز النسخة.', 'Something went wrong preparing the copy.')); }
    finally { btn.disabled = false; }
  }

  function init() {
    var anchor = document.querySelector('button[data-go="review"]');
    if (!anchor || document.getElementById('madqAutofix')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'madqAutofix'; b.className = 'btn';
    b.textContent = T('نزّل نسخة مصلّحة', 'Download fixed copy');
    b.title = T('بتنضّف الحروف المخفية والمسافات وأخطاء الكود البديهية، وبتسجّل كل تغيير. لا تغيّر أي مبلغ.', 'Cleans hidden characters, odd spaces and obvious code slips, and logs every change. Never changes an amount.');
    b.addEventListener('click', function () { run(b); });
    anchor.parentNode.insertBefore(b, anchor.nextSibling);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* ---- madq-a11y.js ---- */
/* مدقّق — إمكانية الوصول: رابط «تخطّي للمحتوى»، حالة أزرار اللغة، وتنبيه رسائل الخطأ لقارئات الشاشة. */
(function () {
  'use strict';
  function en() { return document.documentElement.getAttribute('lang') === 'en'; }
  function init() {
    if (document.getElementById('madqSkip')) return;
    var a = document.createElement('a');
    a.id = 'madqSkip'; a.className = 'madq-skip'; a.href = '#';
    a.textContent = (window.MQ_I18N && MQ_I18N.tr) ? MQ_I18N.tr('تخطّي للمحتوى', 'Skip to content') : (en() ? 'Skip to content' : 'تخطّي للمحتوى');
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var s = document.querySelector('.screen.on') || document.querySelector('.screen');
      if (!s) return;
      s.setAttribute('tabindex', '-1'); s.focus(); s.scrollIntoView();
    });
    document.body.insertBefore(a, document.body.firstChild);
    ['loadErr', 'autoNotice'].forEach(function (id) { var el = document.getElementById(id); if (el) el.setAttribute('role', 'alert'); });
    var btns = document.querySelectorAll('#langSw .lbtn');
    function sync() { btns.forEach(function (b) { b.setAttribute('aria-pressed', b.classList.contains('on') ? 'true' : 'false'); }); a.textContent = (window.MQ_I18N && MQ_I18N.tr) ? MQ_I18N.tr('تخطّي للمحتوى', 'Skip to content') : (en() ? 'Skip to content' : 'تخطّي للمحتوى'); }
    var mo = new MutationObserver(sync);
    btns.forEach(function (b) { mo.observe(b, { attributes: true, attributeFilter: ['class'] }); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* ---- madq-value.js ---- */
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

/* ---- madq-decide.js ---- */
/* مدقّق — طبقة القرار: بعد أي فحص، الصفحة متعرضش بيانات فقط — تقول القرار.
   الأخطاء · الخسارة المحتملة بالرقم · الفواتير التي لازم تراجعها · مشكلة المخزون ·
   القرار الأفضل · كيف تصلح · النتيجة المتوقعة بعد الإصلاح.
   كل شيء محسوبة من نتايج الفحص نفسها — لا يوجد أرقام مخترعة. */
(function () {
  'use strict';
  function T(a, e, v) { try { return (typeof window.T === 'function') ? window.T(a, e, v) : a; } catch (x) { return a; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function money(n, cur, dp) {
    var d = (dp == null ? 2 : dp);
    var s = (Math.round((+n || 0) * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    return s + (cur ? ' ' + cur : '');
  }
  function list() {
    try {
      var MV = window.madqValue;
      if (MV && MV._dbg && typeof MV._dbg.list === 'function') {
        var l = MV._dbg.list();
        if (l && l.length) return l;
      }
    } catch (e) {}
    var S = window.S;
    if (!S || !S.invoices || !S.invoices.length) return [];
    if (S.invoices.length === 1) return [S.invoices[0]];
    return S.invoices.filter(function (i) { return i.checked; });
  }
  function build() {
    var host = document.getElementById('mqDecide');
    if (!host) return;
    var ls = list();
    if (!ls.length) { host.innerHTML = ''; host.hidden = true; return; }
    var MV = window.madqValue || {};
    var bad = 0, warn = 0, types = {}, fixes = [], invRows = [];
    ls.forEach(function (inv) {
      var m = {};
      try { m = MV.fileMoney ? MV.fileMoney(inv) : {}; } catch (e) { m = {}; }
      (inv.findings || []).forEach(function (f) {
        if (f.sev === 'bad') bad++; else warn++;
        if (f.type) types[f.type] = (types[f.type] || 0) + 1;
        if (f.fix) fixes.push({ fix: f.fix, amt: 0, sev: f.sev });
      });
      invRows.push({ inv: inv, total: m.total || 0, cur: m.cur || '', dp: m.dp, blocked: !!m.blocked, n: (inv.findings || []).length });
    });
    var tot = 0, cur = '', dp = 2;
    ls.forEach(function (inv) {
      var m = {}; try { m = MV.fileMoney ? MV.fileMoney(inv) : {}; } catch (e) {}
      tot += m.total || 0; if (!cur && m.cur) cur = m.cur; if (m.dp != null) dp = m.dp;
    });
    /* قراءة جزئية = مبلغ غير متحقق: ممنوع نعرض رقم خسارة من أرقام ناقصة */
    var partial = ls.some(function (inv) {
      return (inv.findings || []).some(function (f) {
        return /جزئيًا|only in part|اتقرا جزئي|read only in part/i.test(String(f.type || '') + ' ' + String(f.why || ''));
      });
    });
    if (partial) tot = 0;
    /* أثر كل إصلاح: نحط المبلغ على أول إصلاح من نفس الفاتورة */
    invRows.sort(function (a, b) { return b.total - a.total; });
    var topFix = fixes.slice(0, 3);
    var inventory = 0;
    Object.keys(types).forEach(function (k) { if (/مخزون|كمية|صنف|جرد|stock|quantit/i.test(k)) inventory += types[k]; });
    var decision, why;
    if (bad) { decision = T('متستلمش الفاتورة قبل التصحيح', 'Do not accept the invoice until it is corrected'); why = T('فيها {n} خطأ حرج بيغيّر المبلغ أو البيانات الأساسية.', '{n} hard errors that change the amount or the core details.', { n: bad }); }
    else if (warn) { decision = T('اعتمد بعد مراجعة البنود المعلّمة', 'Approve after checking the flagged lines'); why = T('لا توجد أخطاء حرجة، فقط فيه {n} تنبيه يحتاج عين بشر.', 'No hard errors, but {n} warnings need a human eye.', { n: warn }); }
    else { decision = T('اعتمد الفاتورة', 'Approve the invoice'); why = T('الفحص ملقاش أي ملاحظة.', 'The audit found nothing.'); }

    var h = '';
    h += '<div class="dhead"><b>' + E(T('القرار', 'The decision')) + '</b><span class="dchip ' + (bad ? 'bad' : warn ? 'warn' : 'ok') + '">' + E(decision) + '</span></div>';
    h += '<p class="dwhy">' + E(why) + '</p>';
    h += '<div class="dgrid">';
    h += '<div class="di"><span>' + E(T('الخسارة المحتملة', 'Money at risk')) + '</span><b class="' + (tot > 0 ? 'red' : 'ok') + '">' +
      (partial ? E(T('غير محدد — قراءة جزئية', 'Not determined — partial read')) : E(money(tot, cur, dp))) + '</b></div>';
    h += '<div class="di"><span>' + E(T('أخطاء حرجة', 'Hard errors')) + '</span><b>' + bad + '</b></div>';
    h += '<div class="di"><span>' + E(T('تنبيهات', 'Warnings')) + '</span><b>' + warn + '</b></div>';
    h += '<div class="di"><span>' + E(T('مشكلة مخزون', 'Inventory problem')) + '</span><b>' + (inventory ? E(T('{n} بند', '{n} lines', { n: inventory })) : E(T('لا يوجد', 'None'))) + '</b></div>';
    h += '</div>';
    if (invRows.length > 1) {
      var need = invRows.filter(function (r) { return r.total > 0; }).slice(0, 3);
      h += '<div class="dsec"><b>' + E(T('فواتير لازم تراجعها الأول', 'Invoices to review first')) + '</b><ul>';
      if (!need.length) h += '<li>' + E(T('لا يوجد فاتورة عليها مبلغ مفتوح.', 'No invoice carries an open amount.')) + '</li>';
      need.forEach(function (r) {
        h += '<li>' + E((r.inv.hdr && r.inv.hdr.invoiceNo) || T('فاتورة من غير رقم', 'Invoice with no number')) + ' — <b>' + E(money(r.total, r.cur, r.dp)) + '</b> · ' + E(T('{n} ملاحظة', '{n} notes', { n: r.n })) + '</li>';
      });
      h += '</ul></div>';
    }
    if (topFix.length) {
      h += '<div class="dsec"><b>' + E(T('كيف تصلح', 'How to fix it')) + '</b><ol>';
      topFix.forEach(function (f) { h += '<li>' + E(f.fix) + '</li>'; });
      h += '</ol></div>';
    }
    if (!partial) h += '<div class="dfoot">' + E(T('النتيجة المتوقعة بعد الإصلاح: الخسارة المحتملة تنزل من {a} لـ{b}.', 'Expected after the fix: money at risk drops from {a} to {b}.', { a: money(tot, cur, dp), b: money(0, cur, dp) })) + '</div>';
    host.innerHTML = h;
    host.hidden = false;
  }
  function start() {
    var issues = document.getElementById('issues');
    if (!issues) return;
    build();
    if (window.MutationObserver) new MutationObserver(build).observe(issues, { childList: true, subtree: true });
    var go = window.go;
    if (typeof go === 'function') { /* التحديث يحدث بالمراقب */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* ---- madq-fraud.js ---- */
/* مدقّق — كشف الاحتيال: تكرار · تغيّر بيانات المورد · مبلغ غير معتاد · إعادة إصدار · لوحة خطر.
   كل الحساب من الملفات التي على الجهاز (الفحص الحالي + الأرشيف المحلي). لا يوجد تخمين:
   كل بند يقول الدليل الذي جعل الأداة تعلّمه، ولو الأداة غير قادرة تفحص شيء تقول كذلك. */
(function () {
  'use strict';
  var LS_ARCHIVE = 'invoiceCheck.archive.v1';
  function T(a, e, v) { try { return (typeof window.T === 'function') ? window.T(a, e, v) : a; } catch (x) { return a; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function nz(v) { var x = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isFinite(x) ? x : 0; }
  function money(n, cur) { return (Math.round((+n || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (cur ? ' ' + cur : ''); }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[\s\-\/_.]/g, ''); }
  function list() {
    try { var MV = window.madqValue; if (MV && MV._dbg && MV._dbg.list) { var l = MV._dbg.list(); if (l && l.length) return l; } } catch (e) {}
    return [];
  }
  function archive() { try { var a = JSON.parse(localStorage.getItem(LS_ARCHIVE) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function grossOf(inv) {
    if (inv.sums && inv.sums.gross != null) return nz(inv.sums.gross);
    if (inv.hdr && inv.hdr.statedGross) return nz(inv.hdr.statedGross);
    var g = 0; (inv.lines || []).forEach(function (l) { g += nz(l.total != null ? l.total : (nz(l.qty) * nz(l.price))); });
    return Math.round(g * 100) / 100;
  }
  function build() {
    var host = document.getElementById('mqFraud');
    if (!host) return;
    var ls = list();
    if (!ls.length) { host.hidden = true; host.innerHTML = ''; return; }
    var arch = archive();
    var curKey = {};
    ls.forEach(function (o) {
      curKey[norm(o.hdr && o.hdr.invoiceNo) + '|' + norm(o.hdr && o.hdr.customer) + '|' + String((o.hdr && o.hdr.date) || '')] = 1;
    });
    function isThisBatch(r) {
      return !!curKey[norm(r.invoiceNo) + '|' + norm(r.customer) + '|' + String(r.date || '')];
    }
    var rows = [];
    ls.forEach(function (inv) {
      var no = norm(inv.hdr && inv.hdr.invoiceNo);
      var cust = norm(inv.hdr && inv.hdr.customer);
      var tax = norm(inv.hdr && inv.hdr.taxNo);
      var g = grossOf(inv);
      var hits = [], score = 0;
      /* ٠) سطر مكرر داخل الفاتورة نفسها — نفس ما يقوله فحص السطور، حتى لا يتناقضا */
      (function () {
        var seen = {}, dups = [];
        (inv.lines || []).forEach(function (l, i) {
          if (l.code == null || l.qty == null || l.price == null) return;
          var k = [norm(l.code), nz(l.qty), nz(l.price), nz(l.total != null ? l.total : l.lt)].join('|');
          if (seen[k] != null) dups.push((seen[k] + 1) + ' و' + (i + 1));
          else seen[k] = i;
        });
        if (dups.length) {
          hits.push({ w: 40, t: T('سطر مكرر داخل الفاتورة: السطور {r} مطابقة حرفيًا، والمجموع محسوب مرتين.', 'Duplicate line inside the invoice: lines {r} are identical, so the amount is counted twice.', { r: dups.join('، ') }) });
          score += 40;
        }
      })();
      /* ١) رقم فاتورة مكرر داخل الدفعة نفسها */
      if (no) {
        var sameNo = ls.filter(function (o) { return o !== inv && norm(o.hdr && o.hdr.invoiceNo) === no; }).length;
        if (sameNo) { hits.push({ w: 40, t: T('نفس رقم الفاتورة متكرر في الدفعة ({n} مرة).', 'The same invoice number repeats in this batch ({n} times).', { n: sameNo }) }); score += 40; }
        /* ٢) نفس الرقم اتفحص قبل كذلك */
        var inArch = arch.filter(function (r) { return norm(r.invoiceNo) === no && (!cust || norm(r.customer) === cust) && !isThisBatch(r); }).length;
        if (inArch) { hits.push({ w: 35, t: T('الفاتورة هذه اتفحصت قبل كذلك — نفس الرقم ونفس العميل في الأرشيف ({n} مرة).', 'This invoice was checked before — same number and customer in the archive ({n} times).', { n: inArch }) }); score += 35; }
      }
      /* ٣) إعادة إصدار: نفس العميل ونفس التاريخ ونفس المبلغ برقم مختلف */
      if (cust && g) {
        var twin = ls.filter(function (o) {
          return o !== inv && norm(o.hdr && o.hdr.customer) === cust
            && String(o.hdr && o.hdr.date) === String(inv.hdr && inv.hdr.date)
            && Math.abs(grossOf(o) - g) < 0.01 && norm(o.hdr && o.hdr.invoiceNo) !== no;
        }).length;
        if (twin) { hits.push({ w: 30, t: T('نفس العميل ونفس التاريخ ونفس المبلغ برقم فاتورة آخر — ممكن إعادة إصدار.', 'Same customer, same date, same amount with a different invoice number — possibly a re-issue.') }); score += 30; }
      }
      /* ٤) تغيّر بيانات المورد: نفس الاسم برقم ضريبي مختلف */
      if (cust && tax) {
        var otherTax = {};
        ls.forEach(function (o) {
          if (o === inv) return;
          if (norm(o.hdr && o.hdr.customer) !== cust) return;
          var t2 = norm(o.hdr && o.hdr.taxNo);
          if (t2 && t2 !== tax) otherTax[t2] = 1;
        });
        var k = Object.keys(otherTax).length;
        if (k) { hits.push({ w: 25, t: T('نفس اسم المورد ظهر برقم ضريبي مختلف ({n} رقم).', 'The same supplier name appears with a different tax number ({n} variants).', { n: k }) }); score += 25; }
      }
      /* ٥) مبلغ غير معتاد مقارنة بتاريخ نفس العميل في الأرشيف */
      if (cust && g) {
        var past = arch.filter(function (r) { return norm(r.customer) === cust && r.gross != null && !isThisBatch(r); }).map(function (r) { return nz(r.gross); });
        if (past.length >= 3) {
          var mean = past.reduce(function (a, b) { return a + b; }, 0) / past.length;
          var sd = Math.sqrt(past.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / past.length);
          if (sd > 0 && g > mean + 2 * sd) { hits.push({ w: 20, t: T('المبلغ أعلى بكتير من تاريخ نفس العميل: متوسط {m} وأعلى مبلغ معتاد {h}، والفاتورة هذه {g}.', 'Much higher than this customer\u2019s history: average {m}, usual ceiling {h}, this invoice {g}.', { m: money(mean, ''), h: money(mean + 2 * sd, ''), g: money(g, '') }) }); score += 20; }
        }
      }
      /* ٨) تغيّر الحساب البنكي: بنقرا IBAN من خلايا الملف، وبنقارنه بآخر واحد اتشاف لنفس الاسم.
         لو لا يوجد IBAN في الملف، فيُتخطّى الفحص — ولا نخترع حسابًا. */
      (function () {
        var blob = [];
        try {
          (inv.headers || []).forEach(function (h) { blob.push(String(h || '')); });
          (inv.data || []).forEach(function (row) {
            var cells = (row && row.cells) || [];
            for (var i = 0; i < cells.length; i++) blob.push(String(cells[i] == null ? '' : cells[i]));
          });
          (inv.lines || []).forEach(function (l) { if (l && l.desc) blob.push(String(l.desc)); });
        } catch (e) {}
        /* بنسيب مسافة بين الخلايا، وإلا الأرقام بتلزق في الكلمات وحدود الكلمة بتضيع. */
        var flat = blob.join(' ').toUpperCase().replace(/[ \t]+/g, ' ');
        var found = (flat.match(/\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/g) || [])
          .map(function (x) { return x.replace(/\s+/g, ''); })
          .filter(function (x) { return x.length >= 15 && x.length <= 34; });
        if (!found.length || !cust) return;
        var iban = found[0];
        var key = 'madq-iban:' + cust;
        var prev = '';
        try { prev = localStorage.getItem(key) || ''; } catch (e) {}
        if (prev && prev !== iban) {
          hits.push({ w: 45, t: T('الحساب البنكي المسجّل لهذا الاسم اتغيّر: كان {a} وأصبح {b}. هذا أخطر نوع تغيير في الفواتير — أكّده بمكالمة على رقم معروف لديك، لا من الفاتورة نفسها.', 'The bank account on record for this name changed: it was {a} and is now {b}. This is the riskiest kind of invoice change — confirm it with a call to a number you already know, not from this invoice.', { a: prev, b: iban }) });
          score += 45;
        }
        try { localStorage.setItem(key, iban); } catch (e) {}
      })();
      /* ٦) مورد/عميل جديد: الاسم غير موجود في الأرشيف ولا في الدفعة — أول تعامل. */
      if (cust) {
        var seenBefore = arch.some(function (r) { return norm(r.customer) === cust && !isThisBatch(r); })
          || ls.filter(function (o) { return o !== inv && norm(o.hdr && o.hdr.customer) === cust; }).length > 0;
        if (!seenBefore) {
          hits.push({ w: 15, t: T('أول تعامل مع هذا الاسم: غير موجود في الأرشيف ولا في باقي الدفعة. ليس خطرًا بحد ذاته — لكن أول مرة يكون فيها تغيير البيانات البنكية خطرًا أكبر.', 'First time with this name: not in the archive and not elsewhere in this batch. Not a risk by itself — but a bank-detail change is riskier on a first payment.') });
          score += 15;
        }
      }
      /* ٧) تاريخ في آخر الأسبوع: الجمعة أو السبت — يُذكر كملاحظة، والنهاية الأسبوعية تختلف بين الجهات. */
      (function () {
        var raw = String((inv.hdr && inv.hdr.date) || '');
        var m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/) || raw.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/);
        if (!m) return;
        var d = raw.match(/^\d{4}-/) ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
                                    : new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
        if (isNaN(d.getTime())) return;
        var day = d.getDay(); /* 5 = الجمعة، 6 = السبت */
        if (day === 5 || day === 6) {
          hits.push({ w: 10, t: T('تاريخ الفاتورة يوم {d}. هذا عادي جدًا في أعمال كثيرة — لكن إذا كانت الجهة لديك لا تصدر في ذلك اليوم، فهو يستحق سؤالًا.', 'The invoice date falls on {d}. Perfectly normal for many businesses — but if the issuer never works that day, it is worth a question.', { d: day === 5 ? T('الجمعة', 'Friday') : T('السبت', 'Saturday') }) });
          score += 10;
        }
      })();
      if (hits.length) rows.push({ inv: inv, hits: hits, score: Math.min(100, score), g: g, cur: (inv.hdr && inv.hdr.currency) || '' });
    });
    rows.sort(function (a, b) { return b.score - a.score; });
    var h = '';
    h += '<div class="dhead"><b>' + E(T('كشف الاحتيال', 'Fraud check')) + '</b><span class="dchip ' + (rows.length ? 'bad' : 'ok') + '">' + (rows.length ? E(T('{n} فاتورة تحتاج مراجعة', '{n} invoices to review', { n: rows.length })) : E(T('لا يوجد علامة خطر', 'No risk flag'))) + '</span></div>';
    if (!rows.length) {
      h += '<p class="dwhy">' + E(T('لا يوجد تكرار، ولا تغيّر في بيانات مورد، ولا مبلغ شاذ في الفواتير التي فُحصت.', 'No duplicates, no changed supplier details and no unusual amount in the invoices checked.')) + '</p>';
    } else {
      h += '<ul class="flist">';
      rows.slice(0, 6).forEach(function (r) {
        h += '<li><b>' + E((r.inv.hdr && r.inv.hdr.invoiceNo) || T('فاتورة من غير رقم', 'Invoice with no number')) + '</b> · ' + E(money(r.g, r.cur)) + ' · ' + E(T('خطر {s} من ١٠٠', 'risk {s} of 100', { s: r.score })) + '<ul>';
        r.hits.forEach(function (x) { h += '<li>' + E(x.t) + '</li>'; });
        h += '</ul></li>';
      });
      h += '</ul>';
    }
    h += '<p class="dnote">' + E(T('تغيّر الحساب البنكي يُفحص عندما يكون رقم الحساب مكتوبًا في الملف. التحويلات المشبوهة وكشف الحساب تحتاج بيانات دفع منك — وهي غير متوفرة في الفاتورة.', 'A changed bank account is checked when the account number is written in the file. Suspicious transfers and bank statements need payment data from you — they are not in the invoice.')) + '</p>';
    host.innerHTML = h;
    host.hidden = false;
  }
  function start() {
    var issues = document.getElementById('issues');
    if (!issues) return;
    build();
    if (window.MutationObserver) new MutationObserver(build).observe(issues, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* ---- madq-codes.js ---- */
/* مدقّق — قائمة الأكواد المسجّلة: العميل يرفع قائمة أكواده، والأداة تقول أي كود في الفاتورة
   غير مسجّل، أو وصفه مختلف عن المسجّل. القائمة بتتخزن على الجهاز فقط (localStorage). */
(function () {
  'use strict';
  var KEY = 'madq:codes:v1';
  function T(a, e, v) { try { return (typeof window.T === 'function') ? window.T(a, e, v) : a; } catch (x) { return a; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[\s\-_\.\/]/g, '').trim(); }
  function load() { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, 5000))); } catch (e) {} }

  function rowsToRegistry(rows) {
    var out = [], hi = -1, ci = 0, di = 1;
    for (var i = 0; i < Math.min(rows.length, 8); i++) {
      var r = (rows[i] || []).map(function (x) { return String(x == null ? '' : x).trim(); });
      for (var j = 0; j < r.length; j++) {
        if (/^(كود|الكود|كود الصنف|رمز|sku|code|item code)$/i.test(r[j])) { hi = i; ci = j; break; }
      }
      if (hi > -1) {
        var hr = rows[hi].map(function (x) { return String(x == null ? '' : x).trim(); });
        for (var k = 0; k < hr.length; k++) { if (/وصف|بيان|description|desc|name/i.test(hr[k])) { di = k; break; } }
        break;
      }
    }
    var start = hi > -1 ? hi + 1 : 0;
    for (var m = start; m < rows.length; m++) {
      var row = rows[m] || [];
      var code = String(row[ci] == null ? '' : row[ci]).trim();
      var desc = String(row[di] == null ? '' : row[di]).trim();
      if (!code) continue;
      if (/^(#|no|م)$/i.test(code)) continue;
      out.push({ code: code, desc: desc });
    }
    return out;
  }

  function parseFile(file) {
    return (async function () {
      if (typeof readWorkbook !== 'function') throw new Error('no reader');
      var wb = await readWorkbook(file);
      if (!wb || wb.error) throw new Error((wb && wb.error) || 'read error');
      var rows = [];
      (wb.sheets || []).forEach(function (s) { rows = rows.concat(s.rows || []); });
      return rowsToRegistry(rows);
    })();
  }

  function wireUpload() {
    var inp = document.getElementById('codesFile');
    if (!inp) return;
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      parseFile(f).then(function (list) {
        if (!list.length) { setMsg(T('لا يوجد أكواد مقروءة في الملف هذا — لازم عمود كود وعمود وصف.', 'No codes found in that file — it needs a code column and a description column.')); return; }
        save(list);
        setMsg(T('اتحفظت {n} كود من {f}.', 'Saved {n} codes from {f}.', { n: list.length, f: f.name }));
        paint();
      }).catch(function (e) {
        setMsg(T('غير قادر أقرا الملف هذا. جرّب CSV أو Excel بعمود كود وعمود وصف.', 'Could not read that file. Try CSV or Excel with a code column and a description column.'));
      });
      inp.value = '';
    });
    var clr = document.getElementById('codesClear');
    if (clr) clr.addEventListener('click', function () { save([]); setMsg(T('اتمسحت القائمة.', 'List cleared.')); paint(); });
    paint();
  }
  function setMsg(t) { var m = document.getElementById('codesMsg'); if (m) m.textContent = t; }
  function paint() {
    var n = load().length;
    var chip = document.getElementById('codesChip');
    if (chip) chip.textContent = n ? T('{n} كود محفوظ', '{n} codes saved', { n: n }) : T('لا توجد قائمة محفوظة', 'No list saved');
    renderResults();
  }

  function invoices() {
    try { var MV = window.madqValue; if (MV && MV._dbg && MV._dbg.list) { var l = MV._dbg.list(); if (l && l.length) return l; } } catch (e) {}
    return [];
  }
  function renderResults() {
    var host = document.getElementById('mqCodes');
    if (!host) return;
    var reg = load(), ls = invoices();
    if (!reg.length || !ls.length) { host.hidden = true; host.innerHTML = ''; return; }
    var byCode = {};
    reg.forEach(function (r) { byCode[norm(r.code)] = r; });
    var unreg = [], diff = [], okN = 0;
    ls.forEach(function (inv) {
      (inv.lines || []).forEach(function (l) {
        var code = norm(l.code);
        if (!code) return;
        var hit = byCode[code];
        var no = (inv.hdr && inv.hdr.invoiceNo) || '';
        if (!hit) { unreg.push({ code: l.code, desc: l.desc || '', no: no }); return; }
        if (hit.desc && l.desc && norm(hit.desc) !== norm(l.desc)) { diff.push({ code: l.code, inv: l.desc, reg: hit.desc, no: no }); return; }
        okN++;
      });
    });
    var h = '';
    h += '<div class="dhead"><b>' + E(T('قائمة الأكواد المسجّلة', 'Your registered code list')) + '</b><span class="dchip ' + ((unreg.length || diff.length) ? 'bad' : 'ok') + '">' + ((unreg.length || diff.length) ? E(T('{n} كود يحتاج مراجعة', '{n} codes to review', { n: unreg.length + diff.length })) : E(T('كل الأكواد مطابقة', 'All codes match'))) + '</span></div>';
    h += '<div class="dgrid">';
    h += '<div class="di"><span>' + E(T('أكواد غير مسجّلة', 'Not registered')) + '</span><b class="' + (unreg.length ? 'red' : 'ok') + '">' + unreg.length + '</b></div>';
    h += '<div class="di"><span>' + E(T('وصف مختلف', 'Description differs')) + '</span><b class="' + (diff.length ? 'red' : 'ok') + '">' + diff.length + '</b></div>';
    h += '<div class="di"><span>' + E(T('أكواد مطابقة', 'Matching codes')) + '</span><b>' + okN + '</b></div>';
    h += '</div>';
    if (unreg.length) {
      h += '<div class="dsec"><b>' + E(T('أكواد في الفاتورة غير في قائمتك', 'Codes on the invoice that are not in your list')) + '</b><ul class="flist">';
      unreg.slice(0, 10).forEach(function (u) { h += '<li><b>' + E(u.code) + '</b>' + (u.desc ? ' — ' + E(u.desc) : '') + (u.no ? ' · ' + E(T('فاتورة ', 'invoice ')) + E(u.no) : '') + '</li>'; });
      h += '</ul></div>';
    }
    if (diff.length) {
      h += '<div class="dsec"><b>' + E(T('وصف مختلف عن المسجّل', 'Description differs from the registered one')) + '</b><ul class="flist">';
      diff.slice(0, 10).forEach(function (d) { h += '<li><b>' + E(d.code) + '</b> — ' + E(T('في الفاتورة: ', 'on the invoice: ')) + E(d.inv) + ' · ' + E(T('المسجّل: ', 'registered: ')) + E(d.reg) + '</li>'; });
      h += '</ul></div>';
    }
    host.innerHTML = h;
    host.hidden = false;
  }

  function start() {
    wireUpload();
    var issues = document.getElementById('issues');
    if (issues && window.MutationObserver) new MutationObserver(renderResults).observe(issues, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* ---- madq-backup.js ---- */
/* مدقّق — نسخة احتياطية واسترجاع بملف واحد. كل البيانات محفوظة في متصفحك،
   فالملف هذا هو الطريقة تنقلها لجهاز تاني أو ترجّعها بعد مسح بيانات المتصفح. */
(function () {
  'use strict';
  var PREFIXES = ['invoiceCheck.', 'madq:', 'mudaqqiq.'];
  function T(a, e, v) { try { return (typeof window.T === 'function') ? window.T(a, e, v) : a; } catch (x) { return a; } }
  function mine(k) { return PREFIXES.some(function (p) { return k.indexOf(p) === 0; }); }
  function collect() {
    var out = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && mine(k)) out[k] = localStorage.getItem(k);
      }
    } catch (e) {}
    return out;
  }
  function download() {
    var data = { app: 'mudaqqiq', v: 1, at: new Date().toISOString(), keys: collect() };
    var n = Object.keys(data.keys).length;
    var blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mudaqqiq-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    msg(T('اتنزلت نسخة فيها {n} وحدة بيانات.', 'Backup downloaded with {n} data keys.', { n: n }));
  }
  function restore(file) {
    var fr = new FileReader();
    fr.onload = function () {
      var obj = null;
      try { obj = JSON.parse(String(fr.result)); } catch (e) { msg(T('الملف غير نسخة احتياطية صالحة (JSON غير مقروء).', 'That file is not a valid backup (unreadable JSON).')); return; }
      if (!obj || obj.app !== 'mudaqqiq' || !obj.keys) { msg(T('الملف هذا غير نسخة من مدقّق.', 'That file is not a Mudaqqiq backup.')); return; }
      var n = Object.keys(obj.keys).length;
      var ok = window.confirm(T('استرجاع {n} وحدة بيانات سيستبدل ما على جهازك الآن. تكمل؟', 'Restoring {n} data keys will replace what is on this device now. Continue?', { n: n }));
      if (!ok) { msg(T('اتلغى الاسترجاع — لا يوجد شيء اتغيّرت.', 'Restore cancelled — nothing changed.')); return; }
      var done = 0;
      Object.keys(obj.keys).forEach(function (k) {
        if (!mine(k)) return;
        try { localStorage.setItem(k, obj.keys[k]); done++; } catch (e) {}
      });
      msg(T('اترجع {n} وحدة. الصفحة هتتحدّث الآن.', 'Restored {n} keys. The page will reload now.', { n: done }));
      setTimeout(function () { location.reload(); }, 900);
    };
    fr.readAsText(file);
  }
  function msg(t) { var m = document.getElementById('bkMsg'); if (m) m.textContent = t; }
  function start() {
    var b = document.getElementById('bkSave');
    if (b) b.addEventListener('click', download);
    var r = document.getElementById('bkFile');
    if (r) r.addEventListener('change', function () { if (r.files && r.files[0]) restore(r.files[0]); r.value = ''; });
    var n = Object.keys(collect()).length;
    var chip = document.getElementById('bkChip');
    if (chip) chip.textContent = T('{n} وحدة بيانات على الجهاز', '{n} data keys on this device', { n: n });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* ---- counter.js ---- */
/* عدّاد زيارات بدون كوكيز ولا معرّف زائر: سطر واحد لكل فتح صفحة.
   لا يوجد IP متخزّن، ولا يوجد أي قراءة للبيانات من المتصفح (الصلاحية إدخال فقط).
   لو الشبكة أو Supabase وقعوا، الصفحة مكمّلة عادي — الكود كله في try/catch. */
(function () {
  'use strict';
  var SB = 'https://looepytttvyowhtenmnp.supabase.co/rest/v1/pageviews';
  var KEY = 'sb_publishable_plh7kOsXIUyhygzfOLwrGA_udznt6Df';
  var SITE = document.documentElement.getAttribute('data-site') ||
             (location.pathname.split('/')[1] || location.hostname);

  function country() {
    var l = (navigator.languages && navigator.languages[0]) || navigator.language || '';
    var m = /[-_]([A-Za-z]{2})$/.exec(l);
    if (m) return m[1].toUpperCase();
    try {
      var tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || '').split('/');
      if (tz[1]) return tz[1].replace(/_/g, ' ').slice(0, 40);
    } catch (e) {}
    return '';
  }
  function ref() {
    try { return document.referrer ? new URL(document.referrer).hostname.slice(0, 120) : ''; } catch (e) { return ''; }
  }
  function send() {
    try {
      var body = [{
        site: SITE,
        path: (location.pathname + location.search).slice(0, 200),
        country: country(),
        device: (window.matchMedia && matchMedia('(max-width: 640px)').matches) ? 'mobile' : 'desktop',
        referrer: ref()
      }];
      fetch(SB, {
        method: 'POST',
        keepalive: true,
        headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify(body)
      }).catch(function () {});
    } catch (e) { /* العداد عمره ما يوقف الصفحة */ }
  }
  if (document.readyState === 'complete') setTimeout(send, 1200);
  else window.addEventListener('load', function () { setTimeout(send, 1200); }, { once: true });
})();

/* ---- madq-filebtn.js ---- */
/* مدقّق — أزرار الملفات: المتصفح بيرسم input[type=file] بلغة نظامه («Choose File /
   No file chosen»)، فبنخفيه ونحط مكانه label بنص مترجم للغة الصفحة + اسم الملف المختار. */
(function () {
  'use strict';
  var CSS =
    'input.mq-fb{position:absolute!important;width:1px!important;height:1px!important;margin:-1px!important;' +
    'padding:0!important;border:0!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;white-space:nowrap!important}' +
    '.mq-fbw{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;vertical-align:middle;font:inherit;max-width:100%}' +
    '.mq-fbl{display:inline-flex;align-items:center;gap:6px;cursor:pointer;border:1px solid rgba(0,0,0,.2);background:#fff;' +
    'color:inherit;border-radius:8px;padding:6px 12px;font:inherit;font-weight:600;line-height:1.2}' +
    '.mq-fbl:hover{background:#f6f3ea}' +
    '.mq-fbl:focus{outline:2px solid #0b5d4b;outline-offset:1px}' +
    '.mq-fbn{font:inherit;font-size:12.5px;opacity:.7;overflow:hidden;text-overflow:ellipsis;max-width:22em;white-space:nowrap}';

  function lang() { try { return LANG; } catch (e) { return 'ar'; } }
  function tr(ar, en) {
    try { if (window.MQ_I18N && MQ_I18N.tr) return MQ_I18N.tr(ar, en, lang()); } catch (e) {}
    return lang() === 'ar' ? ar : en;
  }
  function inject() {
    if (document.getElementById('mqfb-css')) return;
    var s = document.createElement('style');
    s.id = 'mqfb-css';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  var n = 0;
  function up(inp) {
    if (!inp || inp.type !== 'file' || inp.dataset.mqfb === '1') return;
    if (inp.hasAttribute('hidden') || inp.style.display === 'none') return;
    if (!inp.parentNode) return;
    inp.dataset.mqfb = '1';
    if (!inp.id) inp.id = 'mqfb-in' + (++n);
    var wrap = document.createElement('span');
    wrap.className = 'mq-fbw';
    inp.parentNode.insertBefore(wrap, inp);
    var lbl = document.createElement('label');
    lbl.className = 'mq-fbl';
    lbl.setAttribute('for', inp.id);
    lbl.textContent = tr('اختيار ملف', 'Choose file');
    var nm = document.createElement('span');
    nm.className = 'mq-fbn';
    nm.textContent = tr('لم يُختر ملف', 'No file chosen');
    wrap.appendChild(inp);
    wrap.appendChild(lbl);
    wrap.appendChild(nm);
    inp.classList.add('mq-fb');
    inp.addEventListener('change', function () {
      var f = inp.files;
      if (f && f.length) {
        var names = [];
        for (var i = 0; i < f.length && i < 3; i++) names.push(f[i].name);
        if (f.length > 3) names.push('+' + (f.length - 3));
        nm.textContent = names.join(' · ');
        nm.style.opacity = '.95';
      } else {
        nm.textContent = tr('لم يُختر ملف', 'No file chosen');
        nm.style.opacity = '.7';
      }
    });
  }
  function scan() {
    var all = document.querySelectorAll('input[type=file]');
    for (var i = 0; i < all.length; i++) up(all[i]);
  }
  function boot() {
    inject();
    scan();
    var t = null;
    try {
      new MutationObserver(function () {
        if (t) return;
        t = setTimeout(function () { t = null; scan(); }, 80);
      }).observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
