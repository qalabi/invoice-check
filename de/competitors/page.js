/* مدقّق، ذكاء الشركات: العرض واللغة. */
(function () {
  'use strict';
  var M = window.MQ_META || { groups: [], strengths: [], weaknesses: [], gaps: [] };
  var C = window.MQ_C || [];
  var COMP = C.filter(function (c) { return !c.self; });
  var STORE = 'mudaqqiq.lang';

  var T = {
    ar: {
      statCo: 'شركة في القايمة', statGrp: 'مجموعات', statStr: 'ميزة تتكرر عندهم', statGap: 'فرصة لا تزال ناقصة',
      strengths: 'ما يتكرر عندهم', strengthsSub: 'المميزات التي لقيناها في أكتر من شركة، والشركات التي عندها.',
      weak: 'الفراغات المتكررة', weakSub: 'العيوب ما تتكرر في السوق، وهذه ما تفتح لنا الباب.',
      gaps: 'التي هم فايتنا، ومدقّق عمل ماذا فيه', gapsSub: 'مرتبة بالأولوية. الحالة هذه مقروءة من الموقع نفسه، غير من كلام.',
      excels: 'متفوقة في', pros: 'مميزاتها', cons: 'عيوبها', take: 'التي مدقّق يأخذه منها',
      have: 'عندنا خلاص', quick: 'شغل سريع — متبقّي', big: 'يحتاج شغل كبير — متبقّي',
      wip: 'شغال عليه', srv: 'مستحيل بدون سيرفر', prog: 'تقدّم الباكلوج',
      doneOf: 'بند اتنفذ من', restL: 'متبقّي', wipL: 'شغال عليه', srvL: 'مستحيل بدون سيرفر',
      hot: 'الشركة ما دأنا منها', src: 'المصدر', comp: 'شركة', jump: 'المجموعات',
      fromFile: 'من ملف التقييم', ours: 'منتجنا'
    },
    en: {
      statCo: 'companies listed', statGrp: 'groups', statStr: 'recurring strengths', statGap: 'open opportunities',
      strengths: 'What repeats across them', strengthsSub: 'Strengths found in more than one company, and who has them.',
      weak: 'What repeats as a gap', weakSub: 'Weaknesses that recur across the market, these are the openings.',
      gaps: 'What they have and we did not, and what Mudaqqiq built', gapsSub: 'In priority order. Status is read from the live site, not from a claim.',
      excels: 'Excels at', pros: 'Strengths', cons: 'Weaknesses', take: 'What Mudaqqiq takes from it',
      have: 'already in Mudaqqiq', quick: 'quick win — still to do', big: 'real work — still to do',
      wip: 'in progress', srv: 'impossible without a server', prog: 'Backlog progress',
      doneOf: 'items done of', restL: 'still to do', wipL: 'in progress', srvL: 'need a server',
      hot: 'The company this started from', src: 'Source', comp: 'company', jump: 'Groups',
      fromFile: 'From the evaluation file', ours: 'Our product'
    }
  };

  var CODES = ['ar', 'en', 'fr', 'es', 'de', 'pt', 'ru', 'zh', 'hi', 'id', 'tr', 'ur'];
  function norm(c) {
    var b = String(c || '').toLowerCase().replace('_', '-').split('-')[0];
    return CODES.indexOf(b) >= 0 ? b : 'en';
  }
  function pick() {
    try { if (window.MADQ_FIXED_LANG) return norm(window.MADQ_FIXED_LANG); } catch (e) {}
    try { if (window.MQ_I18N && MQ_I18N.get) { var g = MQ_I18N.get(); if (g) return norm(g); } } catch (e) {}
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (q) return norm(q);
    } catch (e) {}
    try {
      var s = localStorage.getItem(STORE);
      if (s) return norm(s);
    } catch (e) {}
    return 'ar';
  }

  var lang = pick();
  /* أي لغة تانية: قاموس الواجهة من الكتالوج بمفتاح العربي */
  function trCat(ar, en) {
    try { if (window.MQ_I18N && MQ_I18N.tr) { var r = MQ_I18N.tr(ar, en); if (r != null) return r; } } catch (e) {}
    return en == null ? ar : en;
  }
  ['fr','es','de','pt','ru','zh','hi','id','tr','ur'].forEach(function (c) {
    if (T[c]) return;
    var d = {};
    Object.keys(T.ar).forEach(function (k) { d[k] = trCat(T.ar[k], T.en[k]); });
    T[c] = d;
  });
  var L = T[lang];

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function field(o, base) { return o[base + '_' + lang] != null ? o[base + '_' + lang] : (o[base + '_en'] != null ? o[base + '_en'] : o[base]); }

  function chip(st, t) {
    var k = (t && t.srv) ? 'srv' : st;
    var c = el('span', 'chip ' + k, L[k] || k);
    return c;
  }

  function renderStrip() {
    var box = document.getElementById('strip');
    box.textContent = '';
    var stats = [
      [String(COMP.length), L.statCo],
      [String(M.groups.length), L.statGrp],
      [String(M.strengths.length), L.statStr],
      [String(M.gaps.filter(function (g) { return g.st !== 'have'; }).length), L.statGap]
    ];
    stats.forEach(function (s) {
      var d = el('div', 'stat');
      d.appendChild(el('b', null, s[0]));
      d.appendChild(el('span', null, s[1]));
      box.appendChild(d);
    });
  }

  function renderList(id, title, sub, items, withWho) {
    var sec = document.getElementById(id);
    if (!sec) return;
    sec.textContent = '';
    sec.appendChild(el('h2', null, title));
    if (sub) sec.appendChild(el('p', 'note', sub));
    var panel = el('div', 'panel');
    var ol = el('ol');
    items.forEach(function (it) {
      var li = el('li');
      li.appendChild(el('b', null, lang === 'ar' ? it.ar : it.en));
      if (withWho) { var wv = field(it, 'who'); if (wv) li.appendChild(el('span', 'who', wv)); }
      ol.appendChild(li);
    });
    panel.appendChild(ol);
    sec.appendChild(panel);
  }

  function renderGaps() {
    var sec = document.getElementById('gap');
    sec.textContent = '';
    sec.appendChild(el('h2', null, L.gaps));
    sec.appendChild(el('p', 'note', L.gapsSub));
    var panel = el('div', 'panel');
    var ol = el('ol');
    M.gaps.forEach(function (g) {
      var li = el('li');
      li.appendChild(el('b', null, lang === 'ar' ? g.ar : g.en));
      li.appendChild(document.createTextNode(' '));
      li.appendChild(chip(g.st));
      ol.appendChild(li);
    });
    panel.appendChild(ol);
    sec.appendChild(panel);
  }

  function renderJump() {
    var nav = document.getElementById('jump');
    nav.textContent = '';
    M.groups.forEach(function (g) {
      var a = el('a', null, lang === 'ar' ? g.ar : g.en);
      a.href = '#' + g.id;
      nav.appendChild(a);
    });
  }

  function renderGroups() {
    var host = document.getElementById('groups');
    host.textContent = '';
    M.groups.forEach(function (g) {
      var list = C.filter(function (c) { return c.g === g.id; });
      if (!list.length) return;
      var sec = el('section', 'grp');
      sec.id = g.id;
      var h = el('div', 'grph');
      h.appendChild(el('h2', null, lang === 'ar' ? g.ar : g.en));
      h.appendChild(el('span', 'cnt', list.length + ' ' + L.comp));
      sec.appendChild(h);
      sec.appendChild(el('p', 'grpd', lang === 'ar' ? g.d_ar : g.d_en));
      var cards = el('div', 'cards');
      list.forEach(function (c) { cards.appendChild(card(c)); });
      sec.appendChild(cards);
      host.appendChild(sec);
    });
  }

  function card(c) {
    var d = el('article', 'card' + (c.hot ? ' hot' : '') + (c.self ? ' selfc' : ''));
    d.id = 'c-' + c.id;
    var head = el('div', 'ch');
    head.appendChild(el('span', 'nm', lang === 'ar' ? c.ar : c.en));
    if (c.hot) head.appendChild(el('span', 'badge', L.hot));
    if (c.self) head.appendChild(el('span', 'badge selfb', L.ours));
    d.appendChild(head);

    var ex = el('p', 'exc');
    ex.appendChild(el('b', null, L.excels + ': '));
    ex.appendChild(document.createTextNode(lang === 'ar' ? c.exc_ar : c.exc_en));
    d.appendChild(ex);

    var facts = el('ul', 'facts');
    (c.facts || []).forEach(function (f) {
      var li = el('li');
      var mk = el('span', 'mk ' + (f.mark === 'wn' ? 'wn' : f.mark === 'qs' ? 'qs' : 'ok'),
        f.mark === 'wn' ? '⚠️' : f.mark === 'qs' ? '❓' : '✅');
      li.appendChild(mk);
      var wrap = el('span');
      wrap.appendChild(document.createTextNode((lang === 'ar' ? f.ar : f.en) + ' '));
      var a = el('a', null, '[' + (f.lbl || L.src) + ']');
      a.href = f.src; a.target = '_blank'; a.rel = 'noopener nofollow';
      wrap.appendChild(a);
      li.appendChild(wrap);
      facts.appendChild(li);
    });
    d.appendChild(facts);

    var imgNote = lang === 'ar' ? c.img_ar : c.img_en;
    if (imgNote) {
      var im = el('p', 'imgnote');
      im.appendChild(el('b', null, L.fromFile + ': '));
      im.appendChild(document.createTextNode(imgNote.replace(/^ملف التقييم:\s*/, '').replace(/^The evaluation file:\s*/, '')));
      d.appendChild(im);
    }

    var pc = el('div', 'pc');
    var pro = el('div', 'pro');
    pro.appendChild(el('h4', null, L.pros));
    var pu = el('ul');
    (c['pros_' + lang] || c.pros_en).forEach(function (t) { pu.appendChild(el('li', null, t)); });
    pro.appendChild(pu);
    var con = el('div', 'con');
    con.appendChild(el('h4', null, L.cons));
    var cu = el('ul');
    (c['cons_' + lang] || c.cons_en).forEach(function (t) { cu.appendChild(el('li', null, t)); });
    con.appendChild(cu);
    pc.appendChild(pro); pc.appendChild(con);
    d.appendChild(pc);

    if (c.take && c.take.length) {
      var tk = el('div', 'take');
      tk.appendChild(el('h4', null, L.take));
      var tu = el('ul');
      c.take.forEach(function (t) {
        var li = el('li');
        li.appendChild(el('span', null, lang === 'ar' ? t.ar : t.en));
        li.appendChild(chip(t.st, t));
        tu.appendChild(li);
      });
      tk.appendChild(tu);
      d.appendChild(tk);
    }
    return d;
  }

  function renderSources() {
    var host = document.getElementById('sourceList');
    host.textContent = '';
    var seen = {};
    C.forEach(function (c) {
      (c.facts || []).forEach(function (f) {
        var k = f.src;
        if (seen[k]) { if (seen[k].indexOf(c.id) < 0) seen[k].push(c.id); return; }
        seen[k] = [c.id];
      });
    });
    Object.keys(seen).forEach(function (url) {
      var row = el('div', 's');
      var names = seen[url].map(function (id) {
        var c = C.filter(function (x) { return x.id === id; })[0];
        return c ? (lang === 'ar' ? c.ar : c.en) : id;
      });
      row.appendChild(el('span', 'co', names.join(' · ')));
      var a = el('a', null, url.replace(/^https?:\/\//, ''));
      a.href = url; a.target = '_blank'; a.rel = 'noopener nofollow';
      row.appendChild(a);
      host.appendChild(row);
    });
  }

  function renderProgress() {
    var host = document.getElementById('progBar');
    if (!host) return;
    host.textContent = '';
    var tot = 0, done = 0, srv = 0, wip = 0;
    C.forEach(function (c) {
      (c.take || []).forEach(function (t) {
        tot++;
        if (t.srv) { srv++; return; }
        if (t.st === 'have') done++;
        else if (t.st === 'wip') wip++;
      });
    });
    var rest = tot - done - srv - wip;
    var den = tot - srv; var pct = den ? Math.round(done * 100 / den) : 0;
    var h = el('h3', null, L.prog);
    host.appendChild(h);
    var bar = el('div', 'bar');
    var fill = el('div', 'fill');
    fill.style.width = pct + '%';
    bar.appendChild(fill);
    host.appendChild(bar);
    var line = el('p', 'pline');
    line.appendChild(el('b', null, String(done)));
    line.appendChild(document.createTextNode(' ' + L.doneOf + ' ' + tot + '  ·  ' + rest + ' ' + L.restL + '  ·  ' + wip + ' ' + L.wipL + '  ·  ' + srv + ' ' + L.srvL + '  (' + pct + '%)'));
    host.appendChild(line);
  }

  function paint() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    L = T[lang] || T.en;
    Array.prototype.forEach.call(document.querySelectorAll('#langSw button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-lang') === lang);
    });
    document.querySelectorAll('.t-ar, .t-en').forEach(function (n) { n.style.display = ''; });
    renderStrip();
    renderList('aggStrengths', L.strengths, L.strengthsSub, M.strengths, true);
    renderList('aggWeak', L.weak, L.weakSub, M.weaknesses, false);
    renderGaps();
    renderJump();
    renderGroups();
    renderSources();
    renderProgress();
    var t = document.querySelector('title');
    if (t) {
      var n = String(COMP.length).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(+d); });
      t.textContent = lang === 'ar' ? 'ذكاء الشركات، ' + n + ' شركة نافسناها | مدقّق'
        : 'Company intelligence: ' + COMP.length + ' competitors | Mudaqqiq';
    }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('#langSw button') : null;
    if (!b) return;
    lang = b.getAttribute('data-lang') === 'ar' ? 'ar' : 'en';
    try { localStorage.setItem(STORE, lang); } catch (e2) {}
    try {
      var u = new URL(location.href);
      u.searchParams.set('lang', lang);
      history.replaceState(null, '', u.toString());
    } catch (e3) {}
    paint();
  });

  paint();
})();
