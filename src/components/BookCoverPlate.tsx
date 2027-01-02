import React from 'react';
import type { CoverTheme, NovelInfo } from '../types/novel';

interface BookCoverPlateProps {
  novel: NovelInfo;
  chapterCount: number;
  coverTheme: CoverTheme;
  editionLabel: string;
  sealText: string;
  compact?: boolean;
}

const BOOK_COVER_IMAGES: Record<string, string> = {
  'seventh-lamp-of-bailu': './covers/seventh-lamp-of-bailu.jpg',
  'hanmo-bianju': './covers/hanmo-bianju.jpg',
  'altar-hero': './covers/altar-hero.jpg',
};

export const BookCoverPlate: React.FC<BookCoverPlateProps> = ({
  novel,
  chapterCount,
  coverTheme,
  editionLabel,
  sealText,
  compact = false,
}) => {
  const coverImage = BOOK_COVER_IMAGES[novel.id];

  if (coverImage) {
    return (
      <div
        className={`book-plate is-theme-${coverTheme} has-cover-image ${compact ? 'is-compact' : ''}`}
        aria-label={`書封：${novel.title}`}
      >
        <div className="book-plate-spine" aria-hidden="true" />
        <img
          src={coverImage}
          alt={`《${novel.title}》正式書封`}
          className="book-plate-cover-img"
          loading="lazy"
        />
      </div>
    );
  }

  const colonIdx = novel.title.indexOf('：');
  const mainTitle = colonIdx > 0 ? novel.title.slice(0, colonIdx) : novel.title;
  const subTitle = colonIdx > 0 ? novel.title.slice(colonIdx + 1) : '';

  return (
    <div
      className={`book-plate is-theme-${coverTheme} ${compact ? 'is-compact' : ''}`}
      aria-label={`書封：${novel.title}`}
    >
      <div className="book-plate-spine" aria-hidden="true" />
      <div className="book-plate-frame">
        <div className="book-plate-top">
          <span className="book-plate-edition">{editionLabel}</span>
          <span className="book-plate-count">已刊 {chapterCount} 回</span>
        </div>

        <div className="book-plate-center">
          <div className={`book-plate-title-box ${subTitle ? 'has-sub' : ''}`}>
            <h2 className="book-plate-vertical-title">{mainTitle}</h2>
            {subTitle && (
              <span className="book-plate-vertical-sub">{subTitle}</span>
            )}
          </div>

          {coverTheme === 'indigo-amber' ? (
            <svg
              className="book-plate-artwork"
              viewBox="0 0 120 140"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              {/* Heroic sunburst rays behind stuck sword */}
              <circle cx="60" cy="48" r="26" stroke="var(--cover-accent-glow)" strokeWidth="0.9" opacity="0.35" strokeDasharray="3 4" />
              {/* Sword pommel, grip, crossguard, blade */}
              <circle cx="60" cy="18" r="4" stroke="var(--cover-accent-glow)" strokeWidth="1.4" />
              <line x1="60" y1="22" x2="60" y2="38" stroke="var(--cover-accent-glow)" strokeWidth="2.2" />
              <path d="M40 38 Q60 33 80 38" stroke="var(--cover-accent-glow)" strokeWidth="2" fill="none" />
              <path d="M55 38 L56 76 L64 76 L65 38 Z" stroke="currentColor" strokeWidth="1.3" fill="rgba(232, 198, 130, 0.14)" />
              <line x1="60" y1="38" x2="60" y2="76" stroke="currentColor" strokeWidth="0.9" opacity="0.55" />
              {/* Chunky 2-ton granite altar block stubbornly attached! */}
              <path d="M24 76 L96 76 L102 114 L18 114 Z" stroke="currentColor" strokeWidth="1.5" fill="rgba(232, 198, 130, 0.08)" />
              <line x1="28" y1="86" x2="92" y2="86" stroke="currentColor" strokeWidth="0.9" opacity="0.45" />
              <line x1="34" y1="98" x2="54" y2="98" stroke="currentColor" strokeWidth="0.9" opacity="0.4" />
              <line x1="72" y1="102" x2="88" y2="96" stroke="currentColor" strokeWidth="0.9" opacity="0.4" />
              <line x1="14" y1="118" x2="106" y2="118" stroke="currentColor" strokeWidth="1" opacity="0.35" />
            </svg>
          ) : coverTheme === 'cinnabar-scroll' ? (
            <svg
              className="book-plate-artwork"
              viewBox="0 0 120 140"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              {/* Outer Han cloud-bronze halo */}
              <circle cx="62" cy="70" r="44" stroke="currentColor" strokeWidth="0.9" opacity="0.28" strokeDasharray="3 4" />
              {/* Bamboo slips (簡牘) */}
              <rect x="26" y="28" width="12" height="84" rx="1.5" stroke="currentColor" strokeWidth="1.2" opacity="0.88" />
              <rect x="43" y="24" width="12" height="92" rx="1.5" stroke="currentColor" strokeWidth="1.2" opacity="0.92" />
              <rect x="60" y="28" width="12" height="84" rx="1.5" stroke="currentColor" strokeWidth="1.2" opacity="0.88" />
              <rect x="77" y="34" width="12" height="72" rx="1.5" stroke="currentColor" strokeWidth="1.2" opacity="0.8" />
              {/* Silk binding cords (韋編) */}
              <line x1="22" y1="45" x2="93" y2="45" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
              <line x1="22" y1="95" x2="93" y2="95" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
              {/* Subtle vertical brush marks inside slips */}
              <line x1="32" y1="53" x2="32" y2="87" stroke="currentColor" strokeWidth="0.9" opacity="0.45" strokeDasharray="5 4" />
              <line x1="49" y1="51" x2="49" y2="88" stroke="currentColor" strokeWidth="0.9" opacity="0.55" strokeDasharray="6 3" />
              <line x1="66" y1="53" x2="66" y2="86" stroke="currentColor" strokeWidth="0.9" opacity="0.45" strokeDasharray="4 4" />
              {/* Bronze tally / ring pommel sword silhouette accent */}
              <circle cx="96" cy="28" r="6.5" stroke="var(--cover-accent-glow)" strokeWidth="1.3" opacity="0.9" />
              <line x1="96" y1="35" x2="96" y2="112" stroke="var(--cover-accent-glow)" strokeWidth="1.4" opacity="0.82" />
              <line x1="90" y1="46" x2="102" y2="46" stroke="var(--cover-accent-glow)" strokeWidth="1.5" opacity="0.85" />
            </svg>
          ) : (
            <svg
              className="book-plate-artwork"
              viewBox="0 0 120 140"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <line x1="60" y1="6" x2="60" y2="26" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
              <circle cx="60" cy="28" r="3" stroke="currentColor" strokeWidth="1.2" />
              <path d="M42 36 C48 29, 72 29, 78 36 Z" stroke="currentColor" strokeWidth="1.3" fill="none" />
              <line x1="38" y1="36" x2="82" y2="36" stroke="currentColor" strokeWidth="1.4" />
              <path
                d="M44 36 C36 56, 36 84, 46 102 L74 102 C84 84, 84 56, 76 36"
                stroke="currentColor"
                strokeWidth="1.3"
                fill="none"
              />
              <line x1="60" y1="36" x2="60" y2="102" stroke="currentColor" strokeWidth="0.7" opacity="0.3" />
              <circle cx="60" cy="70" r="18" fill="var(--lantern-glow)" opacity="0.22" />
              <path
                d="M60 55 C65 63, 66 72, 60 78 C54 72, 55 63, 60 55 Z"
                fill="var(--lantern-flame)"
                opacity="0.88"
              />
              <line x1="40" y1="102" x2="80" y2="102" stroke="currentColor" strokeWidth="1.4" />
              <path d="M46 102 L42 112 L78 112 L74 102" stroke="currentColor" strokeWidth="1.2" fill="none" />
              <line x1="34" y1="116" x2="86" y2="116" stroke="currentColor" strokeWidth="0.9" opacity="0.4" />
            </svg>
          )}
        </div>

        <div className="book-plate-bottom">
          <div className="book-plate-author">{novel.author}</div>
          <span className="book-plate-seal" aria-hidden="true">
            {sealText}
          </span>
        </div>
      </div>
    </div>
  );
};
