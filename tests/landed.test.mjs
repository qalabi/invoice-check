import fs from 'node:fs';
const src = fs.readFileSync(new URL('../madq-landed.js', import.meta.url), 'utf8');
const sandbox = { window: {} };
new Function('window', src)(sandbox.window);
const L = sandbox.window.MQ_LANDED;
const res = []; const t = (n, g, e) => res.push((String(g) === String(e) ? 'PASS' : 'FAIL') + ' ' + n + ' → ' + g + ' (want ' + e + ')');

const a = L.landed({ bl: 'BL1', cur: 'USD', cost: 500, goods: 4000, fees: 100, sale: 6000 });
t('total', a.total, 4600);
t('margin', a.margin, 1400);
t('marginPct', a.marginPct, Math.round(1400 / 4600 * 10000) / 100);
t('status ok', a.status, 'ok');

const b = L.landed({ bl: 'BL2', cost: 300, goods: 0, sale: 2000 });
t('missing goods', b.missing.join(','), 'goods');
t('nodata', b.status, 'nodata');
t('no margin', b.margin, null);

const c = L.landed({ bl: 'BL3', cost: 100, goods: 1000, sale: 0 });
t('nosale', c.status, 'nosale');

const d = L.landed({ bl: 'BL4', cost: 900, goods: 1000, sale: 1500 });
t('loss', d.status, 'loss');
t('loss margin', d.margin, -400);

const s = L.analyse([
  { bl: 'A', cost: 500, goods: 4000, sale: 6000 },
  { bl: 'B', cost: 300, sale: 2000 },
  { bl: 'C', cost: 100, goods: 1000, sale: 0 },
  { bl: 'D', cost: 900, goods: 1000, sale: 1500 }
]);
t('count', s.count, 4);
t('ok', s.ok, 1);
t('nodata', s.nodata, 1);
t('nosale', s.nosale, 1);
t('loss count', s.loss, 1);
t('totalCost (بلا الناقص)', s.totalCost, 4500 + 1100 + 1900);
t('insufficient false', s.insufficient, false);
t('empty insufficient', L.analyse([]).insufficient, true);
t('all nodata insufficient', L.analyse([{ bl: 'X', cost: 0 }]).insufficient, true);
console.log(res.join('\n'));
const bad = res.some(x => x.startsWith('FAIL'));
console.log(bad ? 'RESULT: FAIL' : 'RESULT: ALL PASS');
process.exit(bad ? 1 : 0);
