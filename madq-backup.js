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
      var ok = window.confirm(T('استرجاع {n} وحدة بيانات هيستبدل التي على الجهاز الآن. تكمل؟', 'Restoring {n} data keys will replace what is on this device now. Continue?', { n: n }));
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
