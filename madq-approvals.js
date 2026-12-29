/* مدقّق — سجل الاعتماد (ضبط الأعمال): مين وافق على إيه وامتى، وفواتير فُحصت ولم تُعتمد.
   يقرأ سجل الاعتماد الذي يكتبه زر الاعتماد في شاشة الفاتورة (`madq.audit.v1`).
   كله في المتصفح: لا سيرفر. */
(function () {
  'use strict';
  var AUDIT_KEY = 'madq.audit.v1';

  function keyOf(inv) {
    return String((inv && inv.hdr && inv.hdr.invoiceNo) || '') + '|' + String((inv && inv.fileName) || '');
  }

  function summarise(records, invoices) {
    var rows = Array.isArray(records) ? records : [];
    var out = {
      total: rows.length,
      byDecision: {},
      approved: 0, rejected: 0, review: 0,
      last: rows.slice(-1)[0] || null,
      missing: [],
      missingCount: 0
    };
    rows.forEach(function (r) {
      var d = r.decision || 'reviewed';
      out.byDecision[d] = (out.byDecision[d] || 0) + 1;
      if (d === 'approved') out.approved++;
      else if (d === 'rejected') out.rejected++;
      else out.review++;
    });
    var seen = {};
    rows.forEach(function (r) { if (r.key) seen[r.key] = 1; });
    (invoices || []).forEach(function (inv) {
      var k = keyOf(inv);
      var checked = inv && (inv.checked || (inv.findings && inv.findings.length));
      if (!checked) return;
      if (seen[k]) return;
      out.missing.push({ invoiceNo: (inv.hdr && inv.hdr.invoiceNo) || '', file: inv.fileName || '', key: k });
    });
    out.missingCount = out.missing.length;
    return out;
  }

  /* ---------- الواجهة ---------- */
  function isEN() { return document.documentElement.lang === 'en'; }
  function t(a, e) { return isEN() ? e : a; }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function g(id) { return document.getElementById(id); }
  function n2(v) { return (Math.round((+v || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function loadAudit() { try { var a = JSON.parse(localStorage.getItem(AUDIT_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function currentInvoices() {
    try {
      var st = (typeof window.S !== 'undefined' && window.S) ? window.S : (typeof S !== 'undefined' ? S : null);
      return (st && st.invoices) || [];
    } catch (e) { return []; }
  }

  var DEC = {
    approved: ['معتمدة', 'Approved', 'ok'],
    rejected: ['مرفوضة', 'Rejected', 'warn'],
    reviewed: ['مراجَعة', 'Reviewed', 'info']
  };

  function render() {
    var out = g('aprOut'), sum = g('aprSum');
    if (!out) return;
    var rows = loadAudit();
    var s = summarise(rows, currentInvoices());
    if (sum) {
      sum.textContent = s.total
        ? t('سجلات: ' + s.total + ' · معتمدة: ' + s.approved + ' · مرفوضة: ' + s.rejected + ' · مراجَعة: ' + s.review + ' · فواتير مفحوصة بلا اعتماد: ' + s.missingCount,
            'Records: ' + s.total + ' · approved: ' + s.approved + ' · rejected: ' + s.rejected + ' · reviewed: ' + s.review + ' · checked but not approved: ' + s.missingCount)
        : t('لا توجد سجلات اعتماد بعد. افتح فاتورة وافحصها، ثم اضغط «سجّل المراجعة والاعتماد».',
            'No approval records yet. Open an invoice, check it, then use "Record review and approval".');
    }
    var head = '<tr>' + [t('التاريخ', 'Date'), t('الفاتورة', 'Invoice'), t('الملف', 'File'), t('المراجع', 'Reviewer'), t('القرار', 'Decision'), t('المبلغ على المحك', 'At risk'), t('ملاحظة', 'Note')]
      .map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>';
    var body = rows.slice().reverse().slice(0, 100).map(function (r) {
      var d = DEC[r.decision] || DEC.reviewed;
      return '<tr><td dir="ltr">' + esc(r.ts || '') + '</td><td>' + esc(r.invoiceNo || '—') + '</td>' +
        '<td>' + esc(r.file || '—') + '</td><td>' + esc(r.reviewer || '—') + '</td>' +
        '<td><span class="chip ' + d[2] + '">' + esc(isEN() ? d[1] : d[0]) + '</span></td>' +
        '<td dir="ltr">' + (r.atRisk == null ? '—' : n2(r.atRisk) + (r.cur ? ' ' + esc(r.cur) : '')) + '</td>' +
        '<td>' + esc(r.note || '—') + '</td></tr>';
    }).join('');
    var html = '';
    if (rows.length) html += '<div style="overflow:auto;margin-top:10px"><table class="tbl"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
    if (s.missingCount) {
      html += '<div class="muted" style="font-size:12px;margin-top:10px"><b>' + esc(t('فواتير مفحوصة ولم تُعتمد:', 'Checked but not approved:')) + '</b> ' +
        s.missing.slice(0, 10).map(function (m) { return esc((m.invoiceNo || '—') + (m.file ? ' (' + m.file + ')' : '')); }).join(' · ') + '</div>';
    }
    out.innerHTML = html;
  }

  function csv() {
    var rows = loadAudit();
    var head = isEN() ? ['date', 'invoice', 'file', 'reviewer', 'decision', 'at_risk', 'currency', 'note']
      : ['التاريخ', 'الفاتورة', 'الملف', 'المراجع', 'القرار', 'المبلغ على المحك', 'العملة', 'ملاحظة'];
    var lines = [head].concat(rows.map(function (r) {
      var d = DEC[r.decision] || DEC.reviewed;
      return [r.ts || '', r.invoiceNo || '', r.file || '', r.reviewer || '', isEN() ? d[1] : d[0], r.atRisk == null ? '' : r.atRisk, r.cur || '', r.note || ''];
    }));
    var text = lines.map(function (r) { return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    var blob = new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'approvals-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }

  function mount() {
    if (typeof document === 'undefined') return;
    if (!g('aprOut')) return;
    var b = g('aprCsv'); if (b) b.addEventListener('click', function (e) { e.preventDefault(); csv(); });
    var r = g('aprRefresh'); if (r) r.addEventListener('click', function (e) { e.preventDefault(); render(); });
    render();
    var lb = g('mqLang'); if (lb) lb.addEventListener('change', function () { setTimeout(render, 60); });
  }

  window.MQ_APPROVALS = { summarise: summarise, render: render, keyOf: keyOf };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { try { mount(); } catch (e) {} });
    else { try { mount(); } catch (e) {} }
  }
})();
