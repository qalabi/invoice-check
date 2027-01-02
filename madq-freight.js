/* ============================================================
   مدقق — إضافتان:
   1) فواتير الشحن: فاتورة الناقل مقابل ورقة الأسعار المتفق عليها.
   2) اقتراح كود HS من جدول تعريفة رسمي (اقتراح غير تصنيف معتمد).
   كل الحساب في المتصفح. لا يوجد ملف يُخرج من الجهاز.
   ============================================================ */
(function () {
  'use strict';

  var SAMPLE_INV = [
    'invoice_no,date,line,description,charge,qty,unit,rate,amount,currency',
    'FF-2026-118,2026-12-10,1,Ocean freight 40HC,ocean_freight,2,container,1850,3700,USD',
    'FF-2026-118,2026-12-10,2,BAF fuel surcharge,baf,2,container,320,640,USD',
    'FF-2026-118,2026-12-10,3,Documentation fee,doc_fee,1,shipment,85,85,USD',
    'FF-2026-118,2026-12-10,4,Customs clearance,customs_clearance,1,shipment,150,150,USD',
    'FF-2026-118,2026-12-10,5,Terminal handling,thc,2,container,210,460,USD',
    'FF-2026-118,2026-12-10,6,Container detention,detention,3,day,45,135,USD',
    'FF-2026-118,2026-12-10,7,Warehouse handling,warehouse_handling,1,shipment,120,120,USD',
    'FF-2026-118,2026-12-10,8,Warehouse handling,warehouse_handling,1,shipment,120,120,USD',
    'FF-2026-118,2026-12-10,9,Inland delivery,delivery,1,shipment,380,380,USD',
    'FF-2026-118,2026-12-10,10,Weighing,weighing,1,shipment,25,25,USD',
    'FF-2026-118,2026-12-10,11,VGM certificate,vgm,1,shipment,30,30,USD',
    'FF-2026-118,2026-12-10,12,Documentation fee,doc_fee,1,shipment,85,85,USD',
    'FF-2026-118,2026-12-10,13,Agency fee (EU),agency_fee,1,shipment,145,145,EUR'
  ].join('\n');

  var SAMPLE_RATE = [
    'charge,unit,rate,currency',
    'ocean_freight,container,1750,USD',
    'baf,container,320,USD',
    'doc_fee,shipment,65,USD',
    'thc,container,210,USD',
    'delivery,shipment,380,USD',
    'weighing,shipment,25,USD',
    'vgm,shipment,30,USD',
    'agency_fee,shipment,110,EUR'
  ].join('\n');

  var KIND = {
    data:      { ar: 'بيانات ناقصة',          en: 'Missing data',       note: 'البند أو الكمية غير موجودين، فلا يوجد حكم على الحساب.', noteEn: 'The charge or the quantity is missing, so the arithmetic cannot be judged.' },
    arith:     { ar: 'خطأ حسابي',            en: 'Arithmetic error',   note: 'الكمية × السعر غير مطابقة للمبلغ. مؤكد.', noteEn: 'Quantity × rate does not match the amount. This one is certain.' },
    rate:      { ar: 'فرق سعر',              en: 'Rate difference',    note: 'السعر المحسوب مختلف عن المتفق. راجع العقد.', noteEn: 'The billed rate differs from the agreed one. Check the contract.' },
    unagreed:  { ar: 'بند غير في الاتفاق',    en: 'Not in agreement',   note: 'ممكن خدمة إضافية طلبتها، أو بند من غير موافقة.', noteEn: 'It may be an extra service you asked for, or a charge with no approval.' },
    duplicate: { ar: 'تكرار محتمل',          en: 'Possible duplicate', note: 'نفس الوصف والكمية والمبلغ في سطرين.', noteEn: 'Same description, quantity and amount on two lines.' }
  };

  var isEN = function () {
    try { return document.documentElement.getAttribute('lang') === 'en'; } catch (e) { return false; }
  };
  var L = function (ar, en, vars) {
    var s = (window.MQ_I18N && window.MQ_I18N.tr) ? window.MQ_I18N.tr(ar, en == null ? ar : en) : (isEN() ? (en == null ? ar : en) : ar);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(String(vars[k])); });
    return s;
  };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  };
  var num = function (v) {
    var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
    return isNaN(n) ? 0 : n;
  };
  var money = function (n) { return Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: 2 }); };

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    var rows = [], row = [], cur = '', q = false;
    text = String(text).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else { q = false; } }
        else { cur += c; }
      } else if (c === '"') { q = true; }
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else { cur += c; }
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
  }

  function toObjs(rows) {
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return String(h).trim().toLowerCase(); });
    return rows.slice(1).map(function (r) {
      var o = {};
      head.forEach(function (h, i) { o[h] = r[i] == null ? '' : String(r[i]).trim(); });
      return o;
    });
  }

  function readTable(file) {
    return new Promise(function (ok, fail) {
      var name = (file.name || '').toLowerCase();
      var rd = new FileReader();
      if (/\.(csv|txt)$/.test(name)) {
        rd.onload = function () { try { ok(parseCSV(rd.result)); } catch (e) { fail(e); } };
        rd.readAsText(file, 'utf-8');
        return;
      }
      rd.onload = function () {
        if (!window.loadXLSX) { fail(new Error('xlsx')); return; }
        window.loadXLSX().then(function (XLSX) {
          var wb = XLSX.read(new Uint8Array(rd.result), { type: 'array' });
          var ws = wb.Sheets[wb.SheetNames[0]];
          var aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
          ok(aoa.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); }));
        }).catch(fail);
      };
      rd.onerror = fail;
      rd.readAsArrayBuffer(file);
    });
  }

  /* ---------- الحساب ---------- */
  function analyse(invRows, rateRows) {
    var inv = toObjs(invRows), rates = {};
    toObjs(rateRows).forEach(function (r) {
      var k = String(r.charge || '').trim().toLowerCase();
      if (k) rates[k] = { rate: num(r.rate), currency: String(r.currency || '').trim().toUpperCase() };
    });

    var seen = {}, findings = [], billed = {}, expected = {}, currencies = [];

    inv.forEach(function (r) {
      var cur = (String(r.currency || '').trim().toUpperCase()) || 'USD';
      if (currencies.indexOf(cur) < 0) currencies.push(cur);
      if (billed[cur] == null) { billed[cur] = 0; expected[cur] = 0; }

      var line = r.line || '', charge = String(r.charge || '').trim(), key = charge.toLowerCase();
      var desc = String(r.description || charge || '').trim();
      var qty = num(r.qty), rate = num(r.rate), amount = num(r.amount);
      billed[cur] += amount;

      if (!charge || qty <= 0) {
        findings.push({ line: line, name: desc, kind: 'data', cur: cur, amount: amount,
          detail: L('سطر {n}: بيانات ناقصة (بند أو كمية)', 'Line {n}: missing data (charge or quantity)', { n: line }) });
        return;
      }

      var dupKey = [desc.toLowerCase(), qty, amount.toFixed(2)].join('|');
      var isDup = !!seen[dupKey];
      seen[dupKey] = true;

      var agreed = rates[key];
      if (!agreed) {
        findings.push({ line: line, name: desc, kind: 'unagreed', cur: cur, amount: amount,
          detail: L('سطر {n}: لا يوجد له سعر في ورقة الاتفاق', 'Line {n}: no agreed rate for this charge', { n: line }) });
        return;
      }
      if (isDup) {
        findings.push({ line: line, name: desc, kind: 'duplicate', cur: cur, amount: amount,
          detail: L('سطر {n}: نفس الوصف والكمية والمبلغ مثل سطر سابق', 'Line {n}: same description, quantity and amount as an earlier line', { n: line }) });
        return;
      }
      expected[cur] += agreed.rate * qty;

      if (Math.abs(rate - agreed.rate) > 0.005) {
        findings.push({ line: line, name: desc, kind: 'rate', cur: cur, amount: (rate - agreed.rate) * qty,
          detail: L('سطر {n}: المحسوب {billed} والمتفق {agreed}، الكمية {qty}',
                    'Line {n}: billed {billed}, agreed {agreed}, quantity {qty}',
                    { n: line, billed: money(rate), agreed: money(agreed.rate), qty: qty }) });
      }
      var calc = qty * rate;
      if (Math.abs(amount - calc) > 0.01) {
        findings.push({ line: line, name: desc, kind: 'arith', cur: cur, amount: amount - calc,
          detail: L('سطر {n}: المبلغ {amount}، والكمية {qty} بسعر {rate} أي {calc}',
                    'Line {n}: amount {amount}, but {qty} at {rate} is {calc}',
                    { n: line, amount: money(amount), qty: qty, rate: money(rate), calc: money(calc) }) });
      }
    });

    return { findings: findings, billed: billed, expected: expected, currencies: currencies, lines: inv.length };
  }

  function totalOf(findings, kind, cur) {
    return findings.filter(function (f) { return f.kind === kind && f.cur === cur; })
      .reduce(function (s, f) { return s + f.amount; }, 0);
  }

  /* ---------- الرسم ---------- */
  function render(res, host, demo) {
    var cur = res.currencies;
    var pair = function (obj) {
      var parts = cur.map(function (c) { return money(obj[c] || 0) + ' ' + c; });
      return '<bdi dir="ltr">' + esc(parts.join(' · ')) + '</bdi>';
    };
    var nFind = function (n) {
      if (n === 1) return L('ملاحظة واحدة', 'finding');
      if (n === 2) return L('ملاحظتان', 'findings');
      if (n >= 3 && n <= 10) return L('ملاحظات', 'findings');
      return L('ملاحظة', 'findings');
    };
    var review = {};
    cur.forEach(function (c) { review[c] = (res.billed[c] || 0) - (res.expected[c] || 0); });

    var html = '';
    if (demo) html += '<div class="frnote warn"><b>' + L(
      'هذه عيّنة وهمية للتوضيح فقط — الأرقام غير من فاتورة حقيقية وغير الخاصة حد.',
      'This is a made-up demo sample only: the numbers are not from a real invoice and belong to no one.'
    ) + '</b></div>';
    html += '<div class="frstats">';
    html += '<div class="frstat"><b>' + res.lines + '</b><span>' + L('سطر في الفاتورة', 'lines on the invoice') + '</span></div>';
    html += '<div class="frstat"><b>' + res.findings.length + '</b><span>' + nFind(res.findings.length) + '</span></div>';
    html += '<div class="frstat"><b>' + pair(res.billed) + '</b><span>' + L('إجمالي الفاتورة', 'invoice total') + '</span></div>';
    html += '<div class="frstat"><b>' + pair(review) + '</b><span>' + L('للمراجعة (غير مسترد)', 'to review (not a refund)') + '</span></div>';
    html += '</div>';

    html += '<div class="frnote">' + L(
      'الفرق كله «للمراجعة» غير مبلغ مسترد. المؤكد هو الخطأ الحسابي فقط؛ فروق الأسعار والبنود غير في الاتفاق والتكرار تحتاج مراجعة أو موافقة.',
      'Every difference is “to review”, not a refund. Only arithmetic errors are certain; rate differences, unagreed charges and duplicates need checking or approval.'
    ) + '</div>';

    if (!res.findings.length) {
      html += '<div class="frnote ok">' + L('لا توجد ملاحظات: كل بند مطابق للسعر المتفق عليه وحساباته صح.', 'No findings: every charge matches the agreed rate and its arithmetic.') + '</div>';
    } else {
      ['data', 'arith', 'rate', 'unagreed', 'duplicate'].forEach(function (k) {
        var group = res.findings.filter(function (f) { return f.kind === k; });
        if (!group.length) return;
        html += '<h3 class="frsec">' + esc(L(KIND[k].ar, KIND[k].en)) + ' <span class="frmuted">— ' + esc(L(KIND[k].note, KIND[k].noteEn)) + '</span></h3>';
        html += '<div class="frtable"><table><thead><tr>'
             + '<th>' + L('سطر', 'Line') + '</th><th>' + L('البند', 'Charge') + '</th><th>' + L('التفاصيل', 'Detail') + '</th><th>' + L('المبلغ', 'Amount') + '</th>'
             + '</tr></thead><tbody>';
        group.forEach(function (f) {
          html += '<tr><td>' + esc(f.line) + '</td><td>' + esc(f.name) + '</td><td>' + esc(f.detail) + '</td>'
               + '<td class="frnum">' + esc(money(f.amount)) + ' ' + esc(f.cur) + '</td></tr>';
        });
        html += '</tbody></table></div>';
      });
    }

    html += '<div class="frmuted frfoot">' + L(
      'الملفات تُقرأ في المتصفح فقط. الأداة بتقارن بالورقة التي رفعتها؛ لو الورقة نفسها ناقصة بند، البند هيظهر «غير في الاتفاق».',
      'Files are read in the browser only. The tool compares against the rate sheet you uploaded; if that sheet is missing a charge, it shows as “not in agreement”.'
    ) + '</div>';

    host.innerHTML = html;
  }

  /* ---------- التشغيل ---------- */
  function run(invRows, rateRows, host, demo) {
    if (!invRows || !rateRows) {
      host.innerHTML = '<div class="frnote warn">' + L('ارفع ملف الفاتورة وملف الأسعار، أو اضغط «جرّب على عيّنة».', 'Upload the invoice and the rate sheet, or press “Try the sample”.') + '</div>';
      return;
    }
    render(analyse(invRows, rateRows), host, !!demo);
  }

  function initFreight() {
    var invEl = document.getElementById('frInv');
    var rateEl = document.getElementById('frRate');
    var out = document.getElementById('frOut');
    if (!invEl || !out) return;
    var invRows = null, rateRows = null;

    invEl.addEventListener('change', function () {
      var f = invEl.files && invEl.files[0]; if (!f) return;
      readTable(f).then(function (rows) { invRows = rows; out.innerHTML = '<div class="frnote">' + L('الفاتورة اتقرت. ارفع ورقة الأسعار لو ما زال.', 'Invoice loaded. Add the rate sheet if you have not.') + '</div>'; })
        .catch(function () { out.innerHTML = '<div class="frnote warn">' + L('غير قادر أقرا الملف هذا. جرّب CSV أو xlsx.', 'Could not read that file. Try CSV or xlsx.') + '</div>'; });
    });
    rateEl.addEventListener('change', function () {
      var f = rateEl.files && rateEl.files[0]; if (!f) return;
      readTable(f).then(function (rows) { rateRows = rows; })
        .catch(function () { out.innerHTML = '<div class="frnote warn">' + L('غير قادر أقرا ورقة الأسعار.', 'Could not read the rate sheet.') + '</div>'; });
    });

    var bRun = document.getElementById('frRun');
    if (bRun) bRun.addEventListener('click', function () { run(invRows, rateRows, out); });

    var bSample = document.getElementById('frSample');
    if (bSample) bSample.addEventListener('click', function () {
      run(parseCSV(SAMPLE_INV), parseCSV(SAMPLE_RATE), out, true);
    });

    var tpl = document.getElementById('frTpl');
    if (tpl) tpl.addEventListener('click', function () {
      var txt = SAMPLE_INV + '\n\n---\n\n' + SAMPLE_RATE;
      try {
        var blob = new Blob([txt], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'freight-sample.csv';
        document.body.appendChild(a); a.click(); a.remove();
      } catch (e) {}
    });
  }

  /* ---------- HS ---------- */
  var HS_API = 'https://www.trade-tariff.service.gov.uk';

  function hsRender(host, items, q) {
    if (!items.length) {
      host.innerHTML = '<div class="frnote warn">' + L(
        'لا يوجد نتايج واضحة لكلمة «{q}». جرّب كلمات مادية بالإنجليزي (الخامة + الاستخدام).',
        'No clear results for “{q}”. Try material words in English.',
        { q: q }
      ) + '</div>';
      return;
    }
    var html = '<div class="frnote">' + L(
      'هذه اقتراحات من الجدول الرسمي، غير تصنيف معتمد. التصنيف المعتمد بيصدر من الجمارك في بلد الوصول، وراجع مخلّص جمركي قبل أي إقرار.',
      'These are suggestions from the official tariff, not an approved classification. A binding classification comes from customs in the destination country; check with a customs broker before you declare.'
    ) + '</div>';
    html += '<div class="frcands">';
    items.forEach(function (it, i) {
      html += '<div class="frcand">'
        + '<div class="frrow"><bdi class="frcode">' + esc(it.code) + '</bdi><span class="frpill">' + L('اقتراح {n}', 'Suggestion {n}', { n: i + 1 }) + '</span></div>'
        + '<div class="frdesc">' + esc(it.desc) + '</div>'
        + (it.path ? '<div class="frmuted">' + esc(it.path) + '</div>' : '')
        + '<a class="frlink" href="' + esc(it.url) + '" target="_blank" rel="noopener">' + esc(L('افتح في الجدول الرسمي', 'Open in the official tariff')) + '</a>'
        + '</div>';
    });
    html += '</div>';
    host.innerHTML = html;
  }

  function hsSearch() {
    var qEl = document.getElementById('hsQ');
    var out = document.getElementById('hsOut');
    if (!qEl || !out) return;
    var q = qEl.value.trim();
    if (!q) { out.innerHTML = '<div class="frnote warn">' + L('اكتب وصف المنتج الأول.', 'Type the product description first.') + '</div>'; return; }
    out.innerHTML = '<div class="frnote">' + L('بيدوّر في الجدول الرسمي…', 'Searching the official tariff…') + '</div>';

    fetch(HS_API + '/api/v2/search?q=' + encodeURIComponent(q))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var a = (j && j.data && j.data.attributes) || {};
        var cs = (a.goods_nomenclature_match && a.goods_nomenclature_match.commodities) || [];
        var items = cs.slice(0, 5).map(function (c) {
          var s = c._source || {};
          return {
            code: s.goods_nomenclature_item_id || '',
            desc: s.description || '',
            path: (s.ancestor_descriptions || []).slice(0, 2).join(' › '),
            url: HS_API + '/commodities/' + (s.goods_nomenclature_item_id || '')
          };
        });
        if (!items.length && a.entry && a.entry.id && a.entry.endpoint) {
          return fetch(HS_API + '/api/v2/' + a.entry.endpoint + '/' + a.entry.id)
            .then(function (r2) { return r2.json(); })
            .then(function (j2) {
              var d = (j2 && j2.data && j2.data.attributes) || {};
              if (d.description) {
                items = [{
                  code: d.goods_nomenclature_item_id || a.entry.id,
                  desc: d.formatted_description || d.description,
                  path: '',
                  url: HS_API + '/' + a.entry.endpoint + '/' + a.entry.id
                }];
              }
              hsRender(out, items, q);
            });
        }
        hsRender(out, items, q);
      })
      .catch(function () {
        out.innerHTML = '<div class="frnote warn">' + L(
          'البحث يحتاج اتصالًا بجدول التعريفة الرسمي. وإن كان النت مقطوعًا، فلن تستطيع الأداة جلب أكواد.',
          'The lookup needs a connection to the official tariff. Offline, it cannot fetch codes.'
        ) + '</div>';
      });
  }

  function initHS() {
    var b = document.getElementById('hsRun');
    if (b) b.addEventListener('click', hsSearch);
    var q = document.getElementById('hsQ');
    if (q) q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); hsSearch(); } });
  }

  function boot() { initFreight(); initHS(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.MADQ_FREIGHT = { analyse: analyse, parseCSV: parseCSV, hsSearch: hsSearch };
})();
