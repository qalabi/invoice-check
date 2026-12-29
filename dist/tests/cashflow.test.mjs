/* اختبارات منطق التدفق النقدي — node tests/cashflow.test.mjs */
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../madq-cashflow.js', import.meta.url), 'utf8');
const sandbox = { window: {} };
new Function('window', src)(sandbox.window);
const C = sandbox.window.MQ_CASHFLOW;
const res = []; const t = (n, g, e) => res.push((String(g) === String(e) ? 'PASS' : 'FAIL') + ' ' + n + ' → ' + g + ' (want ' + e + ')');
const today = '2026-12-29';
const d = (off) => C.addDays(today, off);

const rows = [
  { dir: 'owed_to_me', kind: 'charge', amount: 1000, due: d(10) },   // داخل ٣٠
  { dir: 'owed_to_me', kind: 'charge', amount: 500,  due: d(45) },   // داخل ٦٠
  { dir: 'owed_to_me', kind: 'charge', amount: 700,  due: d(80) },   // داخل ٩٠
  { dir: 'owed_to_me', kind: 'charge', amount: 300,  due: d(120) },  // بعد ٩٠ — ما يتحسبش
  { dir: 'i_owe',      kind: 'charge', amount: 400,  due: d(5) },    // خارج ٣٠
  { dir: 'i_owe',      kind: 'charge', amount: 200,  due: d(-3) },   // متأخر
  { dir: 'owed_to_me', kind: 'charge', amount: 900,  due: '' },      // بلا تاريخ
  { dir: 'owed_to_me', kind: 'payment', amount: 100, due: d(2) },    // سداد — يُتخطى
];
const r = C.project(rows, { today, opening: 2000 });
t('b30 in', r.buckets[0].in, 1000);
t('b30 out', r.buckets[0].out, 400);
t('b60 in (تراكمي)', r.buckets[1].cumIn, 1500);
t('b90 in (تراكمي)', r.buckets[2].cumIn, 2200);
t('beyond 90 not counted', r.totalIn, 2200);
t('overdue in 0', r.overdueIn, 0);
t('overdue out 200', r.overdueOut, 200);
t('undated 900', r.undatedIn, 900);
t('undated items 1', r.undatedItems, 1);
t('balance at 30 = 2000+1000-400', r.buckets[0].balance, 2600);
t('balance at 90 (المتأخر منفصل)', r.buckets[2].balance, 2000 + 2200 - 400);
t('dated count (شامل المتأخر)', r.dated, 6);
t('insufficient false', r.insufficient, false);
const r2 = C.project([{ dir: 'owed_to_me', kind: 'charge', amount: 50, due: '' }], { today });
t('insufficient when no dated', r2.insufficient, true);
t('undated only', r2.undatedIn, 50);
const r3 = C.project([], { today, opening: 100 });
t('empty insufficient', r3.insufficient, true);
console.log(res.join('\n'));
const bad = res.some(x => x.startsWith('FAIL'));
console.log(bad ? 'RESULT: FAIL' : 'RESULT: ALL PASS');
process.exit(bad ? 1 : 0);
