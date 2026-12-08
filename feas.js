/* مدق — دراسة جدوى داخل الأداة.
   المحرك هو calc.js من جدوى، منسوخ زي ما هو، وبيتحسب في المتصفح.
   مفيش أي رقم بيتحط من عندنا: كل رقم في النتيجة جاي من خانة كتبها المستخدم،
   وأي خانة ناقصة بتظهر في «ناقص» بدل ما نخترع لها رقم.
   الحفظ: على الجهاز دايمًا، وعلى الحساب لما يكون فيه جلسة شغالة فعلًا. */
(function () {
  'use strict';

  var SB = 'https://looepytttvyowhtenmnp.supabase.co';
  var KEY = 'sb_publishable_plh7kOsXIUyhygzfOLwrGA_udznt6Df';
  var SS = 'madq.cloud.session';
  var LS = 'madq.studies.v1';
  var TABLE = 'madq_studies';

  var C = window.JadwaCalc;
  var report = null, currentSid = null, cloudOk = false, cloudNote = '';

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function n(v) { return C.num(v); }

  /* ---------- الجلسة: نفس مفتاح الأرشيف، وبنتحقق منها مش بنفترضها ---------- */
  function session() { try { return JSON.parse(localStorage.getItem(SS) || 'null'); } catch (e) { return null; } }
  function verify() {
    var s = session();
    if (!s) { cloudOk = false; cloudNote = ''; return Promise.resolve(false); }
    if (s.exp && s.exp * 1000 < Date.now() + 60000) { cloudOk = false; cloudNote = 'الجلسة خلصت'; return Promise.resolve(false); }
    return fetch(SB + '/auth/v1/user', { headers: { apikey: KEY, Authorization: 'Bearer ' + s.at } })
      .then(function (r) {
        cloudOk = r.ok;
        cloudNote = r.ok ? '' : 'الجلسة مش شغالة';
        return cloudOk;
      })
      .catch(function () { cloudOk = false; cloudNote = 'مش عارفين نوصل للسيرفر'; return false; });
  }
  function api(path, opt) {
    opt = opt || {};
    var s = session();
    if (!s) return Promise.reject(new Error('مفيش جلسة'));
    return fetch(SB + '/rest/v1/' + path, {
      method: opt.method || 'GET',
      headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + s.at, Prefer: opt.prefer || '' },
      body: opt.body
    }).then(function (r) {
      if (!r.ok) return r.text().then(function (x) { throw new Error('HTTP ' + r.status + ' ' + x.slice(0, 140)); });
      return r.status === 204 ? null : r.json().catch(function () { return null; });
    });
  }

  /* ---------- المخزن المحلي ---------- */
  function localList() { try { var a = JSON.parse(localStorage.getItem(LS) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function localSave(list) { try { localStorage.setItem(LS, JSON.stringify(list.slice(-200))); } catch (e) {} }

  /* ---------- الشكل ---------- */
  var CSS = ''
    + '#s-feas .fg{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px 14px;margin:0 0 14px}'
    + '#s-feas .fw{display:flex;flex-direction:column;gap:5px}'
    + '#s-feas .fw label{font-size:12.5px;font-weight:600;color:#33505f}'
    + '#s-feas .fw input,#s-feas .fw select,#s-feas .fw textarea{padding:9px 11px;border:1px solid #cfd8e0;border-radius:9px;font:inherit;background:#fff;color:#12233a;min-width:0}'
    + '#s-feas .fw small{font-size:11.5px;color:#6b7c88}'
    + '#s-feas .wide{grid-column:1/-1}'
    + '#s-feas .acts{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 10px}'
    + '#s-feas .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin:0 0 14px}'
    + '#s-feas .kpi{border:1px solid #e2e8ee;border-radius:12px;padding:11px 13px;background:#fbfcfd}'
    + '#s-feas .kpi b{display:block;font-size:19px;color:#12233a;margin-top:3px}'
    + '#s-feas .kpi span{font-size:12px;color:#5d6c7a}'
    + '#s-feas .kpi em{display:block;font-style:normal;font-size:11.5px;color:#6b7c88;margin-top:4px}'
    + '#s-feas .v-pass{color:#1d6b4f}#s-feas .v-fail{color:#b3261e}#s-feas .v-unk{color:#8a6d1f}'
    + '#s-feas .line{display:flex;gap:8px;align-items:flex-start;font-size:13px;margin:6px 0;color:#33505f}'
    + '#s-feas .line i{font-style:normal;flex:0 0 auto}'
    + '#s-feas .studies{margin:10px 0 0;padding:0;list-style:none}'
    + '#s-feas .studies li{display:flex;gap:8px;align-items:center;justify-content:space-between;border:1px solid #e2e8ee;border-radius:10px;padding:8px 11px;margin:0 0 7px;background:#fff;font-size:13px}'
    + '#s-feas .studies .nm{font-weight:600;color:#12233a}'
    + '#s-feas .studies .dt{font-size:11.5px;color:#6b7c88}'
    + '#s-feas .studies button{padding:5px 10px;border-radius:8px;border:1px solid #cfd8e0;background:#fff;font:600 12px system-ui,sans-serif;cursor:pointer;color:#12233a}'
    + '#s-feas .msg{font-size:12.5px;min-height:17px;margin:2px 0 0}'
    + '#s-feas .msg.ok{color:#1d6b4f}#s-feas .msg.bad{color:#b3261e}#s-feas .msg.warn{color:#8a6d1f}';

  function field(id, label, hint, type, attrs) {
    return '<div class="fw' + (attrs && attrs.wide ? ' wide' : '') + '"><label for="' + id + '">' + label + '</label>'
      + (type === 'textarea'
        ? '<textarea id="' + id + '" rows="2" placeholder="' + (attrs && attrs.ph || '') + '"></textarea>'
        : '<input id="' + id + '" type="' + (type || 'text') + '" inputmode="' + (type === 'number' ? 'decimal' : 'text') + '" placeholder="' + (attrs && attrs.ph || '') + '">')
      + (hint ? '<small>' + hint + '</small>' : '') + '</div>';
  }

  function html() {
    return ''
      + '<div class="toolbar noprint bar-card"><h2 class="sec">دراسة جدوى</h2><div class="grow"></div>'
      + '<button class="btn" id="feasCalc" type="button">احسب</button>'
      + '<button class="btn" id="feasSave" type="button">احفظ الدراسة</button>'
      + '<button class="btn ghost" id="feasNew" type="button">دراسة جديدة</button>'
      + '<button class="btn ghost" id="feasMine" type="button">دراساتي</button></div>'
      + '<div class="card" style="padding:16px">'
      + '<div class="fg">'
      + field('fName', 'اسم المشروع', '', 'text', { ph: 'مثال: ورشة صغيرة' })
      + field('fCur', 'العملة', 'الرمز اللي تحب يظهر جنب الأرقام', 'text', { ph: 'ج.م' })
      + field('fUnit', 'اسم الوحدة', 'اللي بتبيعه', 'text', { ph: 'قطعة' })
      + field('fDesc', 'وصف قصير', '', 'textarea', { wide: true, ph: 'المشروع بيعمل إيه، لمين' })
      + field('fPrice', 'سعر بيع الوحدة', 'رقم', 'number')
      + field('fVar', 'التكلفة المتغيرة للوحدة', 'الخامات والشغل لكل وحدة', 'number')
      + field('fVol', 'الكمية المتوقعة شهريًا', 'بالوحدة', 'number')
      + field('fStartup', 'إجمالي تكاليف البدء', 'اللي بتدفعه مرة واحدة قبل أول بيع', 'number')
      + field('fFixed', 'المصروف الثابت شهريًا', 'إيجار، رواتب، اشتراكات', 'number')
      + field('fCapital', 'رأس المال المتاح', 'الكاش اللي معاك دلوقتي للمشروع', 'number')
      + '<div class="fw"><label for="fGoal">الهدف</label><select id="fGoal">'
      + '<option value="">اختر</option><option value="income">دخل شهري</option><option value="growth">نمو (إيراد شهري)</option><option value="oneoff">مبلغ لمرة واحدة</option>'
      + '</select><small>الهدف بيحدد إيه اللي بنقيس عليه</small></div>'
      + field('fTarget', 'رقم الهدف', 'المبلغ اللي بتستهدفه', 'number')
      + field('fTargetMonth', 'الشهر المستهدف', 'بعد كام شهر تحب توصله (اختياري)', 'number')
      + '</div>'
      + '<div class="acts"></div>'
      + '<div id="feasOut"></div>'
      + '<div class="msg" id="feasMsg" role="status"></div>'
      + '<ul class="studies" id="feasList"></ul>'
      + '</div>';
  }

  /* ---------- قراءة الخانات ---------- */
  function read() {
    var goal = $('fGoal').value;
    var g = { type: goal || null, horizonMonths: 24 };
    var t = n($('fTarget').value);
    if (goal === 'income') g.targetMonthlyProfit = t;
    if (goal === 'growth') g.targetMonthlyRevenue = t;
    if (goal === 'oneoff') g.targetTotalProfit = t;
    g.targetMonth = n($('fTargetMonth').value);
    var startup = n($('fStartup').value), fixed = n($('fFixed').value);
    return {
      name: $('fName').value.trim(),
      desc: $('fDesc').value.trim(),
      currency: $('fCur').value.trim(),
      unitName: $('fUnit').value.trim(),
      price: n($('fPrice').value),
      varCost: n($('fVar').value),
      volume: n($('fVol').value),
      capital: n($('fCapital').value),
      marketingMonthly: 0,
      startupCosts: startup === null ? [] : [{ label: 'بدء', amount: startup, month: 0 }],
      fixedCosts: fixed === null ? [] : [{ label: 'شهري', amount: fixed }],
      goal: g,
      criteria: {}
    };
  }

  function money(v, cur) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    var r = Math.round(v * 100) / 100;
    var s = r.toLocaleString('en-US', { maximumFractionDigits: 2 });
    return cur ? s + ' ' + esc(cur) : s;
  }
  function units(v) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    return (Math.round(v * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  function pct(v) { return (v === null || v === undefined || !isFinite(v)) ? '—' : (Math.round(v * 10) / 10).toLocaleString('en-US') + '%'; }

  var MISS = { price: 'سعر بيع الوحدة', varCost: 'التكلفة المتغيرة للوحدة', volume: 'الكمية المتوقعة شهريًا', capital: 'رأس المال المتاح', fixedCosts: 'المصروف الثابت شهريًا' };
  var BAND = {
    coherent: ['متّسق', 'pass', 'الأرقام ماشية مع بعضها، وكل المعايير اللي اتقاست عدّت'],
    conditional: ['مشروط', 'unk', 'فيه بند أو أكتر محتاج تعديل قبل ما تبدأ'],
    weak: ['ضعيف', 'fail', 'أغلب المعايير مش ناجحة بالأرقام اللي كتبتها'],
    fails: ['بيسقط', 'fail', 'فيه رقم بيمنع المشروع يشتغل زي ما هو'],
    incomplete: ['ناقص بيانات', 'unk', 'مش هنحكم قبل ما الخانات الأساسية تتكتب']
  };

  function render() {
    var cur = $('fCur').value.trim();
    var st = read();
    report = C.analyze(st);
    var r = report, i = r.i;
    var out = $('feasOut');
    var rows = [];

    /* رأس المال المطلوب: البدء + أي عجز في الكاش على مدى ٢٤ شهر */
    var capNeed = null, capNote = '';
    if (r.totals.startup !== null && r.minCash !== null) {
      capNeed = r.totals.startup + Math.max(0, -r.minCash);
      capNote = r.minCash < 0 ? 'منهم ' + money(-r.minCash, cur) + ' عجز كاش في الشهر ' + r.fundingGapMonth : 'الكاش مبيغطاش تحت الصفر بالأرقام دي';
    } else if (r.totals.startup) {
      capNeed = r.totals.startup;
      capNote = 'تكاليف البدء بس؛ العجز محتاج رأس المال والكمية';
    }
    rows.push(['رأس المال المطلوب', money(capNeed, cur), capNote, '']);

    /* نقطة التعادل */
    var beNote = r.breakEven.units === null ? 'محتاج سعر وتكلفة متغيرة ومصروف ثابت' : 'في الشهر، ' + money(r.breakEven.revenue, cur) + ' إيراد';
    rows.push(['نقطة التعادل', r.breakEven.units === null ? '—' : units(r.breakEven.units) + ' ' + (st.unitName || 'وحدة'), beNote, '']);

    /* هامش الوحدة والهامش % */
    rows.push(['هامش الوحدة', money(r.totals.contribution, cur), 'سعر البيع ناقص التكلفة المتغيرة', r.totals.contribution === null ? 'unk' : r.totals.contribution > 0 ? 'pass' : 'fail']);
    rows.push(['هامش الربح', pct(r.totals.marginPct), 'من سعر البيع', r.totals.marginPct === null ? 'unk' : r.totals.marginPct >= 20 ? 'pass' : 'unk']);

    /* التعثر قبل أول دفعة */
    var stall = '—', stallNote = 'محتاج رأس المال والكمية والسعر عشان نحسبها';
    if (r.fundingGapMonth !== null) { stall = 'أيوه، الشهر ' + r.fundingGapMonth; stallNote = 'الكاش بينزل تحت الصفر قبل ما الإيراد يغطي'; }
    else if (r.projection) { stall = 'لأ'; stallNote = 'بالأرقام دي الكاش مبيوصلش تحت الصفر في ' + r.horizon + ' شهر'; }
    rows.push(['يتعثر قبل أول دفعة؟', stall, stallNote, r.fundingGapMonth !== null ? 'fail' : r.projection ? 'pass' : 'unk']);

    var band = BAND[r.score.band] || BAND.incomplete;
    var html = '<div class="kpis">' + rows.map(function (x) {
      return '<div class="kpi"><span>' + x[0] + '</span><b class="' + (x[3] === 'pass' ? 'v-pass' : x[3] === 'fail' ? 'v-fail' : x[3] === 'unk' ? 'v-unk' : '') + '">' + x[1] + '</b>' + (x[2] ? '<em>' + x[2] + '</em>' : '') + '</div>';
    }).join('') + '</div>';

    html += '<div class="line"><i class="' + (band[1] === 'pass' ? 'v-pass' : band[1] === 'fail' ? 'v-fail' : 'v-unk') + '">●</i><div><b>الحكم قبل البدء: ' + band[0] + '</b><br><span style="font-size:12.5px;color:#5d6c7a">' + band[2] + '</span></div></div>';

    if (r.missing.length) {
      html += '<div class="line"><i class="v-unk">●</i><div><b>ناقص:</b> ' + r.missing.map(function (k) { return MISS[k] || k; }).join('، ')
        + '<br><span style="font-size:12.5px;color:#5d6c7a">الأرقام دي مش هنخترعها؛ اكتبها في الخانات فوق ويتحسب الحكم من جديد.</span></div></div>';
    }

    var extra = [];
    if (r.sensitivity.priceFloor !== null) extra.push('أقل سعر تقدر تبيعه بيه: ' + money(r.sensitivity.priceFloor, cur));
    if (r.sensitivity.minVolumeCashPositive !== null) extra.push('أقل كمية تخلي الكاش ميغطاش تحت الصفر: ' + units(r.sensitivity.minVolumeCashPositive) + ' ' + (st.unitName || 'وحدة') + ' في الشهر');
    if (r.sensitivity.volumeCushionPct !== null) {
      extra.push(r.sensitivity.volumeCushionPct >= 0
        ? 'الكمية اللي كتبتها فوق التعادل بـ ' + pct(r.sensitivity.volumeCushionPct)
        : 'الكمية اللي كتبتها أقل من التعادل بـ ' + pct(Math.abs(r.sensitivity.volumeCushionPct)) + '، يعني مش هتغطي المصروف الثابت');
    }
    if (r.goal && r.goal.months !== null && r.goal.months !== undefined) extra.push('الهدف بيتحقق في الشهر ' + r.goal.months);
    if (extra.length) html += '<div class="line"><i>•</i><div>' + extra.map(esc).join('<br>') + '</div></div>';

    out.innerHTML = html;
    return r;
  }

  /* ---------- الدراسات ---------- */
  function studiesRender() {
    var list = localList().slice().reverse();
    var ul = $('feasList');
    if (!list.length) { ul.innerHTML = '<li><span class="dt">مفيش دراسات محفوظة لسه.</span></li>'; return; }
    ul.innerHTML = list.map(function (s) {
      return '<li data-sid="' + esc(s.sid) + '"><span><span class="nm">' + esc(s.name || 'بدون اسم') + '</span>'
        + '<span class="dt"> · ' + esc((s.at || '').replace('T', ' ').slice(0, 16)) + '</span></span>'
        + '<span><button type="button" data-open="' + esc(s.sid) + '">افتح</button> '
        + '<button type="button" data-del="' + esc(s.sid) + '">امسح</button></span></li>';
    }).join('');
  }

  function fill(study) {
    $('fName').value = study.name || '';
    $('fDesc').value = study.desc || '';
    $('fCur').value = study.currency || '';
    $('fUnit').value = study.unitName || '';
    $('fPrice').value = study.price == null ? '' : study.price;
    $('fVar').value = study.varCost == null ? '' : study.varCost;
    $('fVol').value = study.volume == null ? '' : study.volume;
    $('fCapital').value = study.capital == null ? '' : study.capital;
    var su = (study.startupCosts || [])[0];
    var fx = (study.fixedCosts || [])[0];
    $('fStartup').value = su && su.amount != null ? su.amount : '';
    $('fFixed').value = fx && fx.amount != null ? fx.amount : '';
    var g = study.goal || {};
    $('fGoal').value = g.type || '';
    var t = g.type === 'income' ? g.targetMonthlyProfit : g.type === 'growth' ? g.targetMonthlyRevenue : g.type === 'oneoff' ? g.targetTotalProfit : '';
    $('fTarget').value = t == null ? '' : t;
    $('fTargetMonth').value = g.targetMonth == null ? '' : g.targetMonth;
  }

  function msg(text, kind) { var m = $('feasMsg'); m.textContent = text || ''; m.className = 'msg' + (kind ? ' ' + kind : ''); }

  function save() {
    var study = read();
    if (!study.name) { msg('اكتب اسم المشروع الأول عشان الدراسة تتعرف تاني.', 'bad'); $('fName').focus(); return; }
    var r = render();
    var sid = currentSid || ('f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    var rec = { sid: sid, name: study.name, at: new Date().toISOString(), study: study };
    var list = localList().filter(function (x) { return x.sid !== sid; });
    list.push(rec);
    localSave(list);
    studiesRender();
    msg('اتحفظت على الجهاز.', 'ok');
    verify().then(function (ok) {
      if (!ok) {
        msg(cloudNote ? 'اتحفظت على الجهاز. ' + cloudNote + '، فمش اتحفظت على الحساب.' : 'اتحفظت على الجهاز. سجّل دخولك من زر المزامنة عشان تتحفظ على حسابك.', 'warn');
        return;
      }
      var s = session();
      api(TABLE + '?on_conflict=user_id,sid', {
        method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
        body: JSON.stringify([{ user_id: s.uid, sid: sid, name: study.name, data: { study: study }, updated_at: new Date().toISOString() }])
      }).then(function () { msg('اتحفظت على حسابك كمان.', 'ok'); })
        .catch(function (e) { msg('اتحفظت على الجهاز، بس الحساب رفض: ' + e.message, 'bad'); });
    });
    currentSid = sid;
  }

  function pull() {
    return verify().then(function (ok) {
      if (!ok) return;
      return api(TABLE + '?select=sid,name,data,updated_at&order=updated_at.desc&limit=100').then(function (rows) {
        if (!Array.isArray(rows) || !rows.length) return;
        var list = localList();
        var bySid = {};
        list.forEach(function (x) { bySid[x.sid] = x; });
        rows.forEach(function (row) {
          var st = row.data && row.data.study ? row.data.study : null;
          if (!st) return;
          bySid[row.sid] = { sid: row.sid, name: row.name || st.name || '', at: row.updated_at, study: st };
        });
        localSave(Object.keys(bySid).map(function (k) { return bySid[k]; }));
        studiesRender();
      });
    }).catch(function () {});
  }

  function remove(sid) {
    localSave(localList().filter(function (x) { return x.sid !== sid; }));
    studiesRender();
    verify().then(function (ok) {
      if (!ok) return;
      api(TABLE + '?sid=eq.' + encodeURIComponent(sid), { method: 'DELETE' }).catch(function () {});
    });
  }

  /* ---------- التركيب في الصفحة ---------- */
  function build() {
    if ($('s-feas')) return;
    var st = document.createElement('style'); st.id = 'feas-style'; st.textContent = CSS; document.head.appendChild(st);

    var nav = document.querySelector('.navright');
    if (nav && !$('btnFeas')) {
      var b = document.createElement('button');
      b.className = 'btn link'; b.id = 'btnFeas'; b.type = 'button'; b.textContent = 'دراسة جدوى';
      nav.insertBefore(b, nav.querySelector('.langsw') || null);
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(document.querySelectorAll('.screen'), function (s) { s.classList.remove('on'); });
        $('s-feas').classList.add('on');
        window.scrollTo(0, 0);
      });
    }

    var main = document.querySelector('main') || document.body;
    var sec = document.createElement('section');
    sec.id = 's-feas'; sec.className = 'screen';
    sec.innerHTML = html();
    main.appendChild(sec);

    $('feasCalc').addEventListener('click', render);
    $('feasCalc2').addEventListener('click', render);
    $('feasSave').addEventListener('click', save);
    $('feasNew').addEventListener('click', function () {
      ['fName', 'fDesc', 'fCur', 'fUnit', 'fPrice', 'fVar', 'fVol', 'fStartup', 'fFixed', 'fCapital', 'fTarget', 'fTargetMonth'].forEach(function (id) { $(id).value = ''; });
      $('fGoal').value = ''; $('feasOut').innerHTML = ''; currentSid = null; msg('', '');
    });
    $('feasMine').addEventListener('click', function () { pull(); studiesRender(); $('feasList').scrollIntoView({ block: 'nearest' }); });
    $('feasList').addEventListener('click', function (e) {
      var t = e.target;
      if (t.hasAttribute('data-open')) {
        var sid = t.getAttribute('data-open');
        var rec = localList().filter(function (x) { return x.sid === sid; })[0];
        if (!rec) return;
        fill(rec.study); currentSid = sid; render(); msg('فتحنا الدراسة. عدّل براحتك واحفظ تاني.', 'ok');
        window.scrollTo(0, 0);
      } else if (t.hasAttribute('data-del')) {
        remove(t.getAttribute('data-del'));
      }
    });
    studiesRender();
    pull();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
