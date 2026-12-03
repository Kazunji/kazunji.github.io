/* Kazunji · guarda o site no celular para abrir rápido e funcionar sem internet.
   Os toques salvos ficam no cache "kzj-audio", que a própria página cuida. */
const VERSAO = 'kzj-v3';
const BASE = ['/', '/index.html', '/manifest.webmanifest', '/og.jpg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => Promise.all(BASE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VERSAO && k !== 'kzj-audio').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // agenda e lista de vídeos: busca a versão nova; sem internet, usa a última guardada
  if (url.hostname === 'script.google.com') {
    if (url.searchParams.get('api') !== 'dados') return;
    e.respondWith(fetch(req).then(res => {
      const copia = res.clone();
      caches.open(VERSAO).then(c => c.put(req.url, copia));
      return res;
    }).catch(() => caches.match(req.url)));
    return;
  }

  // a página em si: busca a mais nova; sem internet, abre a guardada
  if (req.mode === 'navigate' && url.origin === self.location.origin) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copia = res.clone(); caches.open(VERSAO).then(c => c.put('/', copia)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('/'))));
    return;
  }

  // página, fontes, QR code e capas dos vídeos: abre o que está guardado e atualiza por trás
  const guardar = url.origin === self.location.origin ||
    /(^|\.)fonts\.(googleapis|gstatic)\.com$|^cdn\.jsdelivr\.net$|googleusercontent\.com$/.test(url.hostname) ||
    (url.hostname === 'drive.google.com' && url.pathname === '/thumbnail');
  if (!guardar) return;
  e.respondWith(caches.open(VERSAO).then(c => c.match(req).then(guardado => {
    const rede = fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }).catch(() => guardado);
    return guardado || rede;
  })));
});
