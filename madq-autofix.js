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
