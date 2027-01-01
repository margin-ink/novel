/// <reference types="vite/client" />

const scope = new URL(import.meta.env.BASE_URL, document.baseURI);
const cacheKey = 'margin-ink-downloads:' + scope.href;
export const supportsOffline = import.meta.env.PROD && 'serviceWorker' in navigator && 'caches' in window;

export function chapterUrl(bookId: string, chapter: number) {
  return new URL(`chapters/${encodeURIComponent(bookId)}/${chapter}.json`, scope).href;
}

export function chapterKey(bookId: string, chapter: number) {
  return `${bookId}/${chapter}`;
}

let worker: Promise<ServiceWorkerRegistration> | undefined;
export function prepareOffline() {
  if (!worker && supportsOffline) {
    worker = navigator.serviceWorker.register(new URL('offline-worker.js', scope), { updateViaCache: 'none' })
      .then(async () => {
        let timer = 0;
        try {
          return await Promise.race([
            navigator.serviceWorker.ready,
            new Promise<never>((_, reject) => {
              timer = window.setTimeout(() => reject(new Error('離線書架準備逾時')), 11000);
            }),
          ]);
        } finally {
          window.clearTimeout(timer);
        }
      })
      .catch(error => {
        worker = undefined;
        throw error;
      });
  }
  return worker;
}

export async function getDownloads() {
  const downloads = new Set<string>();
  if (!supportsOffline) return downloads;
  const cache = await caches.open(cacheKey);
  for (const request of await cache.keys()) {
    const match = request.url.slice(scope.href.length).match(/^chapters\/([a-z0-9-]+)\/(\d+)\.json$/);
    if (match) downloads.add(chapterKey(match[1], Number(match[2])));
  }
  return downloads;
}

export async function downloadChapter(bookId: string, chapter: number) {
  const cache = await caches.open(cacheKey);
  const url = chapterUrl(bookId, chapter);
  const response = await fetch(url, { cache: 'reload' });
  if (!response.ok) throw new Error('章節下載失敗');
  const data = await response.clone().json();
  if (data.bookId !== bookId || data.chapter !== chapter || typeof data.content !== 'string' || !data.content.trim()) {
    throw new Error('章節內容無法驗證');
  }
  await cache.put(url, response);
}

export async function removeDownload(bookId: string, chapter: number) {
  await (await caches.open(cacheKey)).delete(chapterUrl(bookId, chapter));
}
