import React, { useEffect, useMemo, useState } from 'react';
import { BookmarkCheck, Check, ChevronDown, ChevronRight, Lock, Rss, Search } from 'lucide-react';
import type { BookDataset, ChapterItem, LibraryDataset, LibraryReadingState } from '../types/novel';
import {
  formatShortDate,
  formatTaiwanDate,
  formatWordCount,
  toChineseNumeral,
} from '../utils/format';
import { getBookProgress } from '../utils/storage';

interface ArchiveViewProps {
  library: LibraryDataset;
  initialBookId: string | 'all';
  readingState: LibraryReadingState;
  onOpenChapter: (bookId: string, chapterNum: number) => void;
  onNavigate: (hash: string) => void;
}

type FilterTab = 'all' | 'bookmarked' | 'unread';

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  library,
  initialBookId,
  readingState,
  onOpenChapter,
  onNavigate,
}) => {
  const [selectedBookId, setSelectedBookId] = useState<string>(initialBookId);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterTab>('all');
  const [order, setOrder] = useState<'desc' | 'asc'>('desc');
  const [groupByVolume, setGroupByVolume] = useState<boolean>(true);
  const [collapsedVolumes, setCollapsedVolumes] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setSelectedBookId(initialBookId);
    setCollapsedVolumes({});
  }, [initialBookId]);

  const activeBook = useMemo(
    () => library.books.find((b) => b.id === selectedBookId) || null,
    [library.books, selectedBookId]
  );

  const scopedBooks = useMemo(
    () => (activeBook ? [activeBook] : library.books),
    [activeBook, library.books]
  );

  const totalScopedChapters = useMemo(
    () => scopedBooks.reduce((sum, b) => sum + b.stats.publishedCount, 0),
    [scopedBooks]
  );

  const totalScopedWords = useMemo(
    () => scopedBooks.reduce((sum, b) => sum + b.stats.totalWords, 0),
    [scopedBooks]
  );

  const scopedReadCount = useMemo(
    () =>
      scopedBooks.reduce(
        (sum, b) => sum + getBookProgress(readingState, b.id).readChapters.length,
        0
      ),
    [scopedBooks, readingState]
  );

  const scopedBookmarkCount = useMemo(
    () =>
      scopedBooks.reduce(
        (sum, b) => sum + getBookProgress(readingState, b.id).bookmarks.length,
        0
      ),
    [scopedBooks, readingState]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = scopedBooks.flatMap((book) => {
      const progress = getBookProgress(readingState, book.id);
      return book.chapters
        .filter((ch) => {
          if (filter === 'bookmarked' && !progress.bookmarks.includes(ch.chapter)) {
            return false;
          }
          if (filter === 'unread' && progress.readChapters.includes(ch.chapter)) {
            return false;
          }
          if (!q) return true;
          return (
            ch.title.toLowerCase().includes(q) ||
            ch.summary.toLowerCase().includes(q) ||
            book.novel.title.toLowerCase().includes(q) ||
            ch.tags.some((t) => t.toLowerCase().includes(q)) ||
            String(ch.chapter).includes(q)
          );
        })
        .map((ch) => ({ book, chapter: ch }));
    });

    list.sort((a, b) => {
      if (activeBook) {
        return order === 'desc'
          ? b.chapter.chapter - a.chapter.chapter
          : a.chapter.chapter - b.chapter.chapter;
      }
      const dateCmp =
        order === 'desc'
          ? b.chapter.publishDate.localeCompare(a.chapter.publishDate)
          : a.chapter.publishDate.localeCompare(b.chapter.publishDate);
      if (dateCmp !== 0) return dateCmp;
      return a.book.order - b.book.order;
    });

    return list;
  }, [activeBook, filter, order, query, readingState, scopedBooks]);

  const scheduledList = useMemo(
    () => scopedBooks.flatMap((b) => b.scheduled),
    [scopedBooks]
  );

  const canGroupByVolume = Boolean(
    activeBook &&
      activeBook.novel.plannedLength &&
      activeBook.novel.plannedLength.volumes.length > 0 &&
      filter === 'all' &&
      !query.trim()
  );

  const volumeGroups = useMemo(() => {
    if (!canGroupByVolume || !activeBook || !activeBook.novel.plannedLength) return [];
    const vols = activeBook.novel.plannedLength.volumes;
    return vols
      .map((vol) => {
        const volChapters = filtered.filter(
          (item) =>
            item.chapter.chapter >= vol.startChapter && item.chapter.chapter <= vol.endChapter
        );
        const volScheduled = activeBook.scheduled.filter(
          (s) => s.chapter >= vol.startChapter && s.chapter <= vol.endChapter
        );
        return {
          vol,
          items: volChapters,
          scheduled: volScheduled,
        };
      })
      .filter((g) => g.items.length > 0 || g.scheduled.length > 0);
  }, [activeBook, canGroupByVolume, filtered]);

  const toggleVolumeCollapse = (volNum: number) => {
    setCollapsedVolumes((prev) => ({ ...prev, [volNum]: !prev[volNum] }));
  };

  const renderChapterRow = (book: BookDataset, ch: ChapterItem) => {
    const progress = getBookProgress(readingState, book.id);
    const isRead = progress.readChapters.includes(ch.chapter);
    const isBookmarked = progress.bookmarks.includes(ch.chapter);
    return (
      <button
        type="button"
        className="ledger-row"
        key={`${book.id}-${ch.chapter}`}
        onClick={() => onOpenChapter(book.id, ch.chapter)}
      >
        <div className="ledger-num">{String(ch.chapter).padStart(2, '0')}</div>
        <div className="ledger-main">
          <div className="ledger-title-line">
            {!activeBook && (
              <span className={`book-tag is-tag-${book.coverTheme}`}>
                {book.novel.title}
              </span>
            )}
            <span className="ledger-title">
              第 {toChineseNumeral(ch.chapter)} 章｜{ch.title}
            </span>
            {ch.isToday && <span className="badge-vermilion-sm">今日推送</span>}
            {isBookmarked && (
              <BookmarkCheck
                size={14}
                strokeWidth={1.8}
                className="ledger-bookmark-icon"
              />
            )}
            {isRead && (
              <span className="ledger-read-tag">
                <Check size={11} strokeWidth={2.2} /> 已讀
              </span>
            )}
          </div>
          <p className="ledger-summary">{ch.summary}</p>
          {ch.tags.length > 0 && (
            <div className="ledger-tags">
              {ch.tags.map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
            </div>
          )}
        </div>
        <div className="ledger-meta">
          <span className="ledger-date">{formatShortDate(ch.publishDate)}</span>
          <span className="ledger-words">
            {formatWordCount(ch.wordCount)}・{ch.readingMinutes} 分
          </span>
        </div>
      </button>
    );
  };

  const progressPct =
    totalScopedChapters > 0
      ? Math.round((scopedReadCount / totalScopedChapters) * 100)
      : 0;

  const handleSelectBook = (id: string) => {
    setSelectedBookId(id);
    if (id === 'all') onNavigate('#/archive');
    else onNavigate(`#/book/${id}/archive`);
  };

  return (
    <main className="page-container">
      <header className="subpage-header">
        <div>
          <span className="section-kicker">全館書目</span>
          <h1 className="subpage-title">
            {activeBook ? `《${activeBook.novel.title}》完整目錄` : '全館連載總目錄'}
          </h1>
          <p className="subpage-desc">
            已刊 {totalScopedChapters} 章，累積 {formatWordCount(totalScopedWords)}・閱讀進度{' '}
            {progressPct}%
            {' · '}
            <a
              href={activeBook ? activeBook.rssFile : './rss.xml'}
              target="_blank"
              rel="noreferrer"
              className="inline-rss-anchor"
            >
              <Rss size={13} strokeWidth={1.7} />
              <span>{activeBook ? '訂閱本書更新' : '訂閱全館更新'}</span>
            </a>
          </p>
        </div>

        <div className="progress-card">
          <div className="progress-card-top">
            <span>已讀進度</span>
            <strong>
              {scopedReadCount} / {totalScopedChapters} 章
            </strong>
          </div>
          <div className="progress-bar-bg">
            <div className="progress-bar-fg" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </header>

      {/* Book Switcher Tabs */}
      <div className="book-switcher-bar" role="tablist" aria-label="切換書冊目錄">
        <button
          type="button"
          role="tab"
          aria-selected={selectedBookId === 'all'}
          className={`book-switch-tab ${selectedBookId === 'all' ? 'is-active' : ''}`}
          onClick={() => handleSelectBook('all')}
        >
          <span>全部作品</span>
          <span className="tab-count">{library.stats.totalPublishedChapters}</span>
        </button>

        {library.books.map((book) => (
          <button
            key={book.id}
            type="button"
            role="tab"
            aria-selected={selectedBookId === book.id}
            className={`book-switch-tab ${selectedBookId === book.id ? 'is-active' : ''}`}
            onClick={() => handleSelectBook(book.id)}
          >
            <span className={`book-dot is-dot-${book.coverTheme}`} />
            <span>《{book.novel.title}》</span>
            <span className="tab-count">{book.stats.publishedCount}</span>
          </button>
        ))}
      </div>

      <div className="archive-controls">
        <div className="search-field">
          <Search size={15} strokeWidth={1.7} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋書名、章節標題、摘要或標籤……"
            aria-label="搜尋章節"
          />
        </div>

        <div className="archive-tabs">
          {(
            [
              { id: 'all', label: '全部章節' },
              { id: 'unread', label: '尚未閱讀' },
              { id: 'bookmarked', label: `書籤 (${scopedBookmarkCount})` },
            ] as { id: FilterTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`tab-pill ${filter === tab.id ? 'is-active' : ''}`}
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}

          {canGroupByVolume && (
            <button
              type="button"
              className={`tab-pill ${groupByVolume ? 'is-active' : ''}`}
              onClick={() => setGroupByVolume((v) => !v)}
            >
              {groupByVolume ? '按卷分組' : '全部平鋪'}
            </button>
          )}

          <button
            type="button"
            className="tab-pill"
            onClick={() => setOrder((o) => (o === 'desc' ? 'asc' : 'desc'))}
          >
            {order === 'desc' ? '最新優先 ↓' : '從首章起 ↑'}
          </button>
        </div>
      </div>

      {canGroupByVolume && groupByVolume && volumeGroups.length > 0 ? (
        <div className="volume-archive-stack">
          {volumeGroups.map(({ vol, items, scheduled }) => {
            const isCollapsed = Boolean(collapsedVolumes[vol.volume]);
            const nextLocked = scheduled[0] || null;
            return (
              <section className="volume-group-panel" key={vol.volume}>
                <button
                  type="button"
                  className="volume-group-header"
                  onClick={() => toggleVolumeCollapse(vol.volume)}
                  aria-expanded={!isCollapsed}
                >
                  <div className="volume-group-title-wrap">
                    {isCollapsed ? (
                      <ChevronRight size={16} strokeWidth={1.8} />
                    ) : (
                      <ChevronDown size={16} strokeWidth={1.8} />
                    )}
                    <span className="volume-ordinal">
                      第 {toChineseNumeral(vol.volume)} 卷
                    </span>
                    <strong className="volume-group-name">{vol.title}</strong>
                    <span className="volume-range">
                      （第 {vol.startChapter}–{vol.endChapter} 章）
                    </span>
                  </div>
                  <div className="volume-group-counts">
                    <span className="badge-outline">已刊 {items.length} 章</span>
                    {scheduled.length > 0 && (
                      <span className="badge-muted">待解鎖 {scheduled.length} 章</span>
                    )}
                  </div>
                </button>

                {!isCollapsed && (
                  <div className="chapter-ledger is-inside-volume">
                    {nextLocked && (
                      <div className="ledger-row is-locked">
                        <div className="ledger-num">
                          <Lock size={14} strokeWidth={1.7} />
                        </div>
                        <div className="ledger-main">
                          <div className="ledger-title-line">
                            <span className="ledger-title">
                              第 {toChineseNumeral(nextLocked.chapter)} 章・下一篇待解鎖
                            </span>
                            {scheduled.length > 1 && (
                              <span className="badge-muted">
                                本卷另有 {scheduled.length - 1} 篇已排程存稿
                              </span>
                            )}
                          </div>
                          <p className="ledger-summary">
                            預計於 {formatTaiwanDate(nextLocked.publishDate)} 08:00 自動公開。
                          </p>
                        </div>
                        <div className="ledger-meta">
                          <span>{formatShortDate(nextLocked.publishDate)}</span>
                        </div>
                      </div>
                    )}
                    {items.map(({ book, chapter: ch }) => renderChapterRow(book, ch))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="chapter-ledger">
          {scheduledList.length > 0 &&
            filter === 'all' &&
            !query &&
            scopedBooks.map((book) => {
              if (!book.scheduled || book.scheduled.length === 0) return null;
              const sorted = [...book.scheduled].sort((a, b) =>
                a.publishDate.localeCompare(b.publishDate)
              );
              const nextSched = sorted[0];
              const moreCount = sorted.length - 1;
              return (
                <div
                  className="ledger-row is-locked"
                  key={`sched-${nextSched.bookId}-${nextSched.chapter}`}
                >
                  <div className="ledger-num">
                    <Lock size={14} strokeWidth={1.7} />
                  </div>
                  <div className="ledger-main">
                    <div className="ledger-title-line">
                      {!activeBook && (
                        <span className="badge-outline">《{nextSched.bookTitle}》</span>
                      )}
                      <span className="ledger-title">
                        第 {toChineseNumeral(nextSched.chapter)} 章・下一篇待解鎖
                      </span>
                      {moreCount > 0 && (
                        <span className="badge-muted">另有 {moreCount} 篇排程中</span>
                      )}
                    </div>
                    <p className="ledger-summary">
                      預計於 {formatTaiwanDate(nextSched.publishDate)} 08:00 自動公開推送。
                    </p>
                  </div>
                  <div className="ledger-meta">
                    <span>{formatShortDate(nextSched.publishDate)}</span>
                  </div>
                </div>
              );
            })}

          {filtered.length === 0 ? (
            <div className="empty-state">
              <p>找不到符合條件的章節，試試更換關鍵字或篩選條件。</p>
            </div>
          ) : (
            filtered.map(({ book, chapter: ch }) => renderChapterRow(book, ch))
          )}
        </div>
      )}
    </main>
  );
};
