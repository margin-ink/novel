import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { BookDataset, BookReadingProgress, ReaderPreferences, ReadingMark, ReadingPosition } from '../types/novel';

import { findMarkedBlock } from '../utils/readingMarks';

type Report = (book: string, chapter: number, position?: ReadingPosition) => void;
const inset = 66;

function locate(prose: HTMLElement, top: number): ReadingPosition {
  const blocks = prose.children;
  const bounds = prose.getBoundingClientRect();
  const range = Math.max(1, bounds.bottom - top - innerHeight);
  const percent = bounds.bottom <= innerHeight + 1 ? 100 :
    Math.min(99, Math.max(0, Math.round(-top / range * 100)));
  if (!blocks.length || bounds.top > inset) return { paragraph: -1, fraction: 0, percent };
  // Binary search the first visible block, including quotations and scene breaks.
  let i = 0, end = blocks.length - 1;
  while (i < end) {
    const mid = (i + end) >> 1;
    if (blocks[mid].getBoundingClientRect().bottom <= inset) i = mid + 1;
    else end = mid;
  }
  const rect = blocks[i].getBoundingClientRect();
  const fraction = Math.round((inset - rect.top) / Math.max(1, rect.height) * 1000) / 1000;
  return { paragraph: i, fraction: Math.min(1, Math.max(-1, fraction)), percent };
}

function restore(page: HTMLElement, saved: ReadingPosition) {
  const prose = page.querySelector<HTMLElement>('.literary-prose');
  if (!prose) return;
  const rect = prose.children[saved.paragraph]?.getBoundingClientRect();
  const start = page.getBoundingClientRect().top - inset;
  const distance = Math.max(0, prose.getBoundingClientRect().bottom - innerHeight - start);
  const delta = rect ? rect.top + saved.fraction * rect.height - inset : start + distance * saved.percent / 100;
  window.scrollBy({ top: delta, behavior: 'instant' });
}

export function useReadingPosition(
  book: BookDataset, first: number, progress: BookReadingProgress,
  prefs: ReaderPreferences, report: Report, passage?: ReadingMark, enabled = true
) {
  const container = useRef<HTMLElement>(null);
  const [active, setActive] = useState(first);
  const [percent, setPercent] = useState(0);
  const [hidden, setHidden] = useState(false);
  const initial = useRef(progress);
  const cursor = useRef<{ index: number; position: ReadingPosition } | null>(null);
  const ready = useRef(false);
  const lastY = useRef(0);
  const chapter = book.chapters[active];
  const pageAt = (index: number) => container.current?.querySelector<HTMLElement>(`[data-index="${index}"]`);

  useLayoutEffect(() => {
    if (!enabled) return;
    const current = cursor.current;
    const page = current && pageAt(current.index);
    if (page && current && ready.current) {
      if (current.position.percent === 100) {
        const bottom = page.querySelector('.literary-prose')?.getBoundingClientRect().bottom;
        if (bottom && bottom > innerHeight) window.scrollBy({ top: bottom - innerHeight, behavior: 'instant' });
      } else if (current.position.percent > 0 || current.position.paragraph >= 0) {
        restore(page, current.position);
      } else if (!prefs.continuous) {
        // Removing the preceding chapters must not leave us at the old document offset.
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
      lastY.current = scrollY;
    }
  }, [prefs, enabled]);

  useLayoutEffect(() => {
    if (!enabled) return;
    const root = container.current!;
    const num = book.chapters[first].chapter;
    let frame = 0;
    let timer = 0;
    let cancelled = false;
    let dirty = false;
    report(book.id, num);
    const flush = () => {
      window.clearTimeout(timer);
      if (!dirty || !cursor.current) return;
      const { index, position } = cursor.current;
      report(book.id, book.chapters[index].chapter, position);
      dirty = false;
    };

    function measure() {
      frame = 0;
      if (!ready.current || cancelled) return;
      const pages = root.querySelectorAll<HTMLElement>('[data-index]');
      let low = 0, high = pages.length - 1;
      while (low < high) {
        const mid = (low + high + 1) >> 1;
        if (pages[mid].getBoundingClientRect().top > innerHeight * 0.35) high = mid - 1;
        else low = mid;
      }
      const page = pages[low];
      const prose = page?.querySelector<HTMLElement>('.literary-prose');
      if (!prose) return;
      const index = Number(page.dataset.index);
      const prev = cursor.current;
      const position = locate(prose, page.getBoundingClientRect().top - inset);
      if (prev && index !== prev.index) {
        if (index > prev.index && prev.position.percent !== 100) {
          report(book.id, book.chapters[prev.index].chapter, { ...prev.position, percent: 100 });
        }
        if (index < prev.index) flush();
        const current = book.chapters[index];
        history.replaceState(history.state, '', '#/book/' + book.id + '/chapter/' + current.chapter);
        document.title = current.title + '｜' + book.novel.title + '｜墨緣書屋';
        setActive(index);
      }
      cursor.current = { index, position };
      setPercent(position.percent);
      if (Math.abs(scrollY - lastY.current) >= 12 || scrollY < 64) {
        setHidden(scrollY >= 64 && scrollY > lastY.current);
        lastY.current = scrollY;
      }
      if (prev?.index === index && prev.position.percent === 100 && position.percent === 100) return;
      dirty = true;
      if (prev?.index !== index || position.percent === 100) flush();
      else {
        window.clearTimeout(timer);
        timer = window.setTimeout(flush, 120);
      }
    }

    const schedule = () => {
      if (!frame && ready.current) frame = requestAnimationFrame(measure);
    };
    const start = () => {
      const page = root.querySelector<HTMLElement>('[data-index]');
      if (!page?.querySelector('.literary-prose')) return;
      observer.disconnect();
      void document.fonts.ready.then(() => {
        if (cancelled) return;
        const stored = initial.current;
        const saved = stored.positions?.[num] ?? {
          paragraph: -1, fraction: 0, percent: stored.scrollProgress[num] ?? 0,
        };
        window.scrollTo({ top: 0, behavior: 'instant' });
        const prose = page.querySelector('.literary-prose');
        if (passage && prose) {
          const block = findMarkedBlock(prose, passage);
          window.scrollBy({ top: block.getBoundingClientRect().top - inset, behavior: 'instant' });
        } else if (saved.percent < 100 && (saved.percent > 0 || saved.paragraph >= 0)) {
          restore(page, saved);
        }
        lastY.current = scrollY;
        ready.current = true;
        measure();
      });
    };
    // A hidden tab can be frozen before a debounced React update is committed.
    const persistNow = () => {
      if (cancelled || !ready.current) return;
      flushSync(() => {
        if (frame) {
          cancelAnimationFrame(frame);
          measure();
        }
        flush();
      });
    };
    const observer = new MutationObserver(start);
    observer.observe(root, { childList: true, subtree: true });
    start();
    window.addEventListener('scroll', schedule, { passive: true });
    let width = innerWidth;
    const onResize = () => {
      const current = cursor.current;
      if (ready.current && width !== innerWidth && current) {
        const page = pageAt(current.index);
        if (page && (current.position.percent > 0 || current.position.paragraph >= 0)) {
          restore(page, current.position);
        }
        width = innerWidth;
      }
      schedule();
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('pagehide', persistNow);
    document.addEventListener('visibilitychange', persistNow);
    return () => {
      cancelled = true;
      ready.current = false;
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pagehide', persistNow);
      document.removeEventListener('visibilitychange', persistNow);
      cancelAnimationFrame(frame);
      flush();
    };
  }, [book, first, report, passage, enabled]);

  return { container, active, chapter, percent, hidden, setHidden };
}
