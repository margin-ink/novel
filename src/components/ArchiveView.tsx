import React, { useEffect, useMemo, useState } from 'react';
import { BookmarkCheck, Check, ChevronDown, ChevronRight, Rss, Search } from 'lucide-react';
import type { BookDataset, ChapterItem, LibraryDataset, LibraryReadingState } from '../types/novel';
import {
  formatShortDate,
  formatTaiwanDate,
  formatWordCount,
  toChineseNumeral,
} from '../utils/format';
import { getBookProgress } from '../utils/storage';
import { getReadThrough } from '../utils/storyGuide';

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
  const [searchOpen, setSearchOpen] = useState(false);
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

  const readThroughByBook = useMemo(() => new Map(scopedBooks.map(book => [
    book.id, getReadThrough(book, getBookProgress(readingState, book.id)),
  ])), [scopedBooks, readingState]);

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
          const canShowSummary = ch.chapter <= (readThroughByBook.get(book.id) ?? 0);
          return (
            ch.title.toLowerCase().includes(q) ||
            (canShowSummary && ch.summary.toLowerCase().includes(q)) ||
            book.novel.title.toLowerCase().includes(q) ||
            (canShowSummary && ch.tags.some(tag => tag.toLowerCase().includes(q))) ||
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
  }, [activeBook, filter, order, query, readingState, scopedBooks, readThroughByBook]);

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
        return { vol, items: volChapters };
      })
      .filter(group => group.items.length)
      .sort((a, b) => order === 'desc' ? b.vol.volume - a.vol.volume : a.vol.volume - b.vol.volume);
  }, [activeBook, canGroupByVolume, filtered, order]);

  const toggleVolumeCollapse = (volNum: number) => {
    setCollapsedVolumes((prev) => ({ ...prev, [volNum]: !prev[volNum] }));
  };

  const renderChapterRow = (book: BookDataset, ch: ChapterItem) => {
    const progress = getBookProgress(readingState, book.id);
    const isRead = progress.readChapters.includes(ch.chapter);
    const canShowSummary = ch.chapter <= (readThroughByBook.get(book.id) ?? 0);
    const isBookmarked = progress.bookmarks.includes(ch.chapter);
    const current = progress.lastChapter === ch.chapter && (progress.scrollProgress[ch.chapter] ?? 0) < 100;
    return (
      <div className="catalog-row" key={`${book.id}-${ch.chapter}`}>
        <button type="button" className="ledger-row" onClick={() => onOpenChapter(book.id, ch.chapter)}>
          <span className="ledger-num">{String(ch.chapter).padStart(2, '0')}</span>
          <span className="catalog-title">
            {!activeBook && <small>{book.novel.title.split('：')[0]}</small>}
            {ch.title}
          </span>
          <span className="catalog-state">
            {isBookmarked && <BookmarkCheck size={15} aria-label="書籤" />}
            {current ? '閱讀中' : isRead ? <Check size={16} aria-label="已讀" /> : ch.isToday ? '新' : ''}
          </span>
        </button>
        <details>
          <summary aria-label={`第${ch.chapter}章摘要與資訊`} title="摘要與資訊">
            <ChevronDown size={16} />
          </summary>
          <div className="catalog-note">
            <span>{formatShortDate(ch.publishDate)} · {formatWordCount(ch.wordCount)} · 約 {ch.readingMinutes} 分</span>
            <p>{canShowSummary ? ch.summary : '依連續已讀進度解鎖本章摘要。'}</p>
            {canShowSummary && ch.tags.map(tag => <span key={tag}>#{tag}　</span>)}
          </div>
        </details>
      </div>
    );
  };

  return (
    <main className="page-container catalog">
      <header className="catalog-heading">
        <h1 className="section-title-lg">{activeBook ? activeBook.novel.title.split('：')[0] : '全館目錄'}</h1>
        <span>已讀 {scopedReadCount} / {totalScopedChapters} 章</span>
        <button type="button" className="toolbar-btn" aria-label="搜尋章節" aria-expanded={searchOpen}
          onClick={() => { setSearchOpen(!searchOpen); setQuery(''); }}>
          <Search size={18} />
        </button>
      </header>
      <nav className="catalog-books" aria-label="切換作品">
        {[{ id: 'all', title: '全部作品' }, ...library.books.map(b => ({
          id: b.id, title: b.novel.title.split('：')[0],
        }))].map(b => (
          <button key={b.id} type="button" aria-pressed={selectedBookId === b.id}
            onClick={() => onNavigate(b.id === 'all' ? '#/archive' : `#/book/${b.id}/archive`)}>
            {b.title}
          </button>
        ))}
      </nav>
      {searchOpen && (
        <div className="search-field">
          <Search size={15} />
          <input autoFocus type="search" value={query} onChange={e => setQuery(e.target.value)}
            placeholder="搜尋章名、章號或已讀摘要" aria-label="搜尋章節" />
        </div>
      )}
      <div className="catalog-options">
        {(['all', 'unread', 'bookmarked'] as const).map(id => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
            {id === 'all' ? '全部' : id === 'unread' ? '未讀' : `書籤 ${scopedBookmarkCount}`}
          </button>
        ))}
        <button type="button" onClick={() => setOrder(order === 'desc' ? 'asc' : 'desc')}>
          {order === 'desc' ? '最新 ↓' : '最早 ↑'}
        </button>
      </div>

      {canGroupByVolume && groupByVolume && volumeGroups.length ? (
        <div className="volume-archive-stack">
          {volumeGroups.map(({ vol, items }) => (
            <section className="volume-group-panel" key={vol.volume}>
              <button type="button" className="volume-group-header"
                onClick={() => toggleVolumeCollapse(vol.volume)} aria-expanded={!collapsedVolumes[vol.volume]}>
                <span className="volume-group-title-wrap">
                  {collapsedVolumes[vol.volume] ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                  第{toChineseNumeral(vol.volume)}卷　{vol.title}
                </span>
                <small>{items.length} 章</small>
              </button>
              {!collapsedVolumes[vol.volume] && items.map(({ book, chapter }) => renderChapterRow(book, chapter))}
            </section>
          ))}
        </div>
      ) : (
        <div className="chapter-ledger">
          {filtered.length ? filtered.map(({ book, chapter }) => renderChapterRow(book, chapter)) : (
            <div className="empty-state">沒有符合條件的章節</div>
          )}
        </div>
      )}
      <div className="catalog-footer">
        {canGroupByVolume && (
          <button type="button" className="text-link" onClick={() => setGroupByVolume(!groupByVolume)}>
            {groupByVolume ? '切換為平鋪目錄' : '按卷分組'}
          </button>
        )}
        <a href={activeBook?.rssFile ?? './rss.xml'} className="inline-rss-anchor">
          <Rss size={14} /> 訂閱{activeBook ? '本書' : '全館'}
        </a>
      </div>
      <details className="shelf-details">
        <summary>連載統計與下次更新</summary>
        <p>累積 {formatWordCount(totalScopedWords)} · 已讀 {Math.round(scopedReadCount / (totalScopedChapters || 1) * 100)}%</p>
        {scopedBooks.map(book => {
          const next = book.scheduled[0];
          return next && (
            <p key={book.id}>{book.novel.title.split('：')[0]} · 第{next.chapter}章 · {formatTaiwanDate(next.publishDate)} · 待刊 {book.scheduled.length} 章</p>
          );
        })}
      </details>
    </main>
  );
};
