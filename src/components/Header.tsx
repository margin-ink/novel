import React from 'react';
import { BookOpen, Compass, List, Moon, Rss, Sun, ScrollText } from 'lucide-react';
import type { ThemeMode } from '../types/novel';

export type RouteView = 'home' | 'reader' | 'archive' | 'about';

interface HeaderProps {
  siteName: string;
  siteTagline: string;
  activeView: RouteView;
  theme: ThemeMode;
  onNavigate: (hash: string) => void;
  onCycleTheme: () => void;
}

const THEME_LABELS: Record<ThemeMode, string> = {
  paper: '宣紙',
  sepia: '古卷',
  night: '夜燈',
};

export const Header: React.FC<HeaderProps> = ({
  siteName,
  siteTagline,
  activeView,
  theme,
  onNavigate,
  onCycleTheme,
}) => {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <button
          type="button"
          className="brand-button"
          onClick={() => onNavigate('#/')}
          aria-label={`${siteName} 返回首頁`}
        >
          <span className="brand-seal" aria-hidden="true">
            墨
          </span>
          <span className="brand-text">
            <span className="brand-title">{siteName}</span>
            <span className="brand-tagline">{siteTagline}</span>
          </span>
        </button>

        <nav className="site-nav" aria-label="主導覽列">
          <button
            type="button"
            className={`nav-link ${activeView === 'home' ? 'is-active' : ''}`}
            onClick={() => onNavigate('#/')}
          >
            <BookOpen size={15} strokeWidth={1.6} />
            <span>今日推送</span>
          </button>
          <button
            type="button"
            className={`nav-link ${activeView === 'archive' ? 'is-active' : ''}`}
            onClick={() => onNavigate('#/archive')}
          >
            <List size={15} strokeWidth={1.6} />
            <span>章節目錄</span>
          </button>
          <button
            type="button"
            className={`nav-link ${activeView === 'about' ? 'is-active' : ''}`}
            onClick={() => onNavigate('#/about')}
          >
            <Compass size={15} strokeWidth={1.6} />
            <span>世界觀與排程</span>
          </button>
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="theme-pill"
            onClick={onCycleTheme}
            title="切換閱讀紙色（日間宣紙／護眼古卷／深夜書房）"
          >
            {theme === 'night' ? (
              <Moon size={14} strokeWidth={1.7} />
            ) : theme === 'sepia' ? (
              <ScrollText size={14} strokeWidth={1.7} />
            ) : (
              <Sun size={14} strokeWidth={1.7} />
            )}
            <span>{THEME_LABELS[theme]}</span>
          </button>
          <a
            href="./rss.xml"
            target="_blank"
            rel="noreferrer"
            className="icon-link"
            title="RSS 每日連載訂閱源"
            aria-label="RSS 訂閱"
          >
            <Rss size={15} strokeWidth={1.7} />
          </a>
        </div>
      </div>
    </header>
  );
};
