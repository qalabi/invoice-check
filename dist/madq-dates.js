/* مدقق — حقول التاريخ: عرض يوم/شهر/سنة بدل صيغة المتصفح (mm/dd/yyyy).
   القيمة التي يقرأها باقي الكود تبقى ISO (yyyy-mm-dd) زي ما هي — بنغيّر العرض بس.
   كل حقل أصلي بيفضل موجود بنفس الـid، وبيتضاف جنبه حقل نصي واضح وزر تقويم. */
(function () {
  'use strict';

  var VIEW_ATTR = 'data-mqdate';
  var RE_ISO = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
  var RE_DMY = /^(\d{1,2})[\/\-.\s](\d{1,2})[\/\-.\s](\d{2,4})$/;

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function makeIso(y, m, d) {
    if (!(y > 1900 && y < 2200) || !(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return null;
    var dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return y + '-' + pad2(m) + '-' + pad2(d);
  }

  function isoToView(iso) {
    var m = RE_ISO.exec(String(iso || '').trim());
    return m ? pad2(+m[3]) + '/' + pad2(+m[2]) + '/' + m[1] : '';
  }

  /* بيرجع: نص ISO لو التاريخ صحيح، '' إذا كان فارغًا، وnull إذا كان غير مفهوم */
  function viewToIso(txt) {
    var s = String(txt == null ? '' : txt).trim();
    if (!s) return '';
    var m = RE_ISO.exec(s);
    if (m) return makeIso(+m[1], +m[2], +m[3]);
    m = RE_DMY.exec(s);
    if (m) {
      var y = +m[3];
      if (y < 100) y += (y > 69 ? 1900 : 2000);
      return makeIso(y, +m[2], +m[1]);
    }
    return null;
  }

  function protoSet(el, v) {
    var desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    if (desc && desc.set) desc.set.call(el, v); else el.setAttribute('value', v);
  }
  function protoGet(el) {
    var desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    return desc && desc.get ? desc.get.call(el) : el.getAttribute('value');
  }

  function wrap(el) {
    if (!el || el.getAttribute(VIEW_ATTR) === '1') return;
    el.setAttribute(VIEW_ATTR, '1');

    var box = document.createElement('span');
    box.className = 'mqdate';
    box.style.cssText = 'display:flex;align-items:center;gap:6px;';

    var view = document.createElement('input');
    view.type = 'text';
    view.dir = 'ltr';
    view.setAttribute('inputmode', 'numeric');
    view.autocomplete = 'off';
    view.placeholder = 'dd/mm/yyyy';
    view.className = el.className || '';
    view.style.flex = '1 1 auto';
    if (el.id) view.id = el.id + 'View';
    var lbl = el.id ? document.querySelector('label[for="' + el.id + '"]') : null;
    view.setAttribute('aria-label', (lbl ? lbl.textContent.trim() + ' — ' : '') + 'dd/mm/yyyy (يوم/شهر/سنة)');
    if (lbl) lbl.setAttribute('for', view.id || el.id);

    var cal = document.createElement('button');
    cal.type = 'button';
    cal.className = 'btn ghost';
    cal.style.cssText = 'padding:4px 8px;line-height:1;';
    cal.textContent = '📅';
    cal.setAttribute('aria-label', 'اختر من التقويم');

    el.parentNode.insertBefore(box, el);
    box.appendChild(view);
    box.appendChild(cal);
    box.appendChild(el);
    el.style.display = 'none';

    function paint(iso) { view.value = isoToView(iso); view.classList.remove('bad'); }

    view.addEventListener('input', function () {
      var iso = viewToIso(view.value);
      if (iso === null) { view.classList.add('bad'); view.style.borderColor = '#c0392b'; return; }
      view.classList.remove('bad'); view.style.borderColor = '';
      if (protoGet(el) !== iso) {
        protoSet(el, iso);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    view.addEventListener('blur', function () {
      var iso = viewToIso(view.value);
      if (iso === null) return;
      view.value = isoToView(iso);
    });

    cal.addEventListener('click', function () {
      if (typeof el.showPicker === 'function') { try { el.showPicker(); return; } catch (e) {} }
      el.style.display = ''; el.focus();
    });
    el.addEventListener('change', function () { paint(protoGet(el)); });

    /* أي كود بيحط قيمة برمجيًا (مثل today()) لازم العرض يتحدّث معاه */
    try {
      Object.defineProperty(el, 'value', {
        configurable: true,
        get: function () { return protoGet(el); },
        set: function (v) { protoSet(el, v); paint(v); }
      });
    } catch (e) {}

    paint(protoGet(el));
  }

  function init() {
    var list = document.querySelectorAll('input[type="date"]');
    for (var i = 0; i < list.length; i++) wrap(list[i]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.MQ_DATES = { viewToIso: viewToIso, isoToView: isoToView, init: init };
})();
