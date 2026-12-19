/* استخراج كل نصوص الواجهة من الكود إلى كتالوج واحد.
   المفتاح = النص العربي زي ما هو في الكود، والقيمة = النص الإنجليزي + مكان الاستخدام. */
import fs from 'fs';

const FILES = ['app.js','app2.js','madq-tax.js','madq-invoices.js','madq-month.js','madq-insights.js',
  'madq-freight.js','madq-xml.js','madq-detect.js','madq-autofix.js','madq-archive-io.js','madq-a11y.js','calc.js','feas.js'];

const AR = /[\u0600-\u06FF]/;

function parseString(src, i) {
  const q = src[i];
  if (q !== "'" && q !== '"') return null;
  let out = '';
  i++;
  while (i < src.length) {
    const c = src[i];
    if (c === '\\') { out += src[i + 1]; i += 2; continue; }
    if (c === q) return { value: out, end: i + 1 };
    out += c; i++;
  }
  return null;
}

function lineOf(src, idx) { return src.slice(0, idx).split('\n').length; }

const cat = new Map();
for (const f of FILES) {
  if (!fs.existsSync(f)) continue;
  const src = fs.readFileSync(f, 'utf8');
  const re = /\bT\(/g;
  let m;
  while ((m = re.exec(src))) {
    let i = m.index + 2;
    while (/\s/.test(src[i])) i++;
    const a = parseString(src, i);
    if (!a || !AR.test(a.value)) continue;
    let j = a.end;
    while (/\s/.test(src[j])) j++;
    let en = null;
    if (src[j] === ',') {
      j++;
      while (/\s/.test(src[j])) j++;
      const b = parseString(src, j);
      if (b) en = b.value;
    }
    const key = a.value;
    const rec = cat.get(key) || { key, en, uses: [] };
    if (!rec.en && en) rec.en = en;
    const use = f + ':' + lineOf(src, m.index);
    if (!rec.uses.includes(use)) rec.uses.push(use);
    cat.set(key, rec);
  }
}

const list = [...cat.values()].sort((x, y) => x.uses[0].localeCompare(y.uses[0]));
fs.mkdirSync('i18n', { recursive: true });
fs.writeFileSync('i18n/source.json', JSON.stringify({ count: list.length, strings: list }, null, 1) + '\n');
console.log('strings:', list.length, '| with English:', list.filter(x => x.en).length, '| without:', list.filter(x => !x.en).length);
