import { chapterUrl } from './offline';

const chapterContentCache = new Map<string, string>();

export function getCachedChapterContent(bookId: string, chapterNum: number): string | undefined {
  return chapterContentCache.get(`${bookId}:${chapterNum}`);
}

export async function loadChapterContent(bookId: string, chapterNum: number): Promise<string> {
  const key = `${bookId}:${chapterNum}`;
  const cached = chapterContentCache.get(key);
  if (cached !== undefined) return cached;

  const res = await fetch(chapterUrl(bookId, chapterNum));
  if (!res.ok) {
    throw new Error(`無法載入章節內容（HTTP ${res.status}）`);
  }
  const data = (await res.json()) as { content?: string };
  const text = String(data.content || '');
  chapterContentCache.set(key, text);
  return text;
}
