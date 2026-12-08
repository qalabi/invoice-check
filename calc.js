/* Jadwa / جدوى — feasibility engine.
   Pure functions. No market data, no defaults for facts.
   Every number returned is derived from inputs the user typed.
   Missing inputs come back as null plus a "needs" key the UI prints. */
(function (global) {
  'use strict';

  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v).replace(/[,\s]/g, '').replace(/[٠-٩]/g, function (d) {
      return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    });
    if (s === '' || s === '-' || s === '.') return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }

  function itemsTotal(items, key) {
    if (!Array.isArray(items)) return 0;
    var total = 0, any = false;
    for (var i = 0; i < items.length; i++) {
      var v = num(items[i] && items[i][key]);
      if (v !== null) { total += v; any = true; }
    }
    return any ? total : 0;
  }

  function startupByMonth(items) {
    var out = {};
    if (!Array.isArray(items)) return out;
    for (var i = 0; i < items.length; i++) {
      var it = items[i] || {};
      var amt = num(it.amount);
      if (amt === null) continue;
      var m = num(it.month);
      m = (m === null ? 0 : Math.max(0, Math.round(m)));
      out[m] = (out[m] || 0) + amt;
    }
    return out;
  }

  function inputs(study) {
    var s = study || {};
    var m = s.market || {};
    var g = s.goal || {};
    var unit = {
      price: num(s.price),
      varCost: num(s.varCost),
      volume: num(s.volume),
      growthPct: num(s.volumeGrowthPct),
      capacity: num(m.capacity),
      delay: num(m.collectionDelayMonths),
      capital: num(s.capital),
      marketing: num(s.marketingMonthly),
      competitorPrice: num(m.competitorPrice),
      cac: num(m.cac)
    };
    var startup = startupByMonth(s.startupCosts);
    unit.startupTotal = itemsTotal(s.startupCosts, 'amount');
    unit.startupByMonth = startup;
    unit.fixedItems = itemsTotal(s.fixedCosts, 'amount');
    unit.fixedCount = Array.isArray(s.fixedCosts) ? s.fixedCosts.filter(function (x) { return num(x && x.amount) !== null; }).length : 0;
    unit.marketing = unit.marketing === null ? 0 : unit.marketing;
    unit.fixedTotal = unit.fixedItems + unit.marketing;
    unit.horizon = num(g.horizonMonths) || 24;
    unit.goal = {
      type: g.type || null,
      targetMonthlyProfit: num(g.targetMonthlyProfit),
      targetMonthlyRevenue: num(g.targetMonthlyRevenue),
      targetTotalProfit: num(g.targetTotalProfit),
      targetMonth: num(g.targetMonth)
    };
    var c = s.criteria || {};
    unit.criteria = {
      minMarginPct: num(c.minMarginPct),
      maxBreakevenMonths: num(c.maxBreakevenMonths),
      minCushionPct: num(c.minCushionPct),
      minRunwayMonths: num(c.minRunwayMonths)
    };
    return unit;
  }

  /* Core projection. delay = months before money actually lands. */
  function project(i, opts) {
    opts = opts || {};
    var horizon = opts.horizon || i.horizon || 24;
    var volume = opts.volume !== undefined ? opts.volume : i.volume;
    var growth = opts.growth !== undefined ? opts.growth : (i.growthPct === null ? 0 : i.growthPct / 100);
    var delay = Math.max(0, Math.round(i.delay === null ? 0 : i.delay));
    var cap = i.capacity;
    var months = [];
    var revenueByMonth = {};
    var cash = (i.capital === null ? 0 : i.capital) - (i.startupByMonth[0] || 0);
    var cumProfit = 0;
    for (var m = 1; m <= horizon; m++) {
      var units = volume * Math.pow(1 + growth, m - 1);
      if (cap !== null && cap >= 0) units = Math.min(units, cap);
      var revenue = units * i.price;
      revenueByMonth[m] = revenue;
      var collected = delay > 0 ? (m - delay >= 1 ? revenueByMonth[m - delay] : 0) : revenue;
      var varc = units * i.varCost;
      var profit = revenue - varc - i.fixedTotal;
      var startup = i.startupByMonth[m] || 0;
      cumProfit += profit;
      cash = cash + collected - varc - i.fixedTotal - startup;
      months.push({
        m: m, units: units, revenue: revenue, collected: collected,
        varc: varc, fixed: i.fixedTotal, startup: startup,
        profit: profit, cumProfit: cumProfit, cash: cash
      });
    }
    return months;
  }

  function firstMonth(months, fn) {
    for (var k = 0; k < months.length; k++) if (fn(months[k])) return months[k].m;
    return null;
  }

  /* Smallest constant volume at which cash never goes below zero over the horizon. */
  function minVolumeCashPositive(i, horizon) {
    if (i.price === null || i.varCost === null || i.price <= i.varCost) return null;
    function ok(v) {
      var ms = project(i, { horizon: horizon, volume: v, growth: 0 });
      for (var k = 0; k < ms.length; k++) if (ms[k].cash < -1e-6) return false;
      return true;
    }
    var hi = Math.max(i.volume === null ? 0 : i.volume, 1) * 4 + 10;
    var guard = 0;
    while (!ok(hi) && guard < 60) { hi *= 2; guard++; }
    if (!ok(hi)) return null;
    var lo = 0;
    for (var n = 0; n < 60; n++) {
      var mid = (lo + hi) / 2;
      if (ok(mid)) hi = mid; else lo = mid;
    }
    return hi;
  }

  function d(key, args) { return { key: key, args: args || {} }; }

  function analyze(study) {
    var i = inputs(study);
    var missing = [];
    function need(k, when) { if (when) missing.push(k); }

    var hasPrice = i.price !== null;
    var hasVar = i.varCost !== null;
    var hasVol = i.volume !== null;
    need('price', !hasPrice);
    need('varCost', !hasVar);
    need('volume', !hasVol);
    need('capital', i.capital === null);
    if (i.fixedCount === 0 && !i.marketing) need('fixedCosts', true);

    var contribution = (hasPrice && hasVar) ? i.price - i.varCost : null;
    var marginPct = (contribution !== null && i.price) ? (contribution / i.price) * 100 : null;

    var beUnits = null, beRevenue = null;
    if (contribution !== null && contribution > 0) {
      beUnits = i.fixedTotal / contribution;
      beRevenue = beUnits * (hasPrice ? i.price : 0);
    }

    var priceFloor = null, priceCushionPct = null, varCeiling = null, fixedCeiling = null, volumeCushionPct = null;
    if (hasVar && hasVol && i.volume > 0) {
      priceFloor = i.varCost + i.fixedTotal / i.volume;
      if (hasPrice && i.price) priceCushionPct = ((i.price - priceFloor) / i.price) * 100;
    }
    if (hasPrice && hasVol && i.volume > 0) {
      varCeiling = i.price - i.fixedTotal / i.volume;
      if (contribution !== null) fixedCeiling = contribution * i.volume;
    }
    if (beUnits !== null && hasVol && i.volume > 0) volumeCushionPct = ((i.volume - beUnits) / i.volume) * 100;

    var cacUnits = (i.cac !== null && contribution !== null && contribution > 0) ? i.cac / contribution : null;

    var months = null, breakEvenMonth = null, paybackMonth = null, fundingGapMonth = null,
      minCash = null, endCash = null, endCumProfit = null, monthsToGoal = null;

    if (hasPrice && hasVar && hasVol && i.capital !== null) {
      months = project(i, {});
      breakEvenMonth = firstMonth(months, function (x) { return x.profit >= -1e-6; });
      paybackMonth = firstMonth(months, function (x) { return x.cumProfit >= i.startupTotal - 1e-6; });
      fundingGapMonth = firstMonth(months, function (x) { return x.cash < -1e-6; });
      minCash = Math.min.apply(null, months.map(function (x) { return x.cash; }));
      endCash = months[months.length - 1].cash;
      endCumProfit = months[months.length - 1].cumProfit;
      var g = i.goal;
      if (g.type === 'income' && g.targetMonthlyProfit !== null) {
        monthsToGoal = firstMonth(months, function (x) { return x.profit >= g.targetMonthlyProfit - 1e-6; });
      } else if (g.type === 'growth' && g.targetMonthlyRevenue !== null) {
        monthsToGoal = firstMonth(months, function (x) { return x.revenue >= g.targetMonthlyRevenue - 1e-6; });
      } else if (g.type === 'oneoff' && g.targetTotalProfit !== null) {
        monthsToGoal = firstMonth(months, function (x) { return x.cumProfit >= g.targetTotalProfit - 1e-6; });
      }
    }

    var minVolCash = (hasPrice && hasVar && hasVol && i.capital !== null)
      ? minVolumeCashPositive(i, i.horizon) : null;

    /* months the money lasts if no sales arrive at all */
    var runwayMonths = null;
    if (i.capital !== null && i.fixedTotal > 0) {
      runwayMonths = (i.capital - i.startupTotal) / i.fixedTotal;
    }

    /* ---- goal plan ---- */
    var goal = { type: i.goal.type, missing: [], requiredUnits: null, requiredPrice: null, requiredFixedCeiling: null, monthsToGoal: monthsToGoal, reached: null, target: null };
    if (i.goal.type === 'income') {
      goal.target = i.goal.targetMonthlyProfit;
      if (goal.target === null) goal.missing.push('goal.targetMonthlyProfit');
      else if (contribution !== null && contribution > 0) {
        goal.requiredUnits = (i.fixedTotal + goal.target) / contribution;
        if (hasVol && i.volume > 0) goal.requiredPrice = i.varCost + (i.fixedTotal + goal.target) / i.volume;
        if (hasVol) goal.requiredFixedCeiling = contribution * i.volume - goal.target;
      }
      if (goal.target !== null && monthsToGoal !== null) goal.reached = monthsToGoal !== null;
    } else if (i.goal.type === 'growth') {
      goal.target = i.goal.targetMonthlyRevenue;
      if (goal.target === null) goal.missing.push('goal.targetMonthlyRevenue');
      else if (hasPrice && i.price > 0) goal.requiredUnits = goal.target / i.price;
      if (goal.target !== null && monthsToGoal !== null) goal.reached = true;
    } else if (i.goal.type === 'oneoff') {
      goal.target = i.goal.targetTotalProfit;
      if (goal.target === null) goal.missing.push('goal.targetTotalProfit');
      else if (contribution !== null && contribution > 0) {
        var H = i.horizon;
        goal.requiredUnits = (goal.target + i.fixedTotal * H) / (contribution * H);
      }
      if (goal.target !== null) goal.reached = monthsToGoal !== null;
    } else if (i.goal.type === 'breakeven') {
      goal.target = null;
      goal.requiredUnits = beUnits;
      goal.reached = breakEvenMonth !== null;
      if (i.goal.targetMonth !== null && breakEvenMonth !== null) goal.reached = breakEvenMonth <= i.goal.targetMonth;
    } else {
      goal.missing.push('goal.type');
    }
    if (i.goal.targetMonth === null && (i.goal.type === 'income' || i.goal.type === 'growth' || i.goal.type === 'breakeven')) {
      goal.missing.push('goal.targetMonth');
    }
    if (goal.reached === null && monthsToGoal === null && goal.target !== null && months) goal.reached = false;

    /* ---- criteria ---- */
    var C = i.criteria;
    var crit = [];
    function add(id, weight, status, value, target, drivers) {
      crit.push({ id: id, weight: weight, status: status, value: value, target: target, drivers: drivers || [] });
    }

    if (contribution === null) add('margin', 3, 'unknown', null, 0, [d('drv.needsPriceVarCost')]);
    else add('margin', 3, contribution > 0 ? 'pass' : 'fail', contribution, 0,
      [d('drv.priceMinusVarCost', { price: i.price, varCost: i.varCost })]);

    if (marginPct === null) add('marginPct', 2, 'unknown', null, C.minMarginPct, [d('drv.needsPriceVarCost')]);
    else if (C.minMarginPct === null) add('marginPct', 2, 'unknown', marginPct, null, [d('drv.noCriterion')]);
    else add('marginPct', 2, marginPct >= C.minMarginPct ? 'pass' : 'fail', marginPct, C.minMarginPct,
      [d('drv.marginOverPrice', { contribution: contribution, price: i.price })]);

    if (breakEvenMonth === null) add('breakeven', 3, beUnits === null && contribution !== null ? 'fail' : 'unknown', null, C.maxBreakevenMonths, [d('drv.needsProjection')]);
    else if (C.maxBreakevenMonths === null) add('breakeven', 3, 'unknown', breakEvenMonth, null, [d('drv.noCriterion')]);
    else add('breakeven', 3, breakEvenMonth <= C.maxBreakevenMonths ? 'pass' : 'fail', breakEvenMonth, C.maxBreakevenMonths,
      [d('drv.beUnitsOverContribution', { fixed: i.fixedTotal, contribution: contribution })]);

    if (volumeCushionPct === null) add('cushion', 2, 'unknown', null, C.minCushionPct, [d('drv.needsVolumePrice')]);
    else if (C.minCushionPct === null) add('cushion', 2, 'unknown', volumeCushionPct, null, [d('drv.noCriterion')]);
    else add('cushion', 2, volumeCushionPct >= C.minCushionPct ? 'pass' : 'fail', volumeCushionPct, C.minCushionPct,
      [d('drv.volumeVsBeUnits', { volume: i.volume, beUnits: beUnits })]);

    if (months === null) add('noGap', 3, 'unknown', null, 0, [d('drv.needsCapital')]);
    else add('noGap', 3, fundingGapMonth === null ? 'pass' : 'fail', fundingGapMonth, null,
      [d('drv.capitalMinusStartup', { capital: i.capital, startup: i.startupTotal }), d('drv.monthlyBurn', { burn: i.fixedTotal + (i.varCost === null || i.volume === null ? 0 : i.varCost * i.volume) })]);

    if (paybackMonth === null && months === null) add('payback', 2, 'unknown', null, i.horizon, [d('drv.needsCapital')]);
    else add('payback', 2, paybackMonth !== null && paybackMonth <= i.horizon ? 'pass' : 'fail', paybackMonth, i.horizon,
      [d('drv.startupRecovered', { startup: i.startupTotal })]);

    if (runwayMonths === null) add('runway', 2, 'unknown', null, C.minRunwayMonths, [d('drv.needsCapital')]);
    else if (C.minRunwayMonths === null) add('runway', 2, 'unknown', runwayMonths, null, [d('drv.noCriterion')]);
    else add('runway', 2, runwayMonths >= C.minRunwayMonths ? 'pass' : 'fail', runwayMonths, C.minRunwayMonths,
      [d('drv.runwayFormula', { capital: i.capital, startup: i.startupTotal, fixed: i.fixedTotal })]);

    if (i.capacity === null) add('capacity', 2, 'unknown', null, beUnits, [d('drv.needsCapacity')]);
    else if (beUnits === null) add('capacity', 2, 'unknown', null, null, [d('drv.needsBeUnits')]);
    else add('capacity', 2, i.capacity >= beUnits ? 'pass' : 'fail', i.capacity, beUnits,
      [d('drv.capacityVsBeUnits', { capacity: i.capacity, beUnits: beUnits })]);

    if (i.competitorPrice === null) add('priceVsMarket', 2, 'unknown', null, null, [d('drv.needsCompetitorPrice')]);
    else if (!hasPrice) add('priceVsMarket', 2, 'unknown', null, i.competitorPrice, [d('drv.needsPrice')]);
    else add('priceVsMarket', 2, i.price <= i.competitorPrice ? 'pass' : 'fail', i.price, i.competitorPrice,
      [d('drv.priceVsCompetitor', { price: i.price, competitor: i.competitorPrice })]);

    if (i.goal.type === null) add('goal', 3, 'unknown', null, null, [d('drv.noGoal')]);
    else if (goal.target === null && i.goal.type !== 'breakeven') add('goal', 3, 'unknown', null, null, [d('drv.goalNoTarget')]);
    else if (i.goal.type === 'breakeven') {
      if (breakEvenMonth === null) add('goal', 3, 'unknown', null, i.goal.targetMonth, [d('drv.needsProjection')]);
      else if (i.goal.targetMonth === null) add('goal', 3, 'unknown', breakEvenMonth, null, [d('drv.noCriterion')]);
      else add('goal', 3, breakEvenMonth <= i.goal.targetMonth ? 'pass' : 'fail', breakEvenMonth, i.goal.targetMonth, [d('drv.beMonthVsTarget', { be: breakEvenMonth, target: i.goal.targetMonth })]);
    } else if (monthsToGoal === null) add('goal', 3, 'fail', null, i.goal.targetMonth, [d('drv.goalNotReached')]);
    else if (i.goal.targetMonth === null) add('goal', 3, 'unknown', monthsToGoal, null, [d('drv.noCriterion')]);
    else add('goal', 3, monthsToGoal <= i.goal.targetMonth ? 'pass' : 'fail', monthsToGoal, i.goal.targetMonth,
      [d('drv.goalMonthVsTarget', { m: monthsToGoal, target: i.goal.targetMonth })]);

    var passedW = 0, scoredW = 0, passedN = 0, scoredN = 0, failedN = 0;
    crit.forEach(function (c) {
      if (c.status !== 'unknown') {
        scoredW += c.weight; scoredN++;
        if (c.status === 'pass') { passedW += c.weight; passedN++; } else failedN++;
      }
    });
    var scorePct = scoredW ? (passedW / scoredW) * 100 : null;

    var hardFail = [];
    if (contribution !== null && contribution <= 0) hardFail.push('margin');
    if (fundingGapMonth !== null) hardFail.push('noGap');
    if (i.capacity !== null && beUnits !== null && i.capacity < beUnits) hardFail.push('capacity');
    if (beUnits !== null && contribution !== null && contribution > 0 && beUnits === Infinity) hardFail.push('breakeven');

    var band = 'incomplete';
    if (missing.length === 0 || (months !== null && contribution !== null)) {
      if (hardFail.length) band = 'fails';
      else if (scorePct === null) band = 'incomplete';
      else if (failedN === 0) band = 'coherent';
      else if (scorePct >= 50) band = 'conditional';
      else band = 'weak';
    }
    if (months === null || contribution === null) band = 'incomplete';
    var goalCrit = crit.filter(function (c) { return c.id === 'goal'; })[0];
    if (band === 'coherent' && goalCrit && goalCrit.status === 'fail') band = 'conditional';

    /* ---- what breaks first: driven by the failing criteria, so it can never
       contradict the scored list above ---- */
    var BREAK_OF = {
      margin: 'margin', marginPct: 'marginPct', breakeven: 'breakeven', cushion: 'cushion',
      noGap: 'cash', payback: 'payback', runway: 'runway', capacity: 'capacity',
      priceVsMarket: 'priceMarket', goal: 'timing'
    };
    var breaks = [];
    crit.forEach(function (c) {
      if (c.status !== 'fail') return;
      var id = BREAK_OF[c.id];
      if (!id) return;
      if (id === 'timing' && monthsToGoal === null) id = 'goalNever';
      breaks.push({
        id: id, severity: c.weight >= 3 ? 3 : 2, value: c.value, needed: c.target,
        drivers: c.drivers, crit: c.id
      });
    });
    breaks.sort(function (a, b) { return b.severity - a.severity; });

    /* ---- risks (each tied to a computed number) ---- */
    var risks = [];
    if (missing.length) risks.push({ id: 'missing', severity: 2, args: { list: missing } });
    if (contribution !== null && contribution > 0 && volumeCushionPct !== null && volumeCushionPct < 25)
      risks.push({ id: 'thinCushion', severity: volumeCushionPct < 10 ? 3 : 2, args: { cushion: volumeCushionPct } });
    if (fundingGapMonth !== null) risks.push({ id: 'gap', severity: 3, args: { month: fundingGapMonth, minCash: minCash } });
    if (i.capacity !== null && beUnits !== null && i.capacity < beUnits * 1.2)
      risks.push({ id: 'capacityTight', severity: 2, args: { capacity: i.capacity, beUnits: beUnits } });
    if (i.delay !== null && i.delay > 0 && months !== null)
      risks.push({ id: 'delay', severity: 2, args: { delay: i.delay } });
    if (runwayMonths !== null && C.minRunwayMonths !== null && runwayMonths < C.minRunwayMonths)
      risks.push({ id: 'runwayThin', severity: runwayMonths < C.minRunwayMonths / 2 ? 3 : 2, args: { runway: runwayMonths, target: C.minRunwayMonths } });
    if (i.competitorPrice === null) risks.push({ id: 'noCompetitor', severity: 1, args: {} });
    if (i.cac === null) risks.push({ id: 'noCac', severity: 1, args: {} });
    else if (cacUnits !== null && cacUnits > 1) risks.push({ id: 'cacRepeat', severity: 2, args: { units: cacUnits } });
    if (i.marketing === 0) risks.push({ id: 'noMarketing', severity: 1, args: {} });
    if (i.growthPct !== null && i.growthPct > 0 && months !== null)
      risks.push({ id: 'growthAssumed', severity: 2, args: { growth: i.growthPct } });
    if (i.growthPct === null && months !== null) risks.push({ id: 'flatVolume', severity: 1, args: {} });

    /* ---- what would have to be true ---- */
    var must = [];
    if (beUnits !== null && hasVol) must.push({ id: 'vol', value: beUnits, args: { units: beUnits, volume: i.volume } });
    if (priceFloor !== null && hasPrice) must.push({ id: 'price', value: priceFloor, args: { price: priceFloor, entered: i.price } });
    if (varCeiling !== null) must.push({ id: 'varCost', value: varCeiling, args: { varCost: varCeiling, entered: i.varCost } });
    if (fixedCeiling !== null) must.push({ id: 'fixed', value: fixedCeiling, args: { fixed: fixedCeiling, entered: i.fixedTotal } });
    if (minVolCash !== null && hasVol) must.push({ id: 'volCash', value: minVolCash, args: { units: minVolCash, horizon: i.horizon } });
    if (goal.requiredUnits !== null && beUnits !== null && goal.requiredUnits > beUnits) {
      must.push({ id: 'goalVol', value: goal.requiredUnits, args: { units: goal.requiredUnits, be: beUnits, capacity: i.capacity } });
    }
    if (i.capital !== null && fundingGapMonth !== null && months !== null) {
      var deficit = 0;
      for (var k = 0; k < months.length; k++) deficit = Math.min(deficit, months[k].cash);
      must.push({ id: 'extraCapital', value: -deficit, args: { amount: -deficit, month: fundingGapMonth } });
    }

    /* ---- assumption ledger ---- */
    var ledger = [];
    if (hasPrice && hasVol) ledger.push({ id: 'revenue1', value: i.price * i.volume, args: { price: i.price, volume: i.volume } });
    if (contribution !== null) ledger.push({ id: 'contribution', value: contribution, args: { price: i.price, varCost: i.varCost } });
    if (beUnits !== null) ledger.push({ id: 'beUnits', value: beUnits, args: { fixed: i.fixedTotal, contribution: contribution } });
    if (priceFloor !== null) ledger.push({ id: 'priceFloor', value: priceFloor, args: { varCost: i.varCost, fixed: i.fixedTotal, volume: i.volume } });
    if (hasVar && hasVol) ledger.push({ id: 'burn', value: i.fixedTotal + i.varCost * i.volume, args: { fixed: i.fixedTotal, varc: i.varCost * i.volume } });
    if (hasPrice && hasVol) ledger.push({ id: 'profit1', value: contribution !== null ? contribution * i.volume - i.fixedTotal : null, args: {} });

    return {
      i: i,
      missing: missing,
      totals: {
        startup: i.startupTotal,
        fixedItems: i.fixedItems,
        marketing: i.marketing,
        fixedTotal: i.fixedTotal,
        contribution: contribution,
        marginPct: marginPct,
        burnAtEnteredVolume: (hasVar && hasVol) ? i.fixedTotal + i.varCost * i.volume : null
      },
      breakEven: { units: beUnits, revenue: beRevenue, month: breakEvenMonth },
      projection: months,
      paybackMonth: paybackMonth,
      fundingGapMonth: fundingGapMonth,
      minCash: minCash,
      endCash: endCash,
      endCumProfit: endCumProfit,
      horizon: i.horizon,
      runwayMonths: runwayMonths,
      acquisition: { cac: i.cac, units: cacUnits },
      sensitivity: {
        volumeCushionPct: volumeCushionPct,
        priceFloor: priceFloor,
        priceCushionPct: priceCushionPct,
        varCostCeiling: varCeiling,
        fixedCeiling: fixedCeiling,
        minVolumeCashPositive: minVolCash
      },
      goal: goal,
      criteria: crit,
      score: { pct: scorePct, band: band, hardFail: hardFail, passedWeight: passedW, scoredWeight: scoredW, passedCount: passedN, scoredCount: scoredN },
      breaks: breaks,
      risks: risks,
      must: must,
      ledger: ledger
    };
  }

  var api = { analyze: analyze, project: project, num: num, inputs: inputs };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.JadwaCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
