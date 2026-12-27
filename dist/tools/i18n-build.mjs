/* تحميل الترجمات من i18n/translations/<code>.json إلى madq-i18n-catalog.js،
   والتحقق إن مفيش مفتاح في الكود مالوش ترجمة. */
import fs from 'fs';

const CODES = ['fr','es','de','pt','ru','zh','hi','id','tr','ur'];
const src = JSON.parse(fs.readFileSync('i18n/source.json', 'utf8')).strings;
const keys = src.map(s => s.key);
const byKey = new Map(src.map(s => [s.key, s]));

const tr = {};
for (const c of CODES) {
  const p = `i18n/translations/${c}.json`;
  tr[c] = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {};
}

let cat = fs.readFileSync('madq-i18n-catalog.js', 'utf8');
for (const c of CODES) {
  const marker = '\n  ' + c + ': {';
  const i = cat.indexOf(marker);
  const j = cat.indexOf('\n  },', i);
  const block = cat.slice(i, j);
  const add = [];
  for (const k of keys.concat(Object.keys(tr[c]))) {
    const v = tr[c][k];
    if (typeof v !== 'string' || !v) continue;
    if (block.includes(JSON.stringify(k) + ':')) continue;
    add.push('    ' + JSON.stringify(k) + ': ' + JSON.stringify(v) + ',');
  }
  if (add.length) cat = cat.slice(0, j) + '\n' + add.join('\n') + cat.slice(j);
}
fs.writeFileSync('madq-i18n-catalog.js', cat);

const existing = {};
for (const c of CODES) {
  const m = cat.indexOf('\n  ' + c + ': {');
  const j = cat.indexOf('\n  },', m);
  existing[c] = cat.slice(m, j);
}
console.log('code\tkeys\ttranslated\tmissing');
let worst = 0;
for (const c of CODES) {
  const miss = keys.filter(k => !existing[c].includes(JSON.stringify(k) + ':'));
  worst = Math.max(worst, miss.length);
  console.log(`${c}\t${keys.length}\t${keys.length - miss.length}\t${miss.length}`);
  if (miss.length && process.argv.includes('--list')) {
    miss.slice(0, 40).forEach(k => console.log('  -', JSON.stringify(k).slice(0, 110)));
  }
}
console.log('total missing across languages:', worst);
