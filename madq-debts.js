/* مدقق — دفتر الديون: مين عليه فلوس ومين ليه، والسداد بيتخصم من الرصيد.
   كل البيانات في متصفح المستخدم (localStorage). مفيش سيرفر. */
(function () {
  'use strict';
  var KEY = 'madq:debts:v1';

  var TXT = {
    ar: {
      title: 'دفتر الديون', chip: 'في متصفحك بس',
      intro: 'سجّل كل دين مرة واحدة، وكل سداد بيتخصم من الرصيد. الرصيد بيتحسب من الحركة، ومش هتحتاج تفتكر مين دفع إمتى.',
      formHead: 'حركة جديدة', movesHead: 'الحركات',
      date: 'التاريخ', party: 'الطرف', dir: 'الاتجاه', kind: 'النوع', amount: 'المبلغ', cur: 'العملة', due: 'تاريخ الاستحقاق', note: 'ملاحظة',
      owedToMe: 'ليه عندي', iOwe: 'عليّا',
      charge: 'دين', payment: 'سداد',
      add: 'أضف الحركة', saved: 'الحركة اتسجلت.', need: 'اكتب اسم الطرف، والمبلغ أكبر من صفر.',
      empty: 'مفيش حركات لسه. ابدأ من الفورم فوق.',
      csv: 'نزّل CSV', del: 'حذف',
      thBal: ['الطرف', 'ليه عندي', 'عليّا', 'الصافي', ''],
      thMoves: ['التاريخ', 'الطرف', 'الاتجاه', 'النوع', 'المبلغ', 'استحقاق', 'ملاحظة', ''],
      totals: function (a, b) { return 'ليه عندي: ' + a + ' · عليّا: ' + b; },
      overdue: 'متأخر', dueSoon: 'قريب',
      netMe: 'الفرق ليّا', netThem: 'الفرق عليّا',
      partyHint: 'اكتب الاسم زي ما تحب — مش لازم يكون من سجل العملاء.'
    },
    en: {
      title: 'Debt ledger', chip: 'Stays in your browser',
      intro: 'Record each debt once, and every payment comes off the balance. The balance is computed from the entries, so you never have to remember who paid when.',
      formHead: 'New entry', movesHead: 'Entries',
      date: 'Date', party: 'Party', dir: 'Direction', kind: 'Type', amount: 'Amount', cur: 'Currency', due: 'Due date', note: 'Note',
      owedToMe: 'Owed to me', iOwe: 'I owe',
      charge: 'Charge', payment: 'Payment',
      add: 'Add entry', saved: 'Entry saved.', need: 'Enter a party name and an amount above zero.',
      empty: 'No entries yet. Start with the form above.',
      csv: 'Download CSV', del: 'Delete',
      thBal: ['Party', 'Owed to me', 'I owe', 'Net', ''],
      thMoves: ['Date', 'Party', 'Direction', 'Type', 'Amount', 'Due', 'Note', ''],
      totals: function (a, b) { return 'Owed to me: ' + a + ' · I owe: ' + b; },
      overdue: 'Overdue', dueSoon: 'Due soon',
      netMe: 'Net for me', netThem: 'Net I owe',
      partyHint: 'Type the name as you like — it does not have to come from the customer list.'
    }
  };

  function lang() { return (document.documentElement.lang === 'ar') ? 'ar' : 'en'; }
  function d() {
    var a = TXT.ar, e = TXT.en || TXT.ar, L = lang();
    if (L === 'ar') return a;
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
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return (o && o.rows) ? o : { rows: [] }; } catch (e) { return { rows: [] }; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function n2(x) { var v = Number(x) || 0; return (Math.round(v * 100) / 100).toLocaleString(lang() === 'ar' ? 'ar-EG' : 'en-US').replace(/\u061c/g, ''); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function daysTo(dateStr) {
    if (!dateStr) return null;
    var d1 = new Date(dateStr + 'T00:00:00'), d0 = new Date(today() + 'T00:00:00');
    return Math.round((d1 - d0) / 86400000);
  }

  function totals(st) {
    var me = {}, them = {};
    st.rows.forEach(function (r) {
      var p = (r.party || '').trim(); if (!p) return;
      var sign = (r.kind === 'payment') ? -1 : 1;
      var amt = (Number(r.amount) || 0) * sign;
      if (r.dir === 'owed_to_me') me[p] = (me[p] || 0) + amt;
      else them[p] = (them[p] || 0) + amt;
    });
    var parties = {};
    Object.keys(me).forEach(function (p) { parties[p] = true; });
    Object.keys(them).forEach(function (p) { parties[p] = true; });
    var sumMe = 0, sumThem = 0;
    Object.keys(parties).forEach(function (p) { sumMe += me[p] || 0; sumThem += them[p] || 0; });
    return { me: me, them: them, parties: Object.keys(parties), sumMe: sumMe, sumThem: sumThem };
  }

  function paint() {
    var t = d(), g = function (id) { return document.getElementById(id); };
    var set = function (id, v) { var el = g(id); if (el && v != null) el.textContent = v; };
    set('dbtTitle', t.title); set('dbtChip', t.chip); set('dbtIntro', t.intro); set('dbtFormHead', t.formHead); set('dbtMovesHead', t.movesHead);
    set('dbtLblDate', t.date); set('dbtLblParty', t.party); set('dbtLblDir', t.dir); set('dbtLblKind', t.kind);
    set('dbtLblAmount', t.amount); set('dbtLblCur', t.cur); set('dbtLblDue', t.due); set('dbtLblNote', t.note);
    set('dbtHint', t.partyHint);
    var add = g('dbtAdd'); if (add) add.textContent = t.add;
    var csv = g('dbtCsv'); if (csv) csv.textContent = t.csv;
    var dir = g('dbtDir');
    if (dir) { dir.options[0].text = t.owedToMe; dir.options[1].text = t.iOwe; }
    var kind = g('dbtKind');
    if (kind) { kind.options[0].text = t.charge; kind.options[1].text = t.payment; }
    render();
  }

  function render() {
    var t = d(), st = load(), tot = totals(st);
    var out = document.getElementById('dbtOut');
    if (!out) return;

    if (!st.rows.length) {
      out.innerHTML = '<div class="muted" style="font-size:12.5px;margin-top:10px">' + esc(t.empty) + '</div>';
      return;
    }

    var balRows = tot.parties.sort().map(function (p) {
      var a = tot.me[p] || 0, b = tot.them[p] || 0, net = a - b;
      return '<tr><td>' + esc(p) + '</td><td>' + n2(a) + '</td><td>' + n2(b) + '</td><td><b>' + n2(net) + '</b></td>' +
        '<td><button class="btn ghost" type="button" data-dbt-del-party="' + esc(p) + '">' + esc(t.del) + '</button></td></tr>';
    }).join('');

    var mv = st.rows.slice().reverse().slice(0, 60).map(function (r) {
      var dd = daysTo(r.due);
      var flag = '';
      if (dd != null && r.kind !== 'payment') {
        if (dd < 0) flag = ' <span class="chip warn">' + esc(t.overdue) + '</span>';
        else if (dd <= 7) flag = ' <span class="chip info">' + esc(t.dueSoon) + '</span>';
      }
      return '<tr><td dir="ltr">' + esc(r.date || '') + '</td><td>' + esc(r.party) + '</td>' +
        '<td>' + esc(r.dir === 'owed_to_me' ? t.owedToMe : t.iOwe) + '</td>' +
        '<td>' + esc(r.kind === 'payment' ? t.payment : t.charge) + '</td>' +
        '<td>' + n2(r.amount) + (r.cur ? ' ' + esc(r.cur) : '') + '</td>' +
        '<td dir="ltr">' + esc(r.due || '') + flag + '</td><td>' + esc(r.note || '') + '</td>' +
        '<td><button class="btn ghost" type="button" data-dbt-del="' + esc(r.id) + '">' + esc(t.del) + '</button></td></tr>';
    }).join('');

    out.innerHTML =
      '<div style="overflow:auto;margin-top:14px"><table class="mini"><thead><tr>' +
      t.thBal.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + balRows + '</tbody></table></div>' +
      '<h3 class="sec" style="font-size:14px;margin:18px 0 8px">' + esc(t.movesHead) + '</h3>' +
      '<div style="overflow:auto"><table class="mini"><thead><tr>' +
      t.thMoves.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + mv + '</tbody></table></div>';
  }

  function add() {
    var t = d(), st = load();
    var party = (document.getElementById('dbtParty').value || '').trim();
    var amount = Number(document.getElementById('dbtAmount').value) || 0;
    var msg = document.getElementById('dbtMsg');
    if (!party || !(amount > 0)) { if (msg) msg.textContent = t.need; return; }
    st.rows.push({
      id: 'd' + Date.now() + Math.floor(Math.random() * 1000),
      date: document.getElementById('dbtDate').value || today(),
      party: party,
      dir: document.getElementById('dbtDir').value,
      kind: document.getElementById('dbtKind').value,
      amount: amount,
      cur: (document.getElementById('dbtCur').value || '').trim().toUpperCase(),
      due: document.getElementById('dbtDue').value || '',
      note: (document.getElementById('dbtNote').value || '').trim()
    });
    save(st);
    ['dbtAmount', 'dbtNote'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
    paint();
    if (msg) msg.textContent = t.saved;
  }

  function csv() {
    var t = d(), st = load();
    var rows = [t.thMoves.slice(0, 7)];
    st.rows.forEach(function (r) {
      rows.push([r.date || '', r.party, r.dir === 'owed_to_me' ? t.owedToMe : t.iOwe, r.kind === 'payment' ? t.payment : t.charge, r.amount, r.cur || '', r.due || '', r.note || '']);
    });
    var csvText = rows.map(function (r) {
      return r.map(function (c) { var s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
    }).join('\n');
    var blob = new Blob(['\ufeff' + csvText], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'debts.csv'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function init() {
    var f = document.getElementById('dbtForm');
    if (f) f.addEventListener('submit', function (e) { e.preventDefault(); add(); });
    var c = document.getElementById('dbtCsv'); if (c) c.addEventListener('click', csv);
    var out = document.getElementById('dbtOut');
    if (out) out.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var delParty = b.getAttribute('data-dbt-del-party');
      var delId = b.getAttribute('data-dbt-del');
      var st = load();
      if (delParty) { st.rows = st.rows.filter(function (r) { return r.party !== delParty; }); save(st); paint(); }
      else if (delId) { st.rows = st.rows.filter(function (r) { return r.id !== delId; }); save(st); paint(); }
    });
    var dt = document.getElementById('dbtDate'); if (dt && !dt.value) dt.value = today();
    paint();
    var host = document.getElementById('s-debts');
    if (host && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) paint(); }); }, { threshold: 0.01 }).observe(host);
    }
    var mo = new MutationObserver(function () { if (document.documentElement.lang) paint(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
