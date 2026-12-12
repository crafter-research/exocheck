// Finalized at build time by scripts/finalize-sw.ts with exact SHA-256 hashes
// for every built asset (including Vite hashed chunks, workers, Pyodide, wheels, and Lab 01).
// Because sw.js itself is never stored in CacheStorage, learner Python inside Pyodide
// cannot forge a cached oracle file without tripping the integrity check below.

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
      const urls = Object.keys(INTEGRITY_MAP);
      // Fail install cleanly if any precache asset is missing (no silent partial precache)
      await cache.addAll(["./", "./asset-manifest.json", ...urls]);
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
        client.postMessage({ type: "exocheck-precache-complete", cacheName: CACHE_NAME });
      }
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const assetKey = relativeAssetKey(event.request.url);
  const expectedHash = INTEGRITY_MAP[assetKey];

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(event.request);

      if (cached) {
        if (expectedHash && globalThis.crypto?.subtle) {
          const buf = await cached.clone().arrayBuffer();
          const actualHash = await sha256Hex(buf);
          if (actualHash === expectedHash) {
            return cached;
          }
          // Cache entry was tampered with (e.g. via CacheStorage): evict and refetch from network
          await cache.delete(event.request);
        } else {
          return cached;
        }
      }

      try {
        const fresh = await fetch(event.request, { cache: "no-store" });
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
