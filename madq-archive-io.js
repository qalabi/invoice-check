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
