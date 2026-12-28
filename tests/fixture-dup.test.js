/* اختبار انحدار كشف الاحتيال — بيتشغّل في المتصفح على الصفحة الحيّة. */
(async () => {
  const base = location.origin + '/invoice-check/';
  const exp = await (await fetch(base + 'tests/fixture-dup.expected.json', { cache: 'no-store' })).json();
  const a = await (await fetch(base + 'tests/fixture-dup-a.csv', { cache: 'no-store' })).text();
  const b = await (await fetch(base + 'tests/fixture-dup-b.csv', { cache: 'no-store' })).text();
  await loadFiles([new File([a], 'dup-a.csv', { type: 'text/csv' }), new File([b], 'dup-b.csv', { type: 'text/csv' })]);
  await new Promise(function (r) { setTimeout(r, 2500); });
  const box = document.getElementById('mqFraud');
  const txt = (box ? box.textContent : '').replace(/\s+/g, ' ');
  const flagged = (txt.match(/خطر \d+ من/g) || []).length;
  const risk = (txt.match(/خطر (\d+) من/) || [])[1];
  const reasons = (txt.match(/نفس رقم الفاتورة متكرر/g) || []).length;
  const ok = [], bad = [];
  if (flagged === exp.flagged) ok.push('flagged=' + flagged); else bad.push('flagged: متوقع ' + exp.flagged + ' · طلع ' + flagged);
  if (String(risk) === String(exp.risk)) ok.push('risk=' + risk); else bad.push('risk: متوقع ' + exp.risk + ' · طلع ' + risk);
  if (reasons >= 1) ok.push('reasonA'); else bad.push('سبب التكرار مش ظاهر');
  if (txt.indexOf('رقم ضريبي مختلف') > -1) ok.push('reasonB'); else bad.push('سبب الرقم الضريبي مش ظاهر');
  return { pass: ok.length, fail: bad.length, ok: ok, bad: bad };
})()
