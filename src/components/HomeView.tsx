import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Feather,
  Lock,
  Rss,
} from 'lucide-react';
import type {
  BookDataset,
  LibraryDataset,
  LibraryReadingState,
} from '../types/novel';
import {
  formatGeneratorBadge,
  formatScheduleDays,
  formatShortDate,
  formatTaiwanDate,
  formatWordCount,
  toChineseNumeral,
} from '../utils/format';
import { getBookProgress } from '../utils/storage';
import { BookCoverPlate } from './BookCoverPlate';
import { DailyCountdown } from './DailyCountdown';

interface HomeViewProps {
  library: LibraryDataset;
  readingState: LibraryReadingState;
  onOpenChapter: (bookId: string, chapterNum: number) => void;
  onToggleBookmark: (bookId: string, chapterNum: number) => void;
  onNavigate: (hash: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  library,
  readingState,
  onOpenChapter,
  onToggleBookmark,
  onNavigate,
}) => {
  const [recentFilter, setRecentFilter] = useState<string>('all');

  const enabledBooks = useMemo(
    () => library.books.filter((b) => b.schedule.enabled),
    [library.books]
  );

  const recentStream = useMemo(() => {
    const items = library.books.flatMap((book) =>
      book.chapters.map((ch) => ({
        book,
        chapter: ch,
      }))
    );

    const filtered =
      recentFilter === 'all'
        ? items
        : items.filter((item) => item.book.id === recentFilter);

    filtered.sort((a, b) => {
      const dateDiff = b.chapter.publishDate.localeCompare(a.chapter.publishDate);
      if (dateDiff !== 0) return dateDiff;
      if (a.book.order !== b.book.order) return a.book.order - b.book.order;
      return b.chapter.chapter - a.chapter.chapter;
    });

    return filtered;
  }, [library.books, recentFilter]);

  // Show only the next 1 upcoming locked chapter per book on the homepage timeline (with remaining count)
  const nextScheduledByBook = useMemo(() => {
    const scoped = library.books.filter(
      (b) => recentFilter === 'all' || b.id === recentFilter
    );
    return scoped
      .map((book) => {
        if (!book.scheduled || book.scheduled.length === 0) return null;
        const sorted = [...book.scheduled].sort((a, b) =>
          a.publishDate.localeCompare(b.publishDate)
        );
        return {
          nextItem: sorted[0],
          moreCount: sorted.length - 1,
        };
      })
      .filter((x): x is { nextItem: (typeof library.books)[number]['scheduled'][number]; moreCount: number } => Boolean(x))
      .sort((a, b) => a.nextItem.publishDate.localeCompare(b.nextItem.publishDate));
  }, [library.books, recentFilter]);

  return (
    <main className="page-container">
      {/* Editorial Literary Journal Dateline */}
      <div className="dateline-strip">
        <div className="dateline-left">
          <span className="dateline-issue">
            今日同步推送 {library.stats.todayPushCount || library.todayDispatches.length} 篇新章
          </span>
          <span className="dateline-sep" aria-hidden="true">
            ·
          </span>
          <span>{formatTaiwanDate(library.todayDate)}</span>
        </div>
        <div className="dateline-right">
          <span>館藏 {library.stats.bookCount} 部連載</span>
          <span className="dateline-sep" aria-hidden="true">
            ·
          </span>
          <span>{library.schedule.label}</span>
        </div>
      </div>

      {/* Hero: Today's Dual Dispatches */}
      <section aria-label="今日推送新章">
        <div className="section-header is-tight">
          <div>
            <span className="section-kicker">晨間專刊</span>
            <h1 className="section-title-lg">今日晨間推送</h1>
          </div>
          <span className="header-sub-hint">
            每日 08:00 雙書同步更新・各書獨立世界觀自動續寫
          </span>
        </div>

        <div
          className={`today-dispatch-grid ${
            library.todayDispatches.length === 1 ? 'is-single' : ''
          }`}
        >
          {library.todayDispatches.map((dispatch) => {
            const ch = dispatch.chapter;
            const progress = getBookProgress(readingState, dispatch.bookId);
            const isBookmarked = progress.bookmarks.includes(ch.chapter);
            const isRead = progress.readChapters.includes(ch.chapter);

            return (
              <article
                className={`today-card is-accent-${dispatch.coverTheme}`}
                key={`${dispatch.bookId}-${ch.chapter}`}
              >
                <div className="today-card-header">
                  <span className="badge-vermilion">
                    {ch.isToday ? '今日推送' : '最新連載'}
                  </span>
                  <button
                    type="button"
                    className={`book-pill is-pill-${dispatch.coverTheme}`}
                    onClick={() => onNavigate(`#/book/${dispatch.bookId}/archive`)}
                  >
                    <span className="book-pill-seal">{dispatch.sealText}</span>
                    <span>《{dispatch.bookTitle}》</span>
                  </button>
                  {ch.mood && <span className="badge-muted">{ch.mood}</span>}
                </div>

                <div className="today-chapter-ordinal">
                  第 {toChineseNumeral(ch.chapter)} 章
                </div>

                <h2 className="today-title">{ch.title}</h2>
                {ch.subtitle && <p className="today-subtitle">{ch.subtitle}</p>}

                <div className="today-meta">
                  <span>
                    <Calendar size={14} strokeWidth={1.6} />
                    {formatShortDate(ch.publishDate)}
                  </span>
                  <span>
                    <Feather size={14} strokeWidth={1.6} />
                    {formatWordCount(ch.wordCount)}
                  </span>
                  <span>
                    <Clock size={14} strokeWidth={1.6} />約 {ch.readingMinutes} 分鐘
                  </span>
                  <span className="badge-outline">
                    {formatGeneratorBadge(ch.generatedBy)}
                  </span>
                  {isRead && (
                    <span className="meta-read-pill">
                      <Check size={13} strokeWidth={2} />
                      已讀畢
                    </span>
                  )}
                </div>

                {ch.epigraph && (
                  <p className="today-epigraph">「{ch.epigraph}」</p>
                )}

                <div className="today-excerpt">
                  {ch.excerpt.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                  <div className="excerpt-fade" aria-hidden="true" />
                </div>

                <div className="today-actions">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => onOpenChapter(dispatch.bookId, ch.chapter)}
                  >
                    <BookOpen size={16} strokeWidth={1.7} />
                    <span>展開閱讀本章</span>
                    <ArrowRight size={16} strokeWidth={1.7} />
                  </button>

                  <button
                    type="button"
                    className={`btn-secondary ${isBookmarked ? 'is-bookmarked' : ''}`}
                    onClick={() => onToggleBookmark(dispatch.bookId, ch.chapter)}
                  >
                    {isBookmarked ? (
                      <BookmarkCheck size={16} strokeWidth={1.7} />
                    ) : (
                      <Bookmark size={16} strokeWidth={1.7} />
                    )}
                    <span>{isBookmarked ? '已夾書籤' : '書籤'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Live Countdown Ribbon */}
      <section className="section-spacer" aria-label="下次推送倒數">
        <DailyCountdown
          schedule={library.schedule}
          headline={
            <>
              下一輪將同步更新{' '}
              <strong>
                {enabledBooks.map((b) => `《${b.novel.title}》`).join('與')}
              </strong>
            </>
          }
        />
      </section>

      {/* Library Bookshelf: Dual Book Cover Plates + Dossiers */}
      <section className="ledger-section" aria-label="館藏連載書架">
        <div className="section-header">
          <div>
            <span className="section-kicker">館藏書架</span>
            <h2 className="section-title">書屋連載藏書</h2>
          </div>
          <span className="header-sub-hint">
            全館累積 {library.stats.totalPublishedChapters} 章・
            {formatWordCount(library.stats.totalWords)}
          </span>
        </div>

        <div className="bookshelf-grid">
          {library.books.map((book: BookDataset) => {
            const progress = getBookProgress(readingState, book.id);
            const latestChapterNum = book.todayChapterNumber ?? 1;
            const resumeNum = progress.lastChapter;
            const plannedTotal = book.novel.plannedLength?.totalChapters;
            const activeVolume = book.novel.plannedLength?.volumes.find(
              (v) => latestChapterNum >= v.startChapter && latestChapterNum <= v.endChapter
            );

            return (
              <article className="shelf-book-card" key={book.id}>
                <div className="shelf-book-cover">
                  <BookCoverPlate
                    novel={book.novel}
                    chapterCount={book.stats.publishedCount}
                    coverTheme={book.coverTheme}
                    editionLabel={book.editionLabel}
                    sealText={book.sealText}
                    compact
                  />
                </div>

                <div className="shelf-book-info">
                  <div className="shelf-book-top">
                    <span className="badge-outline">
                      {formatScheduleDays(book.schedule.daysOfWeek)}・
                      {String(book.schedule.hour).padStart(2, '0')}:
                      {String(book.schedule.minute).padStart(2, '0')}
                    </span>
                    <a
                      href={book.rssFile}
                      target="_blank"
                      rel="noreferrer"
                      className="rss-mini-link"
                      title={`訂閱《${book.novel.title}》專屬更新`}
                    >
                      <Rss size={13} strokeWidth={1.7} />
                      <span>訂閱本書</span>
                    </a>
                  </div>

                  <h3 className="shelf-book-title">{book.novel.title}</h3>
                  <p className="shelf-book-subtitle">{book.novel.subtitle}</p>

                  <div className="dossier-genres">
                    {activeVolume && (
                      <span className="volume-pill">
                        第{toChineseNumeral(activeVolume.volume)}卷・{activeVolume.title}
                      </span>
                    )}
                    {book.novel.genre.map((g) => (
                      <span className="genre-chip" key={g}>
                        {g}
                      </span>
                    ))}
                  </div>

                  <p className="dossier-synopsis">{book.novel.synopsis}</p>

                  <div className="dossier-stats is-compact">
                    <div className="stat-cell">
                      <span className="stat-value">
                        {book.stats.publishedCount}
                        {plannedTotal ? `/${plannedTotal}` : ''}
                      </span>
                      <span className="stat-label">連載章數</span>
                    </div>
                    <div className="stat-cell">
                      <span className="stat-value">
                        {book.stats.totalWords.toLocaleString('zh-TW')}
                      </span>
                      <span className="stat-label">累積字數</span>
                    </div>
                    <div className="stat-cell">
                      <span className="stat-value">
                        {progress.readChapters.length}/{book.stats.publishedCount}
                      </span>
                      <span className="stat-label">已讀進度</span>
                    </div>
                  </div>

                  <div className="shelf-book-actions">
                    <button
                      type="button"
                      className="btn-secondary is-sm"
                      onClick={() => onOpenChapter(book.id, latestChapterNum)}
                    >
                      讀最新章（第{toChineseNumeral(latestChapterNum)}章）
                    </button>
                    {resumeNum && resumeNum !== latestChapterNum ? (
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => onOpenChapter(book.id, resumeNum)}
                      >
                        續讀第{toChineseNumeral(resumeNum)}章
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => onOpenChapter(book.id, book.chapters[0]?.chapter ?? 1)}
                      >
                        從第一章起讀
                      </button>
                    )}
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => onNavigate(`#/book/${book.id}/archive`)}
                    >
                      本書目錄
                    </button>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => onNavigate(`#/book/${book.id}/about`)}
                    >
                      世界觀
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Unified Recent Serialized Timeline */}
      <section className="ledger-section" aria-label="全館近期連載時間軸">
        <div className="section-header">
          <div>
            <span className="section-kicker">連載時間軸</span>
            <h2 className="section-title">近期連載時間軸</h2>
          </div>

          <div className="inline-filter-bar">
            <button
              type="button"
              className={`tab-pill ${recentFilter === 'all' ? 'is-active' : ''}`}
              onClick={() => setRecentFilter('all')}
            >
              全部作品 ({library.stats.totalPublishedChapters})
            </button>
            {library.books.map((book) => (
              <button
                key={book.id}
                type="button"
                className={`tab-pill ${recentFilter === book.id ? 'is-active' : ''}`}
                onClick={() => setRecentFilter(book.id)}
              >
                {book.novel.title} ({book.stats.publishedCount})
              </button>
            ))}
          </div>
        </div>

        <div className="chapter-ledger">
          {nextScheduledByBook.map(({ nextItem: item, moreCount }) => (
            <div
              className="ledger-row is-locked"
              key={`sched-${item.bookId}-${item.chapter}`}
            >
              <div className="ledger-num">
                <Lock size={14} strokeWidth={1.7} />
              </div>
              <div className="ledger-main">
                <div className="ledger-title-line">
                  <span className="badge-outline">《{item.bookTitle}》</span>
                  <span className="ledger-title">
                    第 {toChineseNumeral(item.chapter)} 章・下一篇待解鎖
                  </span>
                  {moreCount > 0 && (
                    <span className="badge-muted">另有 {moreCount} 篇存稿排程中</span>
                  )}
                </div>
                <p className="ledger-summary">
                  將於 {formatTaiwanDate(item.publishDate)} 08:00 自動公開推送。
                </p>
              </div>
              <div className="ledger-meta">
                <span>{formatShortDate(item.publishDate)}</span>
              </div>
            </div>
          ))}

          {recentStream.map(({ book, chapter: ch }) => {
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
                <div className="ledger-num">
                  {String(ch.chapter).padStart(2, '0')}
                </div>
                <div className="ledger-main">
                  <div className="ledger-title-line">
                    <span className={`book-tag is-tag-${book.coverTheme}`}>
                      {book.novel.title}
                    </span>
                    <span className="ledger-title">
                      第 {toChineseNumeral(ch.chapter)} 章｜{ch.title}
                    </span>
                    {ch.isToday && <span className="badge-vermilion-sm">今日</span>}
                    {isBookmarked && (
                      <BookmarkCheck
                        size={14}
                        strokeWidth={1.8}
                        className="ledger-bookmark-icon"
                        aria-label="已加書籤"
                      />
                    )}
                    {isRead && <span className="ledger-read-tag">已讀</span>}
                  </div>
                  <p className="ledger-summary">{ch.summary}</p>
                </div>
                <div className="ledger-meta">
                  <span className="ledger-date">{formatShortDate(ch.publishDate)}</span>
                  <span className="ledger-words">
                    {formatWordCount(ch.wordCount)}・{ch.readingMinutes} 分
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
};
