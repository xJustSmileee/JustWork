// Hält JustWork offline bereit. Beim Öffnen kommt die neueste Version, ohne Internet die gespeicherte.
const C = 'justwork-app-@@KENNUNG@@', LISTE = @@LISTE@@;
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(LISTE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('justwork-app-') && n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    const alt = () => caches.open(C).then(c => c.match('./')), netz = fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r; });
    e.respondWith(Promise.race([netz, new Promise((_, n) => setTimeout(n, 4000))]).catch(() => alt().then(r => r || netz)));
  } else e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(a => {
    // PDF-Leser erst speichern, wenn er gebraucht wird
    if (a.ok && u.pathname.includes('/ocr/pdf/')) { const k = a.clone(); e.waitUntil(caches.open('justwork-pdf-1').then(c => c.put(e.request, k))); }
    return a;
  })));
});
