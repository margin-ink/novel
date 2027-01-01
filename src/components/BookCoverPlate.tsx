import React from 'react';
import type { NovelInfo } from '../types/novel';

interface BookCoverPlateProps {
  novel: NovelInfo;
  chapterCount: number;
}

export const BookCoverPlate: React.FC<BookCoverPlateProps> = ({ novel, chapterCount }) => {
  return (
    <div className="book-plate" aria-label={`書封：${novel.title}`}>
      <div className="book-plate-spine" aria-hidden="true" />
      <div className="book-plate-frame">
        <div className="book-plate-top">
          <span className="book-plate-edition">每日連載・卷之一</span>
          <span className="book-plate-count">已刊 {chapterCount} 回</span>
        </div>

        <div className="book-plate-center">
          <div className="book-plate-title-box">
            <h2 className="book-plate-vertical-title">{novel.title}</h2>
          </div>

          <svg
            className="book-plate-lantern"
            viewBox="0 0 120 140"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Hanging cord */}
            <line x1="60" y1="6" x2="60" y2="26" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
            <circle cx="60" cy="28" r="3" stroke="currentColor" strokeWidth="1.2" />
            {/* Lantern top cap */}
            <path d="M42 36 C48 29, 72 29, 78 36 Z" stroke="currentColor" strokeWidth="1.3" fill="none" />
            <line x1="38" y1="36" x2="82" y2="36" stroke="currentColor" strokeWidth="1.4" />
            {/* Lantern glass body */}
            <path
              d="M44 36 C36 56, 36 84, 46 102 L74 102 C84 84, 84 56, 76 36"
              stroke="currentColor"
              strokeWidth="1.3"
              fill="none"
            />
            <line x1="60" y1="36" x2="60" y2="102" stroke="currentColor" strokeWidth="0.7" opacity="0.3" />
            {/* Seventh lantern gentle glow */}
            <circle cx="60" cy="70" r="18" fill="var(--lantern-glow)" opacity="0.22" />
            <path
              d="M60 55 C65 63, 66 72, 60 78 C54 72, 55 63, 60 55 Z"
              fill="var(--lantern-flame)"
              opacity="0.88"
            />
            {/* Base */}
            <line x1="40" y1="102" x2="80" y2="102" stroke="currentColor" strokeWidth="1.4" />
            <path d="M46 102 L42 112 L78 112 L74 102" stroke="currentColor" strokeWidth="1.2" fill="none" />
            <line x1="34" y1="116" x2="86" y2="116" stroke="currentColor" strokeWidth="0.9" opacity="0.4" />
          </svg>
        </div>

        <div className="book-plate-bottom">
          <div className="book-plate-author">{novel.author}</div>
          <span className="book-plate-seal" aria-hidden="true">
            拾墨
          </span>
        </div>
      </div>
    </div>
  );
};
