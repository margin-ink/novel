import { useEffect, useRef, useState, memo } from 'react';
import { Check, Clock, Feather, Share2 } from 'lucide-react';
import type { BookDataset, ReaderPreferences, ReadingMark } from '../types/novel';
import { formatGeneratorBadge, formatTaiwanDate, formatWordCount, toChineseNumeral } from '../utils/format';
import { LiteraryProse } from './LiteraryProse';
import { SelectionTools } from './SelectionTools';
import { chapterUrl } from '../utils/offline';

const chapterContentCache = new Map<string, string>();

async function loadChapterContent(bookId: string, chapterNum: number): Promise<string> {
  const key = `${bookId}:${chapterNum}`;
  const cached = chapterContentCache.get(key);
  if (cached !== undefined) return cached;

  const res = await fetch(chapterUrl(bookId, chapterNum));
  if (!res.ok) {
    throw new Error(`無法載入章節內容（HTTP ${res.status}）`);
  }
  const data = (await res.json()) as { content?: string };
  const text = String(data.content || '');
  chapterContentCache.set(key, text);
  return text;
}

interface PageProps {
  book: BookDataset;
  index: number;
  preferences: ReaderPreferences;
  isRead: boolean;
  marks: ReadingMark[];
  onSaveMark: (bookId: string, mark: ReadingMark) => void;
  canShowSummary: boolean;
  append?: () => void;
  joined: boolean;
}

export const ChapterPage = memo(function ChapterPage({
  book, index, preferences, isRead, marks, onSaveMark, canShowSummary, append, joined,
}: PageProps) {
  const chapter = book.chapters[index];
  const [chapterBody, setChapterBody] = useState(() =>
    chapter.content || chapterContentCache.get(`${book.id}:${chapter.chapter}`) || '');
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [showChronicleNote, setShowChronicleNote] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (chapterBody) return;
    let cancelled = false;
    loadChapterContent(book.id, chapter.chapter)
      .then(text => { if (!cancelled) setChapterBody(text); })
      .catch(() => { if (!cancelled) setLoadError(navigator.onLine ? '無法載入本章' : '離線時可閱讀已下載的章節'); });
    return () => { cancelled = true; };
  }, [book.id, chapter, attempt, chapterBody]);

  useEffect(() => {
    const next = book.chapters[index + 1];
    if (!chapterBody || !next) return;
    if (!preferences.continuous) {
      void loadChapterContent(book.id, next.chapter).catch(() => {});
      return;
    }
    if (!append || !end.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        append();
      }
    }, { rootMargin: '1000px 0px' });
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [book, index, chapterBody, append, preferences.continuous]);

  const handleCopyShareLink = async () => {
    const url = new URL(`#/book/${book.id}/chapter/${chapter.chapter}`, location.href).href;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const temp = document.createElement('input');
        temp.value = url;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2200);
    } catch {
      setCopiedShare(false);
    }
  };

  const readerInlineStyle = {
    fontSize: preferences.fontSize,
    lineHeight: preferences.lineHeight,
    fontFamily: preferences.fontFamily === 'serif' ? 'var(--font-serif)' : 'var(--font-sans)',
    fontWeight: preferences.weight,
    letterSpacing: preferences.tracking + 'em',
    '--paragraph-gap': preferences.paragraphGap + 'em',
  };

  return (
    <section data-index={index} className={joined ? 'chapter-page is-joined' : 'chapter-page'}>
      <header className="chapter-header">
        <div className="chapter-ordinal-row">
          <span className="ornament-rule" aria-hidden="true" />
          <span className="chapter-ordinal">
            第 {toChineseNumeral(chapter.chapter)} 章
          </span>
          <span className="ornament-rule" aria-hidden="true" />
        </div>

        <h1 className="chapter-title">{chapter.title}</h1>

        {chapter.epigraph && (
          <div className="chapter-epigraph">
            <p>「{chapter.epigraph}」</p>
          </div>
        )}
      </header>

      <div className="reader-body" ref={body} style={readerInlineStyle}>
        {loadError ? (
          <div className="reader-loading-state is-error">
            {loadError}　<button type="button" className="text-link" onClick={() => {
              setLoadError('');
              setAttempt(n => n + 1);
            }}>重試</button>
          </div>
        ) : chapterBody ? (
          <LiteraryProse content={chapterBody} firstLineIndent={preferences.firstLineIndent}
            bookmarkedBlocks={marks.filter(mark => mark.chapter === chapter.chapter && mark.kind === 'paragraph').map(mark => mark.block)} />
        ) : <div className="reader-loading-state">正在展開書頁……</div>}
      </div>
      {chapterBody && <SelectionTools body={body} chapter={chapter.chapter} save={mark => onSaveMark(book.id, mark)} />}
      <div ref={end} className="chapter-end" />
      <footer className="chapter-colophon">
        <div className="colophon-mark">
          <span className="colophon-line" />
          <span className="colophon-seal">{book.sealText.slice(0, 1)}</span>
          <span className="colophon-line" />
        </div>

        <details className="chapter-notes" open={!joined}>
          <summary>章末資訊與分享</summary>
          <div className="chapter-meta">
            <span>{formatTaiwanDate(chapter.publishDate)}</span>
            <span>
              <Feather size={13} strokeWidth={1.6} /> {formatWordCount(chapter.wordCount)}
            </span>
            <span>
              <Clock size={13} strokeWidth={1.6} /> 約 {chapter.readingMinutes} 分鐘
            </span>
          </div>

          <div className="chapter-tools">
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => setShowChronicleNote((v) => !v)}
              aria-expanded={showChronicleNote}
            >
              {showChronicleNote ? '收合章節資訊' : '本章摘要與資訊'}
            </button>
            <button
              type="button"
              className={`toolbar-btn ${copiedShare ? 'is-active' : ''}`}
              onClick={handleCopyShareLink}
              title="複製本章分享連結"
            >
              {copiedShare ? (
                <Check size={16} strokeWidth={1.9} />
              ) : (
                <Share2 size={15} strokeWidth={1.7} />
              )}
              <span aria-live="polite">{copiedShare ? '已複製' : '分享'}</span>
            </button>
          </div>
          {showChronicleNote && (
            <div className="chronicle-accordion">
              {canShowSummary && chapter.subtitle && <p className="chapter-subtitle">{chapter.subtitle}</p>}
              <p className="chronicle-summary-box">
                {canShowSummary ? chapter.summary : '依連續已讀進度解鎖本章摘要。'}
              </p>
              <div className="colophon-tags">
                <span className="badge-outline">
                  {formatGeneratorBadge(chapter.generatedBy)}
                </span>
                {chapter.tags.map((tag) => (
                  <span className="genre-chip" key={tag}>
                    #{tag}
                  </span>
                ))}
                {isRead && (
                  <span className="meta-read-pill">
                    <Check size={12} strokeWidth={2.2} />
                    本章已讀
                  </span>
                )}
              </div>
            </div>
          )}
        </details>
      </footer>
    </section>
  );
});
