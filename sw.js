// Auto-updating network-first service worker for WatchStream.
const CACHE_NAME = "watchstream-shell-2027-01-03";
const DOWNLOAD_CACHE = "stream-downloads";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k !== DOWNLOAD_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Serve offline-saved films from the dedicated downloads cache.
  if (url.origin === self.location.origin && url.pathname.includes("/__dl/")) {
    event.respondWith(
      caches.open(DOWNLOAD_CACHE).then((cache) =>
        cache.match(req).then((hit) => hit || fetch(req))
      )
    );
    return;
  }

  // Only manage same-origin app shell & data requests.
  if (url.origin !== self.location.origin) return;

  const isAppShell =
    req.mode === "navigate" ||
    /\.(html|css|js|json)$/i.test(url.pathname) ||
    url.pathname.endsWith("/");

  if (!isAppShell) return;

  event.respondWith(
    fetch(req, { cache: "no-store" })
      .then((res) => {
        if (res && res.ok && res.type === "basic") {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
