import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Feather,
  List,
  Moon,
  RotateCcw,
  ScrollText,
  Share2,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import type {
  BookDataset,
  ChapterItem,
  LibraryDataset,
  LibraryReadingState,
  ReaderPreferences,
  ThemeMode,
} from '../types/novel';
import {
  formatGeneratorBadge,
  formatTaiwanDate,
  formatWordCount,
  toChineseNumeral,
} from '../utils/format';
import { DEFAULT_PREFERENCES, getBookProgress } from '../utils/storage';
import { DailyCountdown } from './DailyCountdown';
import { LiteraryProse } from './LiteraryProse';

interface ReaderViewProps {
  library: LibraryDataset;
  book: BookDataset;
  chapter: ChapterItem;
  preferences: ReaderPreferences;
  readingState: LibraryReadingState;
  onUpdatePreferences: (patch: Partial<ReaderPreferences>) => void;
  onOpenChapter: (bookId: string, chapterNum: number) => void;
  onToggleBookmark: (bookId: string, chapterNum: number) => void;
  onMarkRead: (bookId: string, chapterNum: number) => void;
  onUpdateScroll: (bookId: string, chapterNum: number, percent: number) => void;
  onNavigate: (hash: string) => void;
}

const FONT_SIZES = [
  { label: '精巧', value: 17 },
  { label: '適中', value: 19 },
  { label: '偏大', value: 21 },
  { label: '特大', value: 23 },
];
const LINE_HEIGHTS = [
  { label: '緊緻', value: 1.85 },
  { label: '舒展', value: 2.05 },
  { label: '寬裕', value: 2.25 },
];

const chapterContentCache = new Map<string, string>();

async function loadChapterContent(bookId: string, chapterNum: number): Promise<string> {
  const key = `${bookId}:${chapterNum}`;
  const cached = chapterContentCache.get(key);
  if (cached !== undefined) return cached;

  const res = await fetch(`./chapters/${encodeURIComponent(bookId)}/${chapterNum}.json`);
  if (!res.ok) {
    throw new Error(`無法載入章節內容（HTTP ${res.status}）`);
  }
  const data = (await res.json()) as { content?: string };
  const text = String(data.content || '');
  chapterContentCache.set(key, text);
  return text;
}

export const ReaderView: React.FC<ReaderViewProps> = ({
  library,
  book,
  chapter,
  preferences,
  readingState,
  onUpdatePreferences,
  onOpenChapter,
  onToggleBookmark,
  onMarkRead,
  onUpdateScroll,
  onNavigate,
}) => {
  const [scrollPercent, setScrollPercent] = useState(0);
  const [toolbarHidden, setToolbarHidden] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showToc, setShowToc] = useState(false);
  const [showChronicleNote, setShowChronicleNote] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [chapterBody, setChapterBody] = useState<string>(
    () => chapter.content || chapterContentCache.get(`${book.id}:${chapter.chapter}`) || ''
  );
  const [isLoadingBody, setIsLoadingBody] = useState<boolean>(
    () => !(chapter.content || chapterContentCache.has(`${book.id}:${chapter.chapter}`))
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [resumePromptPct, setResumePromptPct] = useState<number | null>(null);
  const markedRef = useRef(false);

  const bookProgress = getBookProgress(readingState, book.id);
  const currentIndex = book.chapters.findIndex((c) => c.chapter === chapter.chapter);
  const prevChapter = currentIndex > 0 ? book.chapters[currentIndex - 1] : null;
  const nextChapter =
    currentIndex >= 0 && currentIndex < book.chapters.length - 1
      ? book.chapters[currentIndex + 1]
      : null;

  const siblingBooks = library.books.filter((b) => b.id !== book.id);
  const isBookmarked = bookProgress.bookmarks.includes(chapter.chapter);
  const isRead = bookProgress.readChapters.includes(chapter.chapter);

  useEffect(() => {
    markedRef.current = isRead;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setScrollPercent(0);
    setToolbarHidden(false);
    setShowSettings(false);
    setShowToc(false);
    setShowChronicleNote(false);
    setCopiedShare(false);

    const savedPct = bookProgress.scrollProgress[chapter.chapter] ?? 0;
    setResumePromptPct(savedPct >= 10 && savedPct <= 92 ? savedPct : null);
  }, [book.id, chapter.chapter]);

  // Lazy load full chapter prose from public/chapters/<bookId>/<chapter>.json + prefetch next chapter
  useEffect(() => {
    let cancelled = false;
    const inlineOrCached =
      chapter.content || chapterContentCache.get(`${book.id}:${chapter.chapter}`);

    if (inlineOrCached) {
      setChapterBody(inlineOrCached);
      setIsLoadingBody(false);
      setLoadError(null);
      if (nextChapter) {
        loadChapterContent(book.id, nextChapter.chapter).catch(() => {});
      }
      return () => {
        cancelled = true;
      };
    }

    setIsLoadingBody(true);
    setLoadError(null);
    loadChapterContent(book.id, chapter.chapter)
      .then((text) => {
        if (cancelled) return;
        setChapterBody(text);
        setIsLoadingBody(false);
        if (nextChapter) {
          loadChapterContent(book.id, nextChapter.chapter).catch(() => {});
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setIsLoadingBody(false);
        setLoadError(err instanceof Error ? err.message : '章節載入失敗，請重新整理再試。');
      });

    return () => {
      cancelled = true;
    };
  }, [book.id, chapter.chapter, chapter.content, nextChapter]);

  useEffect(() => {
    let rafId = 0;
    let anchorY = window.scrollY;
    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const doc = document.documentElement;
        const scrollable = doc.scrollHeight - window.innerHeight;
        const y = Math.max(0, Math.min(window.scrollY, scrollable));
        // Ignore small finger movements so the toolbar stays still while reading.
        if (y < 64 || Math.abs(y - anchorY) >= 12) {
          setToolbarHidden(y >= 64 && y > anchorY);
          anchorY = y;
        }
        if (scrollable <= 0) return;
        const pct = Math.round((y / scrollable) * 100);
        setScrollPercent(pct);
        if (pct >= 12) {
          setResumePromptPct(null);
        }
        onUpdateScroll(book.id, chapter.chapter, pct);
        if (pct >= 82 && !markedRef.current) {
          markedRef.current = true;
          onMarkRead(book.id, chapter.chapter);
        }
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [book.id, chapter.chapter, onMarkRead, onUpdateScroll]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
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
      if (e.key === 'ArrowLeft' && prevChapter) {
        onOpenChapter(book.id, prevChapter.chapter);
      } else if (e.key === 'ArrowRight' && nextChapter) {
        onOpenChapter(book.id, nextChapter.chapter);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [book.id, nextChapter, onOpenChapter, prevChapter, showSettings, showToc]);

  const handleCopyShareLink = async () => {
    const url = window.location.href;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const temp = document.createElement('input');
        temp.value = url;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2200);
    } catch {
      setCopiedShare(false);
    }
  };

  const handleJumpToSavedScroll = () => {
    if (!resumePromptPct) return;
    const doc = document.documentElement;
    const scrollable = Math.max(0, doc.scrollHeight - window.innerHeight);
    const targetY = Math.round((scrollable * resumePromptPct) / 100);
    window.scrollTo({ top: targetY, behavior: 'smooth' });
    setResumePromptPct(null);
  };

  const readerInlineStyle: React.CSSProperties = {
    fontSize: `${preferences.fontSize}px`,
    lineHeight: preferences.lineHeight,
    fontFamily:
      preferences.fontFamily === 'serif' ? 'var(--font-serif)' : 'var(--font-sans)',
  };

  return (
    <div
      className="reader-shell"
      onClick={(event) => {
        if ((event.target as HTMLElement).closest('button, a, .reader-toolbar, .drawer-backdrop')) return;
        if (window.getSelection()?.type === 'Range') return;
        setShowSettings(false);
        setToolbarHidden(false);
      }}
    >
      <div className="reading-progress-track" aria-hidden="true">
        <div className="reading-progress-fill" style={{ width: `${scrollPercent}%` }} />
      </div>

      <div
        className={`reader-toolbar${toolbarHidden && !showSettings && !showToc ? ' is-hidden' : ''}`}
        onFocus={() => setToolbarHidden(false)}
      >
        <div className="reader-toolbar-inner">
          <button
            type="button"
            className="toolbar-btn"
            onClick={() => onNavigate('#/')}
          >
            <ChevronLeft size={16} strokeWidth={1.7} />
            <span>書架</span>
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
          </div>

          <div className="toolbar-actions">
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

        {showSettings && (
          <div className="reader-settings-panel" role="dialog" aria-label="閱讀排版設定">
            <div className="settings-row">
              <span className="settings-label">紙色主題</span>
              <div className="settings-segmented">
                {(
                  [
                    { id: 'paper', label: '日間宣紙', Icon: Sun },
                    { id: 'sepia', label: '護眼古卷', Icon: ScrollText },
                    { id: 'night', label: '深夜書房', Icon: Moon },
                  ] as { id: ThemeMode; label: string; Icon: typeof Sun }[]
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    className={`seg-btn ${preferences.theme === id ? 'is-active' : ''}`}
                    onClick={() => onUpdatePreferences({ theme: id })}
                  >
                    <Icon size={13} strokeWidth={1.7} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-row">
              <span className="settings-label">字級大小</span>
              <div className="settings-segmented">
                {FONT_SIZES.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={`seg-btn ${preferences.fontSize === item.value ? 'is-active' : ''}`}
                    onClick={() => onUpdatePreferences({ fontSize: item.value })}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-row">
              <span className="settings-label">行距呼吸</span>
              <div className="settings-segmented">
                {LINE_HEIGHTS.map((lh) => (
                  <button
                    key={lh.value}
                    type="button"
                    className={`seg-btn ${preferences.lineHeight === lh.value ? 'is-active' : ''}`}
                    onClick={() => onUpdatePreferences({ lineHeight: lh.value })}
                  >
                    {lh.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-row">
              <span className="settings-label">字體與排版</span>
              <div className="settings-segmented">
                <button
                  type="button"
                  className={`seg-btn ${preferences.fontFamily === 'serif' ? 'is-active' : ''}`}
                  onClick={() => onUpdatePreferences({ fontFamily: 'serif' })}
                >
                  溫潤明體
                </button>
                <button
                  type="button"
                  className={`seg-btn ${preferences.fontFamily === 'sans' ? 'is-active' : ''}`}
                  onClick={() => onUpdatePreferences({ fontFamily: 'sans' })}
                >
                  清爽黑體
                </button>
                <button
                  type="button"
                  className={`seg-btn ${preferences.firstLineIndent ? 'is-active' : ''}`}
                  onClick={() =>
                    onUpdatePreferences({ firstLineIndent: !preferences.firstLineIndent })
                  }
                >
                  首行縮排
                </button>
              </div>
            </div>

            <div className="settings-footer">
              <button
                type="button"
                className="text-link"
                onClick={() => onUpdatePreferences(DEFAULT_PREFERENCES)}
              >
                <RotateCcw size={13} strokeWidth={1.7} />
                <span>重設預設排版</span>
              </button>
              <button
                type="button"
                className="text-link"
                onClick={() => setShowSettings(false)}
              >
                完成
              </button>
            </div>
          </div>
        )}
      </div>

      <article className="reader-article">
        <header className="chapter-header">
          <div className="chapter-ordinal-row">
            <span className="ornament-rule" aria-hidden="true" />
            <span className="chapter-ordinal">
              第 {toChineseNumeral(chapter.chapter)} 章
            </span>
            <span className="ornament-rule" aria-hidden="true" />
          </div>

          <h1 className="chapter-title">{chapter.title}</h1>

          {chapter.epigraph && (
            <div className="chapter-epigraph">
              <p>「{chapter.epigraph}」</p>
            </div>
          )}
        </header>

        {resumePromptPct !== null && !isLoadingBody && (
          <div className="resume-scroll-bar" role="status">
            <span>上次閱讀至此章約 {resumePromptPct}% 處</span>
            <div className="resume-scroll-actions">
              <button
                type="button"
                className="btn-secondary is-sm"
                onClick={handleJumpToSavedScroll}
              >
                跳至續讀處
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setResumePromptPct(null)}
                aria-label="關閉續讀提示"
              >
                <X size={14} strokeWidth={1.8} />
              </button>
            </div>
          </div>
        )}

        <div className="reader-body" style={readerInlineStyle}>
          {isLoadingBody ? (
            <div className="reader-loading-state">正在展開書頁……</div>
          ) : loadError ? (
            <div className="reader-loading-state is-error">{loadError}</div>
          ) : (
            <LiteraryProse
              content={chapterBody}
              firstLineIndent={preferences.firstLineIndent}
            />
          )}
        </div>

        <footer className="chapter-colophon">
          <div className="colophon-mark">
            <span className="colophon-line" />
            <span className="colophon-seal">{book.sealText.slice(0, 1)}</span>
            <span className="colophon-line" />
          </div>

          <div className="chapter-meta">
            <span>{formatTaiwanDate(chapter.publishDate)}</span>
            <span>
              <Feather size={13} strokeWidth={1.6} /> {formatWordCount(chapter.wordCount)}
            </span>
            <span>
              <Clock size={13} strokeWidth={1.6} /> 約 {chapter.readingMinutes} 分鐘
            </span>
          </div>

          <div className="chapter-tools">
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => setShowChronicleNote((v) => !v)}
              aria-expanded={showChronicleNote}
            >
              {showChronicleNote ? '收合章節資訊' : '本章摘要與資訊'}
            </button>
            <button
              type="button"
              className={`toolbar-btn ${copiedShare ? 'is-active' : ''}`}
              onClick={handleCopyShareLink}
              title="複製本章分享連結"
            >
              {copiedShare ? (
                <Check size={16} strokeWidth={1.9} />
              ) : (
                <Share2 size={15} strokeWidth={1.7} />
              )}
              <span aria-live="polite">{copiedShare ? '已複製' : '分享'}</span>
            </button>
          </div>
          {showChronicleNote && (
            <div className="chronicle-accordion">
              {chapter.subtitle && <p className="chapter-subtitle">{chapter.subtitle}</p>}
              <p className="chronicle-summary-box">{chapter.summary}</p>
              <div className="colophon-tags">
                <span className="badge-outline">
                  {formatGeneratorBadge(chapter.generatedBy)}
                </span>
                {chapter.tags.map((tag) => (
                  <span className="genre-chip" key={tag}>
                    #{tag}
                  </span>
                ))}
                {isRead && (
                  <span className="meta-read-pill">
                    <Check size={12} strokeWidth={2.2} />
                    本章已讀
                  </span>
                )}
              </div>
            </div>
          )}
        </footer>

        <nav className="chapter-pager" aria-label="章節前後切換">
          {prevChapter ? (
            <button
              type="button"
              className="pager-card"
              onClick={() => onOpenChapter(book.id, prevChapter.chapter)}
            >
              <span className="pager-dir">
                <ChevronLeft size={15} strokeWidth={1.7} />
                上一章
              </span>
              <span className="pager-title">
                第 {toChineseNumeral(prevChapter.chapter)} 章・{prevChapter.title}
              </span>
            </button>
          ) : (
            <div className="pager-card is-placeholder">
              <span className="pager-dir">卷首第一篇</span>
              <span className="pager-title">此為本書起點</span>
            </div>
          )}

          {nextChapter ? (
            <button
              type="button"
              className="pager-card is-next"
              onClick={() => onOpenChapter(book.id, nextChapter.chapter)}
            >
              <span className="pager-dir">
                下一章
                <ChevronRight size={15} strokeWidth={1.7} />
              </span>
              <span className="pager-title">
                第 {toChineseNumeral(nextChapter.chapter)} 章・{nextChapter.title}
              </span>
            </button>
          ) : (
            <div className="pager-card is-next is-latest">
              <span className="pager-dir">已讀至本書最新連載</span>
              <span className="pager-title">靜候下一次 08:00 推送</span>
            </div>
          )}
        </nav>

        {!nextChapter && (
          <div className="reader-tomorrow-wrap">
            {book.schedule.enabled && (
              <DailyCountdown
                schedule={book.schedule}
                daysOfWeek={book.schedule.daysOfWeek}
                headline={
                  <>
                    <strong>
                      《{book.novel.title}》第 {chapter.chapter + 1} 章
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
      </article>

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
                      onOpenChapter(book.id, item.chapter);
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
