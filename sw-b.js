/* Retired. Both layouts register sw.js.
   If an older copy of this worker is still installed, it only deletes tcp-medrec-b-* caches. */
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("tcp-medrec-b-")).map((key) => caches.delete(key)))).then(() => self.clients.claim()),
  );
});
