const CACHE_NAME = "flappy-bat-v14";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./manifest.webmanifest",
  "./src/game.js",
  "./src/assets.js",
  "./src/audio.js",
  "./src/entities/Bat.js",
  "./src/entities/ObstaclePair.js",
  "./src/entities/Background.js",
  "./src/utils/collision.js",
  "./src/utils/helpers.js",
  "./assets/sprites/bat_up.png",
  "./assets/sprites/bat_mid.png",
  "./assets/sprites/bat_down.png",
  "./assets/sprites/bat_armor_up.png",
  "./assets/sprites/bat_armor_mid.png",
  "./assets/sprites/bat_armor_down.png",
  "./assets/sprites/bat_crash.png",
  "./assets/sfx/flap.wav",
  "./assets/sfx/score.wav",
  "./assets/sfx/hit.wav",
  "./assets/sfx/powerup.wav",
  "./assets/sfx/title_loop.mp3",
  "./assets/sfx/gameplay_loop.mp3",
  "./assets/sfx/power_mode_loop.mp3",
  "./assets/backgrounds/title_screen.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-512.png"
];

async function precache() {
  const cache = await caches.open(CACHE_NAME);
  const urls = CORE_ASSETS.map((path) => new URL(path, self.registration.scope).toString());
  await cache.addAll(urls);
}

async function cleanupOldCaches() {
  const keys = await caches.keys();
  await Promise.all(
    keys.map((key) => {
      if (key !== CACHE_NAME) {
        return caches.delete(key);
      }
      return Promise.resolve(false);
    }),
  );
}

async function fetchAndCache(request, cache) {
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return null;
  }
}

async function offlineIndex(cache) {
  const fallbackUrl = new URL("./index.html", self.registration.scope).toString();
  return cache.match(fallbackUrl);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    precache().then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    cleanupOldCaches().then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const requestUrl = new URL(request.url);

  if (request.method !== "GET") {
    return;
  }

  if (requestUrl.origin !== self.location.origin) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const networkResponse = await fetchAndCache(request, cache);
        if (networkResponse) {
          return networkResponse;
        }

        return (await cache.match(request)) || (await offlineIndex(cache));
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);

      if (cached) {
        event.waitUntil(fetchAndCache(request, cache));
        return cached;
      }

      const networkResponse = await fetchAndCache(request, cache);
      if (networkResponse) {
        return networkResponse;
      }

      return new Response("", { status: 504, statusText: "Offline" });
    })(),
  );
});
