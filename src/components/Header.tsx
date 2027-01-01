import React from 'react';
import { BookOpen, Compass, Download, List, Moon, Rss, ScrollText, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/novel';

export type RouteView = 'home' | 'reader' | 'archive' | 'about' | 'portable';

interface HeaderProps {
  siteName: string;
  siteTagline: string;
  bookCount: number;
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
  bookCount,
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
            緣
          </span>
          <span className="brand-text">
            <span className="brand-title">{siteName}</span>
            <span className="brand-tagline">
              {siteTagline}・館藏 {bookCount} 冊
            </span>
          </span>
        </button>

        <nav className="site-nav" aria-label="主導覽列">
          <button
            type="button"
            className={`nav-link ${activeView === 'home' ? 'is-active' : ''}`}
            onClick={() => onNavigate('#/')}
          >
            <BookOpen size={15} strokeWidth={1.6} />
            <span>書架</span>
          </button>
          <button
            type="button"
            className={`nav-link ${activeView === 'archive' ? 'is-active' : ''}`}
            onClick={() => onNavigate('#/archive')}
          >
            <List size={15} strokeWidth={1.6} />
            <span>全館目錄</span>
          </button>
          <button
            type="button"
            className={`nav-link ${activeView === 'about' ? 'is-active' : ''}`}
            onClick={() => onNavigate('#/about')}
          >
            <Compass size={15} strokeWidth={1.6} />
            <span>關於書屋</span>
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
          <button type="button" className={`icon-link${activeView === 'portable' ? ' is-active' : ''}`}
            onClick={() => onNavigate('#/shelf')} title="隨身書架" aria-label="隨身書架"
            aria-current={activeView === 'portable' ? 'page' : undefined}>
            <Download size={15} strokeWidth={1.7} />
          </button>
          <a
            href="./rss.xml"
            target="_blank"
            rel="noreferrer"
            className="icon-link"
            title="全館每日連載訂閱源"
            aria-label="全館訂閱"
          >
            <Rss size={15} strokeWidth={1.7} />
          </a>
        </div>
      </div>
    </header>
  );
};
