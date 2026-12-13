// Service worker de baja: sustituye al de la PWA vieja en /app_finanzas/, borra sus cachés,
// se desregistra y lleva las pestañas abiertas a /ducado/. Los datos (IndexedDB, localStorage)
// son del origen rgallegocode.github.io y no se tocan.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: 'window' });
      for (const client of clients) {
        const url = new URL(client.url);
        url.pathname = url.pathname.replace(/^\/app_finanzas/, '/ducado');
        client.navigate(url.href);
      }
    })(),
  );
});
