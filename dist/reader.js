/* ==========================================================================
   Mudaqqiq shared reader — one file, many sites.
   Reads what it can, never refuses a file, and says what is missing.
   Everything happens in the visitor's browser; nothing is uploaded.
   ========================================================================== */
(function (global) {
  'use strict';

  var PDF_CDN = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.6.82/build/pdf.min.mjs';
  var PDF_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.6.82/build/pdf.worker.min.mjs';

  function ext(name) {
    var m = String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/);
    return m ? m[1] : '';
  }

  function readAsText(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(String(fr.result || '')); };
      fr.onerror = function () { reject(fr.error || new Error('read failed')); };
      fr.readAsText(file);
    });
  }

  function readAsArrayBuffer(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(fr.error || new Error('read failed')); };
      fr.readAsArrayBuffer(file);
    });
  }

  function readPdf(file) {
    // pdf.js مستضاف مع الموقع (vendor/) — لا يوجد طلب لسيرفر خارجي ولا رفع لأي ملف.
    if (global.MADQ_PDF) {
      return global.MADQ_PDF.rows(file).then(function (r) {
        var text = r.rows.map(function (row) { return (row || []).join('\t'); }).join('\n');
        return { text: text, pages: r.pages };
      });
    }
    return readPdfCdn(file);
  }

  function readPdfCdn(file) {
    return readAsArrayBuffer(file).then(function (buf) {
      return import(PDF_CDN).then(function (pdfjs) {
        try { pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER; } catch (e) {}
        return pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
      }).then(function (doc) {
        var pages = [];
        var chain = Promise.resolve();
        for (var i = 1; i <= doc.numPages; i++) {
          (function (n) {
            chain = chain.then(function () {
              return doc.getPage(n).then(function (p) {
                return p.getTextContent().then(function (tc) {
                  pages.push(tc.items.map(function (it) { return it.str; }).join(' '));
                });
              });
            });
          })(i);
        }
        return chain.then(function () {
          return { text: pages.join('\n\n'), pages: doc.numPages };
        });
      });
    });
  }

  function normalise(t) {
    return String(t || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ');
  }

  /* Tolerant field check: every required field is a {key, label, test?}.
     A field counts as found when its test matches, or when its label appears
     in the text. Nothing throws; the answer always lists what is missing. */
  function missing(text, fields) {
    var body = normalise(text);
    var lower = body.toLowerCase();
    var found = [], absent = [];
    (fields || []).forEach(function (f) {
      var ok = false;
      try {
        if (typeof f.test === 'function') ok = !!f.test(body);
        if (!ok && f.aliases && f.aliases.length) {
          /* الفاتورة العربية تكتب «رقم الفاتورة»، والفاتورة الإنجليزية «Invoice No» — الاتنين مقبولين */
          ok = f.aliases.some(function (a) { return a && lower.indexOf(String(a).toLowerCase()) >= 0; });
        }
        if (!ok && f.label) ok = lower.indexOf(String(f.label).toLowerCase()) >= 0;
        if (!ok && f.key) ok = lower.indexOf(String(f.key).toLowerCase()) >= 0;
      } catch (e) { ok = false; }
      (ok ? found : absent).push(f.key || f.label);
    });
    return { found: found, missing: absent };
  }

  /* Read any file. Always resolves with a shape the caller can show:
     { ok, kind, text, pages?, reason?, note } */
  function read(file, opts) {
    var name = (file && file.name) || '';
    var type = (file && file.type) || '';
    var e = ext(name);
    var o = opts || {};
    var base = { name: name, bytes: (file && file.size) || 0 };

    function ok(kind, text, extra) {
      return Object.assign({ ok: true, kind: kind, text: normalise(text) }, base, extra || {});
    }
    function no(reason, note, extra) {
      return Object.assign({ ok: false, kind: reason, text: '', reason: reason, note: note || '' }, base, extra || {});
    }

    if (!file) return Promise.resolve(no('no-file', 'No file was given.'));

    if (e === 'pdf' || type === 'application/pdf') {
      return readPdf(file).then(function (r) {
        if (!r.text || !r.text.trim()) {
          return no('pdf-no-text', 'The PDF opened but has no selectable text — it is a scan, so it needs the image reader.', { pages: r.pages });
        }
        return ok('pdf', r.text, { pages: r.pages });
      }).catch(function () {
        return no('pdf-engine-unavailable', 'The PDF engine could not load (it comes from a CDN). The file itself is fine — try again, or use the spreadsheet reader.');
      });
    }

    /* صورة: المحرك بيتحمّل هنا فقط — بعد ما النص العادي فشل. التقدّم يُرسَل للمستخدم. */
    if (/^(png|jpg|jpeg|webp|gif|bmp|tif|tiff|heic)$/.test(e) || /^image\//.test(type)) {
      if (!window.MQ_OCR || !window.MQ_OCR.read) {
        return Promise.resolve(no('needs-ocr', 'This is an image and the picture reader is not loaded on this page.'));
      }
      if (o.onProgress) o.onProgress(0);
      return window.MQ_OCR.read(file, function (p) { if (o.onProgress) o.onProgress(p && p.progress != null ? p.progress : 0); }, o.timeoutMs)
        .then(function (out) {
          if (!out || !out.text || !out.text.trim()) {
            return no('ocr-empty', 'The picture opened but no text came out of it. Try a sharper photo, straight from above, with the whole invoice in frame.');
          }
          return ok('image', out.text, { confidence: out.confidence });
        })
        .catch(function (err) {
          var t = String((err && err.message) || '');
          if (t === 'timeout') return no('ocr-timeout', 'Reading the picture took too long and was stopped. Try a smaller photo, or the PDF of the invoice.');
          return no('ocr-failed', 'The picture reader could not finish. Try again, or use the PDF of the invoice.');
        });
    }

    if (e === 'xlsx' || e === 'xls') {
      return Promise.resolve(no('spreadsheet', 'Spreadsheets are read by the spreadsheet engine on the site, not here.', { hint: 'use-site-sheet-reader' }));
    }

    if (e === 'csv' || e === 'tsv' || e === 'txt' || e === 'json' || e === 'xml' || /^text\//.test(type)) {
      return readAsText(file).then(function (t) {
        if (!t || !t.trim()) return no('empty', 'The file opened but there is no text inside it.');
        return ok(e || 'text', t);
      }).catch(function () {
        return no('read-failed', 'The browser could not read this file.');
      });
    }

    return readAsText(file).then(function (t) {
      if (!t || !t.trim()) return no('unknown-binary', 'This file type is not text, so nothing readable came out.');
      return ok('text', t);
    }).catch(function () {
      return no('unknown-binary', 'This file type is not text, so nothing readable came out.');
    });
  }

  var API = { read: read, missing: missing, version: 2 };
  global.MQReader = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : this);
