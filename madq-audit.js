/* مدقّق — التقرير الموحّد (المحرك).
   ملف واحد يرفعه صاحب الشركة → تقرير واحد بيجمع اللي الأقسام بتقوله، بدل ما يفتح ١١ أداة.

   تلات قواعد ثابتة:
   ١) كل رقم يقول جا من أنهي سطر في الملف (rowNo). لا يوجد رقم من غير مصدر.
   ٢) الخانة الفاضية بتتكتب «ناقص» — مش صفر. الصفر الكاذب أسوأ من الخطأ الظاهر.
   ٣) جملة واحدة لكل بند؛ التفاصيل بتفتح لما يدوس.

   ما بيحسبش حاجة من برّه الملف: لا يوجد أسعار سوق، لا يوجد نسب مفترضة. */
(function () {
  'use strict';

  var T = function (ar, en) { return (typeof window.T === 'function') ? window.T(ar, en) : ar; };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function isNum(v) { return v != null && v !== '' && isFinite(Number(v)); }
  function n2(v) { return isNum(v) ? Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—'; }
  function missing() { return T('ناقص', 'missing'); }
  function rowsLabel(list) {
    var r = list.slice(0, 6).map(function (x) { return '#' + x; });
    if (list.length > 6) r.push('+' + (list.length - 6));
    return r.join(' · ');
  }

  /* items: [{key,title,status,value,note,evidence:[{label,value,where}]}]
     status: ok | warn | bad | missing */
  function build(inv) {
    if (!inv) return { items: [], source: null };
    var lines = Array.isArray(inv.lines) ? inv.lines : [];
    var hdr = inv.hdr || {};
    var items = [];
    var first = lines.length ? lines[0].rowNo : null;
    var last = lines.length ? lines[lines.length - 1].rowNo : null;

    /* ١) الأساس: كام سطر وامتى */
    items.push({
      key: 'lines',
      title: T('الملف فيه ' + lines.length + ' سطر بضاعة، من السطر ' + (first || '—') + ' للسطر ' + (last || '—') + '.',
               'The file has ' + lines.length + ' item rows, from row ' + (first || '—') + ' to row ' + (last || '—') + '.'),
      status: lines.length ? 'ok' : 'missing',
      value: String(lines.length),
      note: lines.length ? '' : T('لا توجد سطور مقروءة، فالتقرير كله واقف على ده.', 'No rows were read, so the whole report depends on this.'),
      evidence: [{ label: T('السطور', 'Rows'), value: lines.length + ' ' + T('سطر', 'rows'), where: first ? '#' + first + '–#' + last : '—' }]
    });

    /* ٢) سطور بلا كود صنف */
    var noCode = lines.filter(function (l) { return !l.code; }).map(function (l) { return l.rowNo; });
    items.push({
      key: 'code',
      title: noCode.length
        ? T(noCode.length + ' سطر من غير كود صنف.', noCode.length + ' rows have no item code.')
        : T('كل السطور عندها كود صنف.', 'Every row has an item code.'),
      status: noCode.length ? 'warn' : 'ok',
      value: noCode.length ? String(noCode.length) : '0',
      note: noCode.length ? T('السطور دي ما اتحسبتش ناقصة رقم — بس مينفعش تتطابق مع المخزون من غير كود.', 'These rows are not counted as a number — but they cannot be matched to stock without a code.') : '',
      evidence: noCode.length ? [{ label: T('سطور بلا كود', 'Rows without a code'), value: String(noCode.length), where: rowsLabel(noCode) }] : []
    });

    /* ٣) كمية أو سعر ناقص — «ناقص» مش صفر */
    var noQty = lines.filter(function (l) { return !isNum(l.qty); }).map(function (l) { return l.rowNo; });
    var noPrice = lines.filter(function (l) { return !isNum(l.price); }).map(function (l) { return l.rowNo; });
    if (noQty.length || noPrice.length) {
      items.push({
        key: 'qtyprice',
        title: T((noQty.length ? noQty.length + ' سطر بلا كمية' : '') + (noQty.length && noPrice.length ? ' و' : '') + (noPrice.length ? noPrice.length + ' سطر بلا سعر وحدة' : '') + '.',
                 (noQty.length ? noQty.length + ' rows without a quantity' : '') + (noQty.length && noPrice.length ? ' and ' : '') + (noPrice.length ? noPrice.length + ' rows without a unit price' : '') + '.'),
        status: 'missing',
        value: String(Array.from(new Set(noQty.concat(noPrice))).length),
        note: T('هذه الخانات كُتبت «ناقص» ولم تُحسب صفرًا، فمجموع السطور أدناه لا يتضمنها.', 'These cells are marked missing and not counted as zero, so the line total below does not include them.'),
        evidence: [
          noQty.length ? { label: T('كمية ناقصة', 'Missing quantity'), value: String(noQty.length), where: rowsLabel(noQty) } : null,
          noPrice.length ? { label: T('سعر ناقص', 'Missing unit price'), value: String(noPrice.length), where: rowsLabel(noPrice) } : null
        ].filter(Boolean)
      });
    }

    /* ٤) مجموع السطور مقابل صافي الفاتورة */
    var sumLt = 0, counted = 0;
    lines.forEach(function (l) { if (isNum(l.lt)) { sumLt += Number(l.lt); counted++; } });
    var statedNet = isNum(hdr.statedNet) ? Number(hdr.statedNet) : null;
    if (statedNet == null) {
      items.push({
        key: 'net',
        title: T('صافي الفاتورة غير مكتوب في الملف.', 'The invoice net total is not in the file.'),
        status: 'missing',
        value: missing(),
        note: T('مجموع السطور التي قُرئت:  ' + n2(sumLt) + ' من ' + counted + ' سطر. لا يمكن القول بمطابقة ولا بمخالفة من دون الرقم الذي في الفاتورة.', 'Read line total: ' + n2(sumLt) + ' across ' + counted + ' rows. It cannot be called matching or different without the invoice figure.'),
        evidence: [{ label: T('مجموع السطور', 'Sum of lines'), value: n2(sumLt), where: counted + ' ' + T('سطر فيه إجمالي', 'rows with a total') }]
      });
    } else if (!counted) {
      items.push({
        key: 'net', title: T('الملف فيه صافي الفاتورة (' + n2(statedNet) + ') بس لا يوجد إجمالي على مستوى السطر.', 'The file has an invoice net (' + n2(statedNet) + ') but no per-row total.'),
        status: 'missing', value: missing(), note: '',
        evidence: [{ label: T('صافي الفاتورة', 'Invoice net'), value: n2(statedNet), where: T('من رأس الفاتورة', 'from the invoice header') }]
      });
    } else {
      var diff = Math.round((sumLt - statedNet) * 100) / 100;
      items.push({
        key: 'net',
        title: Math.abs(diff) < 0.02
          ? T('مجموع السطور يساوي صافي الفاتورة (' + n2(sumLt) + ').', 'The line total equals the invoice net (' + n2(sumLt) + ').')
          : T('مجموع السطور (' + n2(sumLt) + ') مختلف عن صافي الفاتورة (' + n2(statedNet) + ') بفرق ' + n2(diff) + '.', 'The line total (' + n2(sumLt) + ') differs from the invoice net (' + n2(statedNet) + ') by ' + n2(diff) + '.'),
        status: Math.abs(diff) < 0.02 ? 'ok' : 'bad',
        value: n2(diff),
        note: '',
        evidence: [
          { label: T('مجموع السطور', 'Sum of lines'), value: n2(sumLt), where: counted + ' ' + T('سطر', 'rows') },
          { label: T('صافي الفاتورة', 'Invoice net'), value: n2(statedNet), where: T('من رأس الفاتورة', 'from the invoice header') }
        ]
      });
    }

    /* ٥) ضريبة السطور مقابل ضريبة الفاتورة */
    var sumVat = 0, vatRows = 0;
    lines.forEach(function (l) { if (isNum(l.lv)) { sumVat += Number(l.lv); vatRows++; } });
    var statedVat = isNum(hdr.statedVat) ? Number(hdr.statedVat) : null;
    if (!vatRows && statedVat == null) {
      items.push({
        key: 'vat', title: T('الملف مفيهوش ضريبة لا في السطور ولا في الإجمالي.', 'The file has no VAT, neither on rows nor in the total.'),
        status: 'missing', value: missing(), note: '', evidence: []
      });
    } else if (statedVat == null) {
      items.push({
        key: 'vat', title: T('ضريبة الفاتورة مش مكتوبة في الملف (فيه ضريبة سطور بس).', 'The invoice VAT total is not in the file (only row VAT).'),
        status: 'missing', value: missing(),
        note: T('مجموع ضريبة السطور: ' + n2(sumVat) + '.', 'Sum of row VAT: ' + n2(sumVat) + '.'),
        evidence: [{ label: T('ضريبة السطور', 'Row VAT'), value: n2(sumVat), where: vatRows + ' ' + T('سطر', 'rows') }]
      });
    } else if (!vatRows) {
      /* ضريبة الإجمالي موجودة بس لا يوجد ضريبة على مستوى السطر — ده «ناقص» مش «مخالف» */
      items.push({
        key: 'vat', title: T('الملف فيه ضريبة إجمالي (' + n2(statedVat) + ') بس لا يوجد ضريبة على مستوى السطر.', 'The file has a VAT total (' + n2(statedVat) + ') but no per-row VAT.'),
        status: 'missing', value: missing(),
        note: T('مينفعش نقول مطابق ولا مخالف من غير ضريبة السطور.', 'It cannot be called matching or different without the row VAT.'),
        evidence: [{ label: T('ضريبة الفاتورة', 'Invoice VAT'), value: n2(statedVat), where: T('من رأس الفاتورة', 'from the invoice header') }]
      });
    } else {
      var vdiff = Math.round((sumVat - statedVat) * 100) / 100;
      items.push({
        key: 'vat',
        title: Math.abs(vdiff) < 0.02
          ? T('ضريبة السطور مطابقة لضريبة الفاتورة (' + n2(sumVat) + ').', 'Row VAT matches the invoice VAT (' + n2(sumVat) + ').')
          : T('ضريبة السطور (' + n2(sumVat) + ') مختلفة عن ضريبة الفاتورة (' + n2(statedVat) + ') بفرق ' + n2(vdiff) + '.', 'Row VAT (' + n2(sumVat) + ') differs from the invoice VAT (' + n2(statedVat) + ') by ' + n2(vdiff) + '.'),
        status: Math.abs(vdiff) < 0.02 ? 'ok' : 'bad',
        value: n2(vdiff), note: '',
        evidence: [
          { label: T('ضريبة السطور', 'Row VAT'), value: n2(sumVat), where: vatRows + ' ' + T('سطر', 'rows') },
          { label: T('ضريبة الفاتورة', 'Invoice VAT'), value: n2(statedVat), where: T('من رأس الفاتورة', 'from the invoice header') }
        ]
      });
    }

    /* ٦) كود مكرر في أكتر من سطر */
    var byCode = {};
    lines.forEach(function (l) { if (l.code) (byCode[l.code] = byCode[l.code] || []).push(l.rowNo); });
    var dups = Object.keys(byCode).filter(function (k) { return byCode[k].length > 1; });
    items.push({
      key: 'dups',
      title: dups.length
        ? T(dups.length + ' كود صنف متكرر في أكتر من سطر.', dups.length + ' item codes repeat across rows.')
        : T('لا يوجد كود صنف متكرر.', 'No item code repeats.'),
      status: dups.length ? 'warn' : 'ok',
      value: String(dups.length),
      note: '',
      evidence: dups.slice(0, 8).map(function (k) {
        return { label: k, value: byCode[k].length + ' ' + T('سطر', 'rows'), where: rowsLabel(byCode[k]) };
      })
    });

    /* ٧) تاريخ الفاتورة */
    items.push({
      key: 'date',
      title: hdr.date ? T('تاريخ الفاتورة: ' + hdr.date + '.', 'Invoice date: ' + hdr.date + '.')
                      : T('تاريخ الفاتورة غير موجود في الملف.', 'The invoice date is not in the file.'),
      status: hdr.date ? 'ok' : 'missing',
      value: hdr.date || missing(),
      note: hdr.date ? '' : T('من غير تاريخ ما ينفعش نحسب تأخير ولا استحقاق.', 'Without a date, no ageing or due date can be computed.'),
      evidence: hdr.date ? [{ label: T('التاريخ', 'Date'), value: hdr.date, where: T('من رأس الفاتورة', 'from the invoice header') }] : []
    });

    /* ٨) الرقم الضريبي للعميل */
    items.push({
      key: 'taxno',
      title: hdr.taxNo ? T('الرقم الضريبي للعميل موجود.', 'The customer tax number is present.')
                       : T('الرقم الضريبي للعميل ناقص.', 'The customer tax number is missing.'),
      status: hdr.taxNo ? 'ok' : 'missing',
      value: hdr.taxNo || missing(),
      note: '',
      evidence: hdr.taxNo ? [{ label: T('الرقم الضريبي', 'Tax number'), value: hdr.taxNo, where: T('من رأس الفاتورة', 'from the invoice header') }] : []
    });

    return {
      items: items,
      source: { file: inv.fileName || '', sheet: inv.sheetName || '', rows: lines.length }
    };
  }

  /* ---------- الدفعة: تقرير لكل فاتورة + ملخص ---------- */
  function labelOf(inv, i) {
    var no = (inv.hdr && (inv.hdr.invoiceNo || inv.hdr.invoiceNo === 0)) ? inv.hdr.invoiceNo : '';
    var name = inv.fileName || ('#' + (i + 1));
    return (no ? no + ' · ' : '') + name;
  }

  function buildBatch(invoices) {
    var list = (invoices || []).map(function (inv, i) {
      var r = build(inv);
      var c = { ok: 0, warn: 0, bad: 0, missing: 0 };
      r.items.forEach(function (it) { c[it.status] = (c[it.status] || 0) + 1; });
      return { label: labelOf(inv, i), items: r.items, counts: c, source: r.source };
    });
    var sum = { files: list.length, ok: 0, warn: 0, bad: 0, missing: 0, clean: 0 };
    list.forEach(function (x) {
      sum.ok += x.counts.ok; sum.warn += x.counts.warn; sum.bad += x.counts.bad; sum.missing += x.counts.missing;
      if (!x.counts.bad && !x.counts.missing) sum.clean++;
    });
    return { summary: sum, per: list };
  }

  /* ---------- الرسم ---------- */
  var STATUS_TXT = {
    ok: function () { return T('سليم', 'ok'); },
    warn: function () { return T('يحتاج مراجعة', 'review'); },
    bad: function () { return T('مخالف', 'mismatch'); },
    missing: function () { return T('ناقص', 'missing'); }
  };

  function render() {
    if (typeof document === 'undefined') return;
    var host = document.getElementById('auditOut');
    if (!host) return;
    var invs = (typeof S !== 'undefined' && S && S.invoices) ? S.invoices : [];
    if (!invs.length) { host.innerHTML = ''; return; }
    if (invs.length > 1) return renderBatch(host, invs);
    var inv = invs[(typeof S !== 'undefined' && S.cur) || 0] || invs[0];
    var r = build(inv);
    var counts = { ok: 0, warn: 0, bad: 0, missing: 0 };
    r.items.forEach(function (i) { counts[i.status] = (counts[i.status] || 0) + 1; });

    var head = '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
      '<h2 class="sec">' + esc(T('التقرير الموحّد', 'Unified report')) + '</h2>' +
      '<span class="chip info">' + esc(T('كل رقم متتبَّع لسطره', 'Every figure traced to its row')) + '</span></div>' +
      '<div class="muted" style="font-size:12.5px;margin:6px 0 10px">' +
      esc(T('من ملف واحد: ' + (r.source.file || '') + (r.source.sheet ? ' · ' + r.source.sheet : '') + '. ' +
             counts.bad + ' مخالف · ' + counts.missing + ' ناقص · ' + counts.warn + ' للمراجعة · ' + counts.ok + ' سليم.',
             'From one file: ' + (r.source.file || '') + (r.source.sheet ? ' · ' + r.source.sheet : '') + '. ' +
             counts.bad + ' mismatch · ' + counts.missing + ' missing · ' + counts.warn + ' to review · ' + counts.ok + ' ok.')) + '</div>';

    var body = r.items.map(function (i) {
      var ev = (i.evidence || []).map(function (e) {
        return '<tr><td>' + esc(e.label) + '</td><td style="text-align:start">' + esc(e.value) + '</td><td class="muted">' + esc(e.where) + '</td></tr>';
      }).join('');
      return '<div class="audit-item" style="border-top:1px solid var(--line-2,#e6e8ec);padding:10px 0">' +
        '<div style="display:flex;gap:8px;align-items:flex-start">' +
        '<span class="chip ' + (i.status === 'ok' ? 'ok' : i.status === 'bad' ? 'err' : i.status === 'missing' ? 'warn' : 'info') + '">' + esc(STATUS_TXT[i.status]()) + '</span>' +
        '<div style="flex:1"><div>' + esc(i.title) + '</div>' +
        (i.note ? '<div class="muted" style="font-size:12px;margin-top:2px">' + esc(i.note) + '</div>' : '') +
        (ev ? '<details style="margin-top:6px"><summary style="cursor:pointer;font-size:12.5px">' + esc(T('من أين الرقم', 'Where the figure comes from')) + '</summary>' +
              '<table class="tbl" style="margin-top:6px"><thead><tr><th>' + esc(T('البند', 'Item')) + '</th><th>' + esc(T('القيمة', 'Value')) + '</th><th>' + esc(T('المصدر في الملف', 'Source in the file')) + '</th></tr></thead><tbody>' + ev + '</tbody></table></details>' : '') +
        '</div></div></div>';
    }).join('');

    host.innerHTML = '<div class="card" style="padding:14px 16px">' + head + body + '</div>';
  }

  function itemRow(i) {
    var ev = (i.evidence || []).map(function (e) {
      return '<tr><td>' + esc(e.label) + '</td><td style="text-align:start">' + esc(e.value) + '</td><td class="muted">' + esc(e.where) + '</td></tr>';
    }).join('');
    return '<div class="audit-item" style="border-top:1px solid var(--line-2,#e6e8ec);padding:8px 0">' +
      '<div style="display:flex;gap:8px;align-items:flex-start">' +
      '<span class="chip ' + (i.status === 'ok' ? 'ok' : i.status === 'bad' ? 'err' : i.status === 'missing' ? 'warn' : 'info') + '">' + esc(STATUS_TXT[i.status]()) + '</span>' +
      '<div style="flex:1"><div>' + esc(i.title) + '</div>' +
      (i.note ? '<div class="muted" style="font-size:12px;margin-top:2px">' + esc(i.note) + '</div>' : '') +
      (ev ? '<details style="margin-top:6px"><summary style="cursor:pointer;font-size:12.5px">' + esc(T('من أين الرقم', 'Where the figure comes from')) + '</summary>' +
            '<table class="tbl" style="margin-top:6px"><thead><tr><th>' + esc(T('البند', 'Item')) + '</th><th>' + esc(T('القيمة', 'Value')) + '</th><th>' + esc(T('المصدر في الملف', 'Source in the file')) + '</th></tr></thead><tbody>' + ev + '</tbody></table></details>' : '') +
      '</div></div></div>';
  }

  function renderBatch(host, invs) {
    var b = buildBatch(invs);
    var s = b.summary;
    var head = '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
      '<h2 class="sec">' + esc(T('التقرير الموحّد للدفعة', 'Unified batch report')) + '</h2>' +
      '<span class="chip info">' + esc(T('كل رقم متتبَّع لسطره', 'Every figure traced to its row')) + '</span></div>' +
      '<div class="muted" style="font-size:12.5px;margin:6px 0 10px">' +
      esc(T(s.files + ' فاتورة في الدفعة · ' + s.clean + ' سليمة بالكامل · ' + s.bad + ' مخالف · ' + s.missing + ' ناقص · ' + s.warn + ' للمراجعة.',
             s.files + ' invoices in the batch · ' + s.clean + ' fully clean · ' + s.bad + ' mismatch · ' + s.missing + ' missing · ' + s.warn + ' to review.')) + '</div>';

    var body = b.per.map(function (x) {
      var open = (x.counts.bad || x.counts.missing) ? ' open' : '';
      return '<details class="audit-inv" style="border-top:1px solid var(--line-2,#e6e8ec);padding:8px 0"' + open + '>' +
        '<summary style="cursor:pointer;display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
        '<strong>' + esc(x.label) + '</strong>' +
        '<span class="chip ' + (x.counts.bad ? 'err' : x.counts.missing ? 'warn' : 'ok') + '">' +
        esc(T(x.counts.bad + ' مخالف · ' + x.counts.missing + ' ناقص · ' + x.counts.warn + ' للمراجعة · ' + x.counts.ok + ' سليم',
               x.counts.bad + ' mismatch · ' + x.counts.missing + ' missing · ' + x.counts.warn + ' to review · ' + x.counts.ok + ' ok')) +
        '</span></summary>' + x.items.map(itemRow).join('') + '</details>';
    }).join('');

    host.innerHTML = '<div class="card" style="padding:14px 16px">' + head + body + '</div>';
  }

  window.MQ_AUDIT = { build: build, buildBatch: buildBatch, render: render };

  if (typeof document !== 'undefined') {
    var lastSig = '';
    function tick() {
      var inv = (typeof S !== 'undefined' && S && S.invoices && S.invoices[S.cur]) ? S.invoices[S.cur] : null;
      var sig = inv ? (inv.id + '|' + (inv.lines ? inv.lines.length : 0) + '|' + (inv.checkedAt || '')) : '';
      if (sig !== lastSig) { lastSig = sig; try { render(); } catch (e) {} }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setInterval(tick, 1200); });
    else setInterval(tick, 1200);
  }
})();
