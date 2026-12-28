/* اختبار الانحدار: يتحمّل في المتصفح على الصفحة الحيّة (أو يتشغّل من وحدة التحكم).
   الاستخدام: tools cloud_browser execute-js --script "$(cat tests/fixture.test.js)"
   بيرجّع {pass, fail, details} — ومش بيعتمد على أي سيرفر خارجي. */
(async () => {
  const base = location.origin + '/invoice-check/';
  const exp = await (await fetch(base + 'tests/fixture.expected.json', { cache: 'no-store' })).json();
  const txt = await (await fetch(base + exp.file, { cache: 'no-store' })).text();
  await loadFiles([new File([txt], 'fixture.csv', { type: 'text/csv' })]);
  await new Promise(function (r) { setTimeout(r, 2000); });
  const inv = S.invoices[0];
  if (!inv) return { pass: 0, fail: 1, details: ['الملف مااتحمّلش'] };
  const got = {
    lines: inv.lines.length,
    findings: inv.findings.length,
    bad: inv.findings.filter(function (x) { return x.sev === 'bad'; }).length,
    warn: inv.findings.filter(function (x) { return x.sev === 'warn'; }).length,
    statedGross: String(inv.hdr.statedGross || '')
  };
  const details = [], pass = [], fail = [];
  Object.keys(got).forEach(function (k) {
    if (String(got[k]) === String(exp[k])) pass.push(k + '=' + got[k]);
    else fail.push(k + ': متوقع ' + exp[k] + ' · طلع ' + got[k]);
  });
  return { pass: pass.length, fail: fail.length, ok: pass, bad: fail };
})()
