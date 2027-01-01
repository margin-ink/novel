import React, { useEffect, useState } from 'react';
import { BookOpen, Rss, Sparkles } from 'lucide-react';
import type { LibraryDataset, LibraryReadingState } from '../types/novel';
import { StoryGuide } from './StoryGuide';
import { getBookProgress } from '../utils/storage';
import { getReadThrough } from '../utils/storyGuide';
import { formatScheduleDays } from '../utils/format';

interface AboutViewProps {
  library: LibraryDataset;
  readingState: LibraryReadingState;
  initialBookId?: string;
  onOpenChapter: (bookId: string, chapterNum: number) => void;
  onNavigate: (hash: string) => void;
}

export const AboutView: React.FC<AboutViewProps> = ({
  library,
  readingState,
  initialBookId,
  onOpenChapter,
  onNavigate,
}) => {
  const defaultId = initialBookId || library.books[0]?.id || '';
  const [selectedBookId, setSelectedBookId] = useState<string>(defaultId);

  useEffect(() => {
    if (initialBookId) setSelectedBookId(initialBookId);
  }, [initialBookId]);

  const activeBook =
    library.books.find((b) => b.id === selectedBookId) || library.books[0];

  if (!activeBook) return null;
  const { novel, schedule, stats } = activeBook;

  const handleSelectBook = (id: string) => {
    setSelectedBookId(id);
    onNavigate(`#/book/${id}/about`);
  };

  return (
    <main className="page-container">
      <header className="subpage-header">
        <div>
          <span className="section-kicker">關於書屋</span>
          <h1 className="subpage-title">無劇透導讀與時代背景小百科</h1>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() =>
            onOpenChapter(activeBook.id, activeBook.todayChapterNumber ?? 1)
          }
        >
          <BookOpen size={15} strokeWidth={1.7} />
          <span>讀《{novel.title.split('：')[0]}》最新章</span>
        </button>
      </header>

      {/* Book Selector Tabs */}
      <div className="book-switcher-bar" role="tablist" aria-label="選擇檢視導讀與背景的書籍">
        {library.books.map((book) => (
          <button
            key={book.id}
            type="button"
            role="tab"
            aria-selected={activeBook.id === book.id}
            className={`book-switch-tab ${activeBook.id === book.id ? 'is-active' : ''}`}
            onClick={() => handleSelectBook(book.id)}
          >
            <span className={`book-dot is-dot-${book.coverTheme}`} />
            <span>{book.novel.title.split('：')[0]}</span>
            <span className="tab-count">已刊 {book.stats.publishedCount} 章</span>
          </button>
        ))}
      </div>

      {/* Progress-Gated Spoiler-Free Story Guide */}
      <section className="section-spacer about-story-guide" aria-labelledby="about-guide-heading">
        <div className="section-header">
          <div>
            <span className="section-kicker">隨進度解鎖</span>
            <h2 id="about-guide-heading" className="section-title">無劇透導讀</h2>
          </div>
          <span className="header-sub-hint">僅顯示您已讀章節範圍內的人物與前情提要</span>
        </div>
        <StoryGuide
          key={activeBook.id}
          book={activeBook}
          through={getReadThrough(activeBook, getBookProgress(readingState, activeBook.id))}
        />
      </section>

      {/* Pure Spoiler-Free Cultural / Historical Background Almanac */}
      {novel.readerAlmanac && (
        <section className="section-spacer" aria-labelledby="about-almanac-heading">
          <div className="section-header">
            <div>
              <span className="section-kicker">{novel.readerAlmanac.kicker}</span>
              <h2 id="about-almanac-heading" className="section-title">
                {novel.readerAlmanac.title}
              </h2>
            </div>
            <span className="header-sub-hint">純背景常識・零劇情劇透</span>
          </div>

          <div className="paper-panel history-overview-card">
            <p className="panel-body">{novel.readerAlmanac.intro}</p>
          </div>

          <div className="about-grid">
            {novel.readerAlmanac.sections.map((sec) => (
              <article className="paper-panel" key={sec.title}>
                <h3 className="panel-title">{sec.title}</h3>
                <ul className="history-list">
                  {sec.items.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Book Info & Subscription */}
      <section className="section-spacer" aria-labelledby="about-book-info-heading">
        <div className="section-header">
          <div>
            <span className="section-kicker">書冊與訂閱</span>
            <h2 id="about-book-info-heading" className="section-title">
              《{novel.title}》連載資訊
            </h2>
          </div>
        </div>

        <div className="paper-panel">
          <p className="panel-body">{novel.synopsis}</p>
          <div className="panel-divider" />
          <div className="meta-kv-grid">
            <div>
              <span className="kv-label">更新頻率</span>
              <span className="kv-value">{formatScheduleDays(schedule.daysOfWeek)}</span>
            </div>
            <div>
              <span className="kv-label">連載規模</span>
              <span className="kv-value">
                已刊 {stats.publishedCount}
                {novel.plannedLength ? ` / 預計 ${novel.plannedLength.totalChapters} 章` : ' 章'}
              </span>
            </div>
            <div>
              <span className="kv-label">創刊日期</span>
              <span className="kv-value">{novel.startedAt}</span>
            </div>
          </div>
          <div className="panel-divider" />
          <div className="cli-card-header">
            <Sparkles size={15} strokeWidth={1.7} />
            <span>每日 08:00 連載訂閱源</span>
          </div>
          <div className="cli-rss-row">
            <Rss size={14} strokeWidth={1.7} />
            <a href="./rss.xml" target="_blank" rel="noreferrer">
              全館總訂閱
            </a>
            {library.books.map((book) => (
              <React.Fragment key={book.id}>
                <span aria-hidden="true">·</span>
                <a href={book.rssFile} target="_blank" rel="noreferrer">
                  《{book.novel.title.split('：')[0]}》專屬訂閱
                </a>
              </React.Fragment>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};
