// Replaces the previous worker at its existing URL for installed clients.
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter(key => key.startsWith("skocko-static-")).map(key => caches.delete(key)));
      await new Promise(resolve => {
        const request = indexedDB.deleteDatabase("skocko-outdoor");
        request.onsuccess = request.onerror = request.onblocked = resolve;
      });
    } finally {
      await self.registration.unregister();
    }
  })());
});
