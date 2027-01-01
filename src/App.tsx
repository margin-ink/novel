import React, { useCallback, useEffect, useMemo, useState } from 'react';
import rawLibrary from './generated/library-data.json';
import type {
  LibraryDataset,
  LibraryReadingState,
  ReaderPreferences,
  ThemeMode,
} from './types/novel';
import { toChineseNumeral } from './utils/format';
import {
  getBookProgress,
  loadLibraryReadingState,
  loadPreferences,
  saveLibraryReadingState,
  savePreferences,
} from './utils/storage';
import { AboutView } from './components/AboutView';
import { ArchiveView } from './components/ArchiveView';
import { Header, type RouteView } from './components/Header';
import { HomeView } from './components/HomeView';
import { ReaderView } from './components/ReaderView';

const library = rawLibrary as unknown as LibraryDataset;

interface ParsedRoute {
  view: RouteView;
  bookId?: string;
  chapterNum?: number;
}

function parseHash(hash: string): ParsedRoute {
  const cleaned = hash.replace(/^#/, '') || '/';

  const bookChapter = cleaned.match(/^\/book\/([^/]+)\/chapter\/(\d+)/);
  if (bookChapter) {
    return {
      view: 'reader',
      bookId: decodeURIComponent(bookChapter[1]),
      chapterNum: Number(bookChapter[2]),
    };
  }

  const bookArchive = cleaned.match(/^\/book\/([^/]+)\/archive/);
  if (bookArchive) {
    return { view: 'archive', bookId: decodeURIComponent(bookArchive[1]) };
  }

  const bookAbout = cleaned.match(/^\/book\/([^/]+)\/about/);
  if (bookAbout) {
    return { view: 'about', bookId: decodeURIComponent(bookAbout[1]) };
  }

  // Legacy single-book chapter URL compatibility (#/chapter/5 -> first book)
  const legacyChapter = cleaned.match(/^\/chapter\/(\d+)/);
  if (legacyChapter) {
    return {
      view: 'reader',
      bookId: library.books[0]?.id,
      chapterNum: Number(legacyChapter[1]),
    };
  }

  if (cleaned.startsWith('/archive')) {
    return { view: 'archive', bookId: 'all' };
  }
  if (cleaned.startsWith('/about')) {
    return { view: 'about', bookId: library.books[0]?.id };
  }
  return { view: 'home' };
}

const THEME_CYCLE: ThemeMode[] = ['paper', 'sepia', 'night'];

export const App: React.FC = () => {
  const [route, setRoute] = useState<ParsedRoute>(() => parseHash(window.location.hash));
  const [preferences, setPreferences] = useState<ReaderPreferences>(() => loadPreferences());
  const [readingState, setReadingState] = useState<LibraryReadingState>(() =>
    loadLibraryReadingState()
  );

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', preferences.theme);
    savePreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    saveLibraryReadingState(readingState);
  }, [readingState]);

  const activeBook = useMemo(() => {
    if (!route.bookId || route.bookId === 'all') return library.books[0] || null;
    return library.books.find((b) => b.id === route.bookId) || library.books[0] || null;
  }, [route.bookId]);

  const activeChapter = useMemo(() => {
    if (route.view !== 'reader' || !activeBook) return null;
    const found = activeBook.chapters.find((c) => c.chapter === route.chapterNum);
    return found || activeBook.chapters[activeBook.chapters.length - 1] || null;
  }, [route.view, route.chapterNum, activeBook]);

  useEffect(() => {
    if (route.view === 'reader' && activeBook && activeChapter) {
      document.title = `第${toChineseNumeral(activeChapter.chapter)}章：${activeChapter.title}｜${activeBook.novel.title}｜${library.siteName}`;
    } else if (route.view === 'archive') {
      document.title =
        route.bookId && route.bookId !== 'all' && activeBook
          ? `目錄｜${activeBook.novel.title}｜${library.siteName}`
          : `全館目錄｜${library.siteName}`;
    } else if (route.view === 'about') {
      document.title = `世界觀與排程｜${library.siteName}`;
    } else {
      document.title = `${library.siteName}｜每日雙書連載小說館`;
    }
  }, [route.view, route.bookId, activeBook, activeChapter]);

  const navigate = useCallback((hash: string) => {
    if (window.location.hash === hash) {
      setRoute(parseHash(hash));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.location.hash = hash;
  }, []);

  const openChapter = useCallback(
    (bookId: string, chapterNum: number) => {
      setReadingState((prev) => {
        const current = getBookProgress(prev, bookId);
        return {
          ...prev,
          lastBookId: bookId,
          byBook: {
            ...prev.byBook,
            [bookId]: {
              ...current,
              lastChapter: chapterNum,
            },
          },
        };
      });
      navigate(`#/book/${bookId}/chapter/${chapterNum}`);
    },
    [navigate]
  );

  const handleUpdatePreferences = useCallback((patch: Partial<ReaderPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleCycleTheme = useCallback(() => {
    setPreferences((prev) => {
      const idx = THEME_CYCLE.indexOf(prev.theme);
      const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
      return { ...prev, theme: next };
    });
  }, []);

  const handleToggleBookmark = useCallback((bookId: string, chapterNum: number) => {
    setReadingState((prev) => {
      const current = getBookProgress(prev, bookId);
      const exists = current.bookmarks.includes(chapterNum);
      const bookmarks = exists
        ? current.bookmarks.filter((n) => n !== chapterNum)
        : [...current.bookmarks, chapterNum];
      return {
        ...prev,
        byBook: {
          ...prev.byBook,
          [bookId]: {
            ...current,
            bookmarks,
          },
        },
      };
    });
  }, []);

  const handleMarkRead = useCallback((bookId: string, chapterNum: number) => {
    setReadingState((prev) => {
      const current = getBookProgress(prev, bookId);
      if (current.readChapters.includes(chapterNum)) return prev;
      return {
        ...prev,
        byBook: {
          ...prev.byBook,
          [bookId]: {
            ...current,
            readChapters: [...current.readChapters, chapterNum],
          },
        },
      };
    });
  }, []);

  const handleUpdateScroll = useCallback(
    (bookId: string, chapterNum: number, percent: number) => {
      setReadingState((prev) => {
        const current = getBookProgress(prev, bookId);
        const prevPct = current.scrollProgress[chapterNum] ?? 0;
        if (Math.abs(percent - prevPct) < 5) return prev;
        return {
          ...prev,
          lastBookId: bookId,
          byBook: {
            ...prev.byBook,
            [bookId]: {
              ...current,
              lastChapter: chapterNum,
              scrollProgress: {
                ...current.scrollProgress,
                [chapterNum]: percent,
              },
            },
          },
        };
      });
    },
    []
  );

  return (
    <div className="app-root">
      <div className="paper-grain" aria-hidden="true" />

      {route.view !== 'reader' && (
        <Header
          siteName={library.siteName}
          siteTagline={library.siteTagline}
          bookCount={library.stats.bookCount}
          activeView={route.view}
          theme={preferences.theme}
          onNavigate={navigate}
          onCycleTheme={handleCycleTheme}
        />
      )}

      <div className="app-content">
        {route.view === 'home' && (
          <HomeView
            library={library}
            readingState={readingState}
            onOpenChapter={openChapter}
            onToggleBookmark={handleToggleBookmark}
            onNavigate={navigate}
          />
        )}

        {route.view === 'reader' && activeBook && activeChapter && (
          <ReaderView
            library={library}
            book={activeBook}
            chapter={activeChapter}
            preferences={preferences}
            readingState={readingState}
            onUpdatePreferences={handleUpdatePreferences}
            onOpenChapter={openChapter}
            onToggleBookmark={handleToggleBookmark}
            onMarkRead={handleMarkRead}
            onUpdateScroll={handleUpdateScroll}
            onNavigate={navigate}
          />
        )}

        {route.view === 'archive' && (
          <ArchiveView
            library={library}
            initialBookId={route.bookId || 'all'}
            readingState={readingState}
            onOpenChapter={openChapter}
            onNavigate={navigate}
          />
        )}

        {route.view === 'about' && (
          <AboutView
            library={library}
            initialBookId={route.bookId}
            onOpenChapter={openChapter}
            onNavigate={navigate}
          />
        )}
      </div>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="footer-brand">
            <span className="brand-seal is-small" aria-hidden="true">
              緣
            </span>
            <div>
              <div className="footer-title">
                {library.siteName} · 館藏 {library.stats.bookCount} 部連載作品
              </div>
              <div className="footer-sub">
                {library.siteTagline}
              </div>
            </div>
          </div>

          <div className="footer-links">
            <button type="button" onClick={() => navigate('#/')}>
              書架
            </button>
            <button type="button" onClick={() => navigate('#/archive')}>
              全館目錄
            </button>
            <button type="button" onClick={() => navigate('#/about')}>
              關於書屋
            </button>
            <a href="./rss.xml" target="_blank" rel="noreferrer">
              全館訂閱
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
