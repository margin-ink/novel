import React, { useEffect, useMemo, useState } from 'react';
import { BookDown, BookmarkCheck, Check, ChevronDown, ChevronRight, Rss, Search } from 'lucide-react';
import type { BookDataset, ChapterItem, LibraryDataset, LibraryReadingState } from '../types/novel';
import {
  formatShortDate,
  formatTaiwanDate,
  formatWordCount,
  toChineseNumeral,
} from '../utils/format';
import { getBookProgress } from '../utils/storage';
import { getReadThrough } from '../utils/storyGuide';
import { loadChapterContent } from '../utils/chapterLoader';
import { exportBookEpub } from '../utils/epubExport';

interface ArchiveViewProps {
  library: LibraryDataset;
  initialBookId: string | 'all';
  readingState: LibraryReadingState;
  onOpenChapter: (bookId: string, chapterNum: number) => void;
  onNavigate: (hash: string) => void;
}

type FilterTab = 'all' | 'bookmarked' | 'unread';
type SearchScope = 'meta' | 'read' | 'published';

interface FullTextSnippet {
  paragraphNum: number;
  before: string;
  hit: string;
  after: string;
}

interface FullTextMatch {
  book: BookDataset;
  chapter: ChapterItem;
  count: number;
  snippets: FullTextSnippet[];
}

function extractSnippets(content: string, query: string): { count: number; snippets: FullTextSnippet[] } {
  const qLower = query.toLowerCase();
  const blocks = content
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((b) => b.replace(/^>\s?/gm, '').replace(/[*#]/g, '').trim())
    .filter((b) => b && !/^(\*{3,}|-{3,})$/.test(b));

  let count = 0;
  const snippets: FullTextSnippet[] = [];

  blocks.forEach((block, idx) => {
    const lower = block.toLowerCase();
    let pos = lower.indexOf(qLower);
    while (pos !== -1) {
      count += 1;
      if (snippets.length < 2) {
        const start = Math.max(0, pos - 24);
        const end = Math.min(block.length, pos + query.length + 30);
        snippets.push({
          paragraphNum: idx + 1,
          before: (start > 0 ? '…' : '') + block.slice(start, pos),
          hit: block.slice(pos, pos + query.length),
          after: block.slice(pos + query.length, end) + (end < block.length ? '…' : ''),
        });
      }
      pos = lower.indexOf(qLower, pos + Math.max(1, qLower.length));
    }
  });

  return { count, snippets };
}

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
  const [searchScope, setSearchScope] = useState<SearchScope>('meta');
  const [fullTextLoading, setFullTextLoading] = useState(false);
  const [fullTextMatches, setFullTextMatches] = useState<FullTextMatch[]>([]);
  const [fullTextScanned, setFullTextScanned] = useState(0);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [order, setOrder] = useState<'desc' | 'asc'>('desc');
  const [groupByVolume, setGroupByVolume] = useState<boolean>(true);
  const [collapsedVolumes, setCollapsedVolumes] = useState<Record<number, boolean>>({});
  const [epubState, setEpubState] = useState<{ bookId: string; text: string } | null>(null);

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

  const readThroughByBook = useMemo(
    () =>
      new Map(
        scopedBooks.map((book) => [
          book.id,
          getReadThrough(book, getBookProgress(readingState, book.id)),
        ])
      ),
    [scopedBooks, readingState]
  );

  const hasAnyReadChapter = useMemo(
    () => Array.from(readThroughByBook.values()).some((n) => n > 0),
    [readThroughByBook]
  );

  // Full-text body search across read or all published chapters
  useEffect(() => {
    const trimmed = query.trim();
    if (!searchOpen || searchScope === 'meta' || !trimmed) {
      setFullTextMatches([]);
      setFullTextLoading(false);
      setFullTextScanned(0);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setFullTextLoading(true);
      const targets: { book: BookDataset; chapter: ChapterItem }[] = [];
      for (const book of scopedBooks) {
        const limit = readThroughByBook.get(book.id) ?? 0;
        for (const ch of book.chapters) {
          if (searchScope === 'read' && ch.chapter > limit) continue;
          targets.push({ book, chapter: ch });
        }
      }

      const found: FullTextMatch[] = [];
      for (const item of targets) {
        if (cancelled) return;
        try {
          const text = item.chapter.content || (await loadChapterContent(item.book.id, item.chapter.chapter));
          if (cancelled) return;
          const res = extractSnippets(text, trimmed);
          if (res.count > 0) {
            found.push({
              book: item.book,
              chapter: item.chapter,
              count: res.count,
              snippets: res.snippets,
            });
          }
        } catch {
          // Ignore single chapter fetch errors during search
        }
      }

      if (cancelled) return;
      found.sort((a, b) =>
        order === 'desc'
          ? b.chapter.chapter - a.chapter.chapter
          : a.chapter.chapter - b.chapter.chapter
      );
      setFullTextScanned(targets.length);
      setFullTextMatches(found);
      setFullTextLoading(false);
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, searchOpen, searchScope, scopedBooks, readThroughByBook, order]);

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
          if (!q || searchScope !== 'meta') return true;
          const canShowSummary = ch.chapter <= (readThroughByBook.get(book.id) ?? 0);
          return (
            ch.title.toLowerCase().includes(q) ||
            (canShowSummary && ch.summary.toLowerCase().includes(q)) ||
            book.novel.title.toLowerCase().includes(q) ||
            (canShowSummary && ch.tags.some((tag) => tag.toLowerCase().includes(q))) ||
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
  }, [activeBook, filter, order, query, readingState, scopedBooks, readThroughByBook, searchScope]);

  const isFullTextMode = searchOpen && searchScope !== 'meta' && query.trim().length > 0;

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
      .filter((group) => group.items.length)
      .sort((a, b) => (order === 'desc' ? b.vol.volume - a.vol.volume : a.vol.volume - b.vol.volume));
  }, [activeBook, canGroupByVolume, filtered, order]);

  const toggleVolumeCollapse = (volNum: number) => {
    setCollapsedVolumes((prev) => ({ ...prev, [volNum]: !prev[volNum] }));
  };

  const handleExportEpub = async (book: BookDataset) => {
    if (epubState) return;
    setEpubState({ bookId: book.id, text: '準備打包電子書…' });
    try {
      await exportBookEpub(book, (loaded, total) => {
        setEpubState({ bookId: book.id, text: `整理第 ${loaded} / ${total} 章…` });
      });
      setEpubState({ bookId: book.id, text: `已匯出《${book.novel.title.split('：')[0]}》EPUB` });
      window.setTimeout(() => setEpubState(null), 2600);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '匯出失敗，請稍後再試';
      setEpubState({ bookId: book.id, text: msg });
      window.setTimeout(() => setEpubState(null), 3200);
    }
  };

  const renderChapterRow = (book: BookDataset, ch: ChapterItem) => {
    const progress = getBookProgress(readingState, book.id);
    const isRead = progress.readChapters.includes(ch.chapter);
    const canShowSummary = ch.chapter <= (readThroughByBook.get(book.id) ?? 0);
    const isBookmarked = progress.bookmarks.includes(ch.chapter);
    const current =
      progress.lastChapter === ch.chapter && (progress.scrollProgress[ch.chapter] ?? 0) < 100;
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
            <span>
              {formatShortDate(ch.publishDate)} · {formatWordCount(ch.wordCount)} · 約 {ch.readingMinutes} 分
            </span>
            <p>{canShowSummary ? ch.summary : '讀至本章後顯示摘要。'}</p>
            {canShowSummary && ch.tags.map((tag) => <span key={tag}>#{tag}　</span>)}
          </div>
        </details>
      </div>
    );
  };

  const exportableBooks = activeBook
    ? [activeBook].filter((b) => b.chapters.length > 0)
    : library.books.filter((b) => b.chapters.length > 0);

  return (
    <main className="page-container catalog">
      <header className="catalog-heading">
        <h1 className="section-title-lg">
          {activeBook ? activeBook.novel.title.split('：')[0] : '全館目錄'}
        </h1>
        <span>
          已讀 {scopedReadCount} / {totalScopedChapters} 章
        </span>
        <button
          type="button"
          className={`toolbar-btn ${searchOpen ? 'is-active' : ''}`}
          aria-label="搜尋章節與正文"
          aria-expanded={searchOpen}
          onClick={() => {
            const next = !searchOpen;
            setSearchOpen(next);
            if (!next) {
              setQuery('');
              setSearchScope('meta');
            }
          }}
        >
          <Search size={18} />
        </button>
      </header>
      <nav className="catalog-books" aria-label="切換作品">
        {[
          { id: 'all', title: '全部作品' },
          ...library.books.map((b) => ({
            id: b.id,
            title: b.novel.title.split('：')[0],
          })),
        ].map((b) => (
          <button
            key={b.id}
            type="button"
            aria-pressed={selectedBookId === b.id}
            onClick={() => onNavigate(b.id === 'all' ? '#/archive' : `#/book/${b.id}/archive`)}
          >
            {b.title}
          </button>
        ))}
      </nav>
      {searchOpen && (
        <div className="catalog-search-box">
          <div className="search-field">
            <Search size={15} />
            <input
              autoFocus
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                searchScope === 'meta'
                  ? '搜尋章名、章號或已讀摘要'
                  : searchScope === 'read'
                    ? '搜尋已讀章節正文（人名、器物、對白）'
                    : '搜尋全部已刊章節正文（人名、地名、典故）'
              }
              aria-label="搜尋章節與正文"
            />
          </div>
          <div className="search-scope-bar" role="group" aria-label="搜尋範圍">
            <button
              type="button"
              aria-pressed={searchScope === 'meta'}
              onClick={() => setSearchScope('meta')}
            >
              章名與摘要
            </button>
            <button
              type="button"
              aria-pressed={searchScope === 'published'}
              onClick={() => setSearchScope('published')}
            >
              已刊正文
            </button>
            {hasAnyReadChapter && (
              <button
                type="button"
                aria-pressed={searchScope === 'read'}
                onClick={() => setSearchScope('read')}
              >
                僅搜已讀正文
              </button>
            )}
          </div>
        </div>
      )}

      {!isFullTextMode && (
        <div className="catalog-options">
          {(['all', 'unread', 'bookmarked'] as const).map((id) => (
            <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
              {id === 'all' ? '全部' : id === 'unread' ? '未讀' : `書籤 ${scopedBookmarkCount}`}
            </button>
          ))}
          <button type="button" onClick={() => setOrder(order === 'desc' ? 'asc' : 'desc')}>
            {order === 'desc' ? '最新 ↓' : '最早 ↑'}
          </button>
        </div>
      )}

      {isFullTextMode ? (
        <section className="fulltext-results" aria-live="polite">
          <div className="fulltext-status">
            {fullTextLoading
              ? '正在檢索正文……'
              : `於 ${fullTextScanned} 章正文找到 ${fullTextMatches.length} 章相符`}
          </div>
          {!fullTextLoading && fullTextMatches.length === 0 ? (
            <div className="empty-state">正文中查無「{query.trim()}」相關段落</div>
          ) : (
            <div className="fulltext-list">
              {fullTextMatches.map((item) => (
                <button
                  type="button"
                  key={`${item.book.id}-${item.chapter.chapter}`}
                  className="fulltext-card"
                  onClick={() => onOpenChapter(item.book.id, item.chapter.chapter)}
                >
                  <div className="fulltext-card-head">
                    <span>
                      {!activeBook && <small>{item.book.novel.title.split('：')[0]} · </small>}
                      第 {toChineseNumeral(item.chapter.chapter)} 章　{item.chapter.title}
                    </span>
                    <span className="fulltext-count">{item.count} 處</span>
                  </div>
                  {item.snippets.map((sn, idx) => (
                    <p className="fulltext-snippet" key={idx}>
                      <span className="fulltext-para-tag">第{sn.paragraphNum}段</span>
                      {sn.before}
                      <mark className="search-hit">{sn.hit}</mark>
                      {sn.after}
                    </p>
                  ))}
                </button>
              ))}
            </div>
          )}
        </section>
      ) : canGroupByVolume && groupByVolume && volumeGroups.length ? (
        <div className="volume-archive-stack">
          {volumeGroups.map(({ vol, items }) => (
            <section className="volume-group-panel" key={vol.volume}>
              <button
                type="button"
                className="volume-group-header"
                onClick={() => toggleVolumeCollapse(vol.volume)}
                aria-expanded={!collapsedVolumes[vol.volume]}
              >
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
          {filtered.length ? (
            filtered.map(({ book, chapter }) => renderChapterRow(book, chapter))
          ) : (
            <div className="empty-state">沒有符合條件的章節</div>
          )}
        </div>
      )}

      <div className="catalog-footer">
        <div className="catalog-footer-left">
          {canGroupByVolume && (
            <button type="button" className="text-link" onClick={() => setGroupByVolume(!groupByVolume)}>
              {groupByVolume ? '切換為平鋪目錄' : '按卷分組'}
            </button>
          )}
          {exportableBooks.map((book) => (
            <button
              key={book.id}
              type="button"
              className="text-link epub-export-btn"
              disabled={Boolean(epubState)}
              onClick={() => void handleExportEpub(book)}
              title={`將《${book.novel.title}》目前已發佈章節打包為標準 EPUB 電子書`}
            >
              <BookDown size={15} />
              <span>
                {epubState?.bookId === book.id
                  ? epubState.text
                  : activeBook
                    ? '匯出本書 EPUB'
                    : `匯出《${book.novel.title.split('：')[0]}》EPUB`}
              </span>
            </button>
          ))}
        </div>
        <a href={activeBook?.rssFile ?? './rss.xml'} className="inline-rss-anchor">
          <Rss size={14} /> 訂閱{activeBook ? '本書' : '全館'}
        </a>
      </div>
      <details className="shelf-details">
        <summary>連載統計與下次更新</summary>
        <p>
          累積 {formatWordCount(totalScopedWords)} · 已讀{' '}
          {Math.round((scopedReadCount / (totalScopedChapters || 1)) * 100)}%
        </p>
        {scopedBooks.map((book) => {
          const next = book.scheduled[0];
          return (
            next && (
              <p key={book.id}>
                {book.novel.title.split('：')[0]} · 第{next.chapter}章 ·{' '}
                {formatTaiwanDate(next.publishDate)} · 待刊 {book.scheduled.length} 章
              </p>
            )
          );
        })}
      </details>
    </main>
  );
};
