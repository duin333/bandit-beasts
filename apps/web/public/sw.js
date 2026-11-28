// Service Worker tối giản (PWA iOS + Android): precache shell + cache-first cho asset tĩnh, network-only cho /ws và /api.
const CACHE = "bb-dev"; // build thay bằng mã băm (plugin swVersion trong vite.config.ts)
const MAX_ENTRIES = 600;
const SHELL = ["/", "/index.html", "/manifest.webmanifest", "/icon.svg", "/icons/apple-touch-icon.png", "/icons/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    url.pathname.startsWith("/api") ||
    url.pathname.startsWith("/ws") ||
    url.pathname.startsWith("/meta") ||
    url.pathname.endsWith("rig.json") ||
    url.pathname.endsWith("anim.json") ||
    url.pathname.endsWith("menu.json") ||
    url.pathname.startsWith("/__rig") ||
    url.pathname.startsWith("/__anim")
  ) return;

  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request)
        .then((res) => { if (res.ok && (url.pathname === "/" || url.pathname === "/index.html")) caches.open(CACHE).then((c) => c.put("/index.html", res.clone())); return res; })
        .catch(() => (url.pathname === "/" || url.pathname === "/index.html") ? caches.match("/index.html").then((r) => r || Response.error()) : Response.error()),
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok && url.origin === location.origin) {
        caches.open(CACHE).then(async (c) => {
          await c.put(e.request, res.clone());
          const ks = await c.keys();
          if (ks.length > MAX_ENTRIES) for (const k of ks.slice(0, ks.length - MAX_ENTRIES)) await c.delete(k);
        });
      }
      return res;
    }).catch(() => Response.error())),
  );
});
