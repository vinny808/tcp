/* Offline shell for layout B only.
   Does not cache layout A and does not delete layout A's cache. */
const CACHE = "tcp-medrec-b-v1.2";
const ASSETS = [
  "./medrec-b.html",
  "./cheatsheets.html",
  "./manifest-b.webmanifest",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./vendor/tesseract/tesseract.min.js",
  "./vendor/tesseract/worker.min.js",
  "./vendor/tesseract/tesseract-core-simd-lstm.wasm.js",
  "./vendor/tesseract/eng.traineddata.gz",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("tcp-medrec-b-") && key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (/(?:^|\/)medrec\.html$/.test(url.pathname) || /(?:^|\/)sw\.js$/.test(url.pathname) || /(?:^|\/)manifest\.webmanifest$/.test(url.pathname)) return;
  if (!ASSETS.some((asset) => url.pathname.endsWith(asset.replace("./", "/")))) return;
  event.respondWith((async () => {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    return fetch(request);
  })());
});
