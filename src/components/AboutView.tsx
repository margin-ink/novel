import React from 'react';
import { BookOpen, Calendar, Cpu, FileText, Layers, Rss, Sparkles } from 'lucide-react';
import type { NovelDataset } from '../types/novel';

interface AboutViewProps {
  dataset: NovelDataset;
  onOpenChapter: (chapterNum: number) => void;
}

export const AboutView: React.FC<AboutViewProps> = ({ dataset, onOpenChapter }) => {
  const { novel, schedule, stats } = dataset;

  return (
    <main className="page-container">
      <header className="subpage-header">
        <div>
          <span className="section-kicker">STORY BIBLE &amp; DAILY ENGINE</span>
          <h1 className="subpage-title">世界觀檔案與 AI 每日推送機制</h1>
          <p className="subpage-desc">
            此頁同步自 <code>content/novel.json</code>。每次 AI 每日續寫完成後，角色近況與進行中伏筆都會自動更新，確保長篇連載脈絡連貫不吃書。
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => onOpenChapter(dataset.todayChapterNumber ?? 1)}
        >
          <BookOpen size={15} strokeWidth={1.7} />
          <span>閱讀今日章節</span>
        </button>
      </header>

      {/* World Building & Writing Style */}
      <section className="about-grid">
        <div className="paper-panel">
          <h2 className="panel-title">故事背景與世界觀</h2>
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
              <span className="kv-label">推送排程</span>
              <span className="kv-value">{schedule.label}</span>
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
        </div>
      </section>

      {/* Characters */}
      <section className="section-spacer">
        <div className="section-header">
          <div>
            <span className="section-kicker">CHARACTERS</span>
            <h2 className="section-title">登場人物與最新近況</h2>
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

      {/* Automated Daily AI Pipeline */}
      <section className="section-spacer">
        <div className="section-header">
          <div>
            <span className="section-kicker">AUTOMATION PIPELINE</span>
            <h2 className="section-title">每日自動生成與定時推送架構</h2>
          </div>
        </div>

        <div className="pipeline-grid">
          <div className="pipeline-step">
            <div className="pipeline-icon">
              <Layers size={18} strokeWidth={1.6} />
            </div>
            <h3>1. 載入記憶脈絡</h3>
            <p>
              讀取世界觀檔案、所有歷次章節摘要，以及最近兩章完整原文，確保文風與伏筆自然銜接。
            </p>
          </div>
          <div className="pipeline-step">
            <div className="pipeline-icon">
              <Cpu size={18} strokeWidth={1.6} />
            </div>
            <h3>2. AI 晨間續寫</h3>
            <p>
              每日 08:00（UTC+8）透過 GitHub Actions 呼叫 Gemini 或 OpenAI 相容模型生成 1,500–2,200 字新章節。
            </p>
          </div>
          <div className="pipeline-step">
            <div className="pipeline-icon">
              <FileText size={18} strokeWidth={1.6} />
            </div>
            <h3>3. 更新設定與 RSS</h3>
            <p>
              自動儲存 Markdown 章節檔、回寫角色近況與伏筆紀錄，並重新編譯靜態資料與 <code>rss.xml</code>。
            </p>
          </div>
          <div className="pipeline-step">
            <div className="pipeline-icon">
              <Calendar size={18} strokeWidth={1.6} />
            </div>
            <h3>4. 自動建置與發布</h3>
            <p>
              自動提交並觸發 GitHub Pages 或 Vercel 零成本部署，首頁即刻亮起當日「今日推送」卡片。
            </p>
          </div>
        </div>

        <div className="cli-card">
          <div className="cli-card-header">
            <Sparkles size={15} strokeWidth={1.7} />
            <span>本機指令快速參考</span>
          </div>
          <div className="cli-grid">
            <div>
              <code>npm run generate:daily</code>
              <span>呼叫已設定的 AI 模型生成今日新章並更新網站資料</span>
            </div>
            <div>
              <code>npm run generate:daily -- --prompt "讓老站長帶來神秘車票"</code>
              <span>指定本日劇情靈感方向，再由 AI 自動續寫</span>
            </div>
            <div>
              <code>npm run generate:demo</code>
              <span>免 API 金鑰離線演練整套每日推送與記憶更新流程</span>
            </div>
          </div>
          <div className="cli-rss-row">
            <Rss size={14} strokeWidth={1.7} />
            <span>同時內建標準 RSS 訂閱源：</span>
            <a href="./rss.xml" target="_blank" rel="noreferrer">
              ./rss.xml
            </a>
          </div>
        </div>
      </section>
    </main>
  );
};
