/* مدقق — قراءة صورة فاتورة داخل المتصفح (OCR).
   المكتبة وملفات اللغة مستضافة جوه الريبو (vendor/ocr/)، وما بتتحمّلش غير لما
   المستخدم يرمي صورة. مفيش أي طلب لسيرفر خارجي، والصورة ما بتطلعش من الجهاز.
   لو التحميل فشل: الشاشة تكمّل شغالة وترجّع للمستخدم إنه يلصق النص أو يرفع PDF نصّي. */
(function () {
  'use strict';
  var BASE = 'vendor/ocr/';
  var loading = null;
  var worker = null;

  var TXT = {
    ar: {
      btn: 'اقرا صورة الفاتورة', hint: 'صورة JPG أو PNG. القراءة بتحصل على جهازك، والصورة ما بتطلعش لأي سيرفر.',
      working: 'بقرا الصورة… ', ready: 'خلصت القراءة. راجع النص قبل المطابقة.',
      conf: 'درجة الثقة', auto: 'مقروء آليًا — راجع كل رقم قبل ما تعتمده',
      fail: 'مقدرتش أقرا الصورة — الصق النص أو ارفع PDF نصّي.',
      loadfail: 'مكتبة القراءة مش اتحمّلت (يمكن الاتصال قطع). الصق النص أو ارفع PDF نصّي.',
      need: 'اختار صورة الأول.'
    },
    en: {
      btn: 'Read the invoice image', hint: 'A JPG or PNG. Recognition runs on your device; the image never leaves it.',
      working: 'Reading the image… ', ready: 'Done reading. Check the text before matching.',
      conf: 'confidence', auto: 'Machine-read — check every number before you rely on it',
      fail: 'I could not read the image — paste the text or upload a text PDF.',
      loadfail: 'The reading engine did not load (the connection may have dropped). Paste the text or upload a text PDF.',
      need: 'Pick an image first.'
    }
  };
  function T() { return TXT[document.documentElement.lang === 'ar' ? 'ar' : 'en']; }
  function $(id) { return document.getElementById(id); }

  function loadEngine() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = BASE + 'tesseract.min.js?v=1';
      s.async = true;
      s.onload = function () { window.Tesseract ? resolve(window.Tesseract) : reject(new Error('missing')); };
      s.onerror = function () { reject(new Error('load-failed')); };
      document.head.appendChild(s);
    });
    return loading;
  }

  function getWorker(onProgress) {
    if (worker) return Promise.resolve(worker);
    return loadEngine().then(function (Tess) {
      return Tess.createWorker(['ara', 'eng'], 1, {
        workerPath: BASE + 'worker.min.js?v=1',
        corePath: BASE,
        langPath: BASE,
        gzip: true,
        logger: onProgress || function () {}
      }).then(function (w) { worker = w; return w; });
    });
  }

  function read(file, onProgress) {
    return getWorker(onProgress).then(function (w) {
      return w.recognize(file).then(function (res) {
        var d = res && res.data ? res.data : {};
        return { text: String(d.text || '').trim(), confidence: Math.round(d.confidence || 0) };
      });
    });
  }

  function lines(text) {
    return String(text || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(function (x) {
      return x.length > 1 && /\d/.test(x);
    }).join('\n');
  }

  function wire() {
    var input = $('matOcrFile'), btn = $('matOcrBtn'), msg = $('matOcrMsg');
    if (!input || !btn) return;
    btn.addEventListener('click', function () {
      var t = T();
      var f = input.files && input.files[0];
      if (!f) { if (msg) msg.textContent = t.need; return; }
      btn.disabled = true;
      if (msg) msg.textContent = t.working + '0%';
      read(f, function (p) { if (msg && p && p.progress != null) msg.textContent = t.working + Math.round(p.progress * 100) + '%'; })
        .then(function (out) {
          var box = $('matINV');
          if (box && out.text) box.value = lines(out.text) || out.text;
          if (msg) msg.textContent = T().ready + ' · ' + T().conf + ': ' + out.confidence + '% · ' + T().auto;
          if (box) { var ev = document.createEvent('HTMLEvents'); ev.initEvent('input', true, false); box.dispatchEvent(ev); }
          btn.disabled = false;
        })
        .catch(function () {
          if (msg) msg.textContent = T().fail;
          btn.disabled = false;
        });
    });
  }

  window.MQ_OCR = { read: read, lines: lines };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})();
