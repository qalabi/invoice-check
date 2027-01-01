/* مدقّق: أداة القرار. توزيع كمية على مخازن، مزيج شراء بميزانية، توزيع شيفتات.
   كل رقم من مدخلات الزائر. لا يوجد رقم مقدّر. */
(function () {
  'use strict';
  function langNow() { return (document.documentElement.lang || 'ar').indexOf('ar') === 0 ? 'ar' : 'en'; }
  function T(ar, en) {
    try {
      if (window.MQ_I18N && MQ_I18N.tr) {
        var L = MQ_I18N.get ? MQ_I18N.get() : '';
        var r = MQ_I18N.tr(ar, en);
        if (L && L !== 'ar' && L !== 'en' && ar != null) {
          var c = (window.MQ_I18N_CATALOG || {})[L] || {};
          if (!Object.prototype.hasOwnProperty.call(c, ar)) {
            try { console.warn('[i18n] missing key in ' + L + ': ' + ar); } catch (e) {}
          }
        }
        return r;
      }
    } catch (e) {}
    return langNow() === 'ar' ? ar : en;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* تنسيق الأرقام بلغة الصفحة: ألماني 1.955,26 مش 1,955.26 */
  var LOC = { ar: 'en-US', en: 'en-US', de: 'de-DE', fr: 'fr-FR', es: 'es-ES', pt: 'pt-BR', ru: 'ru-RU', zh: 'zh-CN', hi: 'hi-IN', id: 'id-ID', tr: 'tr-TR', ur: 'en-US' };
  function curLang() {
    try { if (window.MQ_I18N && MQ_I18N.get) { var g = MQ_I18N.get(); if (g) return g; } } catch (e) {}
    try { if (window.MADQ_FIXED_LANG) return String(window.MADQ_FIXED_LANG).toLowerCase().split('-')[0]; } catch (e) {}
    return 'ar';
  }
  function nfmt(o) {
    var l = LOC[curLang()] || 'en-US';
    try { return new Intl.NumberFormat(l, o || {}); } catch (e) { return new Intl.NumberFormat('en-US', o || {}); }
  }
  function pctRaw(v) {
    try { return nfmt({ style: 'percent', maximumFractionDigits: 1 }).format(v / 100); }
    catch (e) { return (Math.round(v * 10) / 10) + '%'; }
  }
  function pctFmt(v) {
    try { return nfmt({ style: 'percent', maximumFractionDigits: 1 }).format(v / 100); }
    catch (e) { return (Math.round(v * 10) / 10) + '%'; }
  }
  function num(n) {
    if (n == null || !isFinite(n)) return '·';
    return nfmt({ maximumFractionDigits: 2 }).format(n);
  }
  function parseCSV(text) {
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === ',' || c === ';' || c === '\t') { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (c !== '\r') cur += c;
    }
    if (cur.length || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
  }
  function n(v) {
    var s = String(v == null ? '' : v).replace(/[^\d.,\-]/g, '');
    if (s.indexOf(',') > -1 && s.indexOf('.') > -1) s = s.replace(/,/g, '');
    else if ((s.match(/,/g) || []).length === 1 && /,\d{1,2}$/.test(s)) s = s.replace(',', '.');
    else s = s.replace(/,/g, '');
    var x = parseFloat(s);
    return isFinite(x) ? x : NaN;
  }
  function table(head, rows) {
    var h = '<table><thead><tr>' + head.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr>' + r.map(function (c, i) { return '<td class="' + (i ? 'n' : '') + '">' + (typeof c === 'string' ? esc(c) : num(c)) + '</td>'; }).join('') + '</tr>';
    });
    return h + '</tbody></table>';
  }
  function dl(name, text) {
    var blob = new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
  }

  /* ---------- ١) توزيع كمية على مخازن ---------- */
  function allocate(items, qty) {
    var list = items.slice().sort(function (a, b) { return a.cost - b.cost; });
    var left = qty, out = [], cost = 0, cap = 0;
    items.forEach(function (it) { cap += it.capacity; });
    list.forEach(function (it) {
      if (left <= 0) { out.push({ name: it.name, take: 0, cost: it.cost, capacity: it.capacity }); return; }
      var take = Math.min(it.capacity, left);
      left -= take;
      cost += take * it.cost;
      out.push({ name: it.name, take: take, cost: it.cost, capacity: it.capacity });
    });
    return { rows: out, total: cost, placed: qty - left, shortage: left, capacity: cap };
  }

  function renderAlloc() {
    var out = document.getElementById('aOut');
    var qty = n(document.getElementById('aQty').value);
    var rows = parseCSV(document.getElementById('aIn').value || '');
    var items = [];
    rows.forEach(function (r, i) {
      if (i === 0 && isNaN(n(r[1]))) return; // header
      var name = String(r[0] || '').trim();
      var cap = n(r[1]), cost = n(r[2]);
      if (!name || !isFinite(cap) || !isFinite(cost)) return;
      items.push({ name: name, capacity: cap, cost: cost });
    });
    if (!items.length) { out.innerHTML = '<div class="alert bad">' + esc(T('محتاج سطر لكل مخزن: الاسم، السعة، تكلفة الوحدة.', 'You need one line per warehouse: name, capacity, unit cost.')) + '</div>'; return; }
    if (!isFinite(qty) || qty <= 0) { out.innerHTML = '<div class="alert bad">' + esc(T('اكتب الكمية المطلوبة.', 'Enter the quantity needed.')) + '</div>'; return; }
    var r = allocate(items, qty);
    var h = '<div class="kpis">' + kpi(num(r.placed), T('اتوزّع', 'allocated')) + kpi(num(r.total), T('التكلفة الكلية', 'total cost')) + kpi(num(r.capacity), T('السعة المتاحة', 'capacity available')) + kpi(num(r.shortage), T('ناقص', 'shortfall')) + '</div>';
    if (r.shortage > 0) h += '<div class="alert warn">' + esc(T('السعة غير كفاية: ناقص ' + num(r.shortage) + ' وحدة. لازم مصدر تاني أو سعة أكبر.', 'Capacity is not enough: ' + num(r.shortage) + ' units short. You need another source or more capacity.')) + '</div>';
    h += table([T('المخزن', 'Warehouse'), T('الكمية', 'Quantity'), T('تكلفة الوحدة', 'Unit cost'), T('تكلفة السطر', 'Line cost'), T('السعة', 'Capacity')],
      r.rows.map(function (x) { return [x.name, x.take, x.cost, x.take * x.cost, x.capacity]; }));
    h += '<p class="line">' + esc(T('الترتيب بالأرخص أولًا، وهذا الحل الأقل تكلفة لما التكلفة خطية لكل وحدة. متوسط تكلفة الوحدة في الخطة: ' + num(r.placed ? r.total / r.placed : 0) + '.',
      'Cheapest first, which is the least-cost plan when cost is linear per unit. Average unit cost in this plan: ' + num(r.placed ? r.total / r.placed : 0) + '.')) + '</p>';
    out.innerHTML = h;
  }

  /* ---------- ٢) مزيج شراء ---------- */
  function mix(items, budget) {
    var list = items.slice().sort(function (a, b) { return (b.profit / b.cost) - (a.profit / a.cost); });
    var left = budget, rows = [], profit = 0;
    list.forEach(function (it) {
      var ratio = it.cost > 0 ? it.profit / it.cost : 0;
      var maxByBudget = it.cost > 0 ? left / it.cost : 0;
      var q = Math.max(0, Math.min(it.max, maxByBudget));
      q = Math.floor(q * 100) / 100;
      left -= q * it.cost;
      profit += q * it.profit;
      rows.push({ name: it.name, qty: q, cost: it.cost, profit: it.profit, ratio: ratio, spend: q * it.cost });
    });
    return { rows: rows, spend: budget - left, left: left, profit: profit };
  }

  function renderMix() {
    var out = document.getElementById('mOut');
    var budget = n(document.getElementById('mBudget').value);
    var rows = parseCSV(document.getElementById('mIn').value || '');
    var items = [];
    rows.forEach(function (r, i) {
      if (i === 0 && isNaN(n(r[1]))) return;
      var name = String(r[0] || '').trim();
      var cost = n(r[1]), profit = n(r[2]), max = n(r[3]);
      if (!name || !isFinite(cost) || !isFinite(profit) || !isFinite(max)) return;
      items.push({ name: name, cost: cost, profit: profit, max: max });
    });
    if (!items.length) { out.innerHTML = '<div class="alert bad">' + esc(T('محتاج سطر لكل صنف: الاسم، التكلفة، الربح، أقصى كمية.', 'You need one line per item: name, cost, profit, maximum quantity.')) + '</div>'; return; }
    if (!isFinite(budget) || budget <= 0) { out.innerHTML = '<div class="alert bad">' + esc(T('اكتب الميزانية.', 'Enter the budget.')) + '</div>'; return; }
    var r = mix(items, budget);
    var h = '<div class="kpis">' + kpi(num(r.spend), T('المصروف', 'spent')) + kpi(num(r.profit), T('الربح المتوقع', 'expected profit')) + kpi(num(r.left), T('ميزانية فاضلة', 'budget left')) + kpi(num(r.spend ? (r.profit / r.spend) * 100 : 0) + '٪', T('الربح على المصروف', 'profit on spend')) + '</div>';
    h += table([T('الصنف', 'Item'), T('الكمية', 'Quantity'), T('التكلفة', 'Cost'), T('الربح/وحدة', 'Profit/unit'), T('ربح على التكلفة', 'Profit per cost'), T('المصروف', 'Spend')],
      r.rows.map(function (x) { return [x.name, x.qty, x.cost, x.profit, pctRaw(Math.round(x.ratio * 1000) / 10), x.spend]; }));
    h += '<p class="line">' + esc(T('الترتيب بالأعلى ربح لكل وحدة تكلفة، وهذا الأفضل لما الكميات تقدر تكون كسرية. لو الكميات لازم أعداد صحيحة، قرّب لتحت وزوّد الفرق بنفسك.',
      'Ordered by profit per unit of cost, which is optimal when quantities can be fractional. If quantities must be whole numbers, round down and adjust the difference yourself.')) + '</p>';
    out.innerHTML = h;
  }

  /* ---------- ٣) توزيع الشيفتات (أقصى تغطية) ---------- */
  function maxFlow(people, days, avail) {
    var P = people.length, D = days.length;
    var N = P + D + 2, S = 0, K = N - 1;
    var cap = [], i, j;
    for (i = 0; i < N; i++) { cap.push(new Array(N).fill(0)); }
    people.forEach(function (p, pi) { cap[S][1 + pi] = p.max; });
    for (i = 0; i < P; i++) for (j = 0; j < D; j++) if (avail[i][j]) cap[1 + i][1 + P + j] = 1;
    days.forEach(function (d, dj) { cap[1 + P + dj][K] = d.need; });
    var flow = 0, assign = [];
    for (i = 0; i < P; i++) { assign.push(new Array(D).fill(0)); }
    while (true) {
      var prev = new Array(N).fill(-1), q = [S]; prev[S] = S;
      while (q.length) {
        var u = q.shift();
        for (var v = 0; v < N; v++) if (prev[v] === -1 && cap[u][v] > 0) { prev[v] = u; q.push(v); }
      }
      if (prev[K] === -1) break;
      var add = Infinity;
      for (var x = K; x !== S; x = prev[x]) add = Math.min(add, cap[prev[x]][x]);
      for (var y = K; y !== S; y = prev[y]) { cap[prev[y]][y] -= add; cap[y][prev[y]] += add; }
      flow += add;
    }
    // read assignments from reverse capacities
    for (i = 0; i < P; i++) for (j = 0; j < D; j++) {
      var e2 = 1 + i, f2 = 1 + P + j;
      if (avail[i][j] && cap[f2][e2] > 0) assign[i][j] = 1;
    }
    return { flow: flow, assign: assign };
  }

  function renderShift() {
    var out = document.getElementById('sOut');
    var pr = parseCSV(document.getElementById('sPeople').value || '');
    var dr = parseCSV(document.getElementById('sDays').value || '');
    var ar = parseCSV(document.getElementById('sAvail').value || '');
    var people = [], days = [];
    pr.forEach(function (r, i) { if (i === 0 && isNaN(n(r[1]))) return; var nm = String(r[0] || '').trim(), mx = n(r[1]); if (nm && isFinite(mx)) people.push({ name: nm, max: mx }); });
    dr.forEach(function (r, i) { if (i === 0 && isNaN(n(r[1]))) return; var nm = String(r[0] || '').trim(), nd = n(r[1]); if (nm && isFinite(nd)) days.push({ name: nm, need: nd }); });
    if (!people.length || !days.length) { out.innerHTML = '<div class="alert bad">' + esc(T('محتاج الأشخاص والأيام المطلوبة.', 'You need the people and the days needed.')) + '</div>'; return; }
    var idx = {};
    people.forEach(function (p, i) { idx[p.name.toLowerCase()] = i; });
    var didx = {};
    days.forEach(function (d, i) { didx[d.name.toLowerCase()] = i; });
    var avail = [];
    people.forEach(function () { avail.push(new Array(days.length).fill(0)); });
    var bad = 0;
    ar.forEach(function (r, i) {
      if (i === 0 && !idx[String(r[0] || '').toLowerCase()]) return;
      var p = idx[String(r[0] || '').trim().toLowerCase()], d = didx[String(r[1] || '').trim().toLowerCase()];
      if (p == null || d == null) { bad++; return; }
      avail[p][d] = 1;
    });
    var r2 = maxFlow(people, days, avail);
    var need = 0; days.forEach(function (d) { need += d.need; });
    var h = '<div class="kpis">' + kpi(num(r2.flow), T('شيفتات اتغطت', 'shifts covered')) + kpi(num(need), T('مطلوب', 'needed')) + kpi(num(Math.max(0, need - r2.flow)), T('غير مغطى', 'uncovered')) + kpi(num(need ? Math.round((r2.flow / need) * 1000) / 10 : 0) + '٪', T('نسبة التغطية', 'coverage')) + '</div>';
    if (bad) h += '<div class="alert warn">' + esc(T('فيه ' + bad + ' سطر في قايمة التوفر اسم الشخص أو اليوم فيه غير مطابق للأسماء التي فوق، واتجاهل.', bad + ' lines in the availability list did not match the names above and were ignored.')) + '</div>';
    var head = [T('الشخص', 'Person')].concat(days.map(function (d) { return d.name; })).concat([T('المجموع', 'Total'), T('الحد', 'Max')]);
    var rows = people.map(function (p, i) {
      var cells = [p.name];
      var tot = 0;
      days.forEach(function (d, j) { var v = r2.assign[i][j]; tot += v; cells.push(v ? '✓' : (avail[i][j] ? '·' : '×')); });
      cells.push(tot); cells.push(p.max);
      return cells;
    });
    h += table(head, rows);
    var unc = [];
    days.forEach(function (d, j) {
      var got = 0; people.forEach(function (p, i) { got += r2.assign[i][j]; });
      if (got < d.need) unc.push(d.name + ': ' + (d.need - got));
    });
    h += '<p class="line">' + (unc.length
      ? esc(T('أيام ناقصة: ' + unc.join('، ') + '. زوّد شخص متاح أو قلل المطلوب في اليوم هذا.', 'Uncovered days: ' + unc.join(', ') + '. Add an available person or lower the need for that day.'))
      : esc(T('كل الشيفتات المطلوبة اتغطت.', 'Every required shift is covered.'))) + '</p>';
    h += '<p class="line">' + esc(T('✓ متوزّع · فاضي والشخص متاح · × الشخص غير متاح في اليوم هذا. التوزيع بيغطي أكبر عدد شيفت ممكن في حدود الحد الأقصى لكل شخص.',
      '✓ assigned · blank and available · × not available that day. The allocation covers as many shifts as possible within each person\u2019s maximum.')) + '</p>';
    out.innerHTML = h;
  }

  function kpi(v, l) { return '<div class="kpi"><b>' + esc(v) + '</b><span>' + esc(l) + '</span></div>'; }

  /* ---------- الربط ---------- */
  function boot() {
    var a = document.getElementById('aGo'), m = document.getElementById('mGo'), s = document.getElementById('sGo');
    if (!a) return;
    a.onclick = renderAlloc;
    m.onclick = renderMix;
    s.onclick = renderShift;
    document.getElementById('aTpl').onclick = function () { dl('allocation-template.csv', 'warehouse,capacity,cost\nWarehouse A,6000,12\nWarehouse B,5000,9\nWarehouse C,4000,15'); };
    document.getElementById('mTpl').onclick = function () { dl('mix-template.csv', 'item,cost,profit,max\nItem A,100,25,400\nItem B,60,18,600\nItem C,250,40,200'); };
    document.getElementById('sTpl').onclick = function () {
      dl('people.csv', 'person,max\nSara,3\nOmar,2\nLina,4');
      setTimeout(function () { dl('days.csv', 'day,needed\nMon,2\nTue,1\nWed,2'); }, 250);
      setTimeout(function () { dl('availability.csv', 'person,day\nSara,Mon\nSara,Tue\nOmar,Tue\nLina,Wed'); }, 500);
    };
    Array.prototype.forEach.call(document.querySelectorAll('.subtab'), function (b) {
      b.onclick = function () {
        Array.prototype.forEach.call(document.querySelectorAll('.subtab'), function (x) { x.classList.toggle('on', x === b); });
        Array.prototype.forEach.call(document.querySelectorAll('.subpane'), function (p) {
          p.classList.toggle('on', p.id === 'sub-' + b.getAttribute('data-sub'));
        });
      };
    });
    // re-render when the language changes (tools.js owns the switch)
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('#langSw button') : null;
      if (!b) return;
      setTimeout(function () {
        if (document.getElementById('aOut').innerHTML) renderAlloc();
        if (document.getElementById('mOut').innerHTML) renderMix();
        if (document.getElementById('sOut').innerHTML) renderShift();
      }, 60);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.__mqOpt = { allocate: allocate, mix: mix, maxFlow: maxFlow, parseCSV: parseCSV };
})();
