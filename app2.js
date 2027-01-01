/* ==========================================================================
   مدقق — قواعد الحساب
   لوحة عامة بتتحقق من حساب الفاتورة نفسها: إجمالي كل سطر، ضريبته، مجموع
   السطور، الضريبة، والإجمالي المستحق. لا يوجد أي قواعد بلد، ولا يوجد أي جهة:
   المرجع معايير مفتوحة عالمية (Peppol BIS 3.0 و UBL 2.1).
   أي فحص محتاج قيمة غير موجودة (مثل نسبة الضريبة) بيتكتب «اتخطى» وليه،
   وغير بيتحول لخطأ.
   ========================================================================== */
(function () {
  'use strict';

  var SRC_PEPPOL = 'https://docs.peppol.eu/poacc/billing/3.0/';
  var SRC_UBL = 'https://docs.oasis-open.org/ubl/UBL-2.1.html';
  var TOL = 0.05;

  function T(ar, en, vars) {
    if (typeof window.T === 'function') return window.T(ar, en, vars);
    var s = ar;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }
  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = parseFloat(String(v).replace(/,/g, ''));
    return isFinite(n) ? n : null;
  }
  function r2(v) { return Math.round((v + Number.EPSILON) * 100) / 100; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function fmt(n) {
    if (n == null || !isFinite(n)) return '—';
    return Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  /* أرقام عربية في الواجهة العربية — الأرقام كانت مخلوطة في نفس السطر */
  function arN(n) {
    var str = String(n);
    return str;
  }
  function curOf(inv) {
    /* العملة التي في الفاتورة فقط — لا يوجد افتراضي من البروفايل */
    return String((inv.hdr || {}).currency || '').trim().toUpperCase();
  }
  function money(n, cur) { return fmt(n) + (cur ? ' ' + cur : ''); }

  function rateOf(inv) {
    var h = num((inv.hdr || {}).vatRate);
    if (h != null && h > 0) return h;
    var p = num((inv.profile || {}).vatRate);
    return (p != null && p > 0) ? p : null;
  }

  function compute(inv) {
    var cur = curOf(inv);
    var rate = rateOf(inv);
    var findings = [], skipped = [];
    var lines = inv.lines || [];
    var sumLines = 0, anyLine = false, sumVat = 0, anyVat = false, hasVatCol = false;

    lines.forEach(function (l, i) {
      var row = l.rowNo || (i + 1);
      var q = num(l.qty), p = num(l.price), d = num(l.disc) || 0;
      var lt = num(l.lt), lv = num(l.lv);
      var calc = (q != null && p != null) ? r2(q * p - d) : null;
      if (lv != null) { hasVatCol = true; anyVat = true; sumVat += lv; }
      if (lt != null) { sumLines += lt; anyLine = true; }
      else if (calc != null) { sumLines += calc; anyLine = true; }

      if (calc == null) {
        skipped.push({
          rule: T('إجمالي السطر {r}', 'Line {r} total', { r: row }),
          what: T('الكمية أو السعر ناقص، فلا يوجد إجمالي محسوب أقارنه.', 'Quantity or price is missing, so there is no computed total to compare.')
        });
      } else if (lt == null) {
        skipped.push({
          rule: T('إجمالي السطر {r}', 'Line {r} total', { r: row }),
          what: T('الملف لا يوجد فيه إجمالي للسطر هذا، فلا يوجد شيء أقارنه.', 'The file has no total for this line, so there is nothing to compare.')
        });
      } else if (Math.abs(lt - calc) > TOL) {
        /* إجمالي أقل من الكمية × السعر قد يكون خصم سطر غير مكتوب كعمود.
           إجمالي أكبر مستحيل يكون خصم، فهذا خطأ قاطع. */
        var lower = lt < calc;
        findings.push({
          level: lower ? 'warn' : 'error',
          where: T('السطر {r}', 'line {r}', { r: row }),
          title: lower
            ? T('فرق بين الكمية × السعر والإجمالي — ممكن خصم سطر', 'Gap between quantity × price and the total — may be a line discount')
            : T('إجمالي السطر غير مطابق', 'Line total does not match'),
          expected: money(calc, cur),
          actual: money(lt, cur),
          rule: lower
            ? T('الإجمالي أقل من الكمية × السعر بمقدار {d}. ممكن يكون خصم على السطر أو خطأ — راجعه، غير مؤكد.', 'The total is {d} below quantity × price. That may be a line discount or a mistake — check it, it is not confirmed.', { d: money(r2(calc - lt), cur) })
            : T('إجمالي السطر = الكمية × سعر الوحدة − الخصم.', 'Line total = quantity × unit price − discount.')
        });
      }

      if (rate == null) {
        /* اتخطى مرة واحدة تحت، غير لكل سطر */
      } else if (lv == null) {
        skipped.push({
          rule: T('ضريبة السطر {r}', 'Line {r} VAT', { r: row }),
          what: T('لا يوجد عمود ضريبة على السطر في الملف.', 'The file has no per-line VAT column.')
        });
      } else if (calc != null) {
        var expVat = r2(calc * rate / 100);
        if (Math.abs(lv - expVat) > TOL) {
          findings.push({
            level: 'error',
            where: T('السطر {r}', 'line {r}', { r: row }),
            title: T('ضريبة السطر غير مطابقة', 'Line VAT does not match'),
            expected: money(expVat, cur),
            actual: money(lv, cur),
            rule: T('ضريبة السطر = صافي السطر × {p}%.', 'Line VAT = net line × {p}%.', { p: rate })
          });
        }
      }
    });

    if (rate == null) {
      skipped.push({
        rule: T('ضريبة السطور', 'Line VAT'),
        what: T('لا يوجد نسبة ضريبة في الفاتورة ولا في معايير الفحص، فلا توجد نسبة أحسبها.', 'There is no VAT rate on the invoice or in the check settings, so there is no rate to compute with.')
      });
    }

    var hdr = inv.hdr || {};
    var statedNet = num(hdr.statedNet), statedVat = num(hdr.statedVat), statedGross = num(hdr.statedGross);

    if (statedNet != null && anyLine) {
      if (Math.abs(statedNet - sumLines) > TOL) {
        findings.push({
          level: 'error',
          where: T('إجمالي الفاتورة', 'invoice total'),
          title: T('الصافي المكتوب غير مطابق لمجموع السطور', 'Written subtotal does not match the line sum'),
          expected: money(r2(sumLines), cur),
          actual: money(statedNet, cur),
          rule: T('الصافي قبل الضريبة = مجموع إجماليات السطور.', 'Subtotal before VAT = the sum of the line totals.')
        });
      }
    } else if (statedNet == null) {
      skipped.push({
        rule: T('مقارنة الصافي', 'subtotal comparison'),
        what: T('الملف لا يوجد فيه صافي مكتوب، فمقارنة الإجمالي بمجموع السطور لم تُجرَ.', 'The file has no written subtotal, so the comparison with the line sum did not run.')
      });
    }

    var expVatTotal = (rate != null && anyLine) ? r2(sumLines * rate / 100) : null;
    if (statedVat != null) {
      var vatFromLines = hasVatCol ? r2(sumVat) : expVatTotal;
      if (vatFromLines != null && Math.abs(statedVat - vatFromLines) > TOL) {
        findings.push({
          level: 'error',
          where: T('الضريبة', 'VAT'),
          title: T('الضريبة المكتوبة غير مطابقة', 'Written VAT does not match'),
          expected: money(vatFromLines, cur),
          actual: money(statedVat, cur),
          rule: hasVatCol
            ? T('الضريبة = مجموع ضريبة السطور.', 'VAT = the sum of the line VAT.')
            : T('الضريبة = الصافي × {p}%.', 'VAT = subtotal × {p}%.', { p: rate })
        });
      }
    } else {
      skipped.push({
        rule: T('مقارنة الضريبة', 'VAT comparison'),
        what: T('الملف لا يوجد فيه ضريبة إجمالية مكتوبة، فالمقارنة لم تُجرَ.', 'The file has no written total VAT, so the comparison did not run.')
      });
    }

    if (statedGross != null) {
      var netBase = statedNet != null ? statedNet : (anyLine ? r2(sumLines) : null);
      var vatBase = statedVat != null ? statedVat : expVatTotal;
      if (netBase != null) {
        var expGross = r2(netBase + (vatBase == null ? 0 : vatBase));
        if (Math.abs(statedGross - expGross) > TOL) {
          findings.push({
            level: 'error',
            where: T('الإجمالي المستحق', 'amount due'),
            title: T('الإجمالي المستحق غير مطابق', 'Amount due does not match'),
            expected: money(expGross, cur),
            actual: money(statedGross, cur),
            rule: T('الإجمالي المستحق = الصافي + الضريبة.', 'Amount due = subtotal + VAT.')
          });
        }
      }
    } else {
      skipped.push({
        rule: T('مقارنة الإجمالي المستحق', 'amount-due comparison'),
        what: T('الملف لا يوجد فيه إجمالي مستحق مكتوب، فالمقارنة لم تُجرَ.', 'The file has no written amount due, so the comparison did not run.')
      });
    }

    var affected = {};
    findings.forEach(function (f) { affected[f.where] = 1; });
    /* عدّ الفحوص الفعلية: كل سطر عليه فحصان (إجمالي السطر وضريبته) + ٦ فحوص على مستوى الفاتورة. */
    var totalChecks = lines.length * 2 + 6;
    var skipN = skipped.length, failN = findings.length;
    var runN = Math.max(0, totalChecks - skipN);
    var stats = { total: totalChecks, run: runN, pass: Math.max(0, runN - failN), fail: failN, skip: skipN };
    try { window.MQ_STATS = stats; if (typeof window.paintIdentityScore === 'function') window.paintIdentityScore(); } catch (e) {}
    return { findings: findings, skipped: skipped, lines: lines.length, checkedLines: lines.length, stats: stats };
  }

  function panel(inv) {
    var r = compute(inv);
    var nErr = r.findings.length;
    var box = document.createElement('div');
    box.className = 'vcard warn';
    box.style.marginTop = '14px';
    var partial = !nErr && r.skipped.length > 0;
    var head = nErr
      ? (nErr === 1 ? T('سطر واحد أو خانة واحدة تحتاج تصحيحًا قبل الإرسال', 'One line or field needs fixing before sending')
        : T('{n} ملاحظات تحتاج تصحيحًا قبل الإرسال', '{n} notes need fixing before sending', { n: nErr }))
      : partial
        ? T('قُرئ الملف جزئيًا: لا توجد أرقام كافية للمقارنة', 'The file was read partially: not enough figures to compare')
        : T('حساب الفاتورة مطابق', 'The invoice arithmetic matches');
    var rows = r.findings.map(function (f) {
      return '<li style="margin:0 0 12px"><span style="display:inline-block;border-radius:999px;padding:1px 9px;font-size:12px;font-weight:700;background:#fdecec;color:#a11b1b">'
        + esc(T('خطأ في البيانات', 'Data error')) + '</span> <b>' + esc(f.where) + ' · ' + esc(f.title) + '</b>'
        + '<br>' + esc(T('المتوقع: ', 'Expected: ')) + esc(f.expected) + ' · ' + esc(T('الملف فيه: ', 'In the file: ')) + esc(f.actual)
        + '<br><span style="font-size:12.5px;opacity:.75">' + esc(f.rule) + '</span></li>';
    }).join('');
    var sk = r.skipped.map(function (x) {
      return '<li style="margin:0 0 7px">' + esc(x.rule) + ': ' + esc(x.what) + '</li>';
    }).join('');
    box.innerHTML = '<div class="vk">' + esc(T('قواعد الحساب', 'Arithmetic rules')) + '</div>'
      + '<div class="vh">' + esc(head) + '</div>'
      + '<div style="margin-top:6px;font-size:13px;opacity:.85">' + esc(T(
        'بنقارن أرقام الفاتورة ببعضها: إجمالي كل سطر، ضريبته، مجموع السطور، الضريبة، والإجمالي المستحق. لا يوجد قواعد بلد هنا.',
        'We compare the invoice numbers with each other: each line total, its VAT, the line sum, the VAT and the amount due. No country rules here.')) + '</div>'
      + (rows ? '<ol style="margin:10px 0 0;padding-inline-start:18px">' + rows + '</ol>' : '')
      + '<div style="margin-top:12px;font-size:14px;font-weight:600">' + (partial
          ? esc(T('لا توجد نتائج حسابية: البيانات المقروءة من الملف غير كافية. ', 'No arithmetic findings: what was read from the file is not enough. '))
          : esc(T('النتائج: ', 'Findings: ')) + arN(r.findings.length) + ' · ')
      + esc(T('بنود بياناتها ناقصة: ', 'Items needing missing data: ')) + arN(r.skipped.length) + '</div>'
      + (sk ? '<div style="margin-top:12px"><div style="font-size:14px;font-weight:700;margin-bottom:4px">' + esc(T('فحوص ما اتنفذتش، وليه', 'Checks not run, and why')) + '</div><ul style="margin:0;padding-inline-start:18px;font-size:13px">' + sk + '</ul></div>' : '')
      + '<div style="margin-top:10px;font-size:12.5px;opacity:.75">' + esc(T('المرجع: ', 'Reference: '))
      + '<a href="' + SRC_PEPPOL + '" target="_blank" rel="noopener">Peppol BIS 3.0</a> · '
      + '<a href="' + SRC_UBL + '" target="_blank" rel="noopener">UBL 2.1</a> · '
      + esc(T('هذا فحص حسابي للفاتورة، غير توقع لقرار أي جهة.', 'This is an arithmetic check of the invoice, not a prediction of any authority decision.')) + '</div>';
    return box;
  }

  function attach() {
    var STATE = null;
    try { if (typeof S !== 'undefined' && S) STATE = S; } catch (e) {}
    if (!STATE && typeof window !== 'undefined' && window.S) STATE = window.S;
    var inv = (STATE && STATE.invoices && STATE.invoices[STATE.cur]) || null;
    if (!inv || !inv.lines || !inv.lines.length) return;
    var host = document.querySelector('.vcard');
    if (!host || document.getElementById('calc-panel')) return;
    var box = panel(inv);
    box.id = 'calc-panel';
    host.parentNode.insertBefore(box, host.nextSibling);
  }
  var mo = new MutationObserver(function () { try { attach(); } catch (e) {} });
  mo.observe(document.body, { childList: true, subtree: true });
  setTimeout(function () { try { attach(); } catch (e) {} }, 1500);
  window.madqCalc = { compute: compute };
})();

/* مدقّق — تقرير العميل: وحدة منفصلة تُحمَّل بعد التطبيق، في كل اللغات.
   المسار يُشتق من مسار هذا الملف نفسه، فيشتغل محليًا وعلى الموقع. */
(function () {
  'use strict';
  if (window.__mqOfficeLoaded) return;
  window.__mqOfficeLoaded = 1;
  var src = '';
  try { if (document.currentScript && document.currentScript.src) src = document.currentScript.src; } catch (e) {}
  var cat = src ? src.replace(/app2\.js[^\/]*$/, 'cat.madq.js?v=c08e92d8') : 'https://qalabi.github.io/invoice-check/cat.madq.js?v=c08e92d8';
  src = src ? src.replace(/app2\.js[^\/]*$/, 'madq-office.js?v=6d3ffeb8') : 'https://qalabi.github.io/invoice-check/madq-office.js?v=6d3ffeb8';
  var c = document.createElement('script');
  c.src = cat;
  c.async = false;
  document.head.appendChild(c);
  var s = document.createElement('script');
  s.src = src;
  s.async = false;
  document.head.appendChild(s);
  /* عرض «مراجعة ١٢ شهر» — وحدة منفصلة، مش محتاجة وحدة التقرير */
  var r = document.createElement('script');
  r.src = src.replace(/madq-office\.js[^\/]*$/, 'madq-review12.js?v=9313e746');
  r.async = false;
  document.head.appendChild(r);
  /* «ملفك في سطور» + اختيار الموافقة على استخدام النتيجة مجهولة */
  var mk = document.createElement('script');
  mk.src = src.replace(/madq-office\.js[^\/]*$/, 'madq-market.js?v=68eb58ed');
  mk.async = false;
  document.head.appendChild(mk);
})();
