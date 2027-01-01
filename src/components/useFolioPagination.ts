import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { BookReadingProgress, ReaderPreferences, ReadingMark, ReadingPosition } from '../types/novel';
import { findMarkedBlock } from '../utils/readingMarks';

const start: ReadingPosition = { paragraph: -1, fraction: 0, percent: 0 };

function pageAt(viewport: HTMLElement, rect: DOMRect) {
  const offset = viewport.scrollLeft + rect.left - viewport.getBoundingClientRect().left;
  return Math.max(0, Math.floor((offset + 2) / Math.max(1, viewport.clientWidth)));
}

function fragments(element: Element) {
  return Array.from(element.getClientRects()).filter(rect => rect.width > 0 && rect.height > 0);
}

function pageForAnchor(viewport: HTMLElement, prose: Element, position: ReadingPosition, last: number) {
  if (position.paragraph < 0) return Math.round(position.percent / 100 * last);
  const block = prose.children[position.paragraph];
  if (!block) return Math.round(position.percent / 100 * last);
  const parts = fragments(block);
  const height = parts.reduce((sum, rect) => sum + rect.height, 0);
  let offset = Math.min(0.999, Math.max(0, position.fraction)) * height;
  for (const rect of parts) {
    if (offset < rect.height) return pageAt(viewport, rect);
    offset -= rect.height;
  }
  return parts.length ? pageAt(viewport, parts[0]) : 0;
}

function anchorForPage(viewport: HTMLElement, prose: Element, page: number, last: number): ReadingPosition {
  const percent = page >= last ? 100 : Math.round(page / Math.max(1, last) * 100);
  for (let paragraph = 0; paragraph < prose.children.length; paragraph++) {
    const parts = fragments(prose.children[paragraph]);
    let offset = 0;
    for (const rect of parts) {
      if (pageAt(viewport, rect) === page) {
        const height = parts.reduce((sum, part) => sum + part.height, 0);
        return { paragraph, fraction: height ? offset / height : 0, percent };
      }
      offset += rect.height;
    }
  }

  return { ...start, percent };
}

interface Options {
  enabled: boolean;
  viewport: RefObject<HTMLDivElement | null>;
  bookId: string;
  chapter: number;
  progress: BookReadingProgress;
  preferences: ReaderPreferences;
  passage?: ReadingMark;
  atEnd: boolean;
  report: (bookId: string, chapter: number, position?: ReadingPosition) => void;
}

export function useFolioPagination({ enabled, viewport, bookId, chapter, progress, preferences, passage, atEnd, report }: Options) {
  const [display, setDisplay] = useState({ page: 0, total: 1, percent: 0, ready: false });
  const current = useRef({ page: 0, total: 1, lastProse: 0, anchor: start, ready: false });
  const initial = useRef(progress);
  const layout = useRef<() => void>(() => {});

  const go = useCallback((requested: number) => {
    const element = viewport.current;
    const prose = element?.querySelector('.literary-prose');
    const state = current.current;
    if (!element || !prose || !state.ready) return;
    const page = Math.max(0, Math.min(state.total - 1, requested));
    element.scrollTo({ left: page * element.clientWidth, behavior: 'instant' });
    const anchor = anchorForPage(element, prose, page, state.lastProse);
    current.current = { ...state, page, anchor };
    setDisplay({ page, total: state.total, percent: anchor.percent, ready: true });
    report(bookId, chapter, anchor);
  }, [bookId, chapter, report, viewport]);

  useLayoutEffect(() => {
    if (!enabled || !viewport.current) return;
    const element = viewport.current;
    current.current = { page: 0, total: 1, lastProse: 0, anchor: start, ready: false };
    report(bookId, chapter);
    let frame = 0;
    let disposed = false;
    let fontsReady = false;
    const measure = () => {
      frame = 0;
      const prose = element.querySelector('.literary-prose');
      if (!prose || !fontsReady) return;
      const width = element.clientWidth;
      if (!width) return;
      element.style.setProperty('--folio-width', width + 'px');
      const total = Math.max(1, Math.ceil((element.scrollWidth - 2) / width));
      const last = prose.lastElementChild;
      const lastPart = last && fragments(last).at(-1);
      const lastProse = lastPart ? pageAt(element, lastPart) : total - 1;

      const state = current.current;
      let target = 0;
      if (state.ready) {
        target = state.page > state.lastProse ? lastProse + state.page - state.lastProse
          : pageForAnchor(element, prose, state.anchor, lastProse);
      } else if (passage) {
        const part = fragments(findMarkedBlock(prose, passage))[0];
        if (part) target = pageAt(element, part);
      } else if (atEnd) {
        target = total - 1;
      } else {
        const saved = initial.current.positions?.[chapter] ?? {
          ...start, percent: initial.current.scrollProgress[chapter] ?? 0,
        };
        if (saved.percent < 100) target = pageForAnchor(element, prose, saved, lastProse);
      }

      current.current = { ...state, total, lastProse, ready: true };
      go(target);
    };
    const schedule = () => {
      if (!disposed && !frame) frame = requestAnimationFrame(measure);
    };
    layout.current = schedule;
    const resize = new ResizeObserver(schedule);
    resize.observe(element);
    const content = new MutationObserver(schedule);
    content.observe(element, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
    void document.fonts.ready.then(() => {
      fontsReady = true;
      schedule();
    });
    document.fonts.addEventListener('loadingdone', schedule);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      content.disconnect();
      document.fonts.removeEventListener('loadingdone', schedule);
      layout.current = () => {};
    };
  }, [atEnd, bookId, chapter, enabled, go, passage, report, viewport]);

  useLayoutEffect(() => { layout.current(); }, [preferences]);

  function turn(forward: boolean) {
    const { page, total, ready } = current.current;
    if (!ready) return true;
    const next = page + (forward ? 1 : -1);
    if (next < 0 || next >= total) return false;
    go(next);
    return true;
  }

  return { ...display, go, turn };
}
