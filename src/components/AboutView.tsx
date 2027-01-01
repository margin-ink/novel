import React, { useEffect, useState } from 'react';
import { BookOpen, Calendar, Cpu, FileText, Layers, Rss, Sparkles } from 'lucide-react';
import type { LibraryDataset } from '../types/novel';
import { formatScheduleDays } from '../utils/format';

interface AboutViewProps {
  library: LibraryDataset;
  initialBookId?: string;
  onOpenChapter: (bookId: string, chapterNum: number) => void;
  onNavigate: (hash: string) => void;
}

export const AboutView: React.FC<AboutViewProps> = ({
  library,
  initialBookId,
  onOpenChapter,
  onNavigate,
}) => {
  const defaultId = initialBookId || library.books[0]?.id || '';
  const [selectedBookId, setSelectedBookId] = useState<string>(defaultId);

  useEffect(() => {
    if (initialBookId) setSelectedBookId(initialBookId);
  }, [initialBookId]);

  const activeBook =
    library.books.find((b) => b.id === selectedBookId) || library.books[0];

  if (!activeBook) return null;
  const { novel, schedule, stats } = activeBook;

  const handleSelectBook = (id: string) => {
    setSelectedBookId(id);
    onNavigate(`#/book/${id}/about`);
  };

  return (
    <main className="page-container">
      <header className="subpage-header">
        <div>
          <span className="section-kicker">STORY BIBLE &amp; MULTI-BOOK ENGINE</span>
          <h1 className="subpage-title">世界觀檔案與多書每日推送機制</h1>
          <p className="subpage-desc">
            每部連載皆擁有獨立的 <code>content/books/&lt;書本ID&gt;/novel.json</code>{' '}
            記憶檔。AI 每日續寫時各自隔離上下文與文風約束，更新後自動回寫該書的人物近況與伏筆，確保雙線並行絕不串線吃書。
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() =>
            onOpenChapter(activeBook.id, activeBook.todayChapterNumber ?? 1)
          }
        >
          <BookOpen size={15} strokeWidth={1.7} />
          <span>閱讀《{novel.title}》最新章</span>
        </button>
      </header>

      {/* Book Selector Tabs */}
      <div className="book-switcher-bar" role="tablist" aria-label="選擇檢視世界觀的書籍">
        {library.books.map((book) => (
          <button
            key={book.id}
            type="button"
            role="tab"
            aria-selected={activeBook.id === book.id}
            className={`book-switch-tab ${activeBook.id === book.id ? 'is-active' : ''}`}
            onClick={() => handleSelectBook(book.id)}
          >
            <span className={`book-dot is-dot-${book.coverTheme}`} />
            <span>《{book.novel.title}》</span>
            <span className="tab-count">{book.id}</span>
          </button>
        ))}
      </div>

      {/* Selected Book's Story Bible */}
      <section className="about-grid">
        <div className="paper-panel">
          <h2 className="panel-title">《{novel.title}》世界觀與設定</h2>
          <p className="panel-body">{novel.worldBuilding}</p>
          <div className="panel-divider" />
          <h3 className="panel-subtitle">核心文風約束</h3>
          <p className="panel-body">{novel.writingStyle.tone}</p>
          <ul className="rule-list">
            {novel.writingStyle.rules.map((rule, idx) => (
              <li key={idx}>{rule}</li>
            ))}
          </ul>
        </div>

        <div className="paper-panel">
          <h2 className="panel-title">進行中的伏筆與主線</h2>
          <ul className="thread-list">
            {novel.activePlotThreads.map((thread, idx) => (
              <li key={idx}>
                <span className="thread-index">0{idx + 1}</span>
                <span>{thread}</span>
              </li>
            ))}
          </ul>
          <div className="panel-divider" />
          <div className="meta-kv-grid">
            <div>
              <span className="kv-label">本書更新頻率</span>
              <span className="kv-value">
                {formatScheduleDays(schedule.daysOfWeek)}
              </span>
            </div>
            <div>
              <span className="kv-label">已刊章數</span>
              <span className="kv-value">{stats.publishedCount} 章</span>
            </div>
            <div>
              <span className="kv-label">創刊日期</span>
              <span className="kv-value">{novel.startedAt}</span>
            </div>
          </div>
          <div className="panel-rss-note">
            <Rss size={13} strokeWidth={1.7} />
            <span>本書專屬 RSS：</span>
            <a href={activeBook.rssFile} target="_blank" rel="noreferrer">
              {activeBook.rssFile}
            </a>
          </div>
        </div>
      </section>

      {/* Characters of Selected Book */}
      <section className="section-spacer">
        <div className="section-header">
          <div>
            <span className="section-kicker">CHARACTERS</span>
            <h2 className="section-title">《{novel.title}》登場人物與最新近況</h2>
          </div>
        </div>

        <div className="character-grid">
          {novel.characters.map((char) => (
            <article className="character-card" key={char.name}>
              <div className="character-top">
                <h3 className="character-name">{char.name}</h3>
                <span className="badge-outline">{char.age}</span>
              </div>
              <div className="character-role">{char.role}</div>
              <p className="character-traits">{char.traits}</p>
              <div className="character-state">
                <span className="state-label">最新劇情狀態</span>
                <p>{char.currentState}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Multi-Book Daily AI Pipeline */}
      <section className="section-spacer">
        <div className="section-header">
          <div>
            <span className="section-kicker">AUTOMATION PIPELINE</span>
            <h2 className="section-title">多書每日自動生成與定時推送架構</h2>
          </div>
        </div>

        <div className="pipeline-grid">
          <div className="pipeline-step">
            <div className="pipeline-icon">
              <Layers size={18} strokeWidth={1.6} />
            </div>
            <h3>1. 掃描本日應更書單</h3>
            <p>
              自動掃描 <code>content/books/*</code>，依每本書的 <code>enabled</code> 與{' '}
              <code>daysOfWeek</code> 判斷今天（台灣時間）需要更新的作品。
            </p>
          </div>
          <div className="pipeline-step">
            <div className="pipeline-icon">
              <Cpu size={18} strokeWidth={1.6} />
            </div>
            <h3>2. 獨立脈絡 AI 續寫</h3>
            <p>
              為每本書分別載入專屬世界觀、角色近況、歷次摘要與最近兩章原文，互不干擾地生成新章。
            </p>
          </div>
          <div className="pipeline-step">
            <div className="pipeline-icon">
              <FileText size={18} strokeWidth={1.6} />
            </div>
            <h3>3. 回寫記憶與分書 RSS</h3>
            <p>
              寫入 Markdown 章節並更新各書記憶檔，同步產出全館 <code>rss.xml</code> 與各書專屬 RSS。
            </p>
          </div>
          <div className="pipeline-step">
            <div className="pipeline-icon">
              <Calendar size={18} strokeWidth={1.6} />
            </div>
            <h3>4. 每日 08:00 自動上線</h3>
            <p>
              透過 GitHub Actions 自動提交並部署至 GitHub Pages，首頁即刻呈現當日雙書「今日推送」。
            </p>
          </div>
        </div>

        <div className="cli-card">
          <div className="cli-card-header">
            <Sparkles size={15} strokeWidth={1.7} />
            <span>本機多書操作指令參考</span>
          </div>
          <div className="cli-grid">
            <div>
              <code>npm run generate:daily</code>
              <span>依今日星期排程，自動為所有今日應更新的書籍生成新章</span>
            </div>
            <div>
              <code>npm run generate:daily -- --book hanmo-bianju --force --prompt "曹操亮出西園腰牌"</code>
              <span>單獨為《漢末未定青史錄》指定劇情靈感並加更一章</span>
            </div>
            <div>
              <code>npm run generate:demo -- --book hanmo-bianju</code>
              <span>免 API 金鑰，離線演練指定書籍的每日生成與記憶更新流程</span>
            </div>
          </div>
          <div className="cli-rss-row">
            <Rss size={14} strokeWidth={1.7} />
            <span>全館總訂閱：</span>
            <a href="./rss.xml" target="_blank" rel="noreferrer">
              ./rss.xml
            </a>
            {library.books.map((book) => (
              <React.Fragment key={book.id}>
                <span aria-hidden="true">·</span>
                <a href={book.rssFile} target="_blank" rel="noreferrer">
                  《{book.novel.title}》RSS
                </a>
              </React.Fragment>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};
