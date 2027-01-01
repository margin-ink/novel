import type { BookDataset, BookReadingProgress } from '../types/novel';

export function getReadThrough(book: BookDataset, progress: BookReadingProgress, before = Infinity): number {
  const read = new Set(progress.readChapters);
  let through = 0;

  // Later chapters can refer to intervening events, even when opened out of order.
  for (const chapter of book.chapters) {
    if (chapter.chapter >= before || chapter.chapter !== through + 1 || !read.has(chapter.chapter)) break;
    through = chapter.chapter;
  }

  return through;
}
