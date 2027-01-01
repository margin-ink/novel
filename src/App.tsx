import React, { useCallback, useEffect, useMemo, useState } from 'react';
import rawDataset from './generated/novel-data.json';
import type { NovelDataset, ReaderPreferences, ReadingState, ThemeMode } from './types/novel';
import { toChineseNumeral } from './utils/format';
import {
  loadPreferences,
  loadReadingState,
  savePreferences,
  saveReadingState,
} from './utils/storage';
import { AboutView } from './components/AboutView';
import { ArchiveView } from './components/ArchiveView';
import { Header, type RouteView } from './components/Header';
import { HomeView } from './components/HomeView';
import { ReaderView } from './components/ReaderView';

const dataset = rawDataset as unknown as NovelDataset;

interface ParsedRoute {
  view: RouteView;
  chapterNum?: number;
}

function parseHash(hash: string): ParsedRoute {
  const cleaned = hash.replace(/^#/, '') || '/';
  const chapterMatch = cleaned.match(/^\/chapter\/(\d+)/);
  if (chapterMatch) {
    return { view: 'reader', chapterNum: Number(chapterMatch[1]) };
  }
  if (cleaned.startsWith('/archive')) {
    return { view: 'archive' };
  }
  if (cleaned.startsWith('/about')) {
    return { view: 'about' };
  }
  return { view: 'home' };
}

const THEME_CYCLE: ThemeMode[] = ['paper', 'sepia', 'night'];

export const App: React.FC = () => {
  const [route, setRoute] = useState<ParsedRoute>(() => parseHash(window.location.hash));
  const [preferences, setPreferences] = useState<ReaderPreferences>(() => loadPreferences());
  const [readingState, setReadingState] = useState<ReadingState>(() => loadReadingState());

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
    saveReadingState(readingState);
  }, [readingState]);

  const activeChapter = useMemo(() => {
    if (route.view !== 'reader') return null;
    const found = dataset.chapters.find((c) => c.chapter === route.chapterNum);
    return found || dataset.chapters[dataset.chapters.length - 1] || null;
  }, [route]);

  useEffect(() => {
    if (route.view === 'reader' && activeChapter) {
      document.title = `第${toChineseNumeral(activeChapter.chapter)}章：${activeChapter.title}｜${dataset.siteName}`;
    } else if (route.view === 'archive') {
      document.title = `章節目錄｜${dataset.novel.title}｜${dataset.siteName}`;
    } else if (route.view === 'about') {
      document.title = `世界觀與排程｜${dataset.siteName}`;
    } else {
      document.title = `${dataset.siteName}｜${dataset.novel.title}・每日推送`;
    }
  }, [route.view, activeChapter]);

  const navigate = useCallback((hash: string) => {
    if (window.location.hash === hash) {
      setRoute(parseHash(hash));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.location.hash = hash;
  }, []);

  const openChapter = useCallback(
    (chapterNum: number) => {
      setReadingState((prev) => ({
        ...prev,
        lastChapter: chapterNum,
      }));
      navigate(`#/chapter/${chapterNum}`);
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

  const handleToggleBookmark = useCallback((chapterNum: number) => {
    setReadingState((prev) => {
      const exists = prev.bookmarks.includes(chapterNum);
      const bookmarks = exists
        ? prev.bookmarks.filter((n) => n !== chapterNum)
        : [...prev.bookmarks, chapterNum];
      return { ...prev, bookmarks };
    });
  }, []);

  const handleMarkRead = useCallback((chapterNum: number) => {
    setReadingState((prev) => {
      if (prev.readChapters.includes(chapterNum)) return prev;
      return {
        ...prev,
        readChapters: [...prev.readChapters, chapterNum],
      };
    });
  }, []);

  const handleUpdateScroll = useCallback((chapterNum: number, percent: number) => {
    setReadingState((prev) => {
      const prevPct = prev.scrollProgress[chapterNum] ?? 0;
      if (Math.abs(percent - prevPct) < 5) return prev;
      return {
        ...prev,
        lastChapter: chapterNum,
        scrollProgress: {
          ...prev.scrollProgress,
          [chapterNum]: percent,
        },
      };
    });
  }, []);

  return (
    <div className="app-root">
      <div className="paper-grain" aria-hidden="true" />

      <Header
        siteName={dataset.siteName}
        siteTagline={dataset.siteTagline}
        activeView={route.view}
        theme={preferences.theme}
        onNavigate={navigate}
        onCycleTheme={handleCycleTheme}
      />

      <div className="app-content">
        {route.view === 'home' && (
          <HomeView
            dataset={dataset}
            readingState={readingState}
            onOpenChapter={openChapter}
            onToggleBookmark={handleToggleBookmark}
            onNavigate={navigate}
          />
        )}

        {route.view === 'reader' && activeChapter && (
          <ReaderView
            dataset={dataset}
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
            dataset={dataset}
            readingState={readingState}
            onOpenChapter={openChapter}
          />
        )}

        {route.view === 'about' && (
          <AboutView dataset={dataset} onOpenChapter={openChapter} />
        )}
      </div>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="footer-brand">
            <span className="brand-seal is-small" aria-hidden="true">
              墨
            </span>
            <div>
              <div className="footer-title">
                {dataset.siteName} · 《{dataset.novel.title}》
              </div>
              <div className="footer-sub">
                {dataset.schedule.label}（基準日期 {dataset.todayDate}）
              </div>
            </div>
          </div>

          <div className="footer-links">
            <button type="button" onClick={() => navigate('#/')}>
              今日推送
            </button>
            <button type="button" onClick={() => navigate('#/archive')}>
              章節目錄
            </button>
            <button type="button" onClick={() => navigate('#/about')}>
              世界觀與排程
            </button>
            <a href="./rss.xml" target="_blank" rel="noreferrer">
              RSS 訂閱
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
