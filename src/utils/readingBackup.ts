import type { BookReadingProgress, LibraryReadingState, ReaderPreferences, ReadingMark } from '../types/novel';
import { ANCHOR_LIMIT, markKey, QUOTE_LIMIT } from './readingMarks';
import { DEFAULT_PREFERENCES, getBookProgress } from './storage';

const format = 'margin-ink-reading-backup';
export const BACKUP_LIMIT = 20 * 1024 * 1024;

export function exportReadingBackup(state: LibraryReadingState, preferences: ReaderPreferences) {
  const createdAt = new Date().toISOString();
  const file = new Blob([JSON.stringify({ format, version: 1, createdAt, state, preferences })], {
    type: 'application/json',
  });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = `墨緣書屋-閱讀備份-${createdAt.slice(0, 10)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  const url = link.href;
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('備份資料格式不正確');
  return value as Record<string, unknown>;
}

function array(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error('備份資料格式不正確');
  return value;
}

function integer(value: unknown, min = 1) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min) {
    throw new Error('備份中的章號或段落編號不正確');
  }
  return value;
}

function numberWithin(value: unknown, min: number, max: number) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new Error('備份中的數值超出範圍');
  }
  return value;
}

function bookId(value: unknown) {
  if (typeof value !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) || value.length > 100) {
    throw new Error('備份中的作品編號不正確');
  }
  return value;
}

function chapterMap<T>(value: unknown, parse: (item: unknown) => T): Record<number, T> {
  return Object.fromEntries(Object.entries(object(value)).map(([chapter, item]) => {
    if (!/^[1-9]\d*$/.test(chapter)) throw new Error('備份中的章號不正確');
    return [integer(Number(chapter)), parse(item)];
  }));
}

function parseMark(value: unknown): ReadingMark {
  const { kind, chapter, block, anchor, text } = object(value);
  if ((kind !== 'quote' && kind !== 'paragraph') || typeof anchor !== 'string' || !anchor.trim() ||
    anchor.length > ANCHOR_LIMIT || typeof text !== 'string' || !text.trim() || text.length > QUOTE_LIMIT) {
    throw new Error('備份中的收藏格式不正確');
  }
  return { kind, chapter: integer(chapter), block: integer(block, 0), anchor, text };
}

function parseProgress(value: unknown): BookReadingProgress {
  const record = object(value);
  return {
    lastChapter: record.lastChapter === null ? null : integer(record.lastChapter),
    readChapters: [...new Set(array(record.readChapters).map(item => integer(item)))],
    bookmarks: [...new Set(array(record.bookmarks).map(item => integer(item)))],
    scrollProgress: chapterMap(record.scrollProgress, item => numberWithin(item, 0, 100)),
    positions: chapterMap(record.positions ?? {}, item => {
      const { paragraph, fraction, percent } = object(item);
      return { paragraph: integer(paragraph, -1), fraction: numberWithin(fraction, -1, 1), percent: numberWithin(percent, 0, 100) };
    }),
    marks: array(record.marks ?? []).map(parseMark),
  };
}

const preferenceOptions = {
  theme: ['paper', 'sepia', 'night'],
  fontSize: [17, 19, 21, 23],
  lineHeight: [1.85, 2.05, 2.25],
  fontFamily: ['serif', 'sans'],
  firstLineIndent: [true, false],
  continuous: [true, false],
  layout: ['scroll', 'pages'],
  turn: ['scroll', 'right', 'left'],
  column: [600, 710, 840],
  margin: [16, 24, 32],
  paragraphGap: [0.75, 1.25, 1.75],
  tracking: [0, 0.03, 0.07],
  weight: [400, 500, 600],
  nightTone: ['warm', 'black', 'gray'],
  texture: [true, false],
  keepAwake: [true, false],
  vertical: [true, false],
  inlineNotes: [true, false],
} satisfies Record<keyof ReaderPreferences, readonly unknown[]>;

function parsePreferences(value: unknown): ReaderPreferences {
  const incoming = object(value);
  return {
    ...DEFAULT_PREFERENCES,
    ...Object.fromEntries(Object.entries(preferenceOptions)
      .filter(([key, values]) => (values as readonly unknown[]).includes(incoming[key]))
      .map(([key]) => [key, incoming[key]])),
  };
}

export async function readBackup(file: File) {
  if (file.size > BACKUP_LIMIT) throw new Error('備份檔案超過 20 MB');
  let payload: unknown;
  try { payload = JSON.parse(await file.text()); }
  catch { throw new Error('無法讀取 JSON 備份'); }
  const backup = object(payload);
  if (backup.format !== format || backup.version !== 1) throw new Error('無法辨識此備份版本');
  return {
    state: parseReadingState(backup.state),
    preferences: backup.preferences ? parsePreferences(backup.preferences) : undefined,
  };
}

export function parseReadingState(value: unknown): LibraryReadingState {
  const state = object(value);
  const byBook = Object.fromEntries(Object.entries(object(state.byBook))
    .map(([id, progress]) => [bookId(id), parseProgress(progress)]));
  const lastBookId = state.lastBookId === null ? null : bookId(state.lastBookId);
  return { lastBookId, byBook };
}

export function mergeBackup(local: LibraryReadingState, imported: LibraryReadingState): LibraryReadingState {
  const byBook = { ...local.byBook };
  for (const [id, remote] of Object.entries(imported.byBook)) {
    const current = getBookProgress(local, id);
    const marks = new Map([...(remote.marks ?? []), ...(current.marks ?? [])]
      .map(mark => [markKey(mark), mark]));
    const positions = { ...remote.positions, ...current.positions };
    // If the browser has only a percentage for a chapter, retain it as a pair with its anchor.
    for (const chapter of Object.keys(current.scrollProgress).map(Number)) {
      if (!current.positions?.[chapter]) delete positions[chapter];
    }
    Object.defineProperty(byBook, id, { enumerable: true, configurable: true, writable: true, value: {
      lastChapter: current.lastChapter ?? remote.lastChapter,
      readChapters: [...new Set([...current.readChapters, ...remote.readChapters])],
      bookmarks: [...new Set([...current.bookmarks, ...remote.bookmarks])],
      scrollProgress: { ...remote.scrollProgress, ...current.scrollProgress },
      positions,
      marks: [...marks.values()],
    } satisfies BookReadingProgress });
  }
  return { lastBookId: local.lastBookId ?? imported.lastBookId, byBook };
}
