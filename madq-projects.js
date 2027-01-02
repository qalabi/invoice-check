/* مدقق — مشاريع وربحية لكل مشروع: إيراد ومصروف لكل مشروع، والربح والهامش.
   كل البيانات في متصفح المستخدم (localStorage). لا يوجد سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:projects:v1';

  var TXT = {
    ar: {
      title: 'مشاريع وربحية', chip: 'في متصفحك فقط',
      intro: 'سجّل المشروع مرة واحدة، وبعدها كل إيراد وكل مصروف يُحسب عليه. الربح والهامش يُحسبوا من الحركات نفسها.',
      projHead: 'مشروع جديد', movesHead: 'الحركات', project: 'المشروع', name: 'اسم المشروع', client: 'العميل', budget: 'الميزانية', cur: 'العملة',
      addProj: 'أضف المشروع', projSaved: 'تم تسجيل المشروع.', projNeed: 'اسم المشروع مطلوب.', projDup: 'الاسم هذا موجود.',
      moveHead: 'حركة على المشروع', date: 'التاريخ', kind: 'النوع', desc: 'الوصف', amount: 'المبلغ',
      income: 'إيراد', cost: 'مصروف', addMove: 'أضف الحركة', moveSaved: 'تم تسجيل الحركة.', moveNeed: 'اختر مشروعًا، واكتب وصفًا ومبلغًا أكبر من صفر.',
      thProj: ['المشروع', 'العميل', 'إيراد', 'مصروف', 'الربح', 'الهامش %', 'الميزانية', ''],
      thMoves: ['التاريخ', 'المشروع', 'النوع', 'الوصف', 'المبلغ', ''],
      empty: 'لا يوجد مشاريع ما زال. ابدأ بمشروع من الفورم فوق.',
      noMoves: 'لا يوجد حركات على المشروع هذا.',
      csv: 'نزّل CSV', del: 'حذف', over: 'فوق الميزانية',
      totals: function (n, r, c, p) { return 'مشاريع: ' + n + ' · إيراد: ' + r + ' · مصروف: ' + c + ' · ربح: ' + p; }
    },
    en: {
      title: 'Projects and profitability', chip: 'Stays in your browser',
      intro: 'Record the project once, then every income and cost entry counts against it. Profit and margin are computed from the entries themselves.',
      projHead: 'New project', movesHead: 'Entries', project: 'Project', name: 'Project name', client: 'Client', budget: 'Budget', cur: 'Currency',
      addProj: 'Add project', projSaved: 'Project saved.', projNeed: 'A project name is required.', projDup: 'That name already exists.',
      moveHead: 'Project entry', date: 'Date', kind: 'Type', desc: 'Description', amount: 'Amount',
      income: 'Income', cost: 'Cost', addMove: 'Add entry', moveSaved: 'Entry saved.', moveNeed: 'Pick a project, and enter a description and an amount above zero.',
      thProj: ['Project', 'Client', 'Income', 'Cost', 'Profit', 'Margin %', 'Budget', ''],
      thMoves: ['Date', 'Project', 'Type', 'Description', 'Amount', ''],
      empty: 'No projects yet. Start with a project in the form above.',
      noMoves: 'No entries for this project yet.',
      csv: 'Download CSV', del: 'Delete', over: 'Over budget',
      totals: function (n, r, c, p) { return 'Projects: ' + n + ' · Income: ' + r + ' · Cost: ' + c + ' · Profit: ' + p; }
    }
  };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function d() {
    var a = TXT.ar, e = TXT.en || TXT.ar;
    if (lang() === 'ar') return a;
    var tr = function (x, y) { return (window.MQ_I18N && window.MQ_I18N.tr) ? MQ_I18N.tr(x, y == null ? x : y) : (y == null ? x : y); };
    var o = {};
    Object.keys(a).forEach(function (k) {
      var v = a[k], ev = e[k];
      if (typeof v === 'string') o[k] = tr(v, ev);
      else if (Object.prototype.toString.call(v) === '[object Array]') o[k] = v.map(function (x, i) { return typeof x === 'string' ? tr(x, ev && ev[i]) : x; });
      else if (typeof v === 'function') o[k] = (function (fa, fe) { return function () { return tr(fa.apply(null, arguments), (fe || fa).apply(null, arguments)); }; })(a[k], e[k]);
      else o[k] = v;
    });
    return o;
  }
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return (o && o.projects) ? o : { projects: [], moves: [] }; } catch (e) { return { projects: [], moves: [] }; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function n2(x) { var v = Number(x) || 0; return (Math.round(v * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-u-nu-latn' : 'en-US').replace(/\u061c/g, ''); }
  function today() { return new Date().toISOString().slice(0, 10); }

  function calc(st) {
    var m = {};
    st.projects.forEach(function (p) { m[p.name] = { p: p, inc: 0, cost: 0 }; });
    st.moves.forEach(function (x) {
      var r = m[x.project]; if (!r) return;
      if (x.kind === 'income') r.inc += Number(x.amount) || 0; else r.cost += Number(x.amount) || 0;
    });
    return m;
  }

  function paint() {
    var t = d(), set = function (id, v) { var el = document.getElementById(id); if (el && v != null) el.textContent = v; };
    set('prjTitle', t.title); set('prjChip', t.chip); set('prjIntro', t.intro);
    set('prjProjHead', t.projHead); set('prjMoveHead', t.moveHead);
    set('prjLblName', t.name); set('prjLblClient', t.client); set('prjLblBudget', t.budget); set('prjLblCur', t.cur);
    set('prjLblDate', t.date); set('prjLblKind', t.kind); set('prjLblDesc', t.desc); set('prjLblAmount', t.amount);
    set('prjLblPick', t.project); set('prjLblCur2', t.cur);
    var b = document.getElementById('prjAddProj'); if (b) b.textContent = t.addProj;
    var b2 = document.getElementById('prjAddMove'); if (b2) b2.textContent = t.addMove;
    var c = document.getElementById('prjCsv'); if (c) c.textContent = t.csv;
    var k = document.getElementById('prjKind');
    if (k) { k.options[0].text = t.income; k.options[1].text = t.cost; }
    fillProjects();
    render();
  }

  function fillProjects() {
    var st = load(), sel = document.getElementById('prjPick');
    if (!sel) return;
    var cur = sel.value;
    sel.innerHTML = st.projects.map(function (p) { return '<option value="' + esc(p.name) + '">' + esc(p.name) + '</option>'; }).join('');
    if (cur && st.projects.some(function (p) { return p.name === cur; })) sel.value = cur;
    else if (st.projects.length) sel.selectedIndex = 0;
  }

  function render() {
    var t = d(), st = load(), m = calc(st);
    var out = document.getElementById('prjOut');
    if (!out) return;
    if (!st.projects.length) {
      out.innerHTML = '<div class="muted" style="font-size:12.5px;margin-top:10px">' + esc(t.empty) + '</div>';
      var tot0 = document.getElementById('prjTotals'); if (tot0) tot0.textContent = '';
      return;
    }
    var tInc = 0, tCost = 0;
    var rows = Object.keys(m).map(function (name) {
      var r = m[name], profit = r.inc - r.cost;
      var margin = r.inc ? (profit / r.inc * 100) : 0;
      tInc += r.inc; tCost += r.cost;
      var over = (Number(r.p.budget) > 0 && r.cost > Number(r.p.budget)) ? ' <span class="chip warn">' + esc(t.over) + '</span>' : '';
      return '<tr><td>' + esc(name) + '</td><td>' + esc(r.p.client || '') + '</td><td>' + n2(r.inc) + '</td><td>' + n2(r.cost) + over + '</td>' +
        '<td><b>' + n2(profit) + '</b></td><td>' + n2(margin) + '%</td><td>' + (r.p.budget ? n2(r.p.budget) : '') + '</td>' +
        '<td><button class="btn ghost" type="button" data-prj-del="' + esc(name) + '">' + esc(t.del) + '</button></td></tr>';
    }).join('');

    var mv = st.moves.slice().reverse().slice(0, 50).map(function (x) {
      return '<tr><td dir="ltr">' + esc(x.date || '') + '</td><td>' + esc(x.project) + '</td>' +
        '<td>' + esc(x.kind === 'income' ? t.income : t.cost) + '</td><td>' + esc(x.desc || '') + '</td>' +
        '<td>' + n2(x.amount) + (x.cur ? ' ' + esc(x.cur) : '') + '</td>' +
        '<td><button class="btn ghost" type="button" data-prj-del-move="' + esc(x.id) + '">' + esc(t.del) + '</button></td></tr>';
    }).join('');

    out.innerHTML = '<div style="overflow:auto;margin-top:14px"><table class="mini"><thead><tr>' +
      t.thProj.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<h3 class="sec" style="font-size:14px;margin:18px 0 8px">' + esc(t.movesHead) + '</h3>' +
      (mv ? '<div style="overflow:auto"><table class="mini"><thead><tr>' +
        t.thMoves.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
        '</tr></thead><tbody>' + mv + '</tbody></table></div>'
        : '<div class="muted" style="font-size:12.5px">' + esc(t.noMoves) + '</div>');
    var tot = document.getElementById('prjTotals');
    if (tot) tot.textContent = t.totals(Object.keys(m).length, n2(tInc), n2(tCost), n2(tInc - tCost));
  }

  function addProject() {
    var t = d(), st = load();
    var name = (document.getElementById('prjName').value || '').trim();
    var msg = document.getElementById('prjMsg');
    if (!name) { if (msg) msg.textContent = t.projNeed; return; }
    if (st.projects.some(function (p) { return p.name === name; })) { if (msg) msg.textContent = t.projDup; return; }
    st.projects.push({
      name: name,
      client: (document.getElementById('prjClient').value || '').trim(),
      budget: Number(document.getElementById('prjBudget').value) || 0,
      cur: (document.getElementById('prjCur').value || '').trim().toUpperCase(),
      created: new Date().toISOString()
    });
    save(st);
    ['prjName', 'prjClient', 'prjBudget'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
    paint();
    if (msg) msg.textContent = t.projSaved;
  }

  function addMove() {
    var t = d(), st = load();
    fillProjects();
    var project = document.getElementById('prjPick').value;
    var desc = (document.getElementById('prjDesc').value || '').trim();
    var amount = Number(document.getElementById('prjAmount').value) || 0;
    var msg = document.getElementById('prjMsg');
    if (!project || !desc || !(amount > 0)) { if (msg) msg.textContent = t.moveNeed; return; }
    st.moves.push({
      id: 'pm' + Date.now() + Math.floor(Math.random() * 1000),
      date: document.getElementById('prjDate').value || today(),
      project: project,
      kind: document.getElementById('prjKind').value,
      desc: desc,
      amount: amount,
      cur: (document.getElementById('prjCur2').value || '').trim().toUpperCase()
    });
    save(st);
    ['prjDesc', 'prjAmount'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
    paint();
    if (msg) msg.textContent = t.moveSaved;
  }

  function csv() {
    var t = d(), st = load(), m = calc(st);
    var rows = [t.thProj.slice(0, 6)];
    Object.keys(m).forEach(function (name) {
      var r = m[name];
      rows.push([name, r.p.client || '', r.inc, r.cost, r.inc - r.cost, r.inc ? Math.round((r.inc - r.cost) / r.inc * 1000) / 10 : 0, r.p.budget || '']);
    });
    var txt = rows.map(function (r) { return r.map(function (c) { var s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(','); }).join('\n');
    var blob = new Blob(['\ufeff' + txt], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'projects.csv'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function init() {
    var f1 = document.getElementById('prjProjForm');
    if (f1) f1.addEventListener('submit', function (e) { e.preventDefault(); addProject(); });
    var f2 = document.getElementById('prjMoveForm');
    if (f2) f2.addEventListener('submit', function (e) { e.preventDefault(); addMove(); });
    var c = document.getElementById('prjCsv'); if (c) c.addEventListener('click', csv);
    var out = document.getElementById('prjOut');
    if (out) out.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var dp = b.getAttribute('data-prj-del'), dm = b.getAttribute('data-prj-del-move');
      var st = load();
      if (dp) { st.projects = st.projects.filter(function (p) { return p.name !== dp; }); st.moves = st.moves.filter(function (x) { return x.project !== dp; }); save(st); paint(); }
      else if (dm) { st.moves = st.moves.filter(function (x) { return x.id !== dm; }); save(st); paint(); }
    });
    var dt = document.getElementById('prjDate'); if (dt && !dt.value) dt.value = today();
    paint();
    var host = document.getElementById('s-projects');
    if (host && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) paint(); }); }, { threshold: 0.01 }).observe(host);
    }
    var mo = new MutationObserver(function () { if (document.documentElement.lang) paint(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
