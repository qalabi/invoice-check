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
