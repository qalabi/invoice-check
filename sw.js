/* مدقّق — service worker: يشتغل أوفلاين بعد أول زيارة. لا يلمس أي طلب خارج نفس الموقع. */
<<<<<<< HEAD
const VER = 'madq-v027b23b5';
=======
const VER = 'madq-v2998bf45';
>>>>>>> e611499 (مدقّق: competitors/ بالألماني — ٣٩ نصًا في الكتالوج وبناء مجلد اللغة)
const SHELL = ['./', 'index.html', 'app.css', 'restyle.css', 'madq-modules.css', 'brand/identity.css',
  'app.js', 'app2.js', 'madq-vatid.js', 'madq-bundle.js', 'madq-insights.js', 'madq-invoices.js', 'madq-tax.js', 'madq-month-core.js',
  'madq-month.js', 'madq-archive-io.js', 'madq-autofix.js', 'madq-a11y.js', 'madq-value.js', 'madq-office.js', 'madq-xml.js', 'madq-freight.js', 'madq-detect.js', 'madq-i18n.js', 'madq-i18n-catalog.js', 'madq-i18n-verdict.js', 'madq-theme.css', 'xlsx.full.min.js', 'madq-pdf.js', 'madq-pay.js', 'vendor/pdf.min.js', 'vendor/pdf.worker.min.js', 'manifest.webmanifest', 'icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VER).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;           // سوبابيز وغيره: مش بنلمسه
  if (r.mode === 'navigate') {                                              // الصفحات: الشبكة أولًا ثم الكاش
    e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(VER).then(c => c.put(r, cp)); return res; })
      .catch(() => caches.match(r).then(m => m || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(r).then(m => {                                 // باقي الملفات: الكاش ثم تحديث في الخلفية
    const net = fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(VER).then(c => c.put(r, cp)); } return res; }).catch(() => m);
    return m || net;
  }));
});
