/* ============================================================
   مدقّق — طبقة اللغات المشتركة
   تعمل على كل المواقع: بتكتشف لغة الزائر، بتحفظ اختياره،
   وبتعرض مبدّل لغة ظاهر. النص العربي هو المفتاح، والإنجليزي
   هو الاحتياطي لأي لغة ما زال مترجمة.
   ============================================================ */
(function () {
  'use strict';

  var LANGS = [
    { c: 'ar', n: 'العربية', d: 'rtl' },
    { c: 'en', n: 'English' },
    { c: 'fr', n: 'Français' },
    { c: 'es', n: 'Español' },
    { c: 'de', n: 'Deutsch' },
    { c: 'pt', n: 'Português' },
    { c: 'ru', n: 'Русский' },
    { c: 'zh', n: '中文' },
    { c: 'hi', n: 'हिन्दी' },
    { c: 'id', n: 'Bahasa Indonesia' },
    { c: 'tr', n: 'Türkçe' },
    { c: 'ur', n: 'اردو', d: 'rtl' }
  ];
  var CODES = LANGS.map(function (l) { return l.c; });
  var STORE = 'mudaqqiq.lang';

  function norm(c) {
    var b = String(c == null ? '' : c).toLowerCase().replace('_', '-').split('-')[0];
    return CODES.indexOf(b) >= 0 ? b : null;
  }
  /* مسار نفس الصفحة بلغة تانية: الجذر عربي، و/invoice-check/<lang>/ لغيرها */
  function langHref(l) {
    var base = '/invoice-check/';
    var path = location.pathname.replace(/^\/invoice-check\//, '');
    var m = /^(fr|es|de|pt|ru|zh|hi|id|tr|ur)\//.exec(path);
    if (m) path = path.slice(m[0].length);
    if (path === '' || path === 'index.html') path = '';
    if (l === 'ar') return base + path + location.search.replace(/[?&]lang=[a-z]{2}/, '');
    return base + l + '/' + path + location.search.replace(/[?&]lang=[a-z]{2}/, '');
  }
  function dirOf(c) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].c === c) return LANGS[i].d || 'ltr';
    return 'ltr';
  }
  function nameOf(c) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].c === c) return LANGS[i].n;
    return 'English';
  }
  function fromUrl() {
    try { return norm(new URLSearchParams(location.search).get('lang')); } catch (e) { return null; }
  }
  function detect() {
    /* صفحات المسارات /fr/ /de/ …: اللغة مثبتة في الصفحة نفسها */
    var fx = norm(window.MADQ_FIXED_LANG);
    if (fx) return fx;
    var u = fromUrl();
    if (u) return u;
    try { var s = norm(localStorage.getItem(STORE)); if (s) return s; } catch (e) {}
    var nav = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < nav.length; i++) { var n = norm(nav[i]); if (n) return n; }
    return 'ar';
  }
  function catalog(c) {
    var all = window.MQ_I18N_CATALOG || {};
    return all[c] || {};
  }
  /* نص ديناميكي: العربي هو المفتاح */
  function tr(ar, en, lang, one) {
    var L = lang || current;
    if (L === 'ar') return ar == null ? en : ar;
    if (L === 'en') return en == null ? ar : en;
    var c = catalog(L);
    /* صيغة المفرد: مفتاح منفصل اسمه «المفتاح·one» بدل ما الرقم ١ ياخد صيغة الجمع */
    if (one && ar != null && Object.prototype.hasOwnProperty.call(c, ar + '·one')) return c[ar + '·one'];
    if (ar != null && Object.prototype.hasOwnProperty.call(c, ar)) return c[ar];
    return en == null ? ar : en;
  }
  /* نص ثابت في الصفحة: لو اللغة غير عربي والإنجليزي موجود، بنستعمل الإنجليزي كاحتياطي */
  function staticText(ar, key, lang, enDict) {
    var L = lang || current;
    if (L === 'ar') return ar;
    var _en = (enDict && enDict[key] != null) ? enDict[key]
      : ((window.MQ_I18N_EN && window.MQ_I18N_EN[key] != null) ? window.MQ_I18N_EN[key] : null);
    var base = (_en != null) ? ar.replace(key, _en) : ar;
    if (L === 'en') return base;
    var c = catalog(L);
    if (Object.prototype.hasOwnProperty.call(c, key)) return ar.replace(key, c[key]);
    return base;
  }
  /* نسبة التغطية: كام نص من النصوص التي على الصفحة متترجم فعلًا */
  function coverage(lang) {
    var c = catalog(lang), keys = Object.keys(window.MQ_I18N_EN || {}), have = 0;
    for (var i = 0; i < keys.length; i++) if (Object.prototype.hasOwnProperty.call(c, keys[i])) have++;
    return keys.length ? Math.round(have * 100 / keys.length) : 0;
  }

  /* أسماء معدودة: كل لغة بصيغ الجمع التي Intl.PluralRules بيحددها */
  var NOUNS = {
  "en": {
    "month": {
      "one": "{n} month",
      "other": "{n} months"
    },
    "check": {
      "one": "{n} check",
      "other": "{n} checks"
    },
    "error": {
      "one": "{n} error",
      "other": "{n} errors"
    },
    "review": {
      "one": "{n} review",
      "other": "{n} reviews"
    },
    "row": {
      "one": "{n} row",
      "other": "{n} rows"
    },
    "invoice": {
      "one": "{n} invoice",
      "other": "{n} invoices"
    },
    "note": {
      "one": "{n} note",
      "other": "{n} notes"
    },
    "thing": {
      "one": "{n} thing",
      "other": "{n} things"
    }
  },
  "fr": {
    "month": {
      "one": "{n} mois",
      "other": "{n} mois"
    },
    "check": {
      "one": "{n} vérification",
      "other": "{n} vérifications"
    },
    "error": {
      "one": "{n} erreur",
      "other": "{n} erreurs"
    },
    "review": {
      "one": "{n} relecture",
      "other": "{n} relectures"
    },
    "row": {
      "one": "{n} ligne",
      "other": "{n} lignes"
    },
    "invoice": {
      "one": "{n} facture",
      "other": "{n} factures"
    },
    "note": {
      "one": "{n} remarque",
      "other": "{n} remarques"
    },
    "thing": {
      "one": "{n} point",
      "other": "{n} points"
    }
  },
  "es": {
    "month": {
      "one": "{n} mes",
      "other": "{n} meses"
    },
    "check": {
      "one": "{n} comprobación",
      "other": "{n} comprobaciones"
    },
    "error": {
      "one": "{n} error",
      "other": "{n} errores"
    },
    "review": {
      "one": "{n} revisión",
      "other": "{n} revisiones"
    },
    "row": {
      "one": "{n} línea",
      "other": "{n} líneas"
    },
    "invoice": {
      "one": "{n} factura",
      "other": "{n} facturas"
    },
    "note": {
      "one": "{n} nota",
      "other": "{n} notas"
    },
    "thing": {
      "one": "{n} cosa",
      "other": "{n} cosas"
    }
  },
  "de": {
    "month": {
      "one": "{n} Monat",
      "other": "{n} Monate"
    },
    "check": {
      "one": "{n} Prüfung",
      "other": "{n} Prüfungen"
    },
    "error": {
      "one": "{n} Fehler",
      "other": "{n} Fehler"
    },
    "review": {
      "one": "{n} Prüfung",
      "other": "{n} Prüfungen"
    },
    "row": {
      "one": "{n} Zeile",
      "other": "{n} Zeilen"
    },
    "invoice": {
      "one": "{n} Rechnung",
      "other": "{n} Rechnungen"
    },
    "note": {
      "one": "{n} Hinweis",
      "other": "{n} Hinweise"
    },
    "thing": {
      "one": "{n} Punkt",
      "other": "{n} Punkte"
    }
  },
  "pt": {
    "month": {
      "one": "{n} mês",
      "other": "{n} meses"
    },
    "check": {
      "one": "{n} verificação",
      "other": "{n} verificações"
    },
    "error": {
      "one": "{n} erro",
      "other": "{n} erros"
    },
    "review": {
      "one": "{n} revisão",
      "other": "{n} revisões"
    },
    "row": {
      "one": "{n} linha",
      "other": "{n} linhas"
    },
    "invoice": {
      "one": "{n} fatura",
      "other": "{n} faturas"
    },
    "note": {
      "one": "{n} nota",
      "other": "{n} notas"
    },
    "thing": {
      "one": "{n} ponto",
      "other": "{n} pontos"
    }
  },
  "ru": {
    "month": {
      "one": "{n} месяц",
      "few": "{n} месяца",
      "many": "{n} месяцев"
    },
    "check": {
      "one": "{n} проверка",
      "few": "{n} проверки",
      "many": "{n} проверок"
    },
    "error": {
      "one": "{n} ошибка",
      "few": "{n} ошибки",
      "many": "{n} ошибок"
    },
    "review": {
      "one": "{n} проверка",
      "few": "{n} проверки",
      "many": "{n} проверок"
    },
    "row": {
      "one": "{n} строка",
      "few": "{n} строки",
      "many": "{n} строк",
      "other": "{n} строки"
    },
    "invoice": {
      "one": "{n} счёт",
      "few": "{n} счёта",
      "many": "{n} счетов",
      "other": "{n} счёта"
    },
    "note": {
      "one": "{n} замечание",
      "few": "{n} замечания",
      "many": "{n} замечаний",
      "other": "{n} замечания"
    },
    "thing": {
      "one": "{n} вещь",
      "few": "{n} вещи",
      "many": "{n} вещей",
      "other": "{n} вещи"
    }
  },
  "zh": {
    "month": {
      "other": "{n} 个月"
    },
    "check": {
      "other": "{n} 次检查"
    },
    "error": {
      "other": "{n} 个错误"
    },
    "review": {
      "other": "{n} 项复核"
    },
    "row": {
      "other": "{n} 行"
    },
    "invoice": {
      "other": "{n} 张发票"
    },
    "note": {
      "other": "{n} 条备注"
    },
    "thing": {
      "other": "{n} 处问题"
    }
  },
  "hi": {
    "month": {
      "one": "{n} महीना",
      "other": "{n} महीने"
    },
    "check": {
      "one": "{n} जाँच",
      "other": "{n} जाँचें"
    },
    "error": {
      "one": "{n} त्रुटि",
      "other": "{n} त्रुटियाँ"
    },
    "review": {
      "one": "{n} समीक्षा",
      "other": "{n} समीक्षाएँ"
    },
    "row": {
      "one": "{n} पंक्ति",
      "other": "{n} पंक्तियाँ"
    },
    "invoice": {
      "one": "{n} इनवॉइस",
      "other": "{n} इनवॉइस"
    },
    "note": {
      "one": "{n} टिप्पणी",
      "other": "{n} टिप्पणियाँ"
    },
    "thing": {
      "one": "{n} बात",
      "other": "{n} बातें"
    }
  },
  "id": {
    "month": {
      "other": "{n} bulan"
    },
    "check": {
      "other": "{n} pemeriksaan"
    },
    "error": {
      "other": "{n} kesalahan"
    },
    "review": {
      "other": "{n} tinjauan"
    },
    "row": {
      "other": "{n} baris"
    },
    "invoice": {
      "other": "{n} faktur"
    },
    "note": {
      "other": "{n} catatan"
    },
    "thing": {
      "other": "{n} hal"
    }
  },
  "tr": {
    "month": {
      "other": "{n} ay"
    },
    "check": {
      "other": "{n} kontrol"
    },
    "error": {
      "other": "{n} hata"
    },
    "review": {
      "other": "{n} inceleme"
    },
    "row": {
      "other": "{n} satır"
    },
    "invoice": {
      "other": "{n} fatura"
    },
    "note": {
      "other": "{n} not"
    },
    "thing": {
      "other": "{n} şey"
    }
  },
  "ur": {
    "month": {
      "one": "{n} مہینہ",
      "other": "{n} مہینے"
    },
    "check": {
      "one": "{n} جانچ",
      "other": "{n} جانچیں"
    },
    "error": {
      "one": "{n} خرابی",
      "other": "{n} خرابیاں"
    },
    "review": {
      "one": "{n} جائزہ",
      "other": "{n} جائزے"
    },
    "row": {
      "one": "{n} سطر",
      "other": "{n} سطریں"
    },
    "invoice": {
      "one": "{n} انوائس",
      "other": "{n} انوائس"
    },
    "note": {
      "one": "{n} نوٹ",
      "other": "{n} نوٹ"
    },
    "thing": {
      "one": "{n} چیز",
      "other": "{n} چیزیں"
    }
  }
};
  function pluralCat(L, n) {
    try { return new Intl.PluralRules(L).select(n); } catch (e) { return n === 1 ? 'one' : 'other'; }
  }
  function noun(kind, n, L) {
    var t = (NOUNS[L] || NOUNS.en)[kind];
    if (!t) return String(n);
    var f = t[pluralCat(L, n)] || t.other || t.one;
    return f ? f.split('{n}').join(String(n)) : String(n);
  }
  /* جملة ديناميكية بمعرّف ثابت: {rows} و{invs} و{notes} و{things} بتتحوّل لأسماء معدودة */
  var NOUN_OF = { rows: 'row', invs: 'invoice', notes: 'note', things: 'thing' };
  function tpl(id, params) {
    var L = current;
    if (L === 'ar' || L === 'en') return null;
    var set = (window.MQ_I18N_T || {})[id];
    if (!set) return null;
    var s = set[L];
    if (s == null) return null;
    var p = params || {}, out = s;
    Object.keys(NOUN_OF).forEach(function (k) {
      if (p[k] != null) out = out.split('{' + k + '}').join(noun(NOUN_OF[k], p[k], L));
    });
    Object.keys(p).forEach(function (k) { out = out.split('{' + k + '}').join(String(p[k])); });
    return out;
  }

  var current = detect();

  window.MQ_I18N = {
    LANGS: LANGS, CODES: CODES, STORE: STORE,
    norm: norm, dirOf: dirOf, nameOf: nameOf, detect: detect,
    tr: tr, staticText: staticText, coverage: coverage, noun: noun, tpl: tpl, langHref: langHref,
    get: function () { return current; },
    set: function (c) { current = norm(c) || 'ar'; return current; }
  };

  document.documentElement.lang = current;
  document.documentElement.dir = dirOf(current);

  function buildSwitcher() {
    var host = document.getElementById('langSw');
    if (!host) return;
    host.innerHTML = '';
    var sel = document.createElement('select');
    sel.id = 'mqLang';
    sel.setAttribute('aria-label', 'Language / اللغة');
    for (var i = 0; i < LANGS.length; i++) {
      var o = document.createElement('option');
      o.value = LANGS[i].c;
      o.textContent = LANGS[i].n;
      if (LANGS[i].c === current) o.selected = true;
      sel.appendChild(o);
    }
    sel.addEventListener('change', function () {
      var fx = norm(window.MADQ_FIXED_LANG);
      if (fx) { location.href = langHref(sel.value); return; }
      if (typeof window.setLang === 'function') window.setLang(sel.value);
    });
    host.appendChild(sel);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildSwitcher);
  else buildSwitcher();
})();
