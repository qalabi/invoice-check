/* اختبار انحدار لقائمة الأكواد المسجّلة — بيتشغّل في المتصفح على الصفحة الحيّة. */
(async () => {
  const base = location.origin + '/invoice-check/';
  const inv = await (await fetch(base + 'tests/fixture.csv', { cache: 'no-store' })).text();
  const reg = await (await fetch(base + 'tests/registry.csv', { cache: 'no-store' })).text();
  await loadFiles([new File([inv], 'fixture.csv', { type: 'text/csv' })]);
  await new Promise(function (r) { setTimeout(r, 2000); });
  const inp = document.getElementById('codesFile');
  const dt = new DataTransfer();
  dt.items.add(new File([reg], 'registry.csv', { type: 'text/csv' }));
  inp.files = dt.files;
  inp.dispatchEvent(new Event('change', { bubbles: true }));
  await new Promise(function (r) { setTimeout(r, 2500); });
  const box = document.getElementById('mqCodes');
  if (!box || box.hidden) return { pass: 0, fail: 1, bad: ['كارت الأكواد مش ظاهر'] };
  const t = box.textContent.replace(/\s+/g, ' ');
  const ok = [], bad = [];
  if (/أكواد غير مسجّلة1/.test(t)) ok.push('غير مسجّل=1'); else bad.push('عدد الأكواد غير المسجّلة غلط');
  if (/وصف مختلف0/.test(t)) ok.push('وصف مختلف=0'); else bad.push('عدد الوصف المختلف غلط');
  if (/أكواد مطابقة3/.test(t)) ok.push('مطابق=3'); else bad.push('عدد المطابق غلط');
  if (t.indexOf('SKU-0005') > -1) ok.push('الكود الغائب مذكور'); else bad.push('الكود الغائب مش مذكور');
  return { pass: ok.length, fail: bad.length, ok: ok, bad: bad };
})()
