/*
 * Knowhold's service worker (the build fills in the version and the list of files, and writes it to dist/web/sw.js, see
 * vite.config.ts). It lets the installed web app start without the internet:
 * - on install it keeps a copy of every file of the game (the guide PDFs are kept once they are opened);
 * - the page itself comes from the internet when there is a connection (so a new version shows up), and from
 *   the copy when there is not;
 * - every other file comes from the copy first: their names change with every new version, so a copy is never old.
 * A new version keeps its own copy and deletes the old one.
 */

const VERSION = "__VERSION__";
const CACHE = `knowhold-${VERSION}`;
const FILES = __FILES__;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("knowhold-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    // The page: from the internet if possible, otherwise the copy.
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put("./", copy));
          }
          return response;
        })
        .catch(() => caches.match("./", { ignoreSearch: true }).then((hit) => hit ?? caches.match("./index.html"))),
    );
    return;
  }
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(
      (hit) =>
        hit ??
        fetch(request).then((response) => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
