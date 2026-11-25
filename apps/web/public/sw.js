// Service Worker tối giản (PWA): cache-first cho asset tĩnh, network-only cho /ws và /api.
const CACHE = "bb-dev"; // build thay bằng mã băm (plugin swVersion trong vite.config.ts)
const MAX_ENTRIES = 600; // F4: giới hạn bộ đệm asset
self.addEventListener("install", (e) => self.skipWaiting()); // bản mới nhận ngay, không cần tải lại cứng
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.pathname.startsWith("/api") || url.pathname.startsWith("/ws") || url.pathname.endsWith("rig.json") || url.pathname.endsWith("anim.json") || url.pathname.endsWith("menu.json") || url.pathname.startsWith("/__rig") || url.pathname.startsWith("/__anim")) return;
  // Trang HTML: network-first để luôn lấy bản mới, offline thì dùng cache
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then((res) => { caches.open(CACHE).then((c) => c.put("/index.html", res.clone())); return res; }).catch(() => (e.request.mode === "navigate" ? caches.match("/index.html") : Response.error())));
    return;
  }
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok && url.origin === location.origin) caches.open(CACHE).then(async (c) => { await c.put(e.request, res.clone()); const ks = await c.keys(); if (ks.length > MAX_ENTRIES) for (const k of ks.slice(0, ks.length - MAX_ENTRIES)) await c.delete(k); });
      return res;
    }).catch(() => (e.request.mode === "navigate" ? caches.match("/index.html") : Response.error())))
  );
});
