/* اختبارات منطق نقطة إعادة الطلب — تشغيل: node tests/reorder.test.mjs */
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../madq-reorder.js', import.meta.url), 'utf8');
const sandbox = { window: {} };
new Function('window', src)(sandbox.window);
const R = sandbox.window.MQ_REORDER;
const res = [];
const t = (n, g, e) => res.push((String(g) === String(e) ? 'PASS' : 'FAIL') + ' ' + n + ' → ' + g + ' (want ' + e + ')');
const today = '2026-12-29';
const d = (off) => { const b = new Date(2026, 11, 29); return new Date(b.getTime() + off * 86400000).toISOString().slice(0, 10); };

const data = { items: [
  { code: 'A', name: 'ورق', unit: 'رزمة', openQty: 100 },
  { code: 'B', name: 'حبر', unit: 'علبة', openQty: 5 },
  { code: 'C', name: 'كرتون', unit: 'قطعة', openQty: 50 },
  { code: 'D', name: 'بلا حركة', unit: 'قطعة', openQty: 7 }
], moves: [
  { item: 'A', kind: 'in', qty: 200, date: d(-80) },
  { item: 'A', kind: 'out', qty: 900, date: d(-60) },
  { item: 'B', kind: 'out', qty: 30, date: d(-70) },
  { item: 'C', kind: 'out', qty: 10, date: d(-200) }
]};
const r = R.analyse(data, { leadDays: 10, safetyDays: 5, deadDays: 90, today });
const by = {}; r.rows.forEach(x => { by[x.code] = x; });
t('A balance', by.A.balance, 100 + 200 - 900);
const span = R.dayDiff(today, d(-80));
const avgA = 900 / span;
t('A avgDaily = 900/span', Math.round(by.A.avgDaily * 100) / 100, Math.round(avgA * 100) / 100);
t('A coverDays = balance/avg', Math.round(by.A.coverDays), Math.round(-600 / avgA));
t('A reorder = avg*(lead+safety)', Math.round(by.A.reorderPoint), Math.round(avgA * 15));
t('A status order', by.A.status, 'order');
const spanB = R.dayDiff(today, d(-70));
t('B avgDaily = 30/spanB', Math.round(by.B.avgDaily * 100) / 100, Math.round((30 / spanB) * 100) / 100);
t('B status order (رصيد سالب)', by.B.status, 'order');
t('C dead', by.C.status, 'dead');
t('D nodata', by.D.status, 'nodata');
t('counts', JSON.stringify(r.counts), JSON.stringify({ order: 2, low: 0, dead: 1, ok: 0, nodata: 1 }));
t('insufficient false', r.insufficient, false);
t('empty insufficient', R.analyse({ items: [], moves: [] }, { leadDays: 5 }).insufficient, true);
const r3 = R.analyse({ items: [{ code: 'X', name: 'x', openQty: 10 }], moves: [{ item: 'X', kind: 'out', qty: 5, date: d(-3) }] }, { leadDays: 5, today });
t('short window nodata', r3.rows[0].status, 'nodata');
t('short why', r3.rows[0].why, 'short');
console.log(res.join('\n'));
const failed = res.some(x => x.startsWith('FAIL'));
console.log(failed ? 'RESULT: FAIL' : 'RESULT: ALL PASS');
process.exit(failed ? 1 : 0);
