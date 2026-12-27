/* موجز — Muwjaz
   The analysis engine. Pure functions only: no DOM, no network.
   Every number the report shows is computed here from the rows the visitor uploaded.
   Nothing is estimated, filled in, or defaulted to a plausible value. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MUJAZ_CORE = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------------------------------------------------------------- text */

  var AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };

  function normalizeDigits(s) {
    return String(s).replace(/[٠-٩۰-۹]/g, function (d) { return AR_DIGITS[d]; });
  }

  function clean(s) {
    return normalizeDigits(s)
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')   /* harakat + tatweel */
      .replace(/[إأآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/\u00a0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function cellText(v) {
    if (v == null) return '';
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    return String(v).trim();
  }

  /* -------------------------------------------------------------- numbers */

  var MONEY_JUNK = /[^\d.,+\-\u066B\u066C]/g;

  function parseAmount(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = normalizeDigits(String(v)).trim();
    if (!s) return null;
    var neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    s = s.replace(/[\u2212\u2013\u2014]/g, '-').replace(/\u066B/g, '.').replace(/\u066C/g, ',');
    s = s.replace(MONEY_JUNK, '');
    if (s.slice(-1) === '-') { neg = true; s = s.slice(0, -1); }
    if (!s) return null;
    var sign = 1;
    if (s[0] === '-') { sign = -1; s = s.slice(1); }
    if (s[0] === '+') s = s.slice(1);
    if (!/\d/.test(s)) return null;

    var hasDot = s.indexOf('.') > -1;
    var hasComma = s.indexOf(',') > -1;
    var dec = '';
    if (hasDot && hasComma) {
      dec = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.';
    } else if (hasComma) {
      var cp = s.split(',');
      if (cp.length > 2) dec = '';
      else if (cp[1].length === 3 && cp[0] !== '0' && cp[0].length >= 1 && cp[0].length <= 3) dec = '';
      else dec = ',';
    } else if (hasDot) {
      var dp = s.split('.');
      if (dp.length > 2) dec = '';
      else if (dp[1].length === 3 && dp[0] !== '0' && dp[0].length >= 1 && dp[0].length <= 3) dec = '';
      else dec = '.';
    }

    var out;
    if (dec === ',') out = s.replace(/\./g, '').replace(',', '.');
    else if (dec === '.') out = s.replace(/,/g, '');
    else out = s.replace(/[.,]/g, '');

    if (!/^\d*(\.\d+)?$/.test(out)) return null;
    var n = parseFloat(out);
    if (!isFinite(n)) return null;
    return (neg ? -1 : 1) * sign * n;
  }

  function formatMoney(n, opts) {
    opts = opts || {};
    var d = typeof opts.decimals === 'number' ? opts.decimals : (Math.abs(n % 1) > 0.004 ? 2 : 0);
    var s = Math.abs(n).toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (n < 0 ? '-' : '') + s;
  }

  function formatPct(x, d) {
    if (!isFinite(x)) return '';
    var v = x.toFixed(typeof d === 'number' ? d : 1);
    return v.replace(/\.0$/, '') + '%';
  }

  /* ---------------------------------------------------------------- dates */

  var MONTH_NAMES = {
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
    may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9,
    september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
    'يناير': 1, 'فبراير': 2, 'مارس': 3, 'ابريل': 4, 'ابريل ': 4, 'مايو': 5, 'يونيو': 6,
    'يوليو': 7, 'اغسطس': 8, 'سبتمبر': 9, 'اكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12,
    'كانون الثاني': 1, 'شباط': 2, 'اذار': 3, 'نيسان': 4, 'ايار': 5, 'حزيران': 6,
    'تموز': 7, 'اب': 8, 'ايلول': 9, 'تشرين الاول': 10, 'تشرين الثاني': 11, 'كانون الاول': 12
  };

  function excelSerialToDate(n) {
    /* Excel epoch is 1899-12-30 for the 1900 system used by every spreadsheet export. */
    var ms = Math.round(n * 86400000);
    var d = new Date(Date.UTC(1899, 11, 30) + ms);
    if (isNaN(d.getTime())) return null;
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), ambiguous: false };
  }

  function validYmd(y, m, d) {
    if (!(m >= 1 && m <= 12)) return null;
    if (y < 1900 || y > 2200) return null;
    if (d != null) {
      if (!(d >= 1 && d <= 31)) return null;
      var dt = new Date(Date.UTC(y, m - 1, d));
      if (dt.getUTCMonth() !== m - 1) return null;
    }
    return { y: y, m: m, d: d == null ? null : d, ambiguous: false };
  }

  function parseDate(v) {
    if (v == null || v === '') return null;
    if (v instanceof Date) {
      if (isNaN(v.getTime())) return null;
      return { y: v.getFullYear(), m: v.getMonth() + 1, d: v.getDate(), ambiguous: false };
    }
    if (typeof v === 'number') {
      if (v >= 20000 && v <= 80000) return excelSerialToDate(v);
      if (v >= 19000101 && v <= 22001231) {
        var ymd = String(Math.round(v));
        return validYmd(+ymd.slice(0, 4), +ymd.slice(4, 6), +ymd.slice(6, 8));
      }
      return null;
    }
    var s = normalizeDigits(String(v)).trim();
    if (!s) return null;
    s = s.replace(/[T].*$/, '').replace(/\s+\d{1,2}:\d{2}.*$/, '').replace(/\u00a0/g, ' ').trim();

    var m;
    if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) {
      return validYmd(+m[1], +m[2], +m[3]);
    }
    if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/))) {
      var a = +m[1], b = +m[2], y = +m[3];
      if (y < 100) y += 2000;
      if (a > 12 && b <= 12) return validYmd(y, b, a);
      if (b > 12 && a <= 12) return validYmd(y, a, b);
      var guess = validYmd(y, b, a);
      if (guess) guess.ambiguous = true;
      return guess;
    }
    if ((m = s.match(/^(\d{4})[-/.](\d{1,2})$/))) return validYmd(+m[1], +m[2], null);
    if ((m = s.match(/^(\d{1,2})[-/.](\d{4})$/))) return validYmd(+m[2], +m[1], null);

    var key = clean(s);
    var named = key.match(/^([\u0600-\u06ff\s]+|[a-z]+)[\s,.-]*(\d{4})$/);
    if (named) {
      var nm = MONTH_NAMES[clean(named[1])];
      if (nm) return validYmd(+named[2], nm, null);
    }
    var named2 = key.match(/^(\d{4})[\s,.-]+([\u0600-\u06ff\s]+|[a-z]+)$/);
    if (named2) {
      var nm2 = MONTH_NAMES[clean(named2[2])];
      if (nm2) return validYmd(+named2[1], nm2, null);
    }
    var named3 = key.match(/^([a-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
    if (named3) {
      var nm3 = MONTH_NAMES[named3[1]];
      if (nm3) return validYmd(+named3[3], nm3, +named3[2]);
    }
    var named4 = key.match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/);
    if (named4) {
      var nm4 = MONTH_NAMES[named4[2]];
      if (nm4) return validYmd(+named4[3], nm4, +named4[1]);
    }
    var named5 = key.match(/^([\u0600-\u06ff]+)\s+(\d{1,2}),?\s+(\d{4})$/);
    if (named5) {
      var nm5 = MONTH_NAMES[clean(named5[1])];
      if (nm5) return validYmd(+named5[3], nm5, +named5[2]);
    }
    return null;
  }

  function monthKey(y, m) {
    return y + '-' + (m < 10 ? '0' + m : '' + m);
  }

  /* ---------------------------------------------------------------- CSV */

  function parseCSV(text) {
    var t = String(text).replace(/^\uFEFF/, '');
    var firstLine = t.split(/\r?\n/)[0] || '';
    if (/^sep=.$/i.test(firstLine.trim())) t = t.slice(firstLine.length + 1);
    var delim = detectDelimiter(t);
    var rows = [];
    var row = [];
    var field = '';
    var inQ = false;
    for (var i = 0; i < t.length; i++) {
      var ch = t[i];
      if (inQ) {
        if (ch === '"') {
          if (t[i + 1] === '"') { field += '"'; i++; }
          else inQ = false;
        } else field += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === delim) { row.push(field); field = ''; }
      else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (ch === '\r') { /* skip */ }
      else field += ch;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) {
      return r.some(function (c) { return String(c).trim() !== ''; });
    });
  }

  function detectDelimiter(t) {
    var sample = t.split(/\r?\n/).slice(0, 12).join('\n');
    var cands = [',', ';', '\t', '|'];
    var best = ',', bestScore = -1;
    cands.forEach(function (d) {
      var counts = sample.split(/\r?\n/).map(function (line) {
        var n = 0, q = false;
        for (var i = 0; i < line.length; i++) {
          if (line[i] === '"') q = !q;
          else if (line[i] === d && !q) n++;
        }
        return n;
      });
      var nonZero = counts.filter(function (n) { return n > 0; });
      if (!nonZero.length) return;
      var avg = nonZero.reduce(function (a, b) { return a + b; }, 0) / nonZero.length;
      var consistent = counts.every(function (n) { return n === 0 || n === counts[0]; }) ? 0.5 : 0;
      var score = avg + consistent;
      if (score > bestScore) { bestScore = score; best = d; }
    });
    return best;
  }

  /* ------------------------------------------------------------- columns */

  var COL_WORDS = {
    date: ['تاريخ', 'التاريخ', 'تاريخ العمليه', 'تاريخ العمليه', 'اليوم', 'date', 'day', 'posted', 'posting date', 'transaction date', 'value date'],
    desc: ['بيان', 'البيان', 'وصف', 'الوصف', 'تفاصيل', 'التفاصيل', 'الشرح', 'ملاحظات', 'الملاحظات', 'description', 'details', 'detail', 'memo', 'narration', 'note', 'notes', 'item', 'particulars', 'transaction', 'reference'],
    cat: ['تصنيف', 'التصنيف', 'فئه', 'الفئه', 'بند', 'البند', 'نوع المصروف', 'نوع الايراد', 'مجموعه', 'category', 'account', 'group', 'class', 'type of expense', 'expense type', 'cost center'],
    amount: ['مبلغ', 'المبلغ', 'قيمه', 'القيمه', 'amount', 'value', 'net amount', 'sum', 'قيمه العمليه'],
    type: ['نوع', 'النوع', 'نوع العمليه', 'نوع الحركه', 'اتجاه', 'الاتجاه', 'type', 'direction', 'flow', 'kind', 'dr/cr', 'دائن/مدين'],
    debit: ['مدين', 'debit', 'مدفوع', 'paid out', 'خرج', 'مصروف', 'withdrawal', 'withdrawals', 'money out'],
    credit: ['دائن', 'credit', 'مقبوض', 'received', 'دخل', 'ايراد', 'deposit', 'deposits', 'money in']
  };

  var INCOME_WORDS = ['ايراد', 'ايرادات', 'دخل', 'مداخيل', 'مبيعات', 'بيع', 'رسوم', 'تحصيل', 'دفعه', 'تبرع', 'هبه', 'ربح', 'فائده', 'عموله', 'اشتراك', 'منحه', 'revenue', 'income', 'sales', 'sale', 'fees', 'fee', 'receipt', 'receipts', 'tuition', 'subscription', 'deposit', 'grant', 'donation', 'interest', 'commission', 'earning', 'earnings', 'in', 'credit'];
  var EXPENSE_WORDS = ['مصروف', 'مصروفات', 'تكلفه', 'تكاليف', 'رواتب', 'اجور', 'ايجار', 'فاتوره', 'فواتير', 'كهرباء', 'مياه', 'ماء', 'غاز', 'صيانه', 'نظافه', 'مستلزمات', 'شراء', 'مشتريات', 'وقود', 'سفر', 'تامين', 'ضرائب', 'اتصالات', 'انترنت', 'اعلان', 'تسويق', 'مكافات', 'ضيافه', 'نقل', 'شحن', 'ايجارات', 'expense', 'expenses', 'cost', 'costs', 'salary', 'salaries', 'wage', 'wages', 'payroll', 'rent', 'utility', 'utilities', 'maintenance', 'supplies', 'purchase', 'purchases', 'fuel', 'travel', 'insurance', 'tax', 'taxes', 'internet', 'telecom', 'marketing', 'advertising', 'out', 'debit', 'payment', 'paid', 'cleaning', 'food', 'transport', 'shipping', 'training', 'software', 'books', 'equipment'];

  var TOTAL_WORDS = ['اجمالي', 'الاجمالي', 'مجموع', 'المجموع', 'الرصيد', 'رصيد', 'total', 'totals', 'subtotal', 'sum', 'balance', 'closing', 'opening'];

  function hasWord(text, list) {
    var t = clean(text);
    if (!t) return false;
    for (var i = 0; i < list.length; i++) {
      var w = clean(list[i]);
      if (!w) continue;
      if (t === w) return true;
      var re = new RegExp('(^|[^\\u0600-\\u06ffa-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\u0600-\\u06ffa-z])');
      if (re.test(t)) return true;
    }
    return false;
  }

  function detectColumns(rows) {
    var limit = Math.min(rows.length, 15);
    var best = null;
    for (var r = 0; r < limit; r++) {
      var row = rows[r] || [];
      var found = { headerIndex: r, date: -1, desc: -1, cat: -1, amount: -1, type: -1, debit: -1, credit: -1, labels: {} };
      var score = 0;
      var take = function (key, col, weight) { found[key] = col; found.labels[key] = cellText(row[col]); score += weight; };
      for (var c = 0; c < row.length; c++) {
        var cell = cellText(row[c]);
        if (!cell || cell.length > 40) continue;
        var k = clean(cell);
        if (found.date < 0 && hasWord(k, COL_WORDS.date)) { take('date', c, 1); continue; }
        if (found.amount < 0 && hasWord(k, COL_WORDS.amount)) { take('amount', c, 1.2); continue; }
        if (found.cat < 0 && hasWord(k, COL_WORDS.cat)) { take('cat', c, 0.8); continue; }
        if (found.type < 0 && hasWord(k, COL_WORDS.type)) { take('type', c, 0.8); continue; }
        if (found.debit < 0 && hasWord(k, COL_WORDS.debit)) { take('debit', c, 0.7); continue; }
        if (found.credit < 0 && hasWord(k, COL_WORDS.credit)) { take('credit', c, 0.7); continue; }
        if (found.desc < 0 && hasWord(k, COL_WORDS.desc)) { take('desc', c, 0.6); continue; }
      }
      var hasAmount = found.amount > -1 || (found.debit > -1 && found.credit > -1);
      if (!hasAmount) continue;
      /* A header row is worth more when the next rows actually carry numbers there. */
      var confirm = 0;
      for (var rr = r + 1; rr < Math.min(rows.length, r + 6); rr++) {
        var probe = rows[rr] || [];
        var aCol = found.amount > -1 ? found.amount : found.debit;
        if (aCol > -1 && parseAmount(probe[aCol]) != null) confirm++;
      }
      score += confirm * 0.3;
      if (!best || score > best.score) { found.score = score; best = found; }
    }
    if (!best) return null;
    if (best.amount < 0 && !(best.debit > -1 && best.credit > -1)) return null;
    return best;
  }

  /* --------------------------------------------------------- transactions */

  function directionFromWords(text) {
    var t = clean(text);
    if (!t) return null;
    if (hasWord(t, EXPENSE_WORDS)) return 'expense';
    if (hasWord(t, INCOME_WORDS)) return 'income';
    return null;
  }

  function extract(rows) {
    var map = detectColumns(rows);
    var out = {
      ok: false, mapping: map, txs: [],
      rowsRead: rows.length, rowsUsed: 0, skippedBlank: 0, skippedTotal: 0, skippedNoAmount: 0,
      undated: 0, ambiguousDates: 0, unclassified: 0, unclassifiedAmount: 0, unclassifiedSamples: [],
      negativeExpenses: 0
    };
    if (!map) return out;

    for (var r = map.headerIndex + 1; r < rows.length; r++) {
      var row = rows[r] || [];
      var desc = map.desc > -1 ? cellText(row[map.desc]) : '';
      var cat = map.cat > -1 ? cellText(row[map.cat]) : '';
      var typeCell = map.type > -1 ? cellText(row[map.type]) : '';
      var amount = map.amount > -1 ? parseAmount(row[map.amount]) : null;
      var dir = null;

      if (map.debit > -1 || map.credit > -1) {
        var dv = map.debit > -1 ? parseAmount(row[map.debit]) : null;
        var cv = map.credit > -1 ? parseAmount(row[map.credit]) : null;
        if (dv != null && dv !== 0 && (cv == null || cv === 0)) { amount = Math.abs(dv); dir = 'expense'; }
        else if (cv != null && cv !== 0 && (dv == null || dv === 0)) { amount = Math.abs(cv); dir = 'income'; }
      }

      if (!desc && !cat && amount == null) { out.skippedBlank++; continue; }
      if (hasWord(desc, TOTAL_WORDS) || hasWord(cat, TOTAL_WORDS)) { out.skippedTotal++; continue; }
      if (amount == null) { out.skippedNoAmount++; continue; }

      var d = parseDate(map.date > -1 ? row[map.date] : null);
      if (!d) { out.undated++; continue; }
      if (d.ambiguous) out.ambiguousDates++;

      if (!dir) dir = directionFromWords(typeCell);
      if (!dir) dir = directionFromWords(cat);
      if (!dir) dir = directionFromWords(desc);
      if (!dir) {
        if (amount < 0) dir = 'expense';
      }
      if (!dir) {
        out.unclassified++;
        out.unclassifiedAmount += Math.abs(amount);
        if (out.unclassifiedSamples.length < 6) {
          out.unclassifiedSamples.push({ label: desc || cat, amount: Math.abs(amount), month: monthKey(d.y, d.m) });
        }
        continue;
      }
      if (dir === 'expense' && amount < 0) out.negativeExpenses++;

      out.txs.push({
        y: d.y, m: d.m, month: monthKey(d.y, d.m),
        label: desc || cat || '',
        cat: cat || desc || '',
        amount: Math.abs(amount),
        dir: dir
      });
    }
    out.rowsUsed = out.txs.length;
    out.ok = out.txs.length > 0;
    return out;
  }

  /* ------------------------------------------------------------- report */

  function monthAdd(key, delta) {
    var p = key.split('-');
    var y = +p[0], m = +p[1];
    var t = y * 12 + (m - 1) + delta;
    return Math.floor(t / 12) + '-' + ((t % 12) + 1 < 10 ? '0' : '') + ((t % 12) + 1);
  }

  function sumBy(txs, dir, month) {
    var total = 0;
    txs.forEach(function (t) { if (t.dir === dir && (!month || t.month === month)) total += t.amount; });
    return total;
  }

  function categoriesOf(txs, dir, month) {
    var by = {};
    txs.forEach(function (t) {
      if (t.dir !== dir || (month && t.month !== month)) return;
      var k = (t.cat || '').trim() || '—';
      by[k] = (by[k] || 0) + t.amount;
    });
    var list = Object.keys(by).map(function (k) { return { name: k, amount: by[k] }; });
    list.sort(function (a, b) { return b.amount - a.amount; });
    return list;
  }

  function buildReport(rows, opts) {
    opts = opts || {};
    var main = extract(rows);
    var prev = opts.prevRows && opts.prevRows.length ? extract(opts.prevRows) : null;

    if (!main.ok) {
      return { ok: false, reason: main.mapping ? 'no_rows' : 'no_columns', extract: main, mapping: main.mapping };
    }

    var months = {};
    main.txs.forEach(function (t) { months[t.month] = true; });
    var keys = Object.keys(months).sort();
    var target = opts.month && months[opts.month] ? opts.month : keys[keys.length - 1];

    var prevKey = null;
    var prevTxs = main.txs;
    if (prev && prev.ok) {
      var pmonths = {};
      prev.txs.forEach(function (t) { pmonths[t.month] = true; });
      var pkeys = Object.keys(pmonths).sort();
      prevKey = opts.prevMonth && pmonths[opts.prevMonth] ? opts.prevMonth : pkeys[pkeys.length - 1];
      prevTxs = prev.txs;
    } else if (months[monthAdd(target, -1)]) {
      prevKey = monthAdd(target, -1);
    }

    var income = sumBy(main.txs, 'income', target);
    var expense = sumBy(main.txs, 'expense', target);
    var net = income - expense;

    var expCats = categoriesOf(main.txs, 'expense', target);
    var incCats = categoriesOf(main.txs, 'income', target);
    var prevExpCats = prevKey ? categoriesOf(prevTxs, 'expense', prevKey) : [];
    var prevIncCats = prevKey ? categoriesOf(prevTxs, 'income', prevKey) : [];

    function withShare(list, total) {
      return list.map(function (c) {
        var pc = null;
        if (prevKey) {
          var hit = (list === expCats ? prevExpCats : prevIncCats).filter(function (p) { return clean(p.name) === clean(c.name); })[0];
          pc = hit ? hit.amount : 0;
        }
        return {
          name: c.name, amount: c.amount,
          share: total > 0 ? (c.amount / total) * 100 : 0,
          prev: pc,
          delta: pc == null ? null : (pc === 0 ? null : ((c.amount - pc) / pc) * 100),
          deltaAbs: pc == null ? null : c.amount - pc
        };
      });
    }

    var allKeys = {};
    keys.forEach(function (k) { allKeys[k] = true; });
    if (prev && prev.ok) prev.txs.forEach(function (t) { allKeys[t.month] = true; });
    var seriesKeys = Object.keys(allKeys).sort().slice(-6);
    var series = seriesKeys.map(function (k) {
      return {
        month: k,
        income: sumBy(main.txs, 'income', k) + (prev && prev.ok ? sumBy(prev.txs, 'income', k) : 0),
        expense: sumBy(main.txs, 'expense', k) + (prev && prev.ok ? sumBy(prev.txs, 'expense', k) : 0)
      };
    });

    var prevIncome = prevKey ? sumBy(prevTxs, 'income', prevKey) : null;
    var prevExpense = prevKey ? sumBy(prevTxs, 'expense', prevKey) : null;

    var notes = [];
    var add = function (code, n, amount) { if (n > 0) notes.push({ code: code, n: n, amount: amount }); };
    add('skippedTotal', main.skippedTotal, null);
    add('skippedNoAmount', main.skippedNoAmount, null);
    add('undated', main.undated, null);
    add('unclassified', main.unclassified, main.unclassifiedAmount);
    add('ambiguousDates', main.ambiguousDates, null);
    add('negativeExpenses', main.negativeExpenses, null);
    add('skippedBlank', main.skippedBlank, null);
    if (prev) {
      add('prevSkippedTotal', prev.skippedTotal, null);
      add('prevUndated', prev.undated, null);
      add('prevUnclassified', prev.unclassified, prev.unclassifiedAmount);
    }

    var txCount = main.txs.filter(function (t) { return t.month === target; }).length;

    return {
      ok: true,
      month: target,
      prevMonth: prevKey,
      monthsAvailable: keys,
      currency: opts.currency || '',
      mapping: main.mapping,
      totals: {
        income: income, expense: expense, net: net,
        margin: income > 0 ? (net / income) * 100 : null,
        txCount: txCount,
        avgExpense: txCount ? expense / txCount : null
      },
      prev: prevKey ? { month: prevKey, income: prevIncome, expense: prevExpense, net: prevIncome - prevExpense } : null,
      categories: {
        expense: withShare(expCats, expense),
        income: withShare(incCats, income)
      },
      series: series,
      unclassified: { count: main.unclassified, amount: main.unclassifiedAmount, samples: main.unclassifiedSamples },
      notes: notes,
      quality: {
        rowsRead: main.rowsRead,
        rowsUsed: main.rowsUsed,
        rowsSkipped: main.rowsRead - main.rowsUsed - (main.mapping ? main.mapping.headerIndex + 1 : 0)
      }
    };
  }

  return {
    parseAmount: parseAmount,
    parseDate: parseDate,
    parseCSV: parseCSV,
    detectColumns: detectColumns,
    extract: extract,
    buildReport: buildReport,
    formatMoney: formatMoney,
    formatPct: formatPct,
    monthKey: monthKey,
    monthAdd: monthAdd,
    clean: clean
  };
});
