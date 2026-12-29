/* مدقق — قراءة صورة فاتورة داخل المتصفح (OCR).
   المكتبة وملفات اللغة مستضافة داخل المستودع (vendor/ocr/)، وما بتتحمّلش غير لما
   المستخدم يرمي صورة. لا يوجد أي طلب لسيرفر خارجي، والصورة ما بتطلعش من الجهاز.
   لو التحميل فشل: الشاشة تكمّل شغالة وترجّع للمستخدم إنه يلصق النص أو يرفع PDF نصّي. */
(function () {
  'use strict';
  var BASE = (function () {
    try { return new URL('vendor/ocr/', location.href).href; } catch (e) { return 'vendor/ocr/'; }
  })();
  var loading = null;
  var worker = null;

  var TXT = {
    ar: {
      btn: 'اقرا صورة الفاتورة', hint: 'صورة JPG أو PNG. القراءة بتحصل على جهازك، والصورة ما بتطلعش لأي سيرفر.',
      working: 'بقرا الصورة… ', ready: 'خلصت القراءة. راجع النص قبل المطابقة.',
      conf: 'درجة الثقة', auto: 'مقروء آليًا — راجع كل رقم قبل ما تعتمده',
      fail: 'مقدرتش أقرا الصورة — الصق النص أو ارفع PDF نصّي.',
      loadfail: 'مكتبة القراءة غير اتحمّلت (يمكن الاتصال قطع). الصق النص أو ارفع PDF نصّي.',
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
        workerPath: BASE + 'worker.min.js',
        corePath: BASE,
        langPath: BASE,
        workerBlobURL: false,
        gzip: true,
        logger: onProgress || function () {}
      }).then(function (w) {
        /* psm 6 = بلوك نص واحد. بالافتراضي (3، تلقائي) السطور بتتقرا مقلوبة
           والأرقام بتتخلط مع العربي، فالإجمالي بيتجمع غلط. مثبت بالتجربة على
           tests/fixtures/invoice-photo.png: نفس الصورة بـ--psm 6 بتطلع كل الأرقام صح. */
        return w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' })
          .catch(function () {})
          .then(function () { worker = w; return w; });
      });
    });
  }

  /* صورة كبيرة = قراءة بطيئة جدًا على جهاز ضعيف. نصغّرها قبل القراءة. */
  function shrink(file, maxSide) {
    return new Promise(function (resolve) {
      try {
        var img = new Image();
        var url = URL.createObjectURL(file);
        img.onload = function () {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          var scale = Math.min(1, (maxSide || 1600) / Math.max(w, h));
          if (scale >= 1) { URL.revokeObjectURL(url); resolve(file); return; }
          var c = document.createElement('canvas');
          c.width = Math.round(w * scale); c.height = Math.round(h * scale);
          var ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          c.toBlob(function (b) { resolve(b || file); }, 'image/png');
        };
        img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
        img.src = url;
      } catch (e) { resolve(file); }
    });
  }

  /* نسخة محسّنة للقراءة: تكبير + تدرّج رمادي + زيادة تباين. الصور الملتقطة بالجوال
     بتطلع صغيرة أو باهتة، والقراءة الخام بتضيّع أرقام مهمة. */
  function enhance(file, scale, contrast) {
    return new Promise(function (resolve) {
      try {
        var img = new Image();
        var url = URL.createObjectURL(file);
        img.onload = function () {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          var c = document.createElement('canvas');
          c.width = Math.round(w * (scale || 1)); c.height = Math.round(h * (scale || 1));
          var ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          try {
            var d = ctx.getImageData(0, 0, c.width, c.height), a = d.data, k = contrast || 1.35;
            for (var i = 0; i < a.length; i += 4) {
              var g = 0.299 * a[i] + 0.587 * a[i+1] + 0.114 * a[i+2];
              g = Math.max(0, Math.min(255, (g - 128) * k + 128));
              a[i] = a[i+1] = a[i+2] = g;
            }
            ctx.putImageData(d, 0, 0);
          } catch (e) {}
          URL.revokeObjectURL(url);
          c.toBlob(function (b) { resolve(b || file); }, 'image/png');
        };
        img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
        img.src = url;
      } catch (e) { resolve(file); }
    });
  }

  function binarize(file, scale) {
    return new Promise(function (resolve) {
      try {
        var img = new Image();
        var url = URL.createObjectURL(file);
        img.onload = function () {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          var c = document.createElement('canvas');
          c.width = Math.round(w * (scale || 2)); c.height = Math.round(h * (scale || 2));
          var ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          try {
            var d = ctx.getImageData(0, 0, c.width, c.height), a = d.data;
            var hist = new Array(256).fill(0), total = a.length / 4;
            for (var i = 0; i < a.length; i += 4) hist[Math.round(0.299*a[i] + 0.587*a[i+1] + 0.114*a[i+2])]++;
            /* عتبة أوتسو: تفصل الحبر عن الورق أحسن من رقم ثابت */
            var sum = 0; for (var t = 0; t < 256; t++) sum += t * hist[t];
            var sumB = 0, wB = 0, best = 0, thr = 128;
            for (var t2 = 0; t2 < 256; t2++) {
              wB += hist[t2]; if (!wB) continue;
              var wF = total - wB; if (!wF) break;
              sumB += t2 * hist[t2];
              var mB = sumB / wB, mF = (sum - sumB) / wF;
              var between = wB * wF * (mB - mF) * (mB - mF);
              if (between > best) { best = between; thr = t2; }
            }
            for (var k = 0; k < a.length; k += 4) {
              var g = 0.299*a[k] + 0.587*a[k+1] + 0.114*a[k+2];
              var v = g > thr ? 255 : 0;
              a[k] = a[k+1] = a[k+2] = v;
            }
            ctx.putImageData(d, 0, 0);
          } catch (e) {}
          URL.revokeObjectURL(url);
          c.toBlob(function (b) { resolve(b || file); }, 'image/png');
        };
        img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
        img.src = url;
      } catch (e) { resolve(file); }
    });
  }

  function read(file, onProgress, timeoutMs) {
    var limit = timeoutMs || 150000;
    var job = shrink(file, 1600).then(function (img) {
      return getWorker(onProgress).then(function (w) {
        function once(src) {
          return w.recognize(src).then(function (res) {
            var d = res && res.data ? res.data : {};
            return { text: String(d.text || '').trim(), confidence: Math.round(d.confidence || 0) };
          });
        }
        return once(img).then(function (first) {
          /* تمريرة تانية بنسخة مكبّرة عالية التباين — ناخد الأفضل بعدد الأرقام المفهومة. */
          var score = function (r) {
            var t = String(r.text || '');
            var nums = (t.match(/\d[\d.,]*/g) || []).length;
            return (r.confidence || 0) + nums * 2;
          };
          return enhance(img, 1.8, 1.4).then(function (alt) {
            return once(alt);
          }).catch(function () { return first; }).then(function (best) {
            return binarize(img, 2).then(function (bw) { return once(bw); })
              .then(function (third) { return score(third) > score(best) ? third : best; })
              .catch(function () { return best; });
          }).then(function (best) { return score(best) > score(first) ? best : first; });
        });
      });
    });
    var guard = new Promise(function (_, reject) {
      setTimeout(function () { reject(new Error('timeout')); }, limit);
    });
    return Promise.race([job, guard]);
  }

  /* OCR بيرجّع علامات اتجاه مخفية حوالين الأكواد (LRM/RLM)، وأسطر عناوين فيها أرقام
     مثل «رقم الفاتورة: 1024». الاتنين بيفسدوا المطابقة، فبننضّفهم هنا. */
  function clean(x) {
    return String(x || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim();
  }
  function isItemLine(x) {
    var t = clean(x);
    if (!t || t.indexOf(':') > -1) return false;
    if (!/\d/.test(t)) return false;
    return /^[A-Za-z0-9][A-Za-z0-9._\/-]*[\s\t]+\d/.test(t) || /^[\u0600-\u06FF]+[\s\t]+\d/.test(t);
  }
  function lines(text) {
    return String(text || '').split(/\r?\n/).map(clean).filter(isItemLine).join('\n');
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
      setTimeout(function () { if (msg && btn.disabled) msg.textContent = T().working + '…'; }, 4000);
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
