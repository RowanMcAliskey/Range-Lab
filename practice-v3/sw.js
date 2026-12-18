const key = "RangeLab3-" + self.registration.scope + "-fieldguide-2";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(key)
      .then((c) =>
        c.addAll([
          "./",
          "index.html",
          "style.css",
          "app.mjs",
          "boot.mjs",
          "polish.css",
          "welcome.webp",
          "intro.mjs",
          "round.mjs",
          "map.mjs",
          "sessions.mjs",
          "data.mjs",
          "engine.mjs",
          "ui.mjs",
          "video.mjs",
          "course.mjs",
          "landscape.svg",
          "manifest.json",
          "mark.svg",
        ]),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.method === "GET" &&
    e.request.url.startsWith(self.registration.scope)
  )
    e.respondWith(
      caches
        .open(key)
        .then(
          async (c) =>
            (await c.match(e.request, { ignoreSearch: true })) ||
            fetch(e.request),
        ),
    );
});

self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
