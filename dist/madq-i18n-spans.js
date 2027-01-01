/* مدقّق — ترجمة النصوص المزدوجة في HTML.
   فيه نصوص في الصفحة مكتوبة كنصّين جانب بعض: <span class="t-ar">عربي</span><span class="t-en">English</span>،
   والـCSS يظهر واحد منهم حسب اللغة. النص الإنجليزي هذا كان بيفضل إنجليزي في كل اللغات.
   السكربت هذا بياخد النص العربي (المفتاح) ويجيب ترجمته من كتالوج اللغات، فيبقى النص المزدوج
   مترجم مثل أي نص تاني — ومن غير ما نلمس الـHTML نفسه. */
(function () {
  'use strict';

  function currentLang() {
    /* الأسبقية: لغة الصفحة نفسها (بتتغيّر من قائمة اللغات فورًا)، وبعدها التي في الرابط (?lang=)،
       وبعدها المحفوظة. لو قدّمنا الرابط، القائمة كانت بتغيّر النصوص العادية فقط والنصوص المزدوجة
       تفضل بلغة الرابط القديمة. */
    var l = document.documentElement.getAttribute('lang');
    if (!l) { var s = document.getElementById('mqLang'); if (s && s.value) l = s.value; }
    if (!l) { try { l = new URLSearchParams(location.search).get('lang'); } catch (e) {} }
    if (!l) { try { l = localStorage.getItem('mudaqqiq.lang'); } catch (e) {} }
    return String(l || 'ar').toLowerCase();
  }

  /* القاعدة ما تخفي النص العربي كانت مربوطة بـ[lang="ar"]/[lang="en"]، فلما اللغة تبقى fr
     كان النصّين بيظهروا مع بعض. هنا نضبطها لأي لغة. */
  function css() {
    if (document.getElementById('mq-spans-css')) return;
    var st = document.createElement('style');
    st.id = 'mq-spans-css';
    st.textContent =
      'html:not([lang="ar"]) .i18n-ar,html:not([lang="ar"]) .t-ar{display:none !important}' +
      'html[lang="ar"] .i18n-en,html[lang="ar"] .t-en{display:none !important}' +
      '.brand{flex:0 0 auto;flex-shrink:0;margin-inline-end:16px}.bname{white-space:nowrap}' +
      '.navright{min-width:0;flex:1 1 auto;flex-wrap:wrap;justify-content:flex-end;gap:6px 10px;overflow:visible}' +
      '.navright .btn{white-space:nowrap;flex:0 0 auto;font-size:12.5px;padding-inline:5px}' +
      '.navright .langsw{flex:0 0 auto}';
    document.head.appendChild(st);
  }

  /* فهرس عكسي: النص المترجم ← المفتاح العربي. الصفحة ساعات بتترجم النص العربي نفسه،
     فبنستخدم الفهرس هذا لكي نعرف المفتاح تاني بدل ما نفقد الترجمة. */
  var rev = null;
  function reverseIndex(cat) {
    if (rev) return rev;
    rev = {};
    for (var code in cat) {
      if (!Object.prototype.hasOwnProperty.call(cat, code)) continue;
      var d = cat[code] || {};
      for (var k in d) {
        if (!Object.prototype.hasOwnProperty.call(d, k)) continue;
        var v = d[k];
        if (typeof v === 'string' && v && !rev[v]) rev[v] = k;
      }
    }
    return rev;
  }

  function keyFor(ar, dict, cat) {
    /* المفتاح العربي محفوظ على العنصر من أول مرة، وبعده بنجرّب نص الشقيق مثل ما هو، وبعده الفهرس العكسي */
    var saved = ar.getAttribute('data-i18n-key');
    if (saved) return saved;
    var t = String(ar.textContent || '').trim();
    if (t && (dict[t] || !t)) { ar.setAttribute('data-i18n-key', t); return t; }
    var r = reverseIndex(cat)[t];
    if (r) { ar.setAttribute('data-i18n-key', r); return r; }
    return t;
  }


  /* عناصر معلّمة بـdata-i18n: النص العربي جوه العنصر نفسه (غير span مزدوج).
     بنحفظ النص الأصلي لكي العربي والإنجليزي يرجعوا مثل ما كانوا. */
  function applyPlain() {
    var cat = window.MQ_I18N_CATALOG || {};
    var lang = currentLang();
    var dict = cat[lang];
    /* الإنجليزي مالوش كتالوج في MQ_I18N_CATALOG (قاموسه EN في app.js + cat.madq.js)،
       فقبل كده كان أي عنصر [data-i18n] بيرجع عربي على /en/. دلوقتي بنقرا MQ_I18N_EN. */
    var enD = (!dict && lang === 'en' && window.MQ_I18N_EN) ? window.MQ_I18N_EN : null;
    var els = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var key = el.getAttribute('data-i18n') || '';
      var orig = el.getAttribute('data-i18n-orig');
      if (orig == null) { orig = el.textContent; el.setAttribute('data-i18n-orig', orig); }
      if (!dict) {
        var ve = enD ? enD[key] : null;
        if (typeof ve === 'string' && ve) { if (el.textContent !== ve) el.textContent = ve; }
        else if (el.textContent !== orig) el.textContent = orig;
        continue;
      }
      var v = dict[key];
      if (typeof v === 'string' && v) el.textContent = v;
      else if (el.textContent !== orig) el.textContent = orig;
    }
  }

  function apply() {
    var lang = currentLang();
    var cat = window.MQ_I18N_CATALOG || {};
    var dict = cat[lang];
    if (!dict) {
      /* عربي أو إنجليزي: نرجّع النص الإنجليزي الأصلي لو كان اتغيّر بلغة تانية قبل كذلك */
      var els = document.querySelectorAll('span.t-en, span.i18n-en');
      for (var j = 0; j < els.length; j++) {
        var orig = els[j].getAttribute('data-i18n-orig');
        if (orig != null && els[j].textContent !== orig) els[j].textContent = orig;
        els[j].removeAttribute('data-i18n-src');
      }
      applyPlain();
      return;
    }
    var spans = document.querySelectorAll('span.t-en, span.i18n-en');
    for (var i = 0; i < spans.length; i++) {
      var el = spans[i];
      var ar = el.previousElementSibling;
      if (!ar || !/(^|\s)(t-ar|i18n-ar)(\s|$)/.test(ar.className || '')) continue;
      var key = keyFor(ar, dict, cat);
      var v = dict[key];
      if (typeof v === 'string' && v && el.getAttribute('data-i18n-src') !== v) {
        if (!el.getAttribute('data-i18n-orig')) el.setAttribute('data-i18n-orig', el.textContent || '');
        el.textContent = v;
        el.setAttribute('data-i18n-src', v);
      }
    }
    applyPlain();
  }

  css();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
  window.addEventListener('load', apply);

  /* بعض أجزاء الهيدر (الروابط والصفحات الفرعية) بتتبني أو بتترسم من الجافاسكربت بعد التحميل،
     فالنص المزدوج التي جواها كان يُعيد إنجليزي. نعيد الترجمة كل مرة الصفحة تتغيّر. */
  if (window.MutationObserver) {
    var pend = 0;
    var mo = new MutationObserver(function () {
      if (pend) return;
      pend = setTimeout(function () { pend = 0; apply(); }, 120);
    });
    var start = function () {
      if (document.body) mo.observe(document.body, { childList: true, subtree: true });
    };
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
  }

  /* لما الزائر يغيّر اللغة من القائمة */
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t && (t.tagName === 'SELECT' || t.tagName === 'BUTTON') && (t.id || '').toLowerCase().indexOf('lang') > -1) {
      setTimeout(apply, 80);
      setTimeout(apply, 400);
    }
  }, true);
})();
