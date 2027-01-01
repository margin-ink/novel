import React from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Feather,
  Lock,
} from 'lucide-react';
import type { ChapterItem, NovelDataset, ReadingState } from '../types/novel';
import {
  formatGeneratorBadge,
  formatIssueNumber,
  formatShortDate,
  formatTaiwanDate,
  formatWordCount,
  toChineseNumeral,
} from '../utils/format';
import { BookCoverPlate } from './BookCoverPlate';
import { DailyCountdown } from './DailyCountdown';

interface HomeViewProps {
  dataset: NovelDataset;
  readingState: ReadingState;
  onOpenChapter: (chapterNum: number) => void;
  onToggleBookmark: (chapterNum: number) => void;
  onNavigate: (hash: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  dataset,
  readingState,
  onOpenChapter,
  onToggleBookmark,
  onNavigate,
}) => {
  const { novel, chapters, scheduled, stats, schedule, todayDate, todayChapterNumber } = dataset;

  const featuredChapter: ChapterItem | undefined =
    chapters.find((c) => c.chapter === todayChapterNumber) || chapters[chapters.length - 1];

  const recentChapters = [...chapters].reverse();
  const isFeaturedBookmarked = featuredChapter
    ? readingState.bookmarks.includes(featuredChapter.chapter)
    : false;
  const isFeaturedRead = featuredChapter
    ? readingState.readChapters.includes(featuredChapter.chapter)
    : false;

  const resumeChapter =
    readingState.lastChapter &&
    readingState.lastChapter !== featuredChapter?.chapter
      ? chapters.find((c) => c.chapter === readingState.lastChapter)
      : undefined;

  const nextChapterNum =
    chapters.length > 0 ? chapters[chapters.length - 1].chapter + 1 : 1;

  return (
    <main className="page-container">
      {/* Newspaper / Literary Journal Dateline */}
      <div className="dateline-strip">
        <div className="dateline-left">
          <span className="dateline-issue">
            第 {formatIssueNumber(featuredChapter?.chapter ?? 1)} 期
          </span>
          <span className="dateline-sep" aria-hidden="true">
            ·
          </span>
          <span>{formatTaiwanDate(todayDate)}</span>
        </div>
        <div className="dateline-right">
          <span>{schedule.label}</span>
          <span className="dateline-sep" aria-hidden="true">
            ·
          </span>
          <span>{novel.status}</span>
        </div>
      </div>

      {/* Hero Section: Today's Daily Push + Book Cover Plate */}
      {featuredChapter && (
        <section className="hero-grid" aria-label="今日推送章節">
          <article className="today-card">
            <div className="today-card-header">
              <span className="badge-vermilion">
                {featuredChapter.isToday ? '今日推送' : '最新連載'}
              </span>
              {featuredChapter.mood && <span className="badge-muted">{featuredChapter.mood}</span>}
              <span className="badge-outline">
                {formatGeneratorBadge(featuredChapter.generatedBy)}
              </span>
            </div>

            <div className="today-chapter-ordinal">
              第 {toChineseNumeral(featuredChapter.chapter)} 章
            </div>

            <h1 className="today-title">{featuredChapter.title}</h1>
            {featuredChapter.subtitle && (
              <p className="today-subtitle">{featuredChapter.subtitle}</p>
            )}

            <div className="today-meta">
              <span>
                <Calendar size={14} strokeWidth={1.6} />
                {formatShortDate(featuredChapter.publishDate)}
              </span>
              <span>
                <Feather size={14} strokeWidth={1.6} />
                {formatWordCount(featuredChapter.wordCount)}
              </span>
              <span>
                <Clock size={14} strokeWidth={1.6} />約 {featuredChapter.readingMinutes} 分鐘讀完
              </span>
              {isFeaturedRead && (
                <span className="meta-read-pill">
                  <Check size={13} strokeWidth={2} />
                  已讀畢
                </span>
              )}
            </div>

            {featuredChapter.epigraph && (
              <p className="today-epigraph">「{featuredChapter.epigraph}」</p>
            )}

            <div className="today-excerpt">
              {featuredChapter.excerpt.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
              <div className="excerpt-fade" aria-hidden="true" />
            </div>

            <div className="today-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => onOpenChapter(featuredChapter.chapter)}
              >
                <BookOpen size={16} strokeWidth={1.7} />
                <span>展開閱讀今日章節</span>
                <ArrowRight size={16} strokeWidth={1.7} />
              </button>

              <button
                type="button"
                className={`btn-secondary ${isFeaturedBookmarked ? 'is-bookmarked' : ''}`}
                onClick={() => onToggleBookmark(featuredChapter.chapter)}
              >
                {isFeaturedBookmarked ? (
                  <BookmarkCheck size={16} strokeWidth={1.7} />
                ) : (
                  <Bookmark size={16} strokeWidth={1.7} />
                )}
                <span>{isFeaturedBookmarked ? '已夾書籤' : '夾入書籤'}</span>
              </button>

              {resumeChapter && (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => onOpenChapter(resumeChapter.chapter)}
                >
                  續讀第 {toChineseNumeral(resumeChapter.chapter)} 章
                </button>
              )}
            </div>
          </article>

          <aside className="hero-aside">
            <BookCoverPlate novel={novel} chapterCount={stats.publishedCount} />

            <div className="dossier-card">
              <div className="dossier-genres">
                {novel.genre.map((g) => (
                  <span className="genre-chip" key={g}>
                    {g}
                  </span>
                ))}
              </div>
              <p className="dossier-synopsis">{novel.synopsis}</p>

              <div className="dossier-stats">
                <div className="stat-cell">
                  <span className="stat-value">{stats.publishedCount}</span>
                  <span className="stat-label">已刊章節</span>
                </div>
                <div className="stat-cell">
                  <span className="stat-value">
                    {(stats.totalWords / 1000).toFixed(1)}k
                  </span>
                  <span className="stat-label">累積字數</span>
                </div>
                <div className="stat-cell">
                  <span className="stat-value">
                    {readingState.readChapters.length}/{stats.publishedCount}
                  </span>
                  <span className="stat-label">閱讀進度</span>
                </div>
              </div>

              <div className="dossier-links">
                <button
                  type="button"
                  className="text-link"
                  onClick={() => onOpenChapter(chapters[0]?.chapter ?? 1)}
                >
                  從第一章起讀
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => onNavigate('#/about')}
                >
                  查看世界觀與角色檔案
                </button>
              </div>
            </div>
          </aside>
        </section>
      )}

      {/* Daily Push Countdown Ribbon */}
      <section className="section-spacer" aria-label="下次推送倒數">
        <DailyCountdown
          schedule={schedule}
          nextChapterNumber={nextChapterNum}
          scheduled={scheduled}
        />
      </section>

      {/* Recent Chapters Ledger */}
      <section className="ledger-section" aria-label="近期連載一覽">
        <div className="section-header">
          <div>
            <span className="section-kicker">SERIAL CHRONICLE</span>
            <h2 className="section-title">近期連載篇章</h2>
          </div>
          <button
            type="button"
            className="text-link-arrow"
            onClick={() => onNavigate('#/archive')}
          >
            <span>完整目錄（{stats.publishedCount} 章）</span>
            <ArrowRight size={15} strokeWidth={1.7} />
          </button>
        </div>

        <div className="chapter-ledger">
          {scheduled.map((item) => (
            <div className="ledger-row is-locked" key={`sched-${item.chapter}`}>
              <div className="ledger-num">
                <Lock size={14} strokeWidth={1.7} />
              </div>
              <div className="ledger-main">
                <div className="ledger-title-line">
                  <span className="ledger-title">
                    第 {toChineseNumeral(item.chapter)} 章・待解鎖新篇
                  </span>
                  <span className="badge-outline">排程中</span>
                </div>
                <p className="ledger-summary">
                  將於 {formatTaiwanDate(item.publishDate)} 08:00 自動公開。
                </p>
              </div>
              <div className="ledger-meta">
                <span>{formatShortDate(item.publishDate)}</span>
              </div>
            </div>
          ))}

          {recentChapters.map((ch) => {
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
                    {ch.isToday && <span className="badge-vermilion-sm">今日</span>}
                    {isBookmarked && (
                      <BookmarkCheck
                        size={14}
                        strokeWidth={1.8}
                        className="ledger-bookmark-icon"
                        aria-label="已加書籤"
                      />
                    )}
                    {isRead && <span className="ledger-read-tag">已讀</span>}
                  </div>
                  <p className="ledger-summary">{ch.summary}</p>
                </div>
                <div className="ledger-meta">
                  <span className="ledger-date">{formatShortDate(ch.publishDate)}</span>
                  <span className="ledger-words">
                    {formatWordCount(ch.wordCount)}・{ch.readingMinutes} 分
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
};
