/* ==========================================================================
   مدقق — تحليل بيانات الأرشيف
   كل رقم في الشاشة دي محسوب من سجلات الفحص نفسها (madq_audits).
   مفيش رقم مقدّر، ومفيش رقم بيتكتب بالإيد: لو مفيش سجلات، بتظهر حالة فاضية.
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
        + '<div class="mi-cy num">' + fmt(r.v.n) + ' ' + esc(T('فحص', 'checks')) + '</div>'
        + '</div>';
    }).join('');
    return '<div class="mi-cols">' + cols + '</div>'
      + '<div class="mi-legend"><span class="sw bad"></span>' + esc(T('خطأ في البيانات', 'Data error'))
      + '<span class="sw warn"></span>' + esc(T('محتاج مراجعة', 'Needs review')) + '</div>';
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
        ? (fmt(r.v.bad) + ' ' + T('خطأ', 'error') + ' · ' + fmt(r.v.warn) + ' ' + T('مراجعة', 'review'))
        : (fmt(r.v.n) + ' ' + T('فحص', 'checks') + ' · ' + fmt(r.v.notes) + ' ' + T('ملاحظة', 'notes'));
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
      + '<div class="mi-sub">' + esc(T('أرقام فحوصاتك اللي اتحفظت، مجمّعة بالشهر ونوع الملاحظة والاسم اللي في الفاتورة.',
        'Your saved checks, grouped by month, note type and the name on the invoice.')) + '</div>'
      + '</div><button class="btn" type="button" data-mi-go="archive">' + esc(T('الأرشيف', 'Archive')) + '</button></div>';

    var src = '<div class="mi-src">' + esc(meta.source) + '</div>';

    if (!st.n) {
      return head + src + emptyBox(
        T('لسه مفيش فحوصات في الأرشيف', 'No checks in the archive yet'),
        T('أول ما تفحص فاتورة، هتلاقي هنا الأرقام: كام فحص، وكام ملاحظة، وأنهي نوع بيتكرر، وأنهي اسم بيجيب ملاحظات أكتر.',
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
      + kpi(T('إجمالي الملاحظات', 'Total notes'), fmt(st.notes), st.split ? (fmt(st.bad) + ' ' + T('خطأ', 'error') + ' · ' + fmt(st.warn) + ' ' + T('مراجعة', 'review')) : '')
      + kpi(T('ملاحظات لكل فحص', 'Notes per check'), st.n ? String(Math.round(st.notes / st.n * 10) / 10) : '0', T('متوسط', 'average'))
      + kpi(T('سطور مفحوصة', 'Rows checked'), fmt(st.lines), T('في كل الفحوصات', 'across all checks'))
      + '</div>';

    var monthCard = '<div class="mi-card"><div class="mi-h">' + esc(T('الملاحظات بالشهر', 'Notes by month'))
      + '<span class="mi-hs">' + esc(shown.length < months.length
        ? T('آخر 12 شهر من ' + months.length, 'last 12 of ' + months.length + ' months')
        : T(months.length + ' شهر', months.length + ' months')) + '</span></div>'
      + monthChart(shown)
      + '<div class="mi-cap">' + esc(T('العمود = عدد الملاحظات في الشهر، والرقم تحته = الملاحظات، وتحته عدد الفحوصات.',
        'A bar is the notes in that month; the numbers under it are the notes, then the checks.')) + '</div>'
      + monthTable(shown) + '</div>';

    var typeCard = '<div class="mi-card"><div class="mi-h">' + esc(T('أكتر أنواع الملاحظات', 'Most frequent note types'))
      + '<span class="mi-hs">' + esc(T('أعلى 8', 'top 8')) + '</span></div>'
      + (types.length ? barRows(types, 'type')
        : '<div class="mi-none">' + esc(T('الفحوصات المحفوظة قبل النهارده اتسجلت بأعداد بس، من غير تفصيل النوع. أول فحص جديد هيفتح التفصيل ده.',
          'Checks saved before today recorded counts only, without the type. The next new check fills this in.')) + '</div>')
      + '<div class="mi-cap">' + esc(T('النوع زي ما اتكتب وقت الفحص، وبعدد المرات اللي ظهر فيها.',
        'The type as it was written at check time, with how many times it came up.')) + '</div></div>';

    var supCard = '<div class="mi-card"><div class="mi-h">' + esc(T('الاسم اللي في الفاتورة', 'The name on the invoice'))
      + '<span class="mi-hs">' + esc(T('أعلى 8 بالملاحظات', 'top 8 by notes')) + '</span></div>'
      + (sups.length ? barRows(sups, 'sup') : '')
      + supplierTable(sups)
      + '<div class="mi-cap">' + esc(T('ده اسم العميل/المورّد المكتوب في خانة الفاتورة نفسها، زي ما اتقرا من الملف.',
        'This is the customer/supplier name written in the invoice field itself, as read from the file.')) + '</div></div>';

    var caveats = [];
    if (st.split < st.n) caveats.push(T((st.n - st.split) + ' فحص محفوظ قبل ما نخزّن تقسيم الخطأ/المراجعة، فمش داخل في التقسيم.',
      (st.n - st.split) + ' checks were saved before we stored the error/review split, so they are outside that split.'));
    if (meta.partial) caveats.push(T('الأرقام دي على آخر ' + SB_LIMIT + ' فحص في الحساب.',
      'These numbers cover the latest ' + SB_LIMIT + ' checks on the account.'));
    var caveatHtml = caveats.length ? '<div class="mi-note">' + caveats.map(function (c) { return '<div>' + esc(c) + '</div>'; }).join('') + '</div>' : '';

    return head + src + kpis + monthCard + '<div class="mi-two">' + typeCard + supCard + '</div>' + caveatHtml
      + '<div class="mi-foot">' + esc(T('كل رقم هنا محسوب من سجلات الفحص نفسها. مفيش رقم مقدّر ولا رقم من برّه الأرشيف.',
        'Every number here is computed from the check records themselves. Nothing is estimated or taken from outside the archive.')) + '</div>';
  }

  function sourceLine(meta) {
    if (meta.fromServer) return T('المصدر: سجلات الأرشيف في حسابك (جدول madq_audits).', 'Source: the archive records on your account (table madq_audits).');
    if (meta.err) return T('مقدرناش نقرا من الحساب دلوقتي (' + meta.err + ')، فالأرقام من الأرشيف المحفوظ في المتصفح.',
      'We could not read from the account right now (' + meta.err + '), so the numbers come from the archive saved in this browser.');
    return T('المصدر: الأرشيف المحفوظ في المتصفح. سجّل دخولك والأرقام تيجي من حسابك على طول.',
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
