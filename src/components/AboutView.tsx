import React, { useEffect, useState } from 'react';
import { BookOpen, Calendar, Cpu, FileText, Layers, Rss, Sparkles } from 'lucide-react';
import type { LibraryDataset, LibraryReadingState } from '../types/novel';
import { StoryGuide } from './StoryGuide';
import { getBookProgress } from '../utils/storage';
import { getReadThrough } from '../utils/storyGuide';
import { formatScheduleDays, toChineseNumeral } from '../utils/format';

interface AboutViewProps {
  library: LibraryDataset;
  readingState: LibraryReadingState;
  initialBookId?: string;
  onOpenChapter: (bookId: string, chapterNum: number) => void;
  onNavigate: (hash: string) => void;
}

export const AboutView: React.FC<AboutViewProps> = ({
  library,
  readingState,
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
          <h1 className="subpage-title">關於書屋</h1>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() =>
            onOpenChapter(activeBook.id, activeBook.todayChapterNumber ?? 1)
          }
        >
          <BookOpen size={15} strokeWidth={1.7} />
          <span>讀《{novel.title.split('：')[0]}》最新章</span>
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
            <span>{book.novel.title.split('：')[0]}</span>
            <span className="tab-count">已刊 {book.stats.publishedCount} 章</span>
          </button>
        ))}
      </div>

      <section className="section-spacer about-story-guide" aria-labelledby="about-guide-heading">
        <h2 id="about-guide-heading" className="section-title">無劇透導讀</h2>
        <StoryGuide key={activeBook.id} book={activeBook}
          through={getReadThrough(activeBook, getBookProgress(readingState, activeBook.id))} />
      </section>

      <details className="section-spacer editorial-archive" key={activeBook.id}>
        <summary>世界觀與連載檔案（可能含劇透）</summary>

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
              <span className="kv-label">連載規模</span>
              <span className="kv-value">
                {stats.publishedCount}
                {novel.plannedLength ? ` / ${novel.plannedLength.totalChapters} 章` : ' 章'}
              </span>
            </div>
            <div>
              <span className="kv-label">創刊日期</span>
              <span className="kv-value">{novel.startedAt}</span>
            </div>
          </div>
          <div className="panel-rss-note">
            <Rss size={13} strokeWidth={1.7} />
            <span>本書專屬訂閱源：</span>
            <a href={activeBook.rssFile} target="_blank" rel="noreferrer">
              訂閱《{novel.title}》更新
            </a>
          </div>
        </div>
      </section>

      {/* Live Hard-Fact World State Ledger */}
      {novel.worldState && Object.keys(novel.worldState).length > 0 && (
        <section className="section-spacer">
          <div className="section-header">
            <div>
              <span className="section-kicker">即時狀態帳本</span>
              <h2 className="section-title">《{novel.title}》截至第 {toChineseNumeral(stats.publishedCount)} 章硬事實追蹤</h2>
            </div>
            <span className="header-sub-hint">隨公開章節更新</span>
          </div>

          <div className="world-state-grid">
            {Object.entries(novel.worldState).map(([key, value]) => (
              <div className="world-state-card" key={key}>
                <span className="world-state-key">{key}</span>
                <p className="world-state-val">{value}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Short / Mid / Long Story Milestones & Anti-Drift Compass */}
      {novel.storyMilestones && (
        <section className="section-spacer">
          <div className="section-header">
            <div>
              <span className="section-kicker">防跑偏進度預計</span>
              <h2 className="section-title">《{novel.title}》短・中・長期故事進度里程碑</h2>
            </div>
            <span className="header-sub-hint">每五日自動補稿同步檢核主軸路線、伏筆窗口與實力上限</span>
          </div>

          {novel.storyMilestones.northStarRules.length > 0 && (
            <div className="paper-panel rhythm-style-banner">
              <span className="state-label">全書核心主軸紅線（不可跑偏）</span>
              <ul className="rule-list">
                {novel.storyMilestones.northStarRules.map((rule, i) => (
                  <li key={i}>{rule}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="milestones-columns">
            {[
              { label: '短期階段目標', items: novel.storyMilestones.shortTerm },
              { label: '中期卷次目標', items: novel.storyMilestones.midTerm },
              { label: '長期終局目標', items: novel.storyMilestones.longTerm },
            ].map((col) => (
              <div className="paper-panel milestone-col" key={col.label}>
                <h3 className="panel-subtitle">{col.label}</h3>
                <div className="milestone-list">
                  {col.items.map((item) => (
                    <article className="milestone-item" key={item.id}>
                      <div className="milestone-top">
                        <span className="volume-ordinal">{item.chapterRange}</span>
                        <span
                          className={
                            item.status === '已達成'
                              ? 'ledger-read-tag'
                              : item.status === '進行中'
                                ? 'badge-vermilion-sm'
                                : 'badge-muted'
                          }
                        >
                          {item.status}
                        </span>
                      </div>
                      <p className="milestone-goal">{item.goal}</p>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Immutable Power Ceiling Lock & Physical Aging Rules */}
      {novel.powerCeilingLock && (
        <section className="section-spacer">
          <div className="section-header">
            <div>
              <span className="section-kicker">核心設定防篡改鎖</span>
              <h2 className="section-title">《{novel.title}》戰力封頂與肉體老化鐵律</h2>
            </div>
            <span className="header-sub-hint">受唯讀設定指紋鎖保護・杜絕中後期戰力通膨與設定漂移</span>
          </div>

          <div className="paper-panel rhythm-style-banner">
            <span className="state-label">永久封頂原則</span>
            <p className="panel-body">{novel.powerCeilingLock.ceilingSummary}</p>
            <div className="panel-divider" />
            <ul className="rule-list">
              {novel.powerCeilingLock.hardLimits.map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
            <div className="panel-divider" />
            <span className="state-label">時間線肉體老化與世代交替</span>
            <p className="panel-body">{novel.powerCeilingLock.agingAndMortality}</p>
          </div>
        </section>
      )}

      {/* Information Clearance & Access Boundary Rules */}
      {novel.informationAccessRules && (
        <section className="section-spacer">
          <div className="section-header">
            <div>
              <span className="section-kicker">資料與情報權限邊界</span>
              <h2 className="section-title">《{novel.title}》依身分職級之情報取得鐵律</h2>
            </div>
            <span className="header-sub-hint">絕不越權窺探機密・亦不開全知上帝視角</span>
          </div>

          <div className="paper-panel rhythm-style-banner">
            <span className="state-label">權限總則</span>
            <p className="panel-body">{novel.informationAccessRules.corePrinciple}</p>
            <div className="panel-divider" />
            <span className="state-label">各身分與階段之合法資料範圍</span>
            <ul className="rule-list">
              {novel.informationAccessRules.clearanceTiers.map((tier, i) => (
                <li key={i}>{tier}</li>
              ))}
            </ul>
            <div className="panel-divider" />
            <span className="state-label">嚴禁越級洩密紅線</span>
            <ul className="rule-list">
              {novel.informationAccessRules.prohibitedLeaks.map((rule, i) => (
                <li key={i}>{rule}</li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Family, Kinship & Generational Lineage */}
      {novel.familyAndLineage && (
        <section className="section-spacer">
          <div className="section-header">
            <div>
              <span className="section-kicker">家族與世代傳承</span>
              <h2 className="section-title">《{novel.title}》家庭背景、婚配與傳承脈絡</h2>
            </div>
            <span className="header-sub-hint">拒絕無根孤兒設定・保留真實親情拉扯與小家煙火氣</span>
          </div>

          <div className="roadmap-grid">
            <div className="roadmap-card">
              <span className="roadmap-step-tag">主角原生家庭</span>
              <p>{novel.familyAndLineage.protagonistRoots}</p>
            </div>
            <div className="roadmap-card">
              <span className="roadmap-step-tag">搭檔家族脈絡</span>
              <p>{novel.familyAndLineage.partnerFamily}</p>
            </div>
            <div className="roadmap-card">
              <span className="roadmap-step-tag">婚配與世代傳承</span>
              <p>{novel.familyAndLineage.marriageAndSuccession}</p>
            </div>
          </div>
        </section>
      )}

      {/* Book-Specific World Economics, Climate & Geography Details */}
      {novel.worldDetails && (
        <section className="section-spacer">
          <div className="section-header">
            <div>
              <span className="section-kicker">日常生計與風土尺度</span>
              <h2 className="section-title">《{novel.title}》生計運作、氣候與地理距離</h2>
            </div>
          </div>

          <div className="about-grid">
            {novel.worldDetails.livelihoodAndEconomics && (
              <article className="paper-panel">
                <h3 className="panel-title">生計來源與財政實感</h3>
                <ul className="history-list">
                  {novel.worldDetails.livelihoodAndEconomics.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </article>
            )}
            {novel.worldDetails.climateAndGeography && (
              <article className="paper-panel">
                <h3 className="panel-title">氣候物候與行旅尺度</h3>
                <ul className="history-list">
                  {novel.worldDetails.climateAndGeography.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </article>
            )}
            {novel.worldDetails.foodAndDailyFlavor && (
              <article className="paper-panel">
                <h3 className="panel-title">日常飲食與風土基調</h3>
                <ul className="history-list">
                  {novel.worldDetails.foodAndDailyFlavor.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </article>
            )}
          </div>
        </section>
      )}

      {/* Pre-Registered Supporting Cast & Antagonist Pool (Spoiler-Safe) */}
      {novel.plannedCastPool && novel.plannedCastPool.length > 0 && (
        <section className="section-spacer">
          <div className="section-header">
            <div>
              <span className="section-kicker">預定登場關鍵人物池</span>
              <h2 className="section-title">《{novel.title}》中後期預定配角與對手檔案</h2>
            </div>
            <span className="header-sub-hint">預先定名防後期撞名・核心幕後底牌已自動保密不劇透</span>
          </div>

          <div className="figures-pool-grid">
            {novel.plannedCastPool.map((p) => (
              <article className="figure-card" key={p.name}>
                <div className="figure-card-top">
                  <h4 className="figure-name">{p.name}</h4>
                  <span className="badge-muted">{p.plannedWindow}</span>
                </div>
                <div className="figure-category">{p.role}</div>
                <p className="figure-impact">{p.traits}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Spoiler-Free 3-Tier Foreshadowing Clues */}
      {novel.foreshadowingLedger && novel.foreshadowingLedger.length > 0 && (
        <section className="section-spacer">
          <div className="section-header">
            <div>
              <span className="section-kicker">三層伏筆追蹤</span>
              <h2 className="section-title">《{novel.title}》已公開伏筆</h2>
            </div>
            <span className="header-sub-hint">僅呈現已登場線索・真相底牌嚴格保密不劇透</span>
          </div>

          <div className="foreshadowing-grid">
            {novel.foreshadowingLedger.map((item) => (
              <article className="foreshadowing-card" key={item.id}>
                <div className="foreshadowing-top">
                  <span
                    className={
                      item.tier.includes('長線')
                        ? 'badge-vermilion-sm'
                        : item.tier.includes('中線')
                          ? 'volume-pill'
                          : 'badge-muted'
                    }
                  >
                    {item.tier}
                  </span>
                  <span className="foreshadowing-meta">
                    第 {toChineseNumeral(item.plantedChapter)} 章初現・{item.status}
                  </span>
                </div>
                <p className="foreshadowing-clue">{item.clue}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Planned Volumes Blueprint */}
      {novel.plannedLength && novel.plannedLength.volumes.length > 0 && (
        <section className="section-spacer">
          <div className="section-header">
            <div>
              <span className="section-kicker">分卷連載與起伏藍圖</span>
              <h2 className="section-title">
                《{novel.title}》全書 {novel.plannedLength.totalChapters} 章分卷規劃
              </h2>
            </div>
            <span className="header-sub-hint">
              {novel.plannedLength.estimatedWordsLabel}
            </span>
          </div>

          {novel.plannedLength.rhythmStyle && (
            <div className="paper-panel rhythm-style-banner">
              <span className="state-label">全書起伏節奏基調</span>
              <p className="panel-body">{novel.plannedLength.rhythmStyle}</p>
            </div>
          )}

          <div className="volumes-grid">
            {novel.plannedLength.volumes.map((vol) => {
              const latestNum = activeBook.stats.publishedCount;
              const isCurrent =
                latestNum >= vol.startChapter && latestNum <= vol.endChapter;
              const isDone = latestNum > vol.endChapter;
              return (
                <article
                  className={`volume-card ${isCurrent ? 'is-current-volume' : ''}`}
                  key={vol.volume}
                >
                  <div className="volume-card-top">
                    <span className="volume-ordinal">
                      第 {toChineseNumeral(vol.volume)} 卷
                    </span>
                    <span className="volume-range">
                      第 {vol.startChapter}–{vol.endChapter} 章
                    </span>
                  </div>
                  <div className="volume-title-row">
                    <h3 className="volume-title">{vol.title}</h3>
                    {isCurrent && <span className="badge-vermilion-sm">連載中</span>}
                    {isDone && <span className="ledger-read-tag">已完卷</span>}
                  </div>
                  <p className="volume-arc">{vol.arc}</p>
                  {vol.beats && (
                    <div className="volume-beats">
                      <span>起伏節點：</span>
                      {vol.beats}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Characters of Selected Book */}
      <section className="section-spacer">
        <div className="section-header">
          <div>
            <span className="section-kicker">登場人物誌</span>
            <h2 className="section-title">《{novel.title}》登場人物、說話口氣與最新近況</h2>
          </div>
          <span className="header-sub-hint">
            隨時間線演進同步更新年齡、官職與近況（現公開至第 {toChineseNumeral(stats.publishedCount)} 章）
          </span>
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
              {char.capabilityBounds && (
                <div className="character-voice">
                  <span className="state-label">能力邊界與短板</span>
                  <p>
                    擅長：{char.capabilityBounds.strengths}｜短板上限：
                    {char.capabilityBounds.hardWeaknesses}
                  </p>
                </div>
              )}
              {char.voiceProfile && (
                <div className="character-voice">
                  <span className="state-label">說話口氣與語域</span>
                  <p>{char.voiceProfile.cadence}；{char.voiceProfile.diction}</p>
                </div>
              )}
              <div className="character-state">
                <span className="state-label">最新劇情狀態</span>
                <p>{char.currentState}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Book-Level Voice Registers & Humor Balance */}
      {novel.voiceGuide && (
        <section className="section-spacer">
          <div className="section-header">
            <div>
              <span className="section-kicker">人物語域與呼吸感</span>
              <h2 className="section-title">《{novel.title}》對話口氣、稱謂禮儀與幽默調劑</h2>
            </div>
          </div>

          <div className="paper-panel rhythm-style-banner">
            <p className="panel-body">{novel.voiceGuide.summary}</p>
            {novel.voiceGuide.humorAndWarmth && (
              <>
                <div className="panel-divider" />
                <span className="state-label">幽默調劑與人間煙火</span>
                <p className="panel-body">{novel.voiceGuide.humorAndWarmth}</p>
              </>
            )}
            <div className="panel-divider" />
            <span className="state-label">稱謂與時代禮儀</span>
            <p className="panel-body">{novel.voiceGuide.addressAndEtiquette}</p>
          </div>

          <div className="voice-registers-grid">
            {novel.voiceGuide.registers.map((reg) => (
              <article className="voice-register-card" key={reg.group}>
                <h3 className="voice-register-title">{reg.group}</h3>
                <p className="voice-register-line">
                  <strong>語氣節奏：</strong>
                  {reg.tone}
                </p>
                <p className="voice-register-line">
                  <strong>用詞行話：</strong>
                  {reg.diction}
                </p>
                <p className="voice-register-avoid">
                  <strong>忌用口吻：</strong>
                  {reg.avoid}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Faction Strategy (when defined, e.g. Three Kingdoms Independent Route) */}
      {novel.factionStrategy && (
        <section className="section-spacer">
          <div className="section-header">
            <div>
              <span className="section-kicker">陣營與勢力藍圖</span>
              <h2 className="section-title">主角自立路線規劃</h2>
            </div>
          </div>

          <div className="paper-panel">
            <div className="strategy-banner">
              <div>
                <span className="kv-label">陣營定位</span>
                <strong className="strategy-alignment">{novel.factionStrategy.alignment}</strong>
              </div>
              <p className="panel-body">{novel.factionStrategy.diplomacy}</p>
            </div>
            <div className="panel-divider" />
            <div className="roadmap-grid">
              {novel.factionStrategy.roadmap.map((stage, idx) => (
                <div className="roadmap-card" key={idx}>
                  <span className="roadmap-step-tag">第 {idx + 1} 階段</span>
                  <p>{stage}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Recruitment Strategy (Spoiler-Free Philosophy Only — Future Rosters Strictly Hidden) */}
      {novel.recruitmentStrategy && (
        <section className="section-spacer">
          <div className="section-header">
            <div>
              <span className="section-kicker">漢末寫實用人哲學</span>
              <h2 className="section-title">招才原則、四步收心與差異化籌碼</h2>
            </div>
            <span className="header-sub-hint">具體未來登場與招募名單已自動保密・絕不提前劇透</span>
          </div>

          <div className="about-grid">
            <article className="paper-panel">
              <h3 className="panel-title">核心用人原則與對比曹袁籌碼</h3>
              <p className="panel-body">{novel.recruitmentStrategy.corePrinciple}</p>
              <div className="panel-divider" />
              <p className="panel-body">{novel.recruitmentStrategy.differentiationVsCaoYuan}</p>
            </article>

            <article className="paper-panel">
              <h3 className="panel-title">四步漸進收心與內部磨合</h3>
              <ul className="history-list">
                {novel.recruitmentStrategy.fourStepTrustArc.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </article>
          </div>
        </section>
      )}

      {/* Historical Reference Encyclopedia (when defined) */}
      {novel.historicalReference && (
        <section className="section-spacer">
          <div className="section-header">
            <div>
              <span className="section-kicker">時代考據資料庫</span>
              <h2 className="section-title">東漢末年至三國背景與量化準則</h2>
            </div>
          </div>

          <div className="paper-panel history-overview-panel">
            <p className="panel-body">{novel.historicalReference.eraOverview}</p>
          </div>

          <div className="history-grid">
            <article className="paper-panel">
              <h3 className="panel-title">十三州地理與戰略要衝</h3>
              <ul className="history-list">
                {novel.historicalReference.geographyAndRegions.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </article>

            <article className="paper-panel">
              <h3 className="panel-title">人口戶籍與豪強社會</h3>
              <ul className="history-list">
                {novel.historicalReference.demographicsAndSociety.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </article>

            <article className="paper-panel">
              <h3 className="panel-title">東漢官制與禁軍架構</h3>
              <ul className="history-list">
                {novel.historicalReference.institutionsAndMilitary.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </article>

            <article className="paper-panel">
              <h3 className="panel-title">真實兵力、裝備與後勤算帳</h3>
              <ul className="history-list">
                {novel.historicalReference.militaryAndLogisticsRules.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </article>

            <article className="paper-panel">
              <h3 className="panel-title">貨幣崩壞與漢代衣食起居禁忌</h3>
              <ul className="history-list">
                {novel.historicalReference.economyAndDailyLife.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </article>

            {novel.historicalReference.agricultureAndGeography && (
              <>
                <article className="paper-panel">
                  <h3 className="panel-title">東漢農時熟成週期與四季行軍制約</h3>
                  <ul className="history-list">
                    {novel.historicalReference.agricultureAndGeography.cropCycles.map((item, i) => (
                      <li key={`crop-${i}`}>{item}</li>
                    ))}
                    {novel.historicalReference.agricultureAndGeography.seasonalConstraints.map(
                      (item, i) => (
                        <li key={`season-${i}`}>{item}</li>
                      )
                    )}
                  </ul>
                </article>

                <article className="paper-panel">
                  <h3 className="panel-title">關鍵城池真實里程天數與練兵週期</h3>
                  <ul className="history-list">
                    {novel.historicalReference.agricultureAndGeography.cityDistanceTable.map(
                      (item, i) => (
                        <li key={`dist-${i}`}>{item}</li>
                      )
                    )}
                    {novel.historicalReference.agricultureAndGeography.trainingAndBreedingCycles.map(
                      (item, i) => (
                        <li key={`train-${i}`}>{item}</li>
                      )
                    )}
                  </ul>
                </article>
              </>
            )}

            {novel.historicalReference.realisticTechTree && (
              <article className="paper-panel is-full-span">
                <h3 className="panel-title">寫實工藝演進原則與物理紅線（不劇透未來解鎖項目）</h3>
                <p className="panel-body">
                  {novel.historicalReference.realisticTechTree.philosophy}
                </p>
                {novel.historicalReference.realisticTechTree.tiers &&
                  novel.historicalReference.realisticTechTree.tiers.length > 0 && (
                    <>
                      <div className="panel-divider" />
                      <div className="roadmap-grid">
                        {novel.historicalReference.realisticTechTree.tiers.map((t) => (
                          <div className="roadmap-card" key={t.tier}>
                            <span className="roadmap-step-tag">{t.tier}</span>
                            <p>{t.unlocks}</p>
                            <p className="tech-cost-note">
                              <strong>現實限制：</strong>
                              {t.realisticCosts}
                            </p>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                <div className="panel-divider" />
                <ul className="history-list">
                  {novel.historicalReference.realisticTechTree.impossibleRedlines.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </article>
            )}

            {novel.historicalReference.governanceRealities &&
              novel.historicalReference.governanceRealities.length > 0 && (
                <article className="paper-panel is-full-span">
                  <h3 className="panel-title">漢末亂世八大真實治理與生存課題</h3>
                  <ul className="history-list">
                    {novel.historicalReference.governanceRealities.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </article>
              )}

            {novel.historicalReference.womenInEasternHan &&
              novel.historicalReference.womenInEasternHan.length > 0 && (
                <article className="paper-panel is-full-span">
                  <h3 className="panel-title">東漢女性真實社會地位與活動邊界</h3>
                  <ul className="history-list">
                    {novel.historicalReference.womenInEasternHan.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </article>
              )}

            {novel.historicalReference.historicalCastRules && (
              <article className="paper-panel">
                <h3 className="panel-title">正史人物準則（嚴禁演義虛構角色）</h3>
                <ul className="history-list">
                  {novel.historicalReference.historicalCastRules.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </article>
            )}

            <article className="paper-panel is-full-span">
              <h3 className="panel-title">歷史必然性原則與必經大事件年表（可調時序與順序）</h3>
              {novel.historicalReference.historicalInevitability && (
                <div className="inevitability-callout">
                  <ul className="history-list">
                    {novel.historicalReference.historicalInevitability.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="panel-divider" />
              <ul className="history-list is-timeline">
                {novel.historicalReference.timelineAnchors.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </article>
          </div>

          {novel.historicalReference.historicalFiguresPool &&
            novel.historicalReference.historicalFiguresPool.length > 0 && (
              <div className="figures-pool-section">
                <div className="section-header is-tight">
                  <div>
                    <span className="section-kicker">正史遺珠名錄</span>
                    <h3 className="section-title">
                      優先引入的《三國志》・《後漢書》・《資治通鑑》真實人物
                    </h3>
                  </div>
                  <span className="header-sub-hint">
                    共收錄 {novel.historicalReference.historicalFiguresPool.length} 組被演義略過卻影響歷史的實存人物
                  </span>
                </div>

                <div className="figures-pool-grid">
                  {novel.historicalReference.historicalFiguresPool.map((fig) => (
                    <article className="figure-card" key={fig.name}>
                      <div className="figure-card-top">
                        <h4 className="figure-name">{fig.name}</h4>
                        <span className="badge-muted">{fig.origin}</span>
                      </div>
                      <div className="figure-category">{fig.category}</div>
                      <div className="figure-source">史料出處：{fig.source}</div>
                      <p className="figure-impact">{fig.realImpact}</p>
                      <div className="figure-hook">
                        <span>劇情切入：</span>
                        {fig.storyHook}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
        </section>
      )}

      </details>

      {/* Annual 3-Book Publishing Schedule */}
      {library.annualPlan && (
        <section className="section-spacer">
          <div className="section-header">
            <div>
              <span className="section-kicker">年度出版計畫</span>
              <h2 className="section-title">{library.annualPlan.title}</h2>
            </div>
          </div>

          <div className="paper-panel">
            <p className="panel-body">{library.annualPlan.description}</p>
            <div className="panel-divider" />
            <div className="annual-slots-grid">
              {library.annualPlan.slots.map((item) => {
                const matchedBook = item.bookId
                  ? library.books.find((b) => b.id === item.bookId)
                  : null;
                const isActive = Boolean(matchedBook);
                return (
                  <div
                    className={`annual-slot-card ${!isActive ? 'is-upcoming-slot' : ''}`}
                    key={item.slot}
                  >
                    <div className="annual-slot-top">
                      <span className="volume-ordinal">{item.slot}</span>
                      <span
                        className={
                          isActive ? 'badge-vermilion-sm' : 'badge-outline'
                        }
                      >
                        {matchedBook ? matchedBook.novel.status : item.status}
                      </span>
                    </div>
                    <h3 className="annual-slot-title">《{item.title}》</h3>
                    <div className="annual-slot-meta">
                      <span>檔期：{item.period}</span>
                      <span>
                        篇幅：
                        {matchedBook
                          ? `已刊 ${matchedBook.stats.publishedCount} / ${item.plannedChapters} 章`
                          : `規劃 ${item.plannedChapters} 章（待啟刊日自動亮相）`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Long-Form Serialization Quality Guardrails */}
      {library.editorialGuardrails && (
        <section className="section-spacer">
          <div className="section-header">
            <div>
              <span className="section-kicker">長篇品質護欄</span>
              <h2 className="section-title">防吃書、去套語與張弛起伏品管機制</h2>
            </div>
          </div>

          <div className="about-grid">
            <article className="paper-panel">
              <h3 className="panel-title">文筆與張弛起伏守則</h3>
              <ul className="history-list">
                {library.editorialGuardrails.proseAndPacingPrinciples.map((rule, idx) => (
                  <li key={idx}>{rule}</li>
                ))}
              </ul>
            </article>

            <article className="paper-panel">
              <h3 className="panel-title">五級張力曲線與存稿緩衝</h3>
              <ul className="history-list is-timeline">
                {Object.entries(library.editorialGuardrails.tensionScale).map(([lvl, desc]) => (
                  <li key={lvl}>
                    <strong>張力 {lvl} 級</strong>：{desc}
                  </li>
                ))}
              </ul>
              <div className="panel-divider" />
              <ul className="history-list">
                {library.editorialGuardrails.operationalSafeguards.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </article>
          </div>
        </section>
      )}

      {/* Multi-Book Daily AI Pipeline */}
      <section className="section-spacer">
        <div className="section-header">
          <div>
            <span className="section-kicker">自動續寫流程</span>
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
              自動掃描館內每部連載作品，依各自的啟用狀態與每週更新日判斷今天（台灣時間）需要推送的書冊。
            </p>
          </div>
          <div className="pipeline-step">
            <div className="pipeline-icon">
              <Cpu size={18} strokeWidth={1.6} />
            </div>
            <h3>2. 獨立脈絡自動續寫</h3>
            <p>
              為每本書分別載入專屬世界觀、角色近況、歷次摘要與最近兩章原文，互不干擾地續寫新章。
            </p>
          </div>
          <div className="pipeline-step">
            <div className="pipeline-icon">
              <FileText size={18} strokeWidth={1.6} />
            </div>
            <h3>3. 回寫記憶與訂閱源</h3>
            <p>
              儲存新章節並回寫該書的人物與伏筆記憶，同時更新全館與各書專屬的訂閱清單。
            </p>
          </div>
          <div className="pipeline-step">
            <div className="pipeline-icon">
              <Calendar size={18} strokeWidth={1.6} />
            </div>
            <h3>4. 每日 08:00 自動上線</h3>
            <p>
              排程自動完成編譯與靜態發布，首頁於每日清晨準時亮起各書的「今日推送」卡片。
            </p>
          </div>
        </div>

        <div className="cli-card">
          <div className="cli-card-header">
            <Sparkles size={15} strokeWidth={1.7} />
            <span>每日連載訂閱服務</span>
          </div>
          <p className="panel-body">
            墨緣書屋於每日台灣時間上午八時同步更新各部連載新章，您可透過閱讀器訂閱全館總刊或單獨追蹤喜愛的書冊。
          </p>
          <div className="cli-rss-row">
            <Rss size={14} strokeWidth={1.7} />
            <span>全館總訂閱：</span>
            <a href="./rss.xml" target="_blank" rel="noreferrer">
              全館每日推送
            </a>
            {library.books.map((book) => (
              <React.Fragment key={book.id}>
                <span aria-hidden="true">·</span>
                <a href={book.rssFile} target="_blank" rel="noreferrer">
                  《{book.novel.title}》訂閱源
                </a>
              </React.Fragment>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};
