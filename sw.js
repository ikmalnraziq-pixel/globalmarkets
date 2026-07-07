const SHELL_CACHE = "gm-shell-v1";
const DATA_CACHE = "gm-data-v1";

const SHELL_FILES = [
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
];

// Install: pre-cache the app shell so the app opens even offline
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_FILES)).then(() => self.skipWaiting())
  );
});

// Activate: clean up old cache versions
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== DATA_CACHE)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

function isDataRequest(url) {
  return (
    url.includes("jsdelivr.net") ||
    url.includes("currency-api.pages.dev") ||
    url.includes("query1.finance.yahoo.com") ||
    url.includes("api.codetabs.com") ||
    url.includes("allorigins.win") ||
    url.includes("cors.x2u.in")
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = request.url;

  // Live market/currency data: try network first, fall back to last cached
  // response if offline so the UI still shows the most recent known numbers.
  if (isDataRequest(url)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const clone = response.clone();
          caches.open(DATA_CACHE).then((cache) => cache.put(request, clone));
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // App shell (HTML/CSS/JS/icons): cache first for instant, offline-capable loads.
  event.respondWith(
    caches.match(request).then((cached) => {
      return (
        cached ||
        fetch(request).then((response) => {
          const clone = response.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(request, clone));
          return response;
        }).catch(() => cached)
      );
    })
  );
});
