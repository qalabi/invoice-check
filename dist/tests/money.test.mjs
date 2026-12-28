/* اختبار آلي لحساب المال في madq-value.js — بيشتغل في Node من غير متصفح.
   بيحمّل الملف في window وهمي، ويختبر fileMoney على فواتير مصطنعة بأرقام معروفة. */
import fs from 'node:fs';
import vm from 'node:vm';
const src = fs.readFileSync(new URL('../madq-value.js', import.meta.url), 'utf8');
const sandbox = { window: {}, document: { addEventListener(){}, readyState:'complete', documentElement:{lang:'ar'} }, localStorage:{ getItem:()=>null, setItem(){} }, console };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
/* دوال التطبيق اللي madq-value بيعتمد عليها — نسخة مطابقة للمعادلة في app.js */
sandbox.toNum = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : null; };
sandbox.grossOf = inv => {
  if (inv && inv.sums && inv.sums.gross != null) return sandbox.toNum(inv.sums.gross) || 0;
  if (inv && inv.hdr && inv.hdr.statedGross) return sandbox.toNum(inv.hdr.statedGross) || 0;
  return ((inv && inv.lines) || []).reduce((a, l) => a + ((l.total != null) ? (sandbox.toNum(l.total) || 0) : (sandbox.toNum(l.qty) || 0) * (sandbox.toNum(l.price) || 0)), 0);
};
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

/* ٣) ثوابت لازم تتحقق على أي فاتورة فيها ملاحظات:
   - مفيش مبلغ سالب
   - الإجمالي = المعرّض + الفرق الحسابي
   - كل ملاحظة ليها مجموعة معروفة (مش none) لو نوعها من أنواع القواعد */
const inv3 = { hdr:{ currency:'USD', statedGross: 500 }, sums:{ gross: 450, statedGross: 500 }, lines:[{qty:1,price:450,total:450}],
  findings:[{ sev:'bad', type:'الإجمالي المستحق مش مطابق', row:null }, { sev:'bad', type:'كود ناقص', row:1 }] };
const m3 = MV.fileMoney(inv3);
eq('مفيش مبلغ سالب', m3.total >= 0 && m3.exposure >= 0 && m3.arith >= 0 ? 1 : 0, 1);
eq('الإجمالي = المعرّض + الحسابي', m3.total, Math.round((m3.exposure + m3.arith) * 100) / 100);
eq('عدد الملاحظات المحسوبة = ٢', m3.perFinding.length, 2);
eq('كل ملاحظة ليها مجموعة', m3.perFinding.every(x => x.group && x.group !== 'none') ? 1 : 0, 1);

console.log(`النتيجة: ${pass} عدّى · ${fail} فشل`);
process.exit(fail ? 1 : 0);
