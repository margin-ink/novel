import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Headphones,
  List,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  BookDataset,
  ChapterItem,
  LibraryDataset,
  LibraryReadingState,
  ReaderPreferences,
  ReadingPosition,
  ReadingMark,
} from '../types/novel';
import { toChineseNumeral } from '../utils/format';
import { getBookProgress } from '../utils/storage';
import { getReadThrough } from '../utils/storyGuide';
import { StoryGuideDialog } from './StoryGuide';
import { DailyCountdown } from './DailyCountdown';
import { ChapterPage } from './ChapterPage';
import { ReaderSettings, useScreenAwake } from './ReaderSettings';
import { useReadingPosition } from './useReadingPosition';
import { useFolioPagination } from './useFolioPagination';
import { AudioReadBar } from './AudioReadBar';

interface ReaderViewProps {
  library: LibraryDataset;
  book: BookDataset;
  chapter: ChapterItem;
  preferences: ReaderPreferences;
  readingState: LibraryReadingState;
  onUpdatePreferences: (patch: Partial<ReaderPreferences>) => void;
  onOpenChapter: (bookId: string, chapterNum: number) => void;
  onToggleBookmark: (bookId: string, chapterNum: number) => void;
  passage?: ReadingMark;
  atEnd?: boolean;
  onSaveMark: (bookId: string, mark: ReadingMark) => void;
  onPosition: (bookId: string, chapterNum: number, position?: ReadingPosition) => void;
  onNavigate: (hash: string) => void;
}

const EMPTY_MARKS: ReadingMark[] = [];

export const ReaderView: React.FC<ReaderViewProps> = ({
  library, book, chapter: entry, preferences, readingState, onUpdatePreferences,
  onOpenChapter, onToggleBookmark, onPosition, onNavigate, passage, onSaveMark, atEnd = false,
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const [showToc, setShowToc] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showAudio, setShowAudio] = useState(false);
  const [verticalPercent, setVerticalPercent] = useState(0);
  const bookProgress = getBookProgress(readingState, book.id);
  const first = book.chapters.indexOf(entry);
  const vertical = preferences.vertical;
  const paged = preferences.layout === 'pages' && !vertical;
  const folio = useRef<HTMLDivElement>(null);
  const scrolling = useReadingPosition(book, first, bookProgress, preferences, onPosition, passage, !paged && !vertical);
  const pagination = useFolioPagination({
    enabled: paged, viewport: folio, bookId: book.id, chapter: entry.chapter,
    progress: bookProgress, preferences, passage, atEnd, report: onPosition,
  });
  const { container, hidden, setHidden } = scrolling;
  const active = paged || vertical ? first : scrolling.active;
  const chapter = paged || vertical ? entry : scrolling.chapter;
  const percent = vertical ? verticalPercent : paged ? pagination.percent : scrolling.percent;
  const forwardOnRight = preferences.turn !== 'left';
  const [range, setRange] = useState({ start: first, end: first });
  const awakeStatus = useScreenAwake(preferences.keepAwake);
  const guideButton = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const ignoreClick = useRef(0);
  const readThrough = getReadThrough(book, bookProgress);
  const guideThrough = Math.min(readThrough, percent === 100 ? chapter.chapter : chapter.chapter - 1);
  const isBookmarked = bookProgress.bookmarks.includes(chapter.chapter);
  const prevChapter = book.chapters[active - 1];
  const nextChapter = book.chapters[active + 1];
  const beforeEnd = book.chapters[range.end - 1];
  const afterEnd = book.chapters[range.end + 1];
  const siblingBooks = library.books.filter(b => b.id !== book.id);
  const append = React.useCallback(() => {
    setRange(current => current.end === range.end
      ? { ...current, end: Math.min(book.chapters.length - 1, current.end + 1) }
      : current);
  }, [range.end, book]);

  function closeStoryGuide() {
    setShowGuide(false);
    requestAnimationFrame(() => guideButton.current?.focus({ preventScroll: true }));
  }

  function chapterStart() {
    if (vertical) {
      container.current?.scrollTo({ left: 0, behavior: 'instant' as ScrollBehavior });
      setHidden(false);
      return;
    }
    if (paged) {
      pagination.go(0);
      return;
    }
    const page = container.current?.querySelector('[data-index="' + active + '"]');
    if (page) window.scrollBy({ top: page.getBoundingClientRect().top - 72, behavior: 'instant' });
    setHidden(false);
  }

  function turn(forward: boolean) {
    if (paged) {
      if (pagination.turn(forward)) return;
      const adjacent = forward ? nextChapter : prevChapter;
      if (adjacent) onNavigate(`#/book/${book.id}/chapter/${adjacent.chapter}${forward ? '' : '?edge=end'}`);
      return;
    }
    const available = document.documentElement.scrollHeight - innerHeight;
    if (forward && scrollY >= available - 2 && nextChapter) {
      onOpenChapter(book.id, nextChapter.chapter);
    } else if (!forward && scrollY <= 1 && prevChapter) {
      onOpenChapter(book.id, prevChapter.chapter);
    } else {
      // Keep at least one line visible as a landmark between screens.
      const height = preferences.lineHeight * preferences.fontSize;
      const lines = Math.max(1, Math.floor((innerHeight - 72) / height) - 1);
      window.scrollBy({ top: (forward ? 1 : -1) * lines * height, behavior: 'instant' });
    }
  }

  useEffect(() => {
    if (!vertical) return;
    const el = container.current;
    if (!el) return;
    setHidden(false);
    el.scrollTo({ left: 0, behavior: 'instant' as ScrollBehavior });
    onPosition(book.id, entry.chapter);

    let lastReported = -1;
    const updateProgress = () => {
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      const pct = maxScroll <= 4
        ? 100
        : Math.min(100, Math.max(0, Math.round((Math.abs(el.scrollLeft) / maxScroll) * 100)));
      setVerticalPercent(pct);
      if (pct !== lastReported && (pct === 100 || Math.abs(pct - lastReported) >= 5)) {
        lastReported = pct;
        onPosition(book.id, entry.chapter, { paragraph: -1, fraction: 0, percent: pct });
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft -= e.deltaY;
      }
    };

    updateProgress();
    el.addEventListener('scroll', updateProgress, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('scroll', updateProgress);
      el.removeEventListener('wheel', onWheel);
    };
  }, [vertical, book.id, entry.chapter, container, onPosition, setHidden]);

  useEffect(() => {
    if (showToc) {
      document.querySelector('.toc-item.is-current')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  }, [showToc]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (showGuide) return;
      if (e.key === 'Escape') {
        setShowSettings(false);
        setShowToc(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditable || e.metaKey || e.ctrlKey || e.altKey || showToc || showSettings) {
        return;
      }
      if (window.getSelection()?.type === 'Range') return;
      if (paged && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        turn((e.key === 'ArrowRight') === forwardOnRight);
      } else if (e.key === 'ArrowLeft' && prevChapter) {
        onOpenChapter(book.id, prevChapter.chapter);
      } else if (e.key === 'ArrowRight' && nextChapter) {
        onOpenChapter(book.id, nextChapter.chapter);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  return (
    <div
      className={`reader-shell${paged ? ' is-paged' : ''}${vertical ? ' is-vertical' : ''}`}
      onTouchStart={e => {
        if (vertical) return;
        const t = e.touches[0];
        touchStart.current = e.touches.length === 1 && (paged || preferences.turn !== 'scroll') &&
          !(e.target as Element).closest('button, a, summary, .chapter-colophon') &&
          (e.target as Element).closest('.reader-article') ? { x: t.clientX, y: t.clientY } : null;
      }}
      onTouchCancel={() => { touchStart.current = null; }}
      onTouchEnd={e => {
        if (vertical) return;
        const start = touchStart.current;
        touchStart.current = null;
        if (!start || window.getSelection()?.type === 'Range') return;
        const dx = e.changedTouches[0].clientX - start.x;
        const dy = e.changedTouches[0].clientY - start.y;
        if (Math.abs(dx) > Math.max(55, Math.abs(dy) * 2)) {
          ignoreClick.current = Date.now() + 350;
          turn(forwardOnRight ? dx < 0 : dx > 0);
        }
      }}
      onClick={event => {
        const target = event.target as Element;
        if (target.closest('button, a, summary, dialog, .reader-toolbar, .drawer-backdrop, .audio-read-bar, .glossary-popover')) return;
        if (window.getSelection()?.type === 'Range' || Date.now() < ignoreClick.current) return;
        if (!vertical && (paged || preferences.turn !== 'scroll') && !target.closest('.chapter-colophon, .chapter-pager, .folio-navigation')) {
          const x = event.clientX / innerWidth;
          if (x < 0.25 || x > 0.75) turn(forwardOnRight ? x > 0.75 : x < 0.25);
          else if (!paged) setHidden(value => !value);
        } else setHidden(false);
      }}
    >
      <div className="reading-progress-track" role="progressbar" aria-label="本章進度" aria-valuenow={percent}>
        <div className="reading-progress-fill" style={{ width: `${percent}%` }} />
      </div>

      <div
        className={`reader-toolbar${hidden && !showGuide && !showSettings && !showToc && !showAudio ? ' is-hidden' : ''}`}
        onFocus={() => setHidden(false)}
      >
        <div className="reader-toolbar-inner">
          <button
            type="button"
            className="toolbar-btn"
            onClick={() => onNavigate('#/')}
            aria-label="返回書架"
          >
            <ChevronLeft size={16} strokeWidth={1.7} />
            <span className="reader-back-text">書架</span>
          </button>

          <div className="toolbar-center">
            <button
              type="button"
              className="toolbar-book-link"
              aria-label={`《${book.novel.title}》目錄`}
              onClick={() => onNavigate(`#/book/${book.id}/archive`)}
            >
              {book.novel.title.split('：')[0]}
            </button>
            <button type="button" className="chapter-jump" title="回到本章開頭"
              aria-label={`第${chapter.chapter}章，已讀${percent}%，回到本章開頭`} onClick={chapterStart}>
              第{chapter.chapter}章 · {percent}%
            </button>
          </div>

          <div className="toolbar-actions">
            <button
              type="button"
              className={`toolbar-btn ${showAudio ? 'is-active' : ''}`}
              title="語音聽書"
              aria-label="語音聽書"
              aria-pressed={showAudio}
              onClick={() => {
                setShowAudio((v) => !v);
                setShowSettings(false);
                setShowToc(false);
              }}
            >
              <Headphones size={16} strokeWidth={1.7} />
              <span className="hide-mobile">聽書</span>
            </button>
            <button ref={guideButton} type="button" className="toolbar-btn" title="閱讀導讀" aria-label="閱讀導讀"
              aria-haspopup="dialog" onClick={() => setShowGuide(true)}>
              <BookOpen size={16} strokeWidth={1.7} />
              <span className="hide-mobile">導讀</span>
            </button>
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => {
                setShowToc((v) => !v);
                setShowSettings(false);
              }}
              aria-expanded={showToc}
              title="章節目錄"
            >
              <List size={16} strokeWidth={1.7} />
              <span className="hide-mobile">目錄</span>
            </button>

            <button
              type="button"
              className={`toolbar-btn ${isBookmarked ? 'is-active' : ''}`}
              onClick={() => onToggleBookmark(book.id, chapter.chapter)}
              aria-pressed={isBookmarked}
              title={isBookmarked ? '移除書籤' : '夾入書籤'}
            >
              {isBookmarked ? (
                <BookmarkCheck size={16} strokeWidth={1.7} />
              ) : (
                <Bookmark size={16} strokeWidth={1.7} />
              )}
              <span className="hide-mobile">{isBookmarked ? '已藏' : '書籤'}</span>
            </button>

            <button
              type="button"
              className={`toolbar-btn ${showSettings ? 'is-active' : ''}`}
              onClick={() => {
                setShowSettings((v) => !v);
                setShowToc(false);
              }}
              aria-expanded={showSettings}
              title="閱讀排版設定"
            >
              <SlidersHorizontal size={16} strokeWidth={1.7} />
              <span className="hide-mobile">排版</span>
            </button>
          </div>
        </div>
      </div>

      {showGuide && (
        <StoryGuideDialog book={book} through={guideThrough} close={closeStoryGuide} />
      )}

      {showSettings && (
        <ReaderSettings preferences={preferences} awakeStatus={awakeStatus}
          close={() => setShowSettings(false)} update={patch => {
            if (patch.continuous === false || patch.vertical === true) setRange({ start: active, end: active });
            onUpdatePreferences(patch);
            if ((patch.layout && patch.layout !== preferences.layout) || (patch.vertical !== undefined && patch.vertical !== preferences.vertical)) {
              onOpenChapter(book.id, chapter.chapter);
            }
          }} />
      )}

      <article className="reader-article" ref={container}
        style={vertical ? undefined : { maxWidth: preferences.column, paddingInline: preferences.margin }}>
        {paged ? (
          <>
            <div className="folio-window" ref={folio} aria-label="本章分頁">
              <div className="folio-columns">
                <ChapterPage book={book} index={first} preferences={preferences}
                  marks={bookProgress.marks ?? EMPTY_MARKS} onSaveMark={onSaveMark}
                  isRead={bookProgress.readChapters.includes(chapter.chapter)}
                  canShowSummary={chapter.chapter <= readThrough} joined={false} />
              </div>
            </div>
            <nav className="folio-navigation" aria-label="左右翻頁">
              <button type="button" className="toolbar-btn"
                disabled={!pagination.ready || (pagination.page === 0 && !prevChapter)} onClick={() => turn(false)}>
                <ChevronLeft size={17} /> {pagination.page === 0 && prevChapter ? '上一章' : '上一頁'}
              </button>
              <span aria-live="polite">{pagination.ready ? `${pagination.page + 1} / ${pagination.total}` : '準備頁面中'}</span>
              <button type="button" className="toolbar-btn"
                disabled={!pagination.ready || (pagination.page === pagination.total - 1 && !nextChapter)}
                onClick={() => turn(true)}>
                {pagination.page === pagination.total - 1 && nextChapter ? '下一章' : '下一頁'} <ChevronRight size={17} />
              </button>
            </nav>
          </>
        ) : <>
        {book.chapters.slice(range.start, vertical ? range.start + 1 : range.end + 1).map((item, offset) => {
          const index = range.start + offset;
          const joined = !vertical && preferences.continuous && index < book.chapters.length - 1;
          return (
            <ChapterPage key={item.chapter} book={book} index={index} preferences={preferences}
              marks={bookProgress.marks ?? EMPTY_MARKS} onSaveMark={onSaveMark}
              isRead={bookProgress.readChapters.includes(item.chapter)}
              canShowSummary={item.chapter <= readThrough} joined={joined}
              append={joined && index === range.end ? append : undefined} />
          );
        })}

        {(vertical || !preferences.continuous || range.end === book.chapters.length - 1) && (
          <nav className="chapter-pager" aria-label="章節前後切換">
            {beforeEnd ? (
              <button
                type="button"
                className="pager-card"
                onClick={() => onOpenChapter(book.id, beforeEnd.chapter)}
              >
                <span className="pager-dir">
                  <ChevronLeft size={15} strokeWidth={1.7} />
                  上一章
                </span>
                <span className="pager-title">
                  第 {toChineseNumeral(beforeEnd.chapter)} 章・{beforeEnd.title}
                </span>
              </button>
            ) : (
              <div className="pager-card is-placeholder">
                <span className="pager-dir">卷首第一篇</span>
                <span className="pager-title">此為本書起點</span>
              </div>
            )}

            {afterEnd ? (
              <button
                type="button"
                className="pager-card is-next"
                onClick={() => onOpenChapter(book.id, afterEnd.chapter)}
              >
                <span className="pager-dir">
                  下一章
                  <ChevronRight size={15} strokeWidth={1.7} />
                </span>
                <span className="pager-title">
                  第 {toChineseNumeral(afterEnd.chapter)} 章・{afterEnd.title}
                </span>
              </button>
            ) : (
              <div className="pager-card is-next is-latest">
                <span className="pager-dir">已讀至本書最新連載</span>
                <span className="pager-title">靜候下次 08:00 更新</span>
              </div>
            )}
          </nav>
        )}

        {range.end === book.chapters.length - 1 && (
          <div className="reader-tomorrow-wrap">
            {book.schedule.enabled && (
              <DailyCountdown
                schedule={book.schedule}
                daysOfWeek={book.schedule.daysOfWeek}
                headline={
                  <>
                    <strong>
                      《{book.novel.title}》第 {book.chapters[range.end].chapter + 1} 章
                    </strong>{' '}
                    即將推出
                  </>
                }
                compact
              />
            )}

            {siblingBooks.length > 0 && (
              <div className="cross-book-banner">
                <span className="cross-book-kicker">同日連載推薦</span>
                <div className="cross-book-list">
                  {siblingBooks.map((other) => {
                    const latest = other.chapters[other.chapters.length - 1];
                    if (!latest) return null;
                    return (
                      <button
                        type="button"
                        key={other.id}
                        className="cross-book-btn"
                        onClick={() => onOpenChapter(other.id, latest.chapter)}
                      >
                        <div>
                          <div className="cross-book-title">《{other.novel.title}》</div>
                          <div className="cross-book-sub">
                            最新第 {toChineseNumeral(latest.chapter)} 章：{latest.title}
                          </div>
                        </div>
                        <ArrowRight size={16} strokeWidth={1.7} />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
        </>}
      </article>

      {showAudio && (
        <AudioReadBar
          container={container}
          activeIndex={active}
          chapterTitle={`第${toChineseNumeral(chapter.chapter)}章・${chapter.title}`}
          hasNextChapter={Boolean(nextChapter)}
          onNextChapter={() => {
            if (nextChapter) onOpenChapter(book.id, nextChapter.chapter);
          }}
          onClose={() => setShowAudio(false)}
        />
      )}

      {showToc && (
        <div
          className="drawer-backdrop"
          onClick={() => setShowToc(false)}
          role="presentation"
        >
          <aside
            className="toc-drawer"
            onClick={(e) => e.stopPropagation()}
            aria-label="章節目錄抽屜"
          >
            <div className="toc-drawer-header">
              <div>
                <div className="toc-drawer-kicker">本書目錄</div>
                <h3>{book.novel.title}</h3>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowToc(false)}
                aria-label="關閉目錄"
              >
                <X size={18} strokeWidth={1.7} />
              </button>
            </div>

            <div className="toc-drawer-list">
              {book.chapters.map((item) => {
                const isCurrent = item.chapter === chapter.chapter;
                const read = bookProgress.readChapters.includes(item.chapter);
                return (
                  <button
                    type="button"
                    key={item.chapter}
                    className={`toc-item ${isCurrent ? 'is-current' : ''}`}
                    onClick={() => {
                      setShowToc(false);
                      if (isCurrent) chapterStart();
                      else onOpenChapter(book.id, item.chapter);
                    }}
                  >
                    <span className="toc-item-num">
                      {String(item.chapter).padStart(2, '0')}
                    </span>
                    <span className="toc-item-body">
                      <span className="toc-item-title">{item.title}</span>
                      <span className="toc-item-meta">
                        {item.publishDate}・{item.readingMinutes} 分鐘
                      </span>
                    </span>
                    {read && <Check size={14} strokeWidth={2} className="toc-check" />}
                  </button>
                );
              })}
            </div>

            {siblingBooks.length > 0 && (
              <div className="toc-drawer-footer">
                <div className="toc-drawer-kicker">切換閱讀館內其他作品</div>
                {siblingBooks.map((other) => (
                  <button
                    key={other.id}
                    type="button"
                    className="toc-switch-book"
                    onClick={() =>
                      onOpenChapter(other.id, other.todayChapterNumber ?? 1)
                    }
                  >
                    <span>《{other.novel.title}》</span>
                    <ArrowRight size={14} strokeWidth={1.7} />
                  </button>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};
