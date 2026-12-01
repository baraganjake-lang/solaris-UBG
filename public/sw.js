importScripts('/scram/scramjet.all.js');

const {ScramjetServiceWorker} = $scramjetLoadWorker();
const scramjet = new ScramjetServiceWorker();

let wasmReady = false;
let loadingPromise = null;

async function ensureScramjetReady() {
  if (wasmReady) return;
  if (!loadingPromise) {
    loadingPromise = (async () => {
      // Clear any partial config injected via postMessage so loadConfig()
      // always runs full codec + WASM initialization from IndexedDB.
      if (!wasmReady && scramjet.config) {
        scramjet.config = undefined;
      }
      await scramjet.loadConfig();
      wasmReady = true;
    })().finally(() => {
      loadingPromise = null;
    });
  }
  await loadingPromise;
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/scram/') ||
      url.pathname.startsWith('/baremux/') ||
      url.pathname.startsWith('/epoxy/') ||
      url.pathname.startsWith('/@vite/') ||
      url.pathname.startsWith('/src/') ||
      url.pathname.startsWith('/node_modules/') ||
      url.pathname === '/sw.js' ||
      url.pathname === '/favicon.ico')
  ) {
    return;
  }

  e.respondWith(
    (async () => {
      try {
        await ensureScramjetReady();
        if (scramjet.route(e)) {
          return await scramjet.fetch(e);
        }
      } catch {
        // Fall through to standard network fetch if SW config isn't ready yet
      }
      return fetch(e.request);
    })(),
  );
});
