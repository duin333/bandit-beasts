// Service Worker tối giản (PWA): cache-first cho asset tĩnh, network-only cho /ws và /api.
const CACHE = "bb-v1";
self.addEventListener("install", (e) => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.pathname.startsWith("/api") || url.pathname.startsWith("/ws")) return;
  // Trang HTML: network-first để luôn lấy bản mới, offline thì dùng cache
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then((res) => { caches.open(CACHE).then((c) => c.put("/index.html", res.clone())); return res; }).catch(() => caches.match("/index.html")));
    return;
  }
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok && url.origin === location.origin) caches.open(CACHE).then((c) => c.put(e.request, res.clone()));
      return res;
    }).catch(() => caches.match("/index.html")))
  );
});
