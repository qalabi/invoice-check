/* بوابة لغة: صفر كلمات عامية في الخام (المصادر) — مش في المرئي بس.
   تشغيل: node tests/colloquial.mjs  →  يطبع المطابقات ويخرج بكود 1 لو فيه أي مطابقة. */
import fs from 'node:fs';
const WORDS = ['مش','مفيش','ده','دي','دول','جوه','بره','إحنا','احنا','اللي','خلي','خلى','عشان','علشان','كده','دلوقتي','بتاع','بتاعة','بتوع','النهارده','اتسجل','اتسجلت','اتعمل','كويس','أوي','اوي','برضه','برضو','لسه','بتتأكد','بتخرجش','في دقايق','مصري','هو ده'];
const files = ['app.js','app2.js','madq-i18n-new.js','madq-i18n-catalog.js','madq-bundle.js','madq-docs.js','madq-dates.js','madq-decide.js','madq-value.js','madq-pricewatch.js','madq-reorder.js','madq-cashflow.js','madq-filebtn.js','madq-approvals.js','madq-landed.js',
  'i18n/src/index.html','i18n/src/tools.html','tools.html','index.html',
  'competitors/data-1.js','competitors/data-2.js','competitors/data-3.js','competitors/data-4.js','competitors/data-5.js','competitors/index.html'];
/* البادئات و/ف/ب/ل/ك بتلزق في الكلمة، فالبوابة لازم تشوفها */
const re = new RegExp('(?<![\\u0621-\\u0652\\u0670\\u0640])[وفبلك]?(' + WORDS.join('|') + ')(?![\\u0621-\\u0652\\u0670\\u0640])','g');
let total = 0;
for (const f of files) {
  let t; try { t = fs.readFileSync(f,'utf8'); } catch { continue; }
  const lines = t.split('\n');
  lines.forEach((l,i)=>{ const m = l.match(re); if (m){ total += m.length; console.log(`${f}:${i+1}: ${m.join(' ')}`); } });
}
console.log('TOTAL', total);
process.exit(total === 0 ? 0 : 1);
