/* One shared worker for Signal and Original B.
   A single cache is the simplest offline setup: the switcher is a plain link,
   Signal, Original B, and the cheat sheets are precached.
   medrec-a.html and medrec-c.html are small redirect stubs, kept so old bookmarks work offline.
   medrec.html and index.html are small redirects to Signal and keep the query and hash.
   A request that misses the cache falls back to Signal. Separate workers
   would fight over the same page and could leave a linked layout uncached.
   Caches the app files only. Does not cache medication lists, form posts, or patient text.
   Cross-origin pages, including the MDCalc CrCl link, are not intercepted or cached.
   Old layout-B caches (tcp-medrec-b-*) and older tcp-medrec-v* caches are deleted on activate. */
const CACHE = "tcp-medrec-v140";
const ASSETS = [
  "./",
  "./index.html",
  "./medrec.html",
  "./medrec-a.html",
  "./medrec-b.html",
  "./medrec-c.html",
  "./medrec-d.html",
  "./rules.js",
  "./gate.js",
  "./date-calc.js",
  "./cheatsheets.html",
  "./manifest.webmanifest",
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
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: "reload" }))) /* v123: skip the HTTP cache so a new release never stores the old files */).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE && (key.startsWith("tcp-medrec-v") || key.startsWith("tcp-medrec-b-"))).map((key) => caches.delete(key)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.hostname.endsWith("mdcalc.com") || url.hostname === "api.x.ai" || url.hostname.endsWith("grok.com") || url.hostname.endsWith("chatgpt.com") || url.hostname.endsWith("openai.com")) return;
  event.respondWith((async () => {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      return await fetch(request);
    } catch (error) {
      const fallbackName = /medrec-a\.html/.test(url.pathname) ? "./medrec-a.html"
        : /medrec-c\.html/.test(url.pathname) ? "./medrec-c.html"
        : /medrec-d\.html/.test(url.pathname) ? "./medrec-d.html"
        : /medrec-b\.html/.test(url.pathname) ? "./medrec-b.html"
        : /cheatsheets\.html/.test(url.pathname) ? "./cheatsheets.html"
        : "./medrec-b.html";
      const fallback = await caches.match(fallbackName);
      if (fallback) return fallback;
      throw error;
    }
  })());
});
