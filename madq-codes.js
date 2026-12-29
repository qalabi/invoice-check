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
    h += '<div class="dhead"><b>' + E(T('قائمة الأكواد المسجّلة', 'Your registered code list')) + '</b><span class="dchip ' + ((unreg.length || diff.length) ? 'bad' : 'ok') + '">' + ((unreg.length || diff.length) ? E(T('{n} كود محتاج مراجعة', '{n} codes to review', { n: unreg.length + diff.length })) : E(T('كل الأكواد مطابقة', 'All codes match'))) + '</span></div>';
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
