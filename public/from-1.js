/*
 * Runs inside the service worker. PhotoCue 1.x reloads too early when it
 * updates and can be left with an empty page, so open pages are loaded again
 * once 2.x has taken over. This happens only when 1.x files are in the cache.
 */
const FROM_1 = 'photocue-from-1';

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const old = await caches.match(new URL('apple-touch-icon.svg', self.registration.scope).href, { ignoreSearch: true });
      if (old) await caches.open(FROM_1);
    })(),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      if (!(await caches.delete(FROM_1))) return;
      setTimeout(async () => {
        for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) {
          if (c.url.startsWith(self.registration.scope)) c.navigate(c.url).catch(() => {});
        }
      }, 1200);
    })(),
  );
});
