import React, { useMemo, useState } from 'react';
import { BookmarkCheck, Check, Lock, Search } from 'lucide-react';
import type { NovelDataset, ReadingState } from '../types/novel';
import {
  formatShortDate,
  formatTaiwanDate,
  formatWordCount,
  toChineseNumeral,
} from '../utils/format';

interface ArchiveViewProps {
  dataset: NovelDataset;
  readingState: ReadingState;
  onOpenChapter: (chapterNum: number) => void;
}

type FilterTab = 'all' | 'bookmarked' | 'unread';

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  dataset,
  readingState,
  onOpenChapter,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterTab>('all');
  const [order, setOrder] = useState<'desc' | 'asc'>('desc');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = dataset.chapters.filter((ch) => {
      if (filter === 'bookmarked' && !readingState.bookmarks.includes(ch.chapter)) {
        return false;
      }
      if (filter === 'unread' && readingState.readChapters.includes(ch.chapter)) {
        return false;
      }
      if (!q) return true;
      return (
        ch.title.toLowerCase().includes(q) ||
        ch.summary.toLowerCase().includes(q) ||
        ch.tags.some((t) => t.toLowerCase().includes(q)) ||
        String(ch.chapter).includes(q)
      );
    });

    return order === 'desc' ? [...list].reverse() : list;
  }, [dataset.chapters, filter, order, query, readingState]);

  const progressPct =
    dataset.stats.publishedCount > 0
      ? Math.round(
          (readingState.readChapters.length / dataset.stats.publishedCount) * 100
        )
      : 0;

  return (
    <main className="page-container">
      <header className="subpage-header">
        <div>
          <span className="section-kicker">TABLE OF CONTENTS</span>
          <h1 className="subpage-title">《{dataset.novel.title}》完整目錄</h1>
          <p className="subpage-desc">
            已連載 {dataset.stats.publishedCount} 章，累積{' '}
            {formatWordCount(dataset.stats.totalWords)}・您的閱讀進度 {progressPct}%
          </p>
        </div>
        <div className="progress-card">
          <div className="progress-card-top">
            <span>已讀進度</span>
            <strong>
              {readingState.readChapters.length} / {dataset.stats.publishedCount} 章
            </strong>
          </div>
          <div className="progress-bar-bg">
            <div className="progress-bar-fg" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </header>

      <div className="archive-controls">
        <div className="search-field">
          <Search size={15} strokeWidth={1.7} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋章節標題、摘要或標籤……"
            aria-label="搜尋章節"
          />
        </div>

        <div className="archive-tabs">
          {(
            [
              { id: 'all', label: '全部章節' },
              { id: 'unread', label: '尚未閱讀' },
              { id: 'bookmarked', label: `書籤 (${readingState.bookmarks.length})` },
            ] as { id: FilterTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`tab-pill ${filter === tab.id ? 'is-active' : ''}`}
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}

          <button
            type="button"
            className="tab-pill"
            onClick={() => setOrder((o) => (o === 'desc' ? 'asc' : 'desc'))}
          >
            {order === 'desc' ? '最新優先 ↓' : '從第一章起 ↑'}
          </button>
        </div>
      </div>

      <div className="chapter-ledger">
        {dataset.scheduled.length > 0 && filter === 'all' && !query && (
          <div className="ledger-row is-locked">
            <div className="ledger-num">
              <Lock size={14} strokeWidth={1.7} />
            </div>
            <div className="ledger-main">
              <div className="ledger-title-line">
                <span className="ledger-title">
                  第 {toChineseNumeral(dataset.scheduled[0].chapter)} 章・待解鎖排程章節
                </span>
                <span className="badge-outline">尚未公開</span>
              </div>
              <p className="ledger-summary">
                預計於 {formatTaiwanDate(dataset.scheduled[0].publishDate)} 08:00 自動公開推送。
              </p>
            </div>
            <div className="ledger-meta">
              <span>{formatShortDate(dataset.scheduled[0].publishDate)}</span>
            </div>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="empty-state">
            <p>找不到符合條件的章節，試試更換關鍵字或篩選條件。</p>
          </div>
        ) : (
          filtered.map((ch) => {
            const isRead = readingState.readChapters.includes(ch.chapter);
            const isBookmarked = readingState.bookmarks.includes(ch.chapter);
            return (
              <button
                type="button"
                className="ledger-row"
                key={ch.chapter}
                onClick={() => onOpenChapter(ch.chapter)}
              >
                <div className="ledger-num">
                  {String(ch.chapter).padStart(2, '0')}
                </div>
                <div className="ledger-main">
                  <div className="ledger-title-line">
                    <span className="ledger-title">
                      第 {toChineseNumeral(ch.chapter)} 章｜{ch.title}
                    </span>
                    {ch.isToday && <span className="badge-vermilion-sm">今日推送</span>}
                    {isBookmarked && (
                      <BookmarkCheck
                        size={14}
                        strokeWidth={1.8}
                        className="ledger-bookmark-icon"
                      />
                    )}
                    {isRead && (
                      <span className="ledger-read-tag">
                        <Check size={11} strokeWidth={2.2} /> 已讀
                      </span>
                    )}
                  </div>
                  <p className="ledger-summary">{ch.summary}</p>
                  {ch.tags.length > 0 && (
                    <div className="ledger-tags">
                      {ch.tags.map((tag) => (
                        <span key={tag}>#{tag}</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="ledger-meta">
                  <span className="ledger-date">{formatShortDate(ch.publishDate)}</span>
                  <span className="ledger-words">
                    {formatWordCount(ch.wordCount)}・{ch.readingMinutes} 分
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </main>
  );
};
