import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import rawLibrary from './generated/library-data.json';
import type {
  LibraryDataset,
  LibraryReadingState,
  ReaderPreferences,
  ReadingPosition,
  ReadingMark,
  ThemeMode,
} from './types/novel';
import { toChineseNumeral } from './utils/format';
import {
  getBookProgress,
  loadLibraryReadingState,
  loadPreferences,
  persistReadingBackup,
  saveLibraryReadingState,
  savePreferences,
} from './utils/storage';
import { AboutView } from './components/AboutView';
import { ArchiveView } from './components/ArchiveView';
import { Header, type RouteView } from './components/Header';
import { HomeView } from './components/HomeView';
import { ReaderView } from './components/ReaderView';
import { PortableShelf } from './components/PortableShelf';
import { useReadingSync } from './components/useReadingSync';
import { mergeBackup } from './utils/readingBackup';
import { markKey } from './utils/readingMarks';

const library = rawLibrary as unknown as LibraryDataset;

interface ParsedRoute {
  view: RouteView;
  bookId?: string;
  chapterNum?: number;
  passageBlock?: number;
  passageKind?: ReadingMark['kind'];
  atEnd?: boolean;
}

function parseHash(hash: string): ParsedRoute {
  const cleaned = hash.replace(/^#/, '') || '/';

  const bookChapter = cleaned.match(/^\/book\/([^/]+)\/chapter\/(\d+)/);
  if (bookChapter) {
    const query = new URLSearchParams(cleaned.split('?')[1]);
    const block = query.get('passage');
    const kind = query.get('kind');
    return {
      atEnd: query.get('edge') === 'end',
      passageBlock: block !== null && /^\d+$/.test(block) ? Number(block) : undefined,
      passageKind: kind === 'quote' || kind === 'paragraph' ? kind : undefined,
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
  if (cleaned === '/shelf') return { view: 'portable' };
  return { view: 'home' };
}

const THEME_CYCLE: ThemeMode[] = ['paper', 'sepia', 'night'];

export const App: React.FC = () => {
  const [route, setRoute] = useState<ParsedRoute>(() => parseHash(window.location.hash));
  const [session, setSession] = useState(0);
  const [preferences, setPreferences] = useState<ReaderPreferences>(() => loadPreferences());
  const [readingState, setReadingState] = useState<LibraryReadingState>(() =>
    loadLibraryReadingState()
  );
  const readingSync = useReadingSync(readingState, setReadingState);

  useEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    const onHashChange = () => {
      setSession(n => n + 1);
      setRoute(parseHash(window.location.hash));
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      history.scrollRestoration = previous;
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', preferences.theme);
    document.documentElement.dataset.nightTone = preferences.nightTone;
    savePreferences(preferences);
  }, [preferences]);

  useLayoutEffect(() => {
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
    } else if (route.view === 'portable') {
      document.title = `隨身書架｜${library.siteName}`;
    } else if (route.view === 'about') {
      document.title = `世界觀與排程｜${library.siteName}`;
    } else {
      document.title = `${library.siteName}｜每日雙書連載小說館`;
    }
  }, [route.view, route.bookId, activeBook, activeChapter]);

  const navigate = useCallback((hash: string) => {
    if (window.location.hash === hash) {
      setSession(n => n + 1);
      setRoute(parseHash(hash));
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    window.location.hash = hash;
  }, []);

  const openChapter = useCallback(
    (bookId: string, chapterNum: number) => navigate(`#/book/${bookId}/chapter/${chapterNum}`),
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

  const openMark = useCallback((bookId: string, mark: ReadingMark) => {
    navigate(`#/book/${bookId}/chapter/${mark.chapter}?passage=${mark.block}&kind=${mark.kind}`);
  }, [navigate]);

  const updateMark = useCallback((bookId: string, mark: ReadingMark, remove = false) => {
    setReadingState(previous => {
      const current = getBookProgress(previous, bookId);
      const key = markKey(mark);
      const marks = current.marks ?? [];
      const existing = marks.some(item => markKey(item) === key);
      if (existing === !remove) return previous;
      return {
        ...previous,
        byBook: {
          ...previous.byBook,
          [bookId]: { ...current, marks: remove ? marks.filter(item => markKey(item) !== key) : [...marks, mark] },
        },
      };
    });
  }, []);

  function importBackup(incoming: LibraryReadingState, settings?: ReaderPreferences) {
    const merged = mergeBackup(readingState, incoming);
    persistReadingBackup(merged, settings);
    setReadingState(merged);
    if (settings) setPreferences(settings);
  }

  const passage = activeBook && route.passageKind
    ? getBookProgress(readingState, activeBook.id).marks?.find(mark =>
      mark.chapter === activeChapter?.chapter && mark.kind === route.passageKind && mark.block === route.passageBlock)
    : undefined;

  const handlePosition = useCallback(
    (bookId: string, chapterNum: number, position?: ReadingPosition) => {
      setReadingState(prev => {
        const current = getBookProgress(prev, bookId);
        const finished = position?.percent === 100 && !current.readChapters.includes(chapterNum);
        return {
          lastBookId: bookId,
          byBook: {
            ...prev.byBook,
            [bookId]: {
              ...current,
              lastChapter: chapterNum,
              readChapters: finished ? [...current.readChapters, chapterNum] : current.readChapters,
              ...(position && {
                scrollProgress: { ...current.scrollProgress, [chapterNum]: position.percent },
                positions: { ...current.positions, [chapterNum]: position },
              }),
            },
          },
        };
      });
    }, []
  );

  return (
    <div className="app-root">
      {preferences.texture && <div className="paper-grain" aria-hidden="true" />}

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
            key={session}
            library={library}
            book={activeBook}
            chapter={activeChapter}
            preferences={preferences}
            readingState={readingState}
            onUpdatePreferences={handleUpdatePreferences}
            onOpenChapter={openChapter}
            onToggleBookmark={handleToggleBookmark}
            onPosition={handlePosition}
            onSaveMark={updateMark}
            passage={passage}
            atEnd={route.atEnd}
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

        {route.view === 'portable' && (
          <PortableShelf sync={readingSync} books={library.books} readingState={readingState} preferences={preferences}
            openChapter={openChapter} openMark={openMark}
            removeMark={(bookId, mark) => updateMark(bookId, mark, true)} importBackup={importBackup} />
        )}

        {route.view === 'about' && (
          <AboutView
            library={library}
            readingState={readingState}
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
            <button type="button" onClick={() => navigate('#/shelf')}>
              隨身書架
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
