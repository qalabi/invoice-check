/* اختبار انحدار لطبقة القرار — بيتشغّل في المتصفح على الصفحة الحيّة.
   بيختبر إن كارت القرار بيطلع، وبيتفق مع نتايج الفحص وشريط المال (نفس الرقم في مكانين). */
(async () => {
  const base = location.origin + '/invoice-check/';
  const txt = await (await fetch(base + 'tests/fixture.csv', { cache: 'no-store' })).text();
  await loadFiles([new File([txt], 'fixture.csv', { type: 'text/csv' })]);
  await new Promise(function (r) { setTimeout(r, 2500); });
  const ok = [], bad = [];
  const card = document.getElementById('mqDecide');
  if (!card || card.hidden) return { pass: 0, fail: 1, bad: ['كارت القرار مش ظاهر'] };
  const ct = card.textContent.replace(/\s+/g, ' ');
  const inv = S.invoices[0];
  const badN = inv.findings.filter(function (x) { return x.sev === 'bad'; }).length;
  const warnN = inv.findings.filter(function (x) { return x.sev === 'warn'; }).length;
  const nums = (ct.match(/[0-9][0-9,\.]*/g) || []).map(function (s) { return s.replace(/,/g, ''); });
  if (nums.indexOf(String(badN)) > -1) ok.push('أخطاء حرجة=' + badN); else bad.push('عدد الأخطاء الحرجة في الكارت مش مطابق (' + badN + ')');
  if (nums.indexOf(String(warnN)) > -1) ok.push('تنبيهات=' + warnN); else bad.push('عدد التنبيهات في الكارت مش مطابق (' + warnN + ')');
  const strip = document.querySelector('.mv-strip .mv-i:nth-child(3) b');
  const stripTxt = strip ? strip.textContent.replace(/[^0-9\.]/g, '') : '';
  const cardMoney = (ct.match(/([0-9,]+\.\d\d) USD/) || [])[1];
  if (stripTxt && cardMoney && stripTxt.indexOf(cardMoney.replace(/,/g, '')) > -1) ok.push('نفس المبلغ في الكارت والشريط=' + cardMoney);
  else bad.push('المبلغ في الكارت (' + cardMoney + ') مش مطابق لشريط المال (' + stripTxt + ')');
  if (ct.indexOf('النتيجة المتوقعة') > -1 && ct.indexOf('0.00 USD') > -1) ok.push('سطر النتيجة المتوقعة موجود');
  else bad.push('سطر النتيجة المتوقعة مش مظبوط');
  return { pass: ok.length, fail: bad.length, ok: ok, bad: bad };
})()
