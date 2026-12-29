/* مدقّق — كشف الاحتيال: تكرار · تغيّر بيانات المورد · مبلغ غير معتاد · إعادة إصدار · لوحة خطر.
   كل الحساب من الملفات التي على الجهاز (الفحص الحالي + الأرشيف المحلي). لا يوجد تخمين:
   كل بند يقول الدليل الذي جعل الأداة تعلّمه، ولو الأداة غير قادرة تفحص شيء تقول كذلك. */
(function () {
  'use strict';
  var LS_ARCHIVE = 'invoiceCheck.archive.v1';
  function T(a, e, v) { try { return (typeof window.T === 'function') ? window.T(a, e, v) : a; } catch (x) { return a; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function nz(v) { var x = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isFinite(x) ? x : 0; }
  function money(n, cur) { return (Math.round((+n || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (cur ? ' ' + cur : ''); }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[\s\-\/_.]/g, ''); }
  function list() {
    try { var MV = window.madqValue; if (MV && MV._dbg && MV._dbg.list) { var l = MV._dbg.list(); if (l && l.length) return l; } } catch (e) {}
    return [];
  }
  function archive() { try { var a = JSON.parse(localStorage.getItem(LS_ARCHIVE) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function grossOf(inv) {
    if (inv.sums && inv.sums.gross != null) return nz(inv.sums.gross);
    if (inv.hdr && inv.hdr.statedGross) return nz(inv.hdr.statedGross);
    var g = 0; (inv.lines || []).forEach(function (l) { g += nz(l.total != null ? l.total : (nz(l.qty) * nz(l.price))); });
    return Math.round(g * 100) / 100;
  }
  function build() {
    var host = document.getElementById('mqFraud');
    if (!host) return;
    var ls = list();
    if (!ls.length) { host.hidden = true; host.innerHTML = ''; return; }
    var arch = archive();
    var curKey = {};
    ls.forEach(function (o) {
      curKey[norm(o.hdr && o.hdr.invoiceNo) + '|' + norm(o.hdr && o.hdr.customer) + '|' + String((o.hdr && o.hdr.date) || '')] = 1;
    });
    function isThisBatch(r) {
      return !!curKey[norm(r.invoiceNo) + '|' + norm(r.customer) + '|' + String(r.date || '')];
    }
    var rows = [];
    ls.forEach(function (inv) {
      var no = norm(inv.hdr && inv.hdr.invoiceNo);
      var cust = norm(inv.hdr && inv.hdr.customer);
      var tax = norm(inv.hdr && inv.hdr.taxNo);
      var g = grossOf(inv);
      var hits = [], score = 0;
      /* ٠) سطر مكرر داخل الفاتورة نفسها — نفس ما يقوله فحص السطور، حتى لا يتناقضا */
      (function () {
        var seen = {}, dups = [];
        (inv.lines || []).forEach(function (l, i) {
          if (l.code == null || l.qty == null || l.price == null) return;
          var k = [norm(l.code), nz(l.qty), nz(l.price), nz(l.total != null ? l.total : l.lt)].join('|');
          if (seen[k] != null) dups.push((seen[k] + 1) + ' و' + (i + 1));
          else seen[k] = i;
        });
        if (dups.length) {
          hits.push({ w: 40, t: T('سطر مكرر داخل الفاتورة: السطور {r} مطابقة حرفيًا، والمجموع محسوب مرتين.', 'Duplicate line inside the invoice: lines {r} are identical, so the amount is counted twice.', { r: dups.join('، ') }) });
          score += 40;
        }
      })();
      /* ١) رقم فاتورة مكرر داخل الدفعة نفسها */
      if (no) {
        var sameNo = ls.filter(function (o) { return o !== inv && norm(o.hdr && o.hdr.invoiceNo) === no; }).length;
        if (sameNo) { hits.push({ w: 40, t: T('نفس رقم الفاتورة متكرر في الدفعة ({n} مرة).', 'The same invoice number repeats in this batch ({n} times).', { n: sameNo }) }); score += 40; }
        /* ٢) نفس الرقم اتفحص قبل كذلك */
        var inArch = arch.filter(function (r) { return norm(r.invoiceNo) === no && (!cust || norm(r.customer) === cust) && !isThisBatch(r); }).length;
        if (inArch) { hits.push({ w: 35, t: T('الفاتورة هذه اتفحصت قبل كذلك — نفس الرقم ونفس العميل في الأرشيف ({n} مرة).', 'This invoice was checked before — same number and customer in the archive ({n} times).', { n: inArch }) }); score += 35; }
      }
      /* ٣) إعادة إصدار: نفس العميل ونفس التاريخ ونفس المبلغ برقم مختلف */
      if (cust && g) {
        var twin = ls.filter(function (o) {
          return o !== inv && norm(o.hdr && o.hdr.customer) === cust
            && String(o.hdr && o.hdr.date) === String(inv.hdr && inv.hdr.date)
            && Math.abs(grossOf(o) - g) < 0.01 && norm(o.hdr && o.hdr.invoiceNo) !== no;
        }).length;
        if (twin) { hits.push({ w: 30, t: T('نفس العميل ونفس التاريخ ونفس المبلغ برقم فاتورة تاني — ممكن إعادة إصدار.', 'Same customer, same date, same amount with a different invoice number — possibly a re-issue.') }); score += 30; }
      }
      /* ٤) تغيّر بيانات المورد: نفس الاسم برقم ضريبي مختلف */
      if (cust && tax) {
        var otherTax = {};
        ls.forEach(function (o) {
          if (o === inv) return;
          if (norm(o.hdr && o.hdr.customer) !== cust) return;
          var t2 = norm(o.hdr && o.hdr.taxNo);
          if (t2 && t2 !== tax) otherTax[t2] = 1;
        });
        var k = Object.keys(otherTax).length;
        if (k) { hits.push({ w: 25, t: T('نفس اسم المورد ظهر برقم ضريبي مختلف ({n} رقم).', 'The same supplier name appears with a different tax number ({n} variants).', { n: k }) }); score += 25; }
      }
      /* ٥) مبلغ غير معتاد مقارنة بتاريخ نفس العميل في الأرشيف */
      if (cust && g) {
        var past = arch.filter(function (r) { return norm(r.customer) === cust && r.gross != null && !isThisBatch(r); }).map(function (r) { return nz(r.gross); });
        if (past.length >= 3) {
          var mean = past.reduce(function (a, b) { return a + b; }, 0) / past.length;
          var sd = Math.sqrt(past.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / past.length);
          if (sd > 0 && g > mean + 2 * sd) { hits.push({ w: 20, t: T('المبلغ أعلى بكتير من تاريخ نفس العميل: متوسط {m} وأعلى مبلغ معتاد {h}، والفاتورة هذه {g}.', 'Much higher than this customer\u2019s history: average {m}, usual ceiling {h}, this invoice {g}.', { m: money(mean, ''), h: money(mean + 2 * sd, ''), g: money(g, '') }) }); score += 20; }
        }
      }
      /* ٨) تغيّر الحساب البنكي: بنقرا IBAN من خلايا الملف، وبنقارنه بآخر واحد اتشاف لنفس الاسم.
         لو لا يوجد IBAN في الملف، فيُتخطّى الفحص — ولا نخترع حسابًا. */
      (function () {
        var blob = [];
        try {
          (inv.headers || []).forEach(function (h) { blob.push(String(h || '')); });
          (inv.data || []).forEach(function (row) {
            var cells = (row && row.cells) || [];
            for (var i = 0; i < cells.length; i++) blob.push(String(cells[i] == null ? '' : cells[i]));
          });
          (inv.lines || []).forEach(function (l) { if (l && l.desc) blob.push(String(l.desc)); });
        } catch (e) {}
        /* بنسيب مسافة بين الخلايا، وإلا الأرقام بتلزق في الكلمات وحدود الكلمة بتضيع. */
        var flat = blob.join(' ').toUpperCase().replace(/[ \t]+/g, ' ');
        var found = (flat.match(/\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/g) || [])
          .map(function (x) { return x.replace(/\s+/g, ''); })
          .filter(function (x) { return x.length >= 15 && x.length <= 34; });
        if (!found.length || !cust) return;
        var iban = found[0];
        var key = 'madq-iban:' + cust;
        var prev = '';
        try { prev = localStorage.getItem(key) || ''; } catch (e) {}
        if (prev && prev !== iban) {
          hits.push({ w: 45, t: T('الحساب البنكي المسجّل لهذا الاسم اتغيّر: كان {a} وأصبح {b}. هذا أخطر نوع تغيير في الفواتير — أكّده بمكالمة على رقم معروف لديك، لا من الفاتورة نفسها.', 'The bank account on record for this name changed: it was {a} and is now {b}. This is the riskiest kind of invoice change — confirm it with a call to a number you already know, not from this invoice.', { a: prev, b: iban }) });
          score += 45;
        }
        try { localStorage.setItem(key, iban); } catch (e) {}
      })();
      /* ٦) مورد/عميل جديد: الاسم غير موجود في الأرشيف ولا في الدفعة — أول تعامل. */
      if (cust) {
        var seenBefore = arch.some(function (r) { return norm(r.customer) === cust && !isThisBatch(r); })
          || ls.filter(function (o) { return o !== inv && norm(o.hdr && o.hdr.customer) === cust; }).length > 0;
        if (!seenBefore) {
          hits.push({ w: 15, t: T('أول تعامل مع هذا الاسم: غير موجود في الأرشيف ولا في باقي الدفعة. ليس خطرًا بحد ذاته — لكن أول مرة يكون فيها تغيير البيانات البنكية خطرًا أكبر.', 'First time with this name: not in the archive and not elsewhere in this batch. Not a risk by itself — but a bank-detail change is riskier on a first payment.') });
          score += 15;
        }
      }
      /* ٧) تاريخ في آخر الأسبوع: الجمعة أو السبت — يُذكر كملاحظة، والنهاية الأسبوعية تختلف بين الجهات. */
      (function () {
        var raw = String((inv.hdr && inv.hdr.date) || '');
        var m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/) || raw.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/);
        if (!m) return;
        var d = raw.match(/^\d{4}-/) ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
                                    : new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
        if (isNaN(d.getTime())) return;
        var day = d.getDay(); /* 5 = الجمعة، 6 = السبت */
        if (day === 5 || day === 6) {
          hits.push({ w: 10, t: T('تاريخ الفاتورة يوم {d}. هذا عادي جدًا في أعمال كثيرة — لكن إذا كانت الجهة لديك لا تصدر في ذلك اليوم، فهو يستحق سؤالًا.', 'The invoice date falls on {d}. Perfectly normal for many businesses — but if the issuer never works that day, it is worth a question.', { d: day === 5 ? T('الجمعة', 'Friday') : T('السبت', 'Saturday') }) });
          score += 10;
        }
      })();
      if (hits.length) rows.push({ inv: inv, hits: hits, score: Math.min(100, score), g: g, cur: (inv.hdr && inv.hdr.currency) || '' });
    });
    rows.sort(function (a, b) { return b.score - a.score; });
    var h = '';
    h += '<div class="dhead"><b>' + E(T('كشف الاحتيال', 'Fraud check')) + '</b><span class="dchip ' + (rows.length ? 'bad' : 'ok') + '">' + (rows.length ? E(T('{n} فاتورة محتاجة مراجعة', '{n} invoices to review', { n: rows.length })) : E(T('لا يوجد علامة خطر', 'No risk flag'))) + '</span></div>';
    if (!rows.length) {
      h += '<p class="dwhy">' + E(T('لا يوجد تكرار، ولا تغيّر في بيانات مورد، ولا مبلغ شاذ في الفواتير التي اتفحصت.', 'No duplicates, no changed supplier details and no unusual amount in the invoices checked.')) + '</p>';
    } else {
      h += '<ul class="flist">';
      rows.slice(0, 6).forEach(function (r) {
        h += '<li><b>' + E((r.inv.hdr && r.inv.hdr.invoiceNo) || T('فاتورة من غير رقم', 'Invoice with no number')) + '</b> · ' + E(money(r.g, r.cur)) + ' · ' + E(T('خطر {s} من ١٠٠', 'risk {s} of 100', { s: r.score })) + '<ul>';
        r.hits.forEach(function (x) { h += '<li>' + E(x.t) + '</li>'; });
        h += '</ul></li>';
      });
      h += '</ul>';
    }
    h += '<p class="dnote">' + E(T('تغيّر الحساب البنكي يُفحص عندما يكون رقم الحساب مكتوبًا في الملف. التحويلات المشبوهة وكشف الحساب تحتاج بيانات دفع منك — وهي غير متوفرة في الفاتورة.', 'A changed bank account is checked when the account number is written in the file. Suspicious transfers and bank statements need payment data from you — they are not in the invoice.')) + '</p>';
    host.innerHTML = h;
    host.hidden = false;
  }
  function start() {
    var issues = document.getElementById('issues');
    if (!issues) return;
    build();
    if (window.MutationObserver) new MutationObserver(build).observe(issues, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
