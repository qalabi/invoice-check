/* ==========================================================================
   مدقّق — مطابقة الدفعات والمستحقات، كلها في المتصفح.
   لا يوجد سيرفر ولا يوجد رفع: تقرأ دفعات من ملف (csv/xlsx/pdf) أو من لصق مباشر،
   وتطابقها مع الفواتير التي على الشاشة، وتقول مين دفع ومين ما زال عليه.
   ========================================================================== */
(function (g) {
  'use strict';
  var PAY = [], FORCED = {};

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function T(ar, en) { return (g.T ? g.T(ar, en) : ar); }
  function r2(v) { return Math.round((Number(v) || 0) * 100) / 100; }
  function money(v) { return r2(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  function num(v) {
    if (v == null) return NaN;
    var s = String(v).trim();
    if (!s) return NaN;
    // أرقام عربية/فارسية
    s = s.replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
         .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
    s = s.replace(/[٬,\s]/g, '').replace(/[^\d.\-]/g, '');
    var n = parseFloat(s);
    return isNaN(n) ? NaN : n;
  }

  function normId(s) {
    return String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9\u0621-\u064A]/g, '').replace(/^0+/, '');
  }

  function invTotal(inv) {
    var s = inv && inv.sums ? inv.sums : {};
    var vat = (s.expVat != null ? s.expVat : s.vat) || 0;
    return r2((s.net || 0) + vat);
  }
  function invNo(inv) { return String((inv.hdr && inv.hdr.invoiceNo) || '').trim(); }
  function invCust(inv) { return String((inv.hdr && inv.hdr.customer) || '').trim(); }

  var W = {
    id: ['رقم الفاتورة', 'رقم', 'فاتورة', 'invoice', 'inv', 'ref', 'reference', 'no', 'number'],
    amount: ['مبلغ', 'المدفوع', 'مدفوع', 'قيمة', 'amount', 'paid', 'payment', 'value', 'credit', 'deposit'],
    date: ['تاريخ', 'date'],
    payer: ['عميل', 'اسم', 'من', 'customer', 'payer', 'client', 'name', 'from']
  };
  function pickCol(headers, keys) {
    var hs = (headers || []).map(function (h) { return String(h == null ? '' : h).toLowerCase().trim(); });
    for (var k = 0; k < keys.length; k++) {
      for (var i = 0; i < hs.length; i++) {
        if (hs[i] && hs[i].indexOf(keys[k].toLowerCase()) >= 0) return i;
      }
    }
    return -1;
  }

  function rowsToPayments(rows) {
    rows = (rows || []).filter(function (r) { return (r || []).some(function (c) { return String(c == null ? '' : c).trim() !== ''; }); });
    if (!rows.length) return { payments: [], map: null };
    var headers = rows[0];
    var cId = pickCol(headers, W.id), cAmt = pickCol(headers, W.amount),
        cDate = pickCol(headers, W.date), cPay = pickCol(headers, W.payer);
    if (cAmt < 0) { // يمكن أول صف بيانات غير عنوان
      for (var j = 0; j < (headers || []).length; j++) { if (!isNaN(num(headers[j])) && num(headers[j]) > 0) { cAmt = j; break; } }
    }
    var start = (cAmt >= 0 && isNaN(num(headers[cAmt])) === false) ? 0 : 1;
    var out = [];
    for (var i = start; i < rows.length; i++) {
      var r = rows[i] || [];
      var amt = cAmt >= 0 ? num(r[cAmt]) : NaN;
      if (isNaN(amt) || amt === 0) continue;
      out.push({
        id: cId >= 0 ? String(r[cId] == null ? '' : r[cId]).trim() : '',
        amount: r2(Math.abs(amt)),
        date: cDate >= 0 ? String(r[cDate] == null ? '' : r[cDate]).trim() : '',
        payer: cPay >= 0 ? String(r[cPay] == null ? '' : r[cPay]).trim() : ''
      });
    }
    return { payments: out, map: { id: cId, amount: cAmt, date: cDate, payer: cPay, header: start === 1 ? headers : null } };
  }

  function textToPayments(txt) {
    var out = [];
    String(txt || '').split(/\r?\n/).forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var parts = line.split(/[,\t;|]+/).map(function (s) { return s.trim(); }).filter(function (s) { return s !== ''; });
      if (!parts.length) return;
      var amt = NaN, amtIdx = -1;
      for (var i = parts.length - 1; i >= 0; i--) { var n = num(parts[i]); if (!isNaN(n) && n !== 0) { amt = n; amtIdx = i; break; } }
      if (isNaN(amt)) return;
      var id = parts.slice(0, amtIdx).join(' ').trim();
      out.push({ id: id, amount: r2(Math.abs(amt)), date: '', payer: '' });
    });
    return out;
  }

  function reconcile(invoices, payments, forced) {
    forced = forced || {};
    var invs = (invoices || []).map(function (inv) {
      return { inv: inv, no: invNo(inv), cust: invCust(inv), total: invTotal(inv), paid: 0, matches: [] };
    });
    var byId = {}, byTotal = {};
    invs.forEach(function (x) {
      var k = normId(x.no);
      if (k) (byId[k] = byId[k] || []).push(x);
      var t = String(x.total);
      (byTotal[t] = byTotal[t] || []).push(x);
    });
    var unmatched = [], candidates = [];
    payments.forEach(function (p, pi) {
      var k = normId(p.id);
      var hit = null, how = '';
      if (forced[pi] != null && invs[forced[pi]]) { hit = invs[forced[pi]]; how = 'user'; }
      else if (k && byId[k] && byId[k].length === 1) { hit = byId[k][0]; how = 'id'; }
      else if (!k || !byId[k]) {
        var cands = (byTotal[String(p.amount)] || []).filter(function (x) { return r2(x.total - x.paid) >= p.amount - 0.005; });
        if (cands.length === 1) { hit = cands[0]; how = 'amount'; }
      }
      if (hit) { hit.paid = r2(hit.paid + p.amount); hit.matches.push({ p: p, how: how }); }
      else { unmatched.push({ p: p, i: pi }); }
    });
    // مرشّحات: غير تخمين — اقتراح للمستخدم يقرر
    unmatched.forEach(function (u) {
      var p = u.p, sugg = [];
      invs.forEach(function (x, xi) {
        var rem = r2(x.total - x.paid);
        if (rem <= 0.004) return;
        var sameCust = p.payer && x.cust && normId(p.payer).indexOf(normId(x.cust)) >= 0;
        var fitsPart = p.amount <= rem + 0.005;
        if (!fitsPart) return;
        var why = sameCust ? 'name' : (Math.abs(rem - p.amount) < 0.005 ? 'exact' : 'partial');
        if (sameCust || why === 'exact' || invs.length === 1) sugg.push({ idx: xi, inv: x, why: why, rem: rem });
      });
      if (sugg.length) candidates.push({ p: p, i: u.i, suggestions: sugg });
    });
    invs.forEach(function (x) {
      x.remaining = r2(Math.max(0, x.total - x.paid));
      x.status = x.paid <= 0.004 ? 'unpaid' : (x.remaining <= 0.004 ? 'paid' : 'partial');
    });
    var tot = invs.reduce(function (a, x) { return { invoiced: r2(a.invoiced + x.total), paid: r2(a.paid + x.paid), remaining: r2(a.remaining + x.remaining) }; }, { invoiced: 0, paid: 0, remaining: 0 });
    return { rows: invs, unmatched: unmatched, candidates: candidates, totals: tot };
  }

  function statusLabel(s) {
    if (s === 'paid') return T('مدفوعة', 'Paid');
    if (s === 'partial') return T('مدفوعة جزئيًا', 'Partly paid');
    return T('ما زال ما اتدفعتش', 'Not paid');
  }

  function csvOf(res) {
    var lines = [['invoice', 'customer', 'total', 'paid', 'remaining', 'status'].join(',')];
    res.rows.forEach(function (x) {
      lines.push([x.no, '"' + String(x.cust).replace(/"/g, '""') + '"', x.total, x.paid, x.remaining, x.status].join(','));
    });
    res.unmatched.forEach(function (u) { var p = u.p || u;
      lines.push(['"' + p.id + '"', '"' + p.payer + '"', '', p.amount, '', 'unmatched'].join(','));
    });
    return lines.join('\n');
  }

  function render() {
    var host = document.getElementById('payBody');
    if (!host) return;
    var invs = [];
    try { if (typeof S !== 'undefined' && S && S.invoices) invs = S.invoices; } catch (e) { invs = []; }
    var h = '';
    h += '<h2 style="margin:0 0 6px;font-size:22px;line-height:1.3">' + esc(T('الدفعات والمستحقات', 'Payments and what is owed')) + '</h2>';
    h += '<p class="muted" style="margin:0 0 14px">' + esc(T('ارفع كشف دفعات (csv أو xlsx أو PDF)، أو الصق سطر لكل دفعة: رقم الفاتورة والمبلغ. كل شيء تُحسب في المتصفح، لا يوجد ملف يُخرج من جهازك.', 'Load a payments file (csv, xlsx or PDF), or paste one line per payment: invoice number and amount. Everything runs in the browser; no file leaves your device.')) + '</p>';
    if (!invs.length) {
      h += '<div class="card" style="padding:14px 16px;border-left:3px solid #b45309"><b>' + esc(T('لا يوجد فواتير محمّلة', 'No invoices loaded')) + '</b> — ' + esc(T('ارفع فاتورة الأول من «ارفع الملف»، وبعدين ارجع هنا.', 'Load an invoice first with “Upload the file”, then come back.')) + '</div>';
      host.innerHTML = h; return;
    }
    h += '<div class="row" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px">';
    h += '<input id="payFile" type="file" accept=".csv,.xlsx,.xls,.pdf,text/csv" style="font:inherit;padding:7px 9px;border:1px solid #d6d3cc;border-radius:10px;background:#fff">';
    h += '<button class="btn" id="payMatch" type="button">' + esc(T('طابق الدفعات', 'Match the payments')) + '</button>';
    h += '<button class="btn ghost" id="payCsv" type="button">' + esc(T('نزّل المطابقة CSV', 'Download the reconciliation (CSV)')) + '</button>';
    h += '</div>';
    h += '<textarea id="payText" rows="3" placeholder="' + esc(T('أو الصق هنا: INV-1042, 672.50', 'Or paste here: INV-1042, 672.50')) + '" style="width:100%;font:inherit;padding:10px;border:1px solid #d6d3cc;border-radius:10px"></textarea>';
    h += '<div id="payOut" style="margin-top:14px"></div>';
    host.innerHTML = h;

    var out = document.getElementById('payOut');
    function run(payments, keepForced) {
      if (!payments.length) { out.innerHTML = '<div class="muted">' + esc(T('لا يوجد دفعات مقروءة في التي دخلته.', 'No readable payments in what you entered.')) + '</div>'; return; }
      PAY = payments;
      if (!keepForced) FORCED = {};
      var res = reconcile(invs, payments, FORCED);
      var t = res.totals;
      var html = '<div class="card" style="padding:12px 14px;margin-bottom:12px"><b>' + esc(T('الملخص', 'Summary')) + '</b> · '
        + esc(T('إجمالي الفواتير', 'Invoiced')) + ': <b>' + money(t.invoiced) + '</b> · '
        + esc(T('المدفوع', 'Paid')) + ': <b>' + money(t.paid) + '</b> · '
        + esc(T('المتبقي', 'Outstanding')) + ': <b>' + money(t.remaining) + '</b></div>';
      html += '<div style="overflow-x:auto"><table class="tbl" style="width:100%;border-collapse:collapse"><thead><tr>'
        + ['رقم الفاتورة|Invoice', 'العميل|Customer', 'الإجمالي|Total', 'المدفوع|Paid', 'المتبقي|Remaining', 'الحالة|Status']
            .map(function (c) { return '<th style="text-align:right;padding:8px;border-bottom:1px solid #dcd8d0">' + esc(T(c.split('|')[0], c.split('|')[1])) + '</th>'; }).join('')
        + '</tr></thead><tbody>';
      res.rows.forEach(function (x) {
        var color = x.status === 'paid' ? '#0f5f4a' : (x.status === 'partial' ? '#b45309' : '#9a2b2b');
        html += '<tr>'
          + '<td style="padding:8px;border-bottom:1px solid #eee" dir="ltr">' + esc(x.no || '—') + '</td>'
          + '<td style="padding:8px;border-bottom:1px solid #eee">' + esc(x.cust || '—') + '</td>'
          + '<td style="padding:8px;border-bottom:1px solid #eee" dir="ltr">' + money(x.total) + '</td>'
          + '<td style="padding:8px;border-bottom:1px solid #eee" dir="ltr">' + money(x.paid) + '</td>'
          + '<td style="padding:8px;border-bottom:1px solid #eee" dir="ltr">' + money(x.remaining) + '</td>'
          + '<td style="padding:8px;border-bottom:1px solid #eee;color:' + color + ';font-weight:600">' + esc(statusLabel(x.status)) + '</td>'
          + '</tr>';
      });
      html += '</tbody></table></div>';
      if (res.candidates && res.candidates.length) {
        html += '<div class="card" style="padding:12px 14px;margin-top:12px;border-left:3px solid #2b6cb0"><b>'
          + esc(T('مرشّحات — إنت التي تقرر', 'Candidates — you decide')) + '</b>'
          + '<div class="muted" style="margin:6px 0 10px">' + esc(T('دفعات غير متطابقة بالرقم، وربما تخص إحدى الفواتير. نحن لا نضعها وحدنا — اضغط «طبّق» إذا كان صحيحًا.', 'Payments that did not match by number, with an invoice that may belong to them. We do not apply them on our own — press Apply if it is right.')) + '</div>';
        res.candidates.forEach(function (c) {
          html += '<div style="margin:10px 0;padding:10px;border:1px solid #e6e2da;border-radius:10px">'
            + '<div dir="auto"><b>' + esc((c.p.id || T('بدون رقم', 'no number')) + ' — ' + money(c.p.amount)) + '</b>'
            + (c.p.payer ? ' · ' + esc(c.p.payer) : '') + '</div>';
          c.suggestions.forEach(function (sg) {
            var why = sg.why === 'name' ? T('اسم العميل مطابق', 'the customer name matches')
              : (sg.why === 'exact' ? T('المبلغ يساوي المتبقي بالضبط', 'the amount equals the remaining balance exactly')
              : T('المبلغ أقل من المتبقي — دفعة جزئية محتملة', 'the amount is less than the remaining balance — a possible part payment'));
            html += '<div style="margin-top:8px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">'
              + '<span dir="auto">' + esc((sg.inv.no || T('فاتورة بدون رقم', 'invoice without a number')) + (sg.inv.cust ? ' · ' + sg.inv.cust : '') + ' · ' + T('متبقي', 'remaining') + ' ' + money(sg.rem)) + '</span>'
              + '<span class="muted">' + esc(why) + '</span>'
              + '<button class="btn ghost sm" type="button" data-pi="' + c.i + '" data-ii="' + sg.idx + '">' + esc(T('طبّق', 'Apply')) + '</button>'
              + '</div>';
          });
          html += '</div>';
        });
        html += '</div>';
      }
      if (res.unmatched.length) {
        html += '<div class="card" style="padding:12px 14px;margin-top:12px;border-left:3px solid #b45309"><b>' + esc(T('دفعات ما اتطابقتش', 'Payments that did not match')) + ' (' + res.unmatched.length + ')</b><ul style="margin:8px 0 0;padding-inline-start:20px">'
          + res.unmatched.map(function (u) { return '<li dir="auto">' + esc(((u.p && u.p.id) || T('بدون رقم', 'no number')) + ' — ' + money(u.p ? u.p.amount : 0)) + '</li>'; }).join('')
          + '</ul><div class="muted" style="margin-top:6px">' + esc(T('لا نخمّن: الدفعة التي غير متأكدين منها تظهر هنا وغير تُحسب على أي فاتورة.', 'We do not guess: a payment we are not sure about shows here and is not counted against any invoice.')) + '</div></div>';
      }
      out.innerHTML = html;
      Array.prototype.forEach.call(out.querySelectorAll('button[data-pi]'), function (b) {
        b.onclick = function () {
          FORCED[Number(b.getAttribute('data-pi'))] = Number(b.getAttribute('data-ii'));
          run(PAY, true);
        };
      });
      var btn = document.getElementById('payCsv');
      if (btn) btn.onclick = function () {
        var blob = new Blob(['\uFEFF' + csvOf(res)], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'reconciliation.csv';
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      };
    }

    document.getElementById('payMatch').onclick = function () {
      var txt = (document.getElementById('payText') || {}).value || '';
      run(textToPayments(txt));
    };
    document.getElementById('payFile').onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      out.innerHTML = '<div class="muted">' + esc(T('بقرا الملف…', 'Reading the file…')) + '</div>';
      (async function () {
        try {
          var wb = await g.readWorkbook(f);
          if (!wb || wb.error) { out.innerHTML = '<div class="muted">' + esc((wb && wb.error) || T('غير قادر أقرا الملف.', 'I cannot read this file.')) + '</div>'; return; }
          var rows = [];
          (wb.sheets || []).forEach(function (sh) { rows = rows.concat(sh.rows || []); });
          var parsed = rowsToPayments(rows);
          run(parsed.payments);
        } catch (err) {
          out.innerHTML = '<div class="muted">' + esc(T('حصلت مشكلة في قراءة الملف.', 'Something went wrong reading the file.')) + '</div>';
        }
      })();
    };
  }

  g.MADQ_PAY = { render: render, reconcile: reconcile, rowsToPayments: rowsToPayments, textToPayments: textToPayments, version: 1 };
})(typeof window !== 'undefined' ? window : this);
