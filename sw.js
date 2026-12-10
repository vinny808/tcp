/* Offline shell for Discharge Med Rec.
   Caches the app files only. Do not add the medication list, form posts, or any patient text.
   Cross-origin pages, including the MDCalc CrCl link, are not intercepted or cached. */
const CACHE = "tcp-medrec-v25.1";
const ASSETS = [
  "./",
  "./medrec.html",
  "./cheatsheets.html",
  "./manifest.webmanifest",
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
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("tcp-medrec-v") && key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.hostname.endsWith("mdcalc.com") || url.hostname === "api.x.ai" || url.hostname.endsWith("grok.com") || url.hostname.endsWith("chatgpt.com") || url.hostname.endsWith("openai.com")) return;
  if (/medrec-b\.html|sw-b\.js|manifest-b\.webmanifest/.test(url.pathname)) return;
  event.respondWith((async () => {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      return await fetch(request);
    } catch (error) {
      const fallback = await caches.match("./medrec.html");
      if (fallback) return fallback;
      throw error;
    }
  })());
});
