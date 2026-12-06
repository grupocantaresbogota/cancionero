/* Guarda los archivos de la app para que abra sin señal. Los datos NO pasan por aquí: la app ya guarda su propia copia. */
const V = 'cantares-app-4.19-4.14';
const ARCHIVOS = ['./', 'index.html', 'letras.html', 'config.js', 'red.js', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(ARCHIVOS.map(a => c.add(new Request(a, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cantares-app-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return; /* la API de Google y las fuentes no se tocan */
  e.respondWith((async () => {
    try {
      const n = await fetch(r, { cache: 'no-cache' });
      if (n && n.ok) { const c = await caches.open(V); c.put(r, n.clone()); }
      return n;
    } catch (err) {
      const c = await caches.open(V);
      return (await c.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' ? await c.match('index.html') : null) || Response.error();
    }
  })());
});
