/// <reference types="vite/client" />
import type { BookReadingProgress, LibraryReadingState } from '../types/novel';
import { mergeBackup, parseReadingState } from './readingBackup';
import { markKey } from './readingMarks';
import { DEFAULT_LIBRARY_STATE, getBookProgress } from './storage';

const SESSION_KEY = 'margin_ink_reading_sync_v1';
export const defaultSyncEndpoint = (import.meta.env.VITE_SYNC_ENDPOINT as string | undefined) ?? '';

interface Snapshot {
  revision: number;
  state: LibraryReadingState;
}

export interface SyncSession extends Snapshot {
  endpoint: string;
  code: string;
  syncedAt: string;
}

export function syncEndpoint(input: string) {
  const url = new URL(input.trim());
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if ((!loopback && url.protocol !== 'https:') || !['https:', 'http:'].includes(url.protocol)
    || url.username || url.password || url.search || url.hash) throw new Error('請輸入同步服務的 HTTPS 網址');
  if (url.pathname === '/') url.pathname = '/api/reading-sync';
  return url.href;
}

export function newPairingCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const encoded = btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
  return 'mi1.' + encoded;
}

export const validPairingCode = (value: string) => /^mi1\.[A-Za-z0-9_-]{43}$/.test(value);

export function readSyncSession(): SyncSession | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null');
    if (!value || !validPairingCode(value.code) || !Number.isInteger(value.revision)) return;
    return { ...value, endpoint: syncEndpoint(value.endpoint), state: parseReadingState(value.state) };
  } catch { return undefined; }
}

export function persistSyncSession(session?: SyncSession) {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(SESSION_KEY);
}

export async function requestSnapshot(endpoint: string, code: string, outgoing?: Snapshot): Promise<Snapshot | 'missing' | 'conflict'> {
  const headers = new Headers({ Authorization: 'Bearer ' + code });
  let body: string | undefined;
  if (outgoing) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(outgoing);
  }
  const response = await fetch(endpoint, {
    method: outgoing ? 'PUT' : 'GET', headers, body,
    cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(12000),
  });
  if (response.status === 404) return 'missing';
  if (response.status === 409) return 'conflict';
  if (response.status === 413) throw new Error('同步資料超過服務容量，請先匯出備份');
  if (!response.ok) throw new Error('無法連線到同步服務');
  const value = await response.json();
  if (!Number.isSafeInteger(value.revision) || value.revision < 1) throw new Error('同步服務回應格式不正確');
  return { revision: value.revision, state: outgoing?.state ?? parseReadingState(value.state) };
}

export const sameState = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);

function mergeList<T>(base: T[], local: T[], remote: T[], key: (item: T) => number | string) {
  const baseline = new Map(base.map(item => [key(item), item]));
  const current = new Map(local.map(item => [key(item), item]));
  const results = new Map(remote.map(item => [key(item), item]));
  for (const id of baseline.keys()) {
    if (!current.has(id)) results.delete(id);
  }
  for (const [id, item] of current) {
    if (!sameState(item, baseline.get(id))) results.set(id, item);
  }
  return Array.from(results.values());
}

function mergeBook(base: BookReadingProgress, local: BookReadingProgress, remote: BookReadingProgress): BookReadingProgress {
  const scrollProgress = { ...remote.scrollProgress };
  const positions = { ...remote.positions };
  const chapters = new Set([...Object.keys(local.scrollProgress), ...Object.keys(local.positions ?? {})]);
  for (const key of chapters) {
    const chapter = Number(key);
    const position = local.positions?.[chapter];
    const percent = local.scrollProgress[chapter];
    if (percent === base.scrollProgress[chapter] && sameState(position, base.positions?.[chapter])) continue;
    if (percent !== undefined) scrollProgress[chapter] = percent;
    if (position) positions[chapter] = position;
    else delete positions[chapter];
  }

  return {
    lastChapter: local.lastChapter !== base.lastChapter ? local.lastChapter : remote.lastChapter,
    readChapters: [...new Set([...remote.readChapters, ...local.readChapters])],
    bookmarks: mergeList(base.bookmarks, local.bookmarks, remote.bookmarks, item => item),
    scrollProgress,
    positions,
    marks: mergeList(base.marks ?? [], local.marks ?? [], remote.marks ?? [], markKey),
  };
}

// Replay changes made on this device since its last acknowledged server copy.
export function mergeReadingChanges(base: LibraryReadingState, local: LibraryReadingState, remote: LibraryReadingState): LibraryReadingState {
  if (sameState(base, local)) return remote;
  const ids = new Set([...Object.keys(remote.byBook), ...Object.keys(local.byBook)]);
  const byBook = Object.fromEntries([...ids].map(id => [id,
    mergeBook(getBookProgress(base, id), getBookProgress(local, id), getBookProgress(remote, id)),
  ]));
  return { lastBookId: local.lastBookId !== base.lastBookId ? local.lastBookId : remote.lastBookId, byBook };
}

export async function exchangeReadingState(
  endpoint: string, code: string, baseline: LibraryReadingState, local: LibraryReadingState, mode: 'sync' | 'create' | 'join' = 'sync',
): Promise<Snapshot> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const latest = await requestSnapshot(endpoint, code);
    if (latest === 'conflict') continue;
    if (latest === 'missing' && mode !== 'create') throw new Error('找不到此配對碼的同步書架');
    const remote = latest === 'missing' ? { revision: 0, state: DEFAULT_LIBRARY_STATE } : latest;
    const state = mode === 'join' ? mergeBackup(remote.state, local) : mergeReadingChanges(baseline, local, remote.state);
    if (latest !== 'missing' && sameState(state, remote.state)) return remote;
    const result = await requestSnapshot(endpoint, code, { revision: remote.revision, state });
    if (result === 'missing' || result === 'conflict') continue;
    return result;
  }
  throw new Error('其他裝置正在更新，稍後會再同步');
}
