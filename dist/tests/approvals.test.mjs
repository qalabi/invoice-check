import fs from 'node:fs';
const src = fs.readFileSync(new URL('../madq-approvals.js', import.meta.url), 'utf8');
const sandbox = { window: {} };
new Function('window', src)(sandbox.window);
const A = sandbox.window.MQ_APPROVALS;
const res = []; const t = (n, g, e) => res.push((String(g) === String(e) ? 'PASS' : 'FAIL') + ' ' + n + ' → ' + g + ' (want ' + e + ')');
const records = [
  { key: 'INV-1|a.xlsx', invoiceNo: 'INV-1', file: 'a.xlsx', reviewer: 'سارة', decision: 'approved', atRisk: 0, ts: '2026-12-29 10:00:00' },
  { key: 'INV-2|b.xlsx', invoiceNo: 'INV-2', file: 'b.xlsx', reviewer: 'خالد', decision: 'rejected', atRisk: 2760, ts: '2026-12-29 11:00:00' },
  { key: 'INV-3|c.xlsx', invoiceNo: 'INV-3', file: 'c.xlsx', reviewer: 'سارة', decision: 'reviewed', atRisk: 20, ts: '2026-12-29 12:00:00' }
];
const invoices = [
  { checked: true, hdr: { invoiceNo: 'INV-1' }, fileName: 'a.xlsx' },
  { checked: true, hdr: { invoiceNo: 'INV-9' }, fileName: 'z.xlsx' },
  { checked: false, findings: [], hdr: { invoiceNo: 'INV-8' }, fileName: 'y.xlsx' }
];
const s = A.summarise(records, invoices);
t('total', s.total, 3);
t('approved', s.approved, 1);
t('rejected', s.rejected, 1);
t('review', s.review, 1);
t('last ts', s.last.ts, '2026-12-29 12:00:00');
t('missing count', s.missingCount, 1);
t('missing invoice', s.missing[0].invoiceNo, 'INV-9');
t('unchecked not missing', s.missing.some(m => m.invoiceNo === 'INV-8'), false);
t('empty', A.summarise([], []).total, 0);
t('empty missing', A.summarise([], [{ checked: true, hdr: { invoiceNo: 'X' }, fileName: 'f' }]).missingCount, 1);
console.log(res.join('\n'));
const bad = res.some(x => x.startsWith('FAIL'));
console.log(bad ? 'RESULT: FAIL' : 'RESULT: ALL PASS');
process.exit(bad ? 1 : 0);
