/* تغطية الترجمة: بيستخرج كل نص عربي ظاهر (مفاتيح الكتالوج) ويقيس كام واحد
   من غير ترجمة في كل لغة. المفتاح الناقص بيرجع إنجليزي في الصفحة. */
import fs from 'node:fs';
import path from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const files = ['app.js', ...fs.readdirSync(root).filter(f => /^madq-.*\.js$/.test(f) && !/catalog|i18n-new/.test(f))];
const html = fs.readFileSync(path.join(root, 'i18n/src/index.html'), 'utf8');

const keys = new Set();
// 1) نصوص مزدوجة في HTML
for (const m of html.matchAll(/<span class="i18n-ar">([^<]{2,200})<\/span>/g)) keys.add(m[1].trim());
// 2) نصوص T('ar','en')
for (const f of files) {
  const src = fs.readFileSync(path.join(root, f), 'utf8');
  for (const m of src.matchAll(/\b(?:T|tr)\(\s*'((?:[^'\\]|\\.){2,300})'\s*,\s*'/g)) {
    const k = m[1].replace(/\\'/g, "'").trim();
    if (/[\u0600-\u06FF]/.test(k)) keys.add(k);
  }
}

// الكتالوج + الترجمات الجديدة
const sandbox = { window: {} };
const vm = await import('node:vm');
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'madq-i18n-catalog.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'madq-i18n-new.js'), 'utf8'), sandbox);
const cat = sandbox.window.MQ_I18N_CATALOG || {};

const langs = Object.keys(cat).sort();
const rows = [];
let worst = 0;
for (const l of langs) {
  const missing = [...keys].filter(k => !cat[l][k]);
  rows.push({ lang: l, keys: keys.size, missing: missing.length, pct: Math.round((1 - missing.length / keys.size) * 1000) / 10 });
  worst = Math.max(worst, missing.length);
}
console.log('مفاتيح عربية ظاهرة:', keys.size);
for (const r of rows) console.log(`${r.lang}\tمترجم ${100 - r.pct}%\tناقص ${r.missing}`);
process.exit(0);
