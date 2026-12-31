/**
 * Service Worker Terisolasi Khusus PWA PDCA Tracking (/pdca/)
 * - Scope terkunci di ./ (/pdca/)
 * - Prefix cache unik "pdca-kaltim2-pwa-" agar TIDAK PERNAH menghapus atau menimpa cache PWA lain di domain regionkaltim2.github.io
 * - Tidak mencegat traffic Google Apps Script (script.google.com / script.googleusercontent.com)
 */

const CACHE_PREFIX = "pdca-kaltim2-pwa-";
const CACHE_NAME = CACHE_PREFIX + "v2";

const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./manifest-pdca.json",
  "./icon-pdca-192.png",
  "./icon-pdca-512.png",
  "./icon-pdca-maskable-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE_ASSETS);
    }).catch(function () {
      // Tetap lanjutkan instalasi meskipun salah satu aset gagal pre-cache
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) {
            // HANYA hapus cache lama milik PWA PDCA ini sendiri!
            return key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE_NAME;
          })
          .map(function (key) {
            return caches.delete(key);
          })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;

  var reqUrl;
  try {
    reqUrl = new URL(event.request.url);
  } catch (e) {
    return;
  }

  // Hanya tangani request same-origin di dalam scope /pdca/
  // Jangan pernah sentuh script.google.com, googleusercontent.com, atau PWA lain di /path-lain/
  var scopeUrl = new URL(self.registration.scope);
  if (reqUrl.origin !== scopeUrl.origin) return;
  if (reqUrl.pathname.indexOf(scopeUrl.pathname) !== 0) return;

  // Jangan pernah cache tautan scan QR Presensi (?session=...) agar scan ulang di HP yang sama selalu segar
  if (reqUrl.searchParams.has("session") || reqUrl.searchParams.has("sessionId")) return;

  // Navigasi / index.html -> Network First agar update portal langsung terasa
  if (event.request.mode === "navigate" || reqUrl.pathname.endsWith("/") || reqUrl.pathname.endsWith("/index.html")) {
    event.respondWith(
      fetch(event.request)
        .then(function (networkRes) {
          if (networkRes && networkRes.ok) {
            var copy = networkRes.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put("./index.html", copy);
            });
          }
          return networkRes;
        })
        .catch(function () {
          return caches.match("./index.html");
        })
    );
    return;
  }

  // Aset statis lokal (ikon & manifest) -> Cache First dengan pembaruan latar belakang
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      if (cached) return cached;
      return fetch(event.request).then(function (networkRes) {
        if (networkRes && networkRes.ok) {
          var copy = networkRes.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(event.request, copy);
          });
        }
        return networkRes;
      });
    })
  );
});
