const scope = self.registration.scope;
// The page and worker share this scope, including on project sites such as /novel/.
const shellPrefix = 'margin-ink-shell:' + scope + ':';
const shellCache = shellPrefix + BUILD;
const chapterCache = 'margin-ink-downloads:' + scope;
const appFiles = new Set(SHELL.map(file => new URL(file, scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(shellCache);
    await cache.addAll([...appFiles].map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(shellPrefix) && key !== shellCache)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  const relative = (url.origin + url.pathname).slice(scope.length);
  if (request.mode === 'navigate' && (relative === '' || relative === 'index.html')) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) return response;
      } catch {
        // A bookmarked route can still open the last complete installation.
      }
      const installed = await (await caches.open(shellCache)).match(new URL('index.html', scope).href);
      return installed || new Response('離線書架尚未準備完成', { status: 503 });
    })());
  } else if (/^chapters\/[a-z0-9-]+\/\d+\.json$/.test(relative)) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) return response;
        const saved = await (await caches.open(chapterCache)).match(url.origin + url.pathname);
        return saved || response;
      } catch {
        const saved = await (await caches.open(chapterCache)).match(url.origin + url.pathname);
        return saved || new Response(null, { status: 503 });
      }
    })());
  } else if (appFiles.has(url.origin + url.pathname)) {
    event.respondWith((async () =>
      (await (await caches.open(shellCache)).match(url.origin + url.pathname)) || fetch(request)
    )());
  }
});
