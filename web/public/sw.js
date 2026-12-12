// Finalized at build time by scripts/finalize-sw.ts with exact SHA-256 hashes
// for every immutable built asset (Vite chunks, workers, Pyodide, wheels, docs, and Lab 01).
// Because sw.js itself is never stored in CacheStorage, learner Python inside Pyodide
// cannot forge cached oracle files without tripping the integrity check below.
//
// HTML navigation requests (`./`, `./index.html`) use network-first with cache fallback
// and are excluded from strict byte-equality blocking because hosting edges (e.g. Vercel
// Toolbar for authenticated team members) can legitimately inject scripts into HTML.

const CACHE_NAME = "__EXOCHECK_CACHE_NAME__";
const INTEGRITY_MAP = __EXOCHECK_INTEGRITY_MAP__;

async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const view = new Uint8Array(digest);
  let out = "";
  for (let i = 0; i < view.length; i += 1) {
    out += view[i].toString(16).padStart(2, "0");
  }
  return out;
}

function relativeAssetKey(requestUrl) {
  const scopePath = new URL(self.registration.scope).pathname;
  const url = new URL(requestUrl);
  let rel = url.pathname;
  if (rel.startsWith(scopePath)) {
    rel = rel.slice(scopePath.length);
  } else if (rel.startsWith("/")) {
    rel = rel.slice(1);
  }
  if (rel === "" || rel === "/") {
    return "./index.html";
  }
  return `./${rel}`;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const urls = ["./", "./index.html", "./asset-manifest.json", ...Object.keys(INTEGRITY_MAP)];
      const unique = [...new Set(urls)];
      // Fetch with credentials: "omit" so static assets are cached cleanly without session-injected markup
      await Promise.all(
        unique.map(async (u) => {
          const req = new Request(u, { credentials: "omit", cache: "reload" });
          const res = await fetch(req);
          if (!res.ok) {
            throw new Error(`Precache failed for ${u}: HTTP ${res.status}`);
          }
          await cache.put(req, res);
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)),
      );
      await self.clients.claim();
      const clients = await self.clients.matchAll({ includeUncontrolled: true });
      for (const client of clients) {
        client.postMessage({
          type: "exocheck-precache-complete",
          cacheName: CACHE_NAME,
        });
      }
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const assetKey = relativeAssetKey(event.request.url);

  // Navigation / HTML shell: network-first with cached fallback (never 503 on edge-injected HTML)
  if (event.request.mode === "navigate" || assetKey === "./index.html") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const fresh = await fetch(event.request);
          if (fresh.ok && fresh.status === 200) {
            return fresh;
          }
        } catch {
          // Offline: fall through to precached index.html
        }
        return (
          (await cache.match("./index.html")) ||
          (await cache.match("./")) ||
          new Response("Offline", { status: 503 })
        );
      })(),
    );
    return;
  }

  const expectedHash = INTEGRITY_MAP[assetKey];

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(event.request, { ignoreSearch: false });

      if (cached) {
        if (expectedHash && globalThis.crypto?.subtle) {
          const buf = await cached.clone().arrayBuffer();
          const actualHash = await sha256Hex(buf);
          if (actualHash === expectedHash) {
            return cached;
          }
          // Cache entry was tampered with (e.g. via CacheStorage): evict and refetch clean bytes
          await cache.delete(event.request);
        } else {
          return cached;
        }
      }

      try {
        const cleanReq = new Request(event.request.url, {
          credentials: "omit",
          cache: "no-store",
        });
        const fresh = await fetch(cleanReq);
        if (fresh.ok && fresh.status === 200) {
          if (expectedHash && globalThis.crypto?.subtle) {
            const buf = await fresh.clone().arrayBuffer();
            const actualHash = await sha256Hex(buf);
            if (actualHash !== expectedHash) {
              return new Response("Integrity check failed", { status: 503 });
            }
          }
          await cache.put(event.request, fresh.clone());
        }
        return fresh;
      } catch {
        return new Response("Offline and asset unavailable", { status: 503 });
      }
    })(),
  );
});
