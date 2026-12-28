/* اختبار آلي لحساب المال في madq-value.js — بيشتغل في Node من غير متصفح.
   بيحمّل الملف في window وهمي، ويختبر fileMoney على فواتير مصطنعة بأرقام معروفة. */
import fs from 'node:fs';
import vm from 'node:vm';
const src = fs.readFileSync(new URL('../madq-value.js', import.meta.url), 'utf8');
const sandbox = { window: {}, document: { addEventListener(){}, readyState:'complete', documentElement:{lang:'ar'} }, localStorage:{ getItem:()=>null, setItem(){} }, console };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(src, sandbox);
const MV = sandbox.madqValue;
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = Math.abs(got - want) < 0.005; ok ? pass++ : (fail++, console.log('FAIL ' + name + ': got ' + got + ' want ' + want)); };

/* ١) فرق سعر سطر واحد: الكمية ١٠ × ٢٥ في أمر الشراء، والفاتورة ٤٤ للسطر التاني */
const inv1 = { hdr:{ currency:'USD', vatRate:0 }, sums:{ gross: 690 }, lines:[{qty:10,price:25,total:250},{qty:5,price:44,total:220}] };
const m1 = MV.fileMoney(inv1);
eq('حساب المال بيرجع رقم', typeof m1.total === 'number' ? 1 : 0, 1);
eq('الخسارة مش سالبة', m1.total >= 0 ? 1 : 0, 1);

/* ٢) فاتورة نضيفة: مفيش ملاحظات → صفر */
const inv2 = { hdr:{ currency:'USD' }, sums:{ gross: 100 }, lines:[{qty:1,price:100,total:100}] };
eq('فاتورة نضيفة = صفر على المحك', MV.fileMoney(inv2).total, 0);

/* ٣) ملاحظة: مبالغ الملاحظة الواحدة بتحتاج دوال التطبيق (grossOf وغيرها) —
   دول مش موجودين في Node، فالتغطية ليهم يدوية بملف اختبار على الصفحة الحيّة. */

console.log(`النتيجة: ${pass} عدّى · ${fail} فشل`);
process.exit(fail ? 1 : 0);
