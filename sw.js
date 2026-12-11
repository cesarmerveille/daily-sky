/* Daily Sky service worker.
   - The page (HTML) is fetched fresh, but if the network is slow or gone we show the saved copy after 2.5 s,
     so the app never hangs on a weak connection.
   - Versioned files (?v=N) never change, so they come straight from the cache: instant start.
   - Fonts: cached copy first, refreshed in the background.
   Bump VERSION together with ?v= in index.html and VERSION in app.js. */
const VERSION = 14;
const CACHE = "dailysky-v" + VERSION;
const V = "?v=" + VERSION;
const ASSETS = ["./", "index.html", "style.css" + V, "app.js" + V, "cities.js" + V, "engine.js" + V, "lore.js" + V, "chinese.js" + V,
  "astronomy.browser.min.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-180.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const put = (req, res) => { if (res && (res.ok || res.type === "opaque")) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; };
const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error("slow")), ms));

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;

  if (req.mode === "navigate" || (same && (url.pathname.endsWith("/") || url.pathname.endsWith(".html")))) {
    const net = fetch(req, { cache: "no-cache" }).then(r => put(new Request("index.html"), r));
    e.respondWith(Promise.race([net, timeout(2500)]).catch(() => caches.match("index.html").then(m => m || net)));
    e.waitUntil(net.catch(() => { }));
    return;
  }
  if (same || url.hostname.endsWith("gstatic.com") || url.hostname.endsWith("googleapis.com")) {
    const versioned = same && url.searchParams.has("v");
    e.respondWith(caches.match(req).then(hit => {
      if (hit && versioned) return hit;
      const net = fetch(req).then(r => put(req, r));
      if (hit) { e.waitUntil(net.catch(() => { })); return hit; }
      return net;
    }));
  }
});
