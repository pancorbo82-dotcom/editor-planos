const CACHE = 'editor-planos-10';
const FICHEROS = ['./', 'index.html', 'estilo.css', 'geometria.js', 'volumen.js', 'luz.js', 'vistas.js', 'vista3d.js', 'lib/tres.js', 'lib/madera.webp', 'datos.js', 'app.js', 'manifest.webmanifest', 'icono.svg', 'icono-192.png', 'icono-512.png', 'ejemplos/estudio.plano.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHEROS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('editor-planos-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Las vistas del exterior pesan: solo se guardan las que se usan. Primero la red, para recibir las mejoras; sin conexión, la copia guardada.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copia))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
