import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildContent } from './build-content.mjs';
import {
  countLiteraryWords,
  discoverBooks,
  getTodayInTimezone,
  getWeekdayForDateString,
  loadEnvFile,
  readBookChaptersIncludingDrafts,
  serializeFrontmatter,
} from './lib/content-utils.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function addDaysToDateString(yyyyMmDd, offsetDays) {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays, 4, 0, 0));
  const yr = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dy = String(dt.getUTCDate()).padStart(2, '0');
  return `${yr}-${mo}-${dy}`;
}

function parseArgs(argv) {
  const envBuffer = process.env.BUFFER_DAYS ? Number(process.env.BUFFER_DAYS) : null;
  const envMax = process.env.MAX_GENERATE_PER_RUN ? Number(process.env.MAX_GENERATE_PER_RUN) : null;

  const args = {
    mock: false,
    force: false,
    dryRun: false,
    auditExisting: false,
    allowStockOnly: process.env.ALLOW_STOCK_UNLOCK_ONLY === 'true',
    fillBuffer: process.env.FILL_BUFFER === 'true',
    date: null,
    bufferDays: Number.isFinite(envBuffer) ? envBuffer : null,
    maxPerRun: Number.isFinite(envMax) ? envMax : null,
    book:
      process.env.TARGET_BOOK && process.env.TARGET_BOOK !== 'all'
        ? process.env.TARGET_BOOK
        : null,
    hint: process.env.CHAPTER_HINT || '',
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--mock' || token === '--demo') {
      args.mock = true;
    } else if (token === '--force') {
      args.force = true;
    } else if (token === '--dry-run') {
      args.dryRun = true;
    } else if (token === '--audit-existing') {
      args.auditExisting = true;
    } else if (token === '--allow-stock-only') {
      args.allowStockOnly = true;
    } else if (token === '--fill-buffer') {
      args.fillBuffer = true;
    } else if (token === '--date' && argv[i + 1]) {
      args.date = argv[++i];
    } else if (token === '--buffer' && argv[i + 1]) {
      args.bufferDays = Math.max(0, Number(argv[++i]) || 0);
    } else if (token === '--max-per-run' && argv[i + 1]) {
      args.maxPerRun = Math.max(1, Number(argv[++i]) || 1);
    } else if (token === '--book' && argv[i + 1]) {
      const val = argv[++i];
      args.book = val === 'all' ? null : val;
    } else if ((token === '--prompt' || token === '--hint') && argv[i + 1]) {
      args.hint = argv[++i];
    }
  }
  return args;
}

function loadGuardrails() {
  const guardPath = path.join(ROOT_DIR, 'content', 'editorial-guardrails.json');
  if (!fs.existsSync(guardPath)) return null;
  return JSON.parse(fs.readFileSync(guardPath, 'utf8'));
}

/**
 * Dual-layer rhythm calculator (Macro volume arc + Micro anti-flatness / anti-burnout tension wave).
 */
function getChapterRhythmDirective(novel, chronicle, nextChapterNum) {
  const planned = novel.plannedLength;
  const total = Number(planned?.totalChapters) || 0;
  const volumes = Array.isArray(planned?.volumes) ? planned.volumes : [];
  const currentVol =
    volumes.find((v) => nextChapterNum >= v.startChapter && nextChapterNum <= v.endChapter) ||
    null;
  const nextVol = currentVol
    ? volumes.find((v) => v.volume === currentVol.volume + 1) || null
    : null;

  let targetTension = 3;
  let targetBeatType = '暗潮推進';
  let phaseLabel = '中段推進';
  let volumeProgress = 0.5;
  let remainingInVol = 10;

  // Golden 10-Chapters Web Novel Opening Hook Rule: never start slow and lose readers!
  if (nextChapterNum <= 10) {
    if (nextChapterNum <= 3) {
      targetTension = 4;
      targetBeatType = '黃金三章・開篇爆點';
      phaseLabel = '黃金開局・即刻拋出核心鉤子期';
    } else if (nextChapterNum <= 6) {
      targetTension = 4;
      targetBeatType = '趁熱升溫・首波交鋒';
      phaseLabel = '黃金十章・核心賣點實戰兌現期';
    } else if (nextChapterNum <= 9) {
      targetTension = 5;
      targetBeatType = '黃金十章・首波大爆點';
      phaseLabel = '黃金十章・全書首個大高潮爆發期';
    } else {
      targetTension = 3;
      targetBeatType = '首戰回韻・大線鉤子';
      phaseLabel = '黃金十章收官・留存轉折期';
    }
  } else if (currentVol) {
    const volSpan = Math.max(1, currentVol.endChapter - currentVol.startChapter + 1);
    const posInVol = nextChapterNum - currentVol.startChapter + 1;
    volumeProgress = posInVol / volSpan;
    remainingInVol = currentVol.endChapter - nextChapterNum;

    if (nextChapterNum === total) {
      targetTension = 5;
      targetBeatType = '全書終章大結局';
      phaseLabel = '全書收官';
    } else if (volumeProgress <= 0.18) {
      targetTension = 2;
      targetBeatType = '開卷蓄勢';
      phaseLabel = '開卷立局與鋪梗期';
    } else if (volumeProgress <= 0.38) {
      targetTension = 4;
      targetBeatType = '階段小高潮';
      phaseLabel = '首波交鋒與小高潮期';
    } else if (volumeProgress <= 0.55) {
      targetTension = 4;
      targetBeatType = '挫折低谷';
      phaseLabel = '中段危機與頓挫低谷期';
    } else if (volumeProgress <= 0.72) {
      targetTension = 3;
      targetBeatType = '反轉起勢';
      phaseLabel = '臥薪蓄力與破局反轉期';
    } else if (volumeProgress <= 0.92) {
      targetTension = 5;
      targetBeatType = '卷末大高潮';
      phaseLabel = '卷末伏筆引爆與大高潮期';
    } else {
      targetTension = 2;
      targetBeatType = '餘韻收束';
      phaseLabel = '卷末餘韻與銜接新卷期';
    }
  }

  // Micro 3-chapter anti-flatness & anti-burnout correction
  const recent2 = (chronicle || []).slice(-2);
  const recentTensions = recent2
    .map((c) => Number(c.tension))
    .filter((n) => Number.isFinite(n) && n >= 1 && n <= 5);

  let microNote =
    nextChapterNum <= 10
      ? '【黃金十章留存鐵律】正處開篇前十章生死留存窗口！嚴禁慢熱水日常或冗長背景說明，必須每章推進強衝突、反轉或情感／喜劇爆點，在第 7–9 章引爆全書第一個大高潮，徹底鉤住讀者！'
      : '延續合理張弛節奏，有鋪墊亦須有衝突或鉤子。';
  if (nextChapterNum > 10 && recentTensions.length === 2) {
    if (recentTensions[0] <= 2 && recentTensions[1] <= 2 && targetTension <= 3) {
      targetTension = 4;
      targetBeatType = '衝突升級／意外轉折';
      microNote =
        '【防平淡修正】前兩章節奏偏舒緩，本章強制升溫至高張力（4/5），必須安排明確衝突、危機爆發或意外神轉折，絕不可再寫平緩過場！';
    } else if (
      recentTensions[0] >= 4 &&
      recentTensions[1] >= 4 &&
      volumeProgress < 0.82 &&
      nextChapterNum !== total
    ) {
      targetTension = 2;
      targetBeatType = '張後回韻／暗埋新鉤';
      microNote =
        '【防疲乏修正】前兩章連續高壓高潮，本章刻意放緩至 2–3/5 做呼吸留白、人物深交、籌備盤點或幽默互動，並於結尾暗埋下一波更大危機的鉤子。';
    }
  }

  return {
    total,
    currentVol,
    nextVol,
    volumeProgress,
    remainingInVol,
    phaseLabel,
    targetTension,
    targetBeatType,
    microNote,
  };
}

function buildPacingPromptBlock(novel, rhythm, nextChapterNum) {
  const { total, currentVol, nextVol, remainingInVol, phaseLabel, targetTension, targetBeatType, microNote } =
    rhythm;

  const lines = ['\n【全書篇幅與雙層起伏節奏指令（Agents\' Room 戲劇曲線控制）】'];
  if (total > 0) {
    const progressPct = Math.min(100, Math.round((nextChapterNum / total) * 100));
    lines.push(`全書總規模：第 ${nextChapterNum} / ${total} 章（總進度 ${progressPct}%）`);
  }
  if (novel.plannedLength?.rhythmStyle) {
    lines.push(`本書波動基調：${novel.plannedLength.rhythmStyle}`);
  }
  if (currentVol) {
    lines.push(
      `當前卷次：第 ${currentVol.volume} 卷〈${currentVol.title}〉（第 ${currentVol.startChapter}–${currentVol.endChapter} 章，距卷末尚餘 ${remainingInVol} 章）`
    );
    lines.push(`本卷核心主線：${currentVol.arc}`);
    if (currentVol.beats) {
      lines.push(`本卷起伏節點：${currentVol.beats}`);
    }
  }

  lines.push(`本章節奏定位：${phaseLabel}｜目標節拍「${targetBeatType}」｜建議張力等級：${targetTension} / 5`);
  lines.push(microNote);

  if (total > 0 && nextChapterNum === total) {
    lines.push(
      '【終章大結局】本章為全書最終章！務必圓滿收束所有核心伏筆、呼應首章意象，給予主要人物動人且有餘韻的歸宿。'
    );
  } else if (currentVol && remainingInVol === 0) {
    lines.push(
      `【卷末終章】本章為第 ${currentVol.volume} 卷最終章！請將本卷主線收束於高潮餘韻，並於結尾自然拋出下一卷〈${nextVol?.title || '新卷'}〉的震撼序幕懸念。`
    );
  } else if (currentVol && remainingInVol <= 3) {
    lines.push(`【臨近卷末】距本卷收官僅餘 ${remainingInVol} 章，請收斂支線、全速推向卷末大高潮。`);
  }

  if (nextVol) {
    lines.push(`下一卷預告：第 ${nextVol.volume} 卷〈${nextVol.title}〉——${nextVol.arc}`);
  }

  return lines.join('\n') + '\n';
}

function buildGuardrailsPromptBlock(bookId, guardrails) {
  if (!guardrails) return '';

  const slopList = (guardrails.antiSlopLimits || [])
    .map((x) => `「${x.phrase}」≤${x.maxCount}次`)
    .join('、');

  const globalBanned = (guardrails.forbiddenPhrasesGlobal || [])
    .map((p) => `「${p}」`)
    .join('、');

  const bookRule = guardrails.bookSpecificForbidden?.[bookId];
  const bookBannedText = bookRule
    ? `\n- 本書紅線禁詞（${bookRule.label}，嚴禁出現半次）：${bookRule.phrases.join('、')}`
    : '';

  const dictionRules = Array.isArray(guardrails.dictionAndStyleStandards)
    ? `\n\n【寫作用詞與時代語感校對規準（嚴禁半文不白、簡體錯字與跨時代串味）】\n${guardrails.dictionAndStyleStandards.map((r, i) => `${i + 1}. ${r}`).join('\n')}`
    : '';

  return `\n【長篇連載品質護欄（EQ-Bench 去 AI 味＋防說教＋防污染紅線）】
${(guardrails.proseAndPacingPrinciples || []).map((r, i) => `${i + 1}. ${r}`).join('\n')}
- 高頻 AI 套語單章嚴格上限：${slopList}
- 全站嚴禁之說教與公式化套語（出現次數必須為 0）：${globalBanned}${bookBannedText}${dictionRules}\n`;
}

function buildForeshadowingPromptBlock(novel, nextChapterNum) {
  const ledger = Array.isArray(novel.foreshadowingLedger) ? novel.foreshadowingLedger : [];
  const active = ledger.filter((f) => f.status !== '已圓滿回收');
  if (active.length === 0) return '';

  const lines = ['\n【三層長篇伏筆管理帳本（短線・中線・終極長線嚴格排程）】'];
  for (const f of active) {
    let directive = '【維持暗線・可自然輕輕呼應，嚴禁提前劇透說破！】';
    if (f.status === '待埋設' && nextChapterNum >= f.plantedChapter - 2) {
      directive = `【埋設窗口已到（預計第 ${f.plantedChapter} 章前後）】請以冰山留白手法自然埋下此線索，不可刻意說破！`;
    } else if (f.status === '待埋設') {
      directive = `【尚未到埋設期（預計第 ${f.plantedChapter} 章）】目前切勿提前引入。`;
    } else if (nextChapterNum >= f.payoffStart && nextChapterNum <= f.payoffEnd) {
      directive = `【進入回收窗口（第 ${f.payoffStart}–${f.payoffEnd} 章）】可依劇情高潮安排逐步揭示或圓滿回收！`;
    } else if (nextChapterNum > f.payoffEnd) {
      directive = `【已逾預期回收窗口（第 ${f.payoffStart}–${f.payoffEnd} 章）】請儘速合理收束此伏筆，切勿淪為忘記回收的爛坑！`;
    }

    lines.push(
      `- [${f.id}｜${f.tier}｜${f.status}] ${directive}\n  表層線索：${f.clue}\n  底層真相（僅供作者保持一致，未達回收窗口絕不可劇透）：${f.hiddenTruth}`
    );
  }
  return lines.join('\n') + '\n';
}

function buildMilestonesAndVoicePromptBlock(novel, nextChapterNum) {
  const parts = [];

  if (novel.storyMilestones) {
    const ms = novel.storyMilestones;
    parts.push('\n【短・中・長期進度里程碑與防跑偏檢核（務必對齊路線）】');
    if (Array.isArray(ms.northStarRules) && ms.northStarRules.length > 0) {
      parts.push('核心主軸紅線：');
      ms.northStarRules.forEach((r, i) => parts.push(`${i + 1}. ${r}`));
    }
    const allActive = [
      ...(ms.shortTerm || []).map((x) => ({ ...x, scope: '短期' })),
      ...(ms.midTerm || []).map((x) => ({ ...x, scope: '中期' })),
      ...(ms.longTerm || []).map((x) => ({ ...x, scope: '長期' })),
    ].filter(
      (m) =>
        m.status !== '已達成' &&
        (!m.startChapter || nextChapterNum >= m.startChapter - 2) &&
        nextChapterNum <= m.deadlineChapter + 5
    );
    if (allActive.length > 0) {
      parts.push('當前區間進度檢核點：');
      for (const m of allActive) {
        const capText = m.maxForceCap ? `｜實兵天花板：≤${m.maxForceCap}人` : '';
        parts.push(
          `- [${m.id}｜${m.scope}｜${m.chapterRange}${capText}] 目標：${m.goal}\n  防跑偏檢查：${m.driftCheck || '保持主線推進'}`
        );
      }
    }
  }

  if (novel.powerCeilingLock) {
    const pcl = novel.powerCeilingLock;
    parts.push('\n【戰力永久封頂鎖與肉體老化鐵律（嚴禁戰力通膨、嚴禁凍齡不老）】');
    if (pcl.ceilingSummary) parts.push(`封頂原則：${pcl.ceilingSummary}`);
    if (Array.isArray(pcl.hardLimits)) {
      pcl.hardLimits.forEach((lim) => parts.push(`- ${lim}`));
    }
    if (pcl.agingAndMortality) parts.push(`肉體老化與世代交替：${pcl.agingAndMortality}`);
  }

  if (novel.informationAccessRules) {
    const iar = novel.informationAccessRules;
    parts.push('\n【資料與情報權限分級鐵律（嚴禁越級窺密、嚴禁全知上帝視角）】');
    if (iar.corePrinciple) parts.push(`核心原則：${iar.corePrinciple}`);
    if (Array.isArray(iar.clearanceTiers)) {
      iar.clearanceTiers.forEach((tier) => parts.push(`- ${tier}`));
    }
    if (Array.isArray(iar.prohibitedLeaks)) {
      parts.push('禁止越權紅線：');
      iar.prohibitedLeaks.forEach((rule) => parts.push(`- ${rule}`));
    }
  }

  if (novel.familyAndLineage) {
    const fam = novel.familyAndLineage;
    parts.push('\n【家庭、宗族、婚配與世代傳承設定】');
    if (fam.protagonistRoots) parts.push(`- 主角原生家庭：${fam.protagonistRoots}`);
    if (fam.partnerFamily) parts.push(`- 搭檔／女主家族：${fam.partnerFamily}`);
    if (fam.marriageAndSuccession) parts.push(`- 婚配與傳承原則：${fam.marriageAndSuccession}`);
  }

  if (novel.worldDetails) {
    const wd = novel.worldDetails;
    parts.push('\n【生計經濟、飲食風土與地理距離實感】');
    for (const x of wd.livelihoodAndEconomics || []) parts.push(`- ${x}`);
    for (const x of wd.climateAndGeography || []) parts.push(`- ${x}`);
    for (const x of wd.foodAndDailyFlavor || []) parts.push(`- ${x}`);
  }

  if (Array.isArray(novel.plannedCastPool) && novel.plannedCastPool.length > 0) {
    parts.push('\n【預定登場關鍵配角與反派人物池（嚴禁撞名、依規劃窗口自然引入）】');
    for (const p of novel.plannedCastPool) {
      const secret = p.secretNote ? `｜作者機密（未達窗口勿劇透）：${p.secretNote}` : '';
      parts.push(`- ${p.name}（${p.role}｜${p.plannedWindow}）：${p.traits}${secret}`);
    }
  }

  if (novel.secretAuthorNotes && typeof novel.secretAuthorNotes === 'object') {
    parts.push('\n【最高機密・作者私有底牌（僅供伏筆一致性控制，未達回收窗口絕不可劇透說破）】');
    for (const [k, v] of Object.entries(novel.secretAuthorNotes)) {
      parts.push(`- ${k}：${v}`);
    }
  }

  if (novel.voiceGuide) {
    const vg = novel.voiceGuide;
    parts.push('\n【角色對話語域、稱謂與幽默呼吸感守則】');
    if (vg.summary) parts.push(`總則：${vg.summary}`);
    if (Array.isArray(vg.registers)) {
      for (const reg of vg.registers) {
        parts.push(`- ${reg.group}：語氣「${reg.tone}」｜用詞「${reg.diction}」｜忌「${reg.avoid}」`);
      }
    }
    if (vg.addressAndEtiquette) parts.push(`稱謂禮儀：${vg.addressAndEtiquette}`);
    if (vg.humorAndWarmth) parts.push(`幽默與煙火氣：${vg.humorAndWarmth}`);
  }

  return parts.length > 0 ? parts.join('\n') + '\n' : '';
}

function buildPrompts(bookId, config, chapters, nextChapterNum, targetDate, hint, guardrails, rhythm) {
  const { novel, chronicle = [] } = config;
  const recentChapters = chapters.slice(-2);

  const systemPrompt = [
    '你是一位擅長繁體中文（台灣文學書面語）的專業長篇小說家，正在執筆墨緣書屋的每日連載長篇。',
    '請嚴格遵守作品世界觀、硬事實帳本（worldState）、時代考據、人物性格語氣差異、張弛節奏指令與去 AI 味品管紅線，絕不可吃書、絕不可說教、絕不可使用公式化結尾。',
    '【反降智核心要求】任何對手、權臣、名將或配角下筆前皆須先從其自身利益、資訊與城府出發推演行動：嚴禁為了襯托主角而讓對手降智、當街無腦挑釁、狂妄話多曝露底牌、或自行作死踩坑；主角的每一次破局都須仰賴真實資訊差、制度縫隙、利益交換或伴隨代價的險勝，賢才亦不可見面便輕易納頭拜服。',
    '【現實因果與資源守恆】嚴禁突然憑空多出兵力、無故有人送錢送糧、或靠三言兩語換得無償大筆軍資！一切兵員招募、錢糧籌措、軍械打造與通訊皆須有真實來源與代價，並與 worldState 帳本嚴格對帳。',
    '【節奏留白與伏筆法則】底層因果必須合乎現實，但敘事表層為配合節奏不必事無鉅細一次說透！可將部分交易細節、人物動機、暗中佈局或書信殘語刻意留白、只露冰山一角，同時將真相線索寫入 updatedPlotThreads 作為日後反轉回收之伏筆，切忌寫成繁瑣記帳流水帳。',
    '所有標點符號必須使用標準繁體中文全形標點（如「」、——、……、，、。），不可使用簡體字或英文半形引號。',
    '請只輸出純 JSON 物件，不要加上任何解說文字或 Markdown 說明。',
  ].join('\n');

  // SCORE / RecurrentGPT hierarchical memory: all completed volume summaries + latest 20 chapter chronicles
  const volumeSummariesText = (novel.volumeSummaries || [])
    .map((vs) => `【第 ${vs.volume} 卷〈${vs.title}〉（第 ${vs.range} 章）卷級總結】：${vs.summary}`)
    .join('\n');

  const recentChronicle = chronicle.slice(-20);
  const chronicleText = recentChronicle
    .map(
      (item) =>
        `第 ${item.chapter} 章（${item.date}｜張力${item.tension ?? '-'}/5・${item.beatType || '連載'}）《${item.title}》：${item.summary}`
    )
    .join('\n');

  const worldStateEntries = Object.entries(novel.worldState || {});
  const worldStateText =
    worldStateEntries.length > 0
      ? `\n【SCORE 硬事實狀態帳本（下筆必核，嚴禁自相矛盾）】\n${worldStateEntries
          .map(([k, v]) => `- ${k}：${v}`)
          .join('\n')}\n`
      : '';

  const recentText = recentChapters
    .map(
      (ch) =>
        `=== 第 ${ch.chapter} 章《${ch.title}》（${ch.publishDate}）全文 ===\n${ch.content}`
    )
    .join('\n\n');

  const outlineHint =
    novel.upcomingOutline && novel.upcomingOutline.length > 0
      ? novel.upcomingOutline[0]
      : '順應前章尾聲與當前卷次節點自然推進，並保有清晰起伏轉折。';

  const pacingSection = buildPacingPromptBlock(novel, rhythm, nextChapterNum);
  const milestonesAndVoiceSection = buildMilestonesAndVoicePromptBlock(novel, nextChapterNum);
  const foreshadowingSection = buildForeshadowingPromptBlock(novel, nextChapterNum);
  const guardrailsSection = buildGuardrailsPromptBlock(bookId, guardrails);

  const factionSection = novel.factionStrategy
    ? `\n【主角陣營與自立路線（務必長期貫徹）】
定位：${novel.factionStrategy.alignment}
外交原則：${novel.factionStrategy.diplomacy}
階段藍圖：
${(novel.factionStrategy.roadmap || []).map((step, i) => `${i + 1}. ${step}`).join('\n')}\n`
    : '';

  const recruitmentSection = novel.recruitmentStrategy
    ? `\n【漢末寫實招才、六大軍事職能與不可招募歷史紅線（嚴禁集郵與人設崩壞）】
核心原則：${novel.recruitmentStrategy.corePrinciple}
對比曹袁之差異化籌碼：${novel.recruitmentStrategy.differentiationVsCaoYuan}
三圈層招才階梯：
${(novel.recruitmentStrategy.threeTierLadder || []).map((x) => `- ${x}`).join('\n')}
漸進四步收心與內部磨合：
${(novel.recruitmentStrategy.fourStepTrustArc || []).map((x) => `- ${x}`).join('\n')}
全兵種六大軍事職能配置：
${(novel.recruitmentStrategy.militaryBranches || []).map((x) => `- ${x}`).join('\n')}
絕對不可違背之不可招募紅線（違之必毀歷史真實感）：
${(novel.recruitmentStrategy.unrecruitableRedlines || []).map((x) => `- ${x}`).join('\n')}\n`
    : '';

  const historicalSection = novel.historicalReference
    ? `\n【時代歷史考據與量化鐵律】
時代背景：${novel.historicalReference.eraOverview}
地理與州郡：
${(novel.historicalReference.geographyAndRegions || []).map((x) => `- ${x}`).join('\n')}
人口與社會階層：
${(novel.historicalReference.demographicsAndSociety || []).map((x) => `- ${x}`).join('\n')}
官制與禁軍結構：
${(novel.historicalReference.institutionsAndMilitary || []).map((x) => `- ${x}`).join('\n')}
真實兵力、裝備與後勤：
${(novel.historicalReference.militaryAndLogisticsRules || []).map((x) => `- ${x}`).join('\n')}
貨幣與日常生活禁忌：
${(novel.historicalReference.economyAndDailyLife || []).map((x) => `- ${x}`).join('\n')}
${
  novel.historicalReference.agricultureAndGeography
    ? `農時熟成週期與四季制約（嚴禁一月收糧或忽視汛期封山）：
${(novel.historicalReference.agricultureAndGeography.cropCycles || []).map((x) => `- ${x}`).join('\n')}
${(novel.historicalReference.agricultureAndGeography.seasonalConstraints || []).map((x) => `- ${x}`).join('\n')}
關鍵城池真實距離與通行天數表（嚴禁日行千里與瞬間移動）：
${(novel.historicalReference.agricultureAndGeography.cityDistanceTable || []).map((x) => `- ${x}`).join('\n')}
練兵與育成週期：
${(novel.historicalReference.agricultureAndGeography.trainingAndBreedingCycles || []).map((x) => `- ${x}`).join('\n')}`
    : ''
}
${
  novel.historicalReference.realisticTechTree
    ? `三階寫實科技樹演進原則（${novel.historicalReference.realisticTechTree.philosophy}）：
${(novel.historicalReference.realisticTechTree.tiers || [])
  .map((t) => `- ${t.tier}：可研發【${t.unlocks}】｜真實代價【${t.realisticCosts}】`)
  .join('\n')}
不可跨越之現代工業紅線：
${(novel.historicalReference.realisticTechTree.impossibleRedlines || []).map((x) => `- ${x}`).join('\n')}`
    : ''
}
${
  Array.isArray(novel.historicalReference.governanceRealities) &&
  novel.historicalReference.governanceRealities.length > 0
    ? `漢末亂世真實治理與生存課題（隨劇情自然浮現之現實阻礙與衝突來源）：
${novel.historicalReference.governanceRealities.map((x) => `- ${x}`).join('\n')}`
    : ''
}
${
  Array.isArray(novel.historicalReference.womenInEasternHan) &&
  novel.historicalReference.womenInEasternHan.length > 0
    ? `東漢女性真實社會地位與活動邊界（嚴守禮制空間與門第張力）：
${novel.historicalReference.womenInEasternHan.map((x) => `- ${x}`).join('\n')}`
    : ''
}
正史人物嚴格紅線（絕對禁止演義虛構角色）：
${(novel.historicalReference.historicalCastRules || []).map((x) => `- ${x}`).join('\n')}
優先引用的正史遺珠人物名錄：
${(novel.historicalReference.historicalFiguresPool || [])
  .map((f) => `- ${f.name}（${f.origin}｜${f.category}｜出處：${f.source}）：${f.realImpact}｜切入方向：${f.storyHook}`)
  .join('\n')}
歷史必然性與事件時序原則：
${(novel.historicalReference.historicalInevitability || []).map((x) => `- ${x}`).join('\n')}
必經之歷史大事件坐標（不可輕易迴避抹除，但可配合劇情因果改動發生年代或先後順序）：
${(novel.historicalReference.timelineAnchors || []).map((x) => `- ${x}`).join('\n')}\n`
    : '';

  const userPrompt = `請為連載小說《${novel.title}》撰寫第 ${nextChapterNum} 章（預計推送日期：${targetDate}）。

【作品設定】
書名：${novel.title}（${novel.subtitle}）
類型：${(novel.genre || []).join('、')}
簡介：${novel.synopsis}
世界觀：${novel.worldBuilding}
${worldStateText}${pacingSection}${milestonesAndVoiceSection}${foreshadowingSection}${guardrailsSection}${factionSection}${recruitmentSection}${historicalSection}
【文風與節奏】
語言：${novel.writingStyle?.language}
調性：${novel.writingStyle?.tone}
節奏：${novel.writingStyle?.pacing}
寫作原則：
${(novel.writingStyle?.rules || []).map((r, i) => `${i + 1}. ${r}`).join('\n')}

【已建檔人物、能力邊界、專屬說話口氣與當前狀態（嚴守每人短板與年齡體能上限，隨時間線同步更新）】
${(novel.characters || [])
  .map((c) => {
    const cb = c.capabilityBounds
      ? `｜擅長：${c.capabilityBounds.strengths}｜短板上限：${c.capabilityBounds.hardWeaknesses}｜年齡體能：${c.capabilityBounds.ageLimitNote}`
      : '';
    const vp = c.voiceProfile
      ? `｜口氣：${c.voiceProfile.cadence}（用詞：${c.voiceProfile.diction}；稱謂：${c.voiceProfile.addressStyle}；忌：${c.voiceProfile.avoid}）`
      : '';
    return `- ${c.name}（${c.role}，${c.age}${c.birthYear ? `／生年${c.birthYear}` : ''}）：${c.traits}${cb}${vp}｜近況：${c.currentState}`;
  })
  .join('\n')}

【進行中的伏筆與主線】
${(novel.activePlotThreads || []).map((t, i) => `${i + 1}. ${t}`).join('\n')}

${volumeSummariesText ? `【已完成卷次總結】\n${volumeSummariesText}\n\n` : ''}【近期章節大事記】
${chronicleText || '（尚無前章）'}

【近期兩章完整原文（請確保無縫銜接）】
${recentText || '（尚無前章）'}

【本章創作指引】
建議劇情方向：${outlineHint}
${hint ? `作者特別指定靈感：${hint}` : ''}

請回傳嚴格符合以下結構的 JSON 物件：
{
  "title": "本章標題（4 至 10 字，富文學或張力意象）",
  "subtitle": "本章副標題（10 至 22 字）",
  "epigraph": "一句適合置於章首的短句題記（不可說教）",
  "summary": "70 至 120 字的本章劇情摘要，供後續章節延續記憶",
  "mood": "以中點分隔的兩個氛圍詞，例如「寒夜・交鋒」",
  "tension": ${rhythm.targetTension},
  "beatType": "${rhythm.targetBeatType}",
  "tags": ["標籤1", "標籤2", "標籤3"],
  "content": "完整小說正文，約 1600 至 2300 字。請以空行分段，轉場可使用 ***，書信密札可用 > 引用語法。結尾須停在具體動作、對話或懸念定格，嚴禁公式化總結。",
  "worldStateUpdates": {
    "僅填入本章有變化的世界帳本欄位名": "更新後的精準狀態（時間、地點、兵力糧草、物品、關係等）"
  },
  "characterUpdates": [
    {
      "name": "本章有狀態／官職／年齡變化的既有角色名",
      "currentState": "更新後的簡短近況描述",
      "role": "可選：若隨時間線升遷或身分轉變則填入新職銜，無變化省略",
      "age": "可選：若跨年長一歲則填入新年齡，無變化省略"
    }
  ],
  "newCharacters": [
    {
      "name": "本章首次正式登場且未來會反覆出現的重要新角色名（原創配角可自由刻畫，無則傳空陣列 []）",
      "role": "身分職位",
      "age": "年齡",
      "birthYear": 0,
      "traits": "性格與特徵",
      "capabilityBounds": {
        "strengths": "明確擅長領域",
        "hardWeaknesses": "明確短板與不可逾越上限（絕不強制升級變全能）",
        "ageLimitNote": "生年與體能／壽命上限備註"
      },
      "voiceProfile": {
        "cadence": "說話節奏",
        "diction": "用詞行話習慣",
        "addressStyle": "自稱與稱人方式",
        "avoid": "禁用口吻"
      },
      "currentState": "本章結尾狀態"
    }
  ],
  "milestoneUpdates": [
    { "id": "若有達成 storyMilestones 中的里程碑ID（無則傳空陣列 []）", "status": "進行中 | 已達成" }
  ],
  "updatedPlotThreads": [
    "更新後仍待揭曉的近期短線懸念清單（保留未解、移除已解、新增本章刻意留白的細節伏筆）"
  ],
  "foreshadowingUpdates": [
    { "id": "若有埋設、部分揭示或圓滿回收帳本中的伏筆ID（無則傳空陣列 []）", "status": "已埋設・待回收 | 已部分揭示 | 已圓滿回收" }
  ]
}`;

  return { systemPrompt, userPrompt };
}

function parseJsonResponse(rawText) {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('AI 回傳內容無法解析為有效 JSON。');
  }
}

async function callConfiguredAI({ systemPrompt, userPrompt, temperature = 0.82 }) {
  const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();

  if (provider === 'openai') {
    const apiKey = process.env.OPENAI_API_KEY;
    const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const model = process.env.AI_MODEL || 'gpt-4.1-mini';

    if (!apiKey || apiKey === 'your_openai_api_key_here') {
      throw new Error(
        '尚未設定有效的 OPENAI_API_KEY。請在 .env 或環境變數中填入金鑰，或使用 --mock 參數測試排程流程。'
      );
    }

    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`OpenAI 相容 API 呼叫失敗 (${res.status}): ${errBody}`);
    }

    const json = await res.json();
    const text = json?.choices?.[0]?.message?.content;
    if (!text) throw new Error('OpenAI 相容 API 未回傳文字內容。');
    return { parsed: parseJsonResponse(text), providerLabel: `openai:${model}` };
  }

  if (provider === 'gemini') {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'your_gemini_api_key_here') {
      throw new Error(
        '尚未設定有效的 GEMINI_API_KEY。請在 .env 或環境變數中填入金鑰，或使用 --mock 參數測試排程流程。'
      );
    }

    const model = process.env.AI_MODEL || 'gemini-2.5-flash';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Gemini API 呼叫失敗 (${res.status}): ${errBody}`);
    }

    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Gemini API 未回傳文字內容，請檢查模型配額或內容安全設定。');
    return { parsed: parseJsonResponse(text), providerLabel: `gemini:${model}` };
  }

  throw new Error(`不支援的 AI_PROVIDER：${provider}（請使用 gemini 或 openai）`);
}

/**
 * DOC-inspired auto-outline replenisher: keeps a rolling 5-chapter undulating outline stocked.
 */
async function replenishOutlineIfNeeded(bookEntry, nextChapterNum, rhythm) {
  const { config, configPath } = bookEntry;
  const { novel, chronicle = [] } = config;
  const existing = Array.isArray(novel.upcomingOutline) ? novel.upcomingOutline : [];
  if (existing.length >= 2) return;

  const total = Number(novel.plannedLength?.totalChapters) || 0;
  const remainingTotal = total > 0 ? Math.max(0, total - nextChapterNum + 1) : 5;
  const planCount = Math.min(5, remainingTotal);
  if (planCount <= 0) return;

  console.log(
    `[planner] 《${novel.title}》細綱餘量不足，自動啟動 DOC 分層規劃，預先設計接下來 ${planCount} 章起伏細綱……`
  );

  const systemPrompt =
    '你是專業長篇小說總編輯，負責規劃中短期章節起伏細綱。請僅回傳純 JSON，嚴格遵守世界觀、歷史考據與張弛起伏節奏。';

  const userPrompt = `請為《${novel.title}》規劃第 ${nextChapterNum} 章至第 ${
    nextChapterNum + planCount - 1
  } 章的細分章綱（共 ${planCount} 條）。

當前卷次：${
    rhythm.currentVol
      ? `第 ${rhythm.currentVol.volume} 卷〈${rhythm.currentVol.title}〉（第 ${rhythm.currentVol.startChapter}–${rhythm.currentVol.endChapter} 章）`
      : '連載中'
  }
本卷主線：${rhythm.currentVol?.arc || novel.synopsis}
本卷起伏節點：${rhythm.currentVol?.beats || '起承轉合波浪推進'}
當前世界狀態帳本：${JSON.stringify(novel.worldState || {}, null, 0)}
進行中伏筆：${(novel.activePlotThreads || []).join('；')}
最近五章大事記：
${chronicle
  .slice(-5)
  .map((c) => `第${c.chapter}章《${c.title}》(${c.beatType || '-'}): ${c.summary}`)
  .join('\n')}

要求：這 ${planCount} 章必須有明顯的高低起伏（包含蓄勢、衝突或轉折、小高潮或挫折低谷、餘韻鉤子），不可連續平淡。
請回傳 JSON：
{
  "outlines": [
    "第 ${nextChapterNum} 章方向（建議張力 X/5・節拍）：具體事件、衝突與收尾鉤子"
  ]
}`;

  try {
    const { parsed } = await callConfiguredAI({ systemPrompt, userPrompt, temperature: 0.72 });
    if (Array.isArray(parsed?.outlines) && parsed.outlines.length > 0) {
      novel.upcomingOutline = [
        ...existing,
        ...parsed.outlines.map((s) => String(s).trim()).filter(Boolean),
      ];
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
      console.log(`[planner] 已為《${novel.title}》自動補齊 ${parsed.outlines.length} 章起伏細綱。`);
    }
  } catch (err) {
    console.warn(`[planner] 自動續編細綱略過（${err.message}），改沿用卷綱推進。`);
  }
}

/**
 * Deterministic prose, anti-slop (EQ-Bench), and domain-redline (ConStory-Bench) auditor.
 */
export function auditChapterText(bookId, content, guardrails, options = {}) {
  const issues = [];
  const text = String(content || '');
  const wordCount = countLiteraryWords(text);

  if (!options.skipWordCountBounds && guardrails?.wordCountBounds) {
    const { minWords, maxWords } = guardrails.wordCountBounds;
    if (wordCount < minWords) {
      issues.push({
        severity: 'error',
        type: 'word-count-low',
        message: `章節字數偏短（目前 ${wordCount} 字，低於下限 ${minWords} 字），請充實場景動作與對話細節。`,
      });
    } else if (wordCount > maxWords) {
      issues.push({
        severity: 'warn',
        type: 'word-count-high',
        message: `章節字數偏長（目前 ${wordCount} 字，高於上限 ${maxWords} 字），請精煉節奏避免注水。`,
      });
    }
  }

  for (const phrase of guardrails?.forbiddenPhrasesGlobal || []) {
    if (text.includes(phrase)) {
      issues.push({
        severity: 'error',
        type: 'forbidden-cliche',
        message: `包含嚴禁之 AI 說教／公式化套語「${phrase}」，必須改寫為具體畫面或對話。`,
      });
    }
  }

  const slopHits = [];
  for (const rule of guardrails?.antiSlopLimits || []) {
    const matches = text.match(new RegExp(rule.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'));
    const count = matches ? matches.length : 0;
    if (count > rule.maxCount) {
      slopHits.push(`${rule.phrase}(${count}/${rule.maxCount})`);
      issues.push({
        severity: 'error',
        type: 'ai-slop-overflow',
        message: `高頻 AI 套語「${rule.phrase}」出現 ${count} 次（上限 ${rule.maxCount} 次），請改用精準動詞或刪減。`,
      });
    }
  }

  const bookForbidden = guardrails?.bookSpecificForbidden?.[bookId];
  if (bookForbidden && Array.isArray(bookForbidden.phrases)) {
    for (const phrase of bookForbidden.phrases) {
      if (text.includes(phrase)) {
        issues.push({
          severity: 'error',
          type: 'domain-redline',
          message: `觸犯《${bookId}》設定紅線（${bookForbidden.label}）：誤用禁詞「${phrase}」，必須徹底移除！`,
        });
      }
    }
  }

  const paragraphs = text
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter((p) => p && !/^(\*{3,}|-{3,})$/.test(p));

  const seenParas = new Set();
  for (const p of paragraphs) {
    if (p.length >= 28 && seenParas.has(p)) {
      issues.push({
        severity: 'error',
        type: 'duplicate-paragraph',
        message: '偵測到重複段落，請重整敘事內容。',
      });
      break;
    }
    seenParas.add(p);
  }

  // Mobile readability check: flag overly dense brick paragraphs (> 320 literary chars)
  const brickPara = paragraphs.find((p) => !p.startsWith('>') && countLiteraryWords(p) > 320);
  if (brickPara) {
    issues.push({
      severity: 'warn',
      type: 'mobile-brick-paragraph',
      message: `偵測到單段超過 320 字（${countLiteraryWords(brickPara)} 字），不利手機閱讀，建議拆分短段。`,
    });
  }

  // Subtext over-explanation cliché check
  const subtextExplain = text.match(/(表面客氣，實則|言下之意是|這句話的意思其實是|表面上看似.*實則暗藏)/);
  if (subtextExplain) {
    issues.push({
      severity: 'warn',
      type: 'subtext-over-explain',
      message: `旁白疑似過度翻譯對話潛台詞（「${subtextExplain[0]}」），建議留白交由動作與讀者體會。`,
    });
  }

  // Han-era honorific check: avoid anachronistic "X大人" for Han officials
  if (bookId === 'hanmo-bianju') {
    const anachronisticHonorific = text.match(/(?:陸|曹|袁|盧|鮑|任|董|何|張|王|劉|官|諸位|幾位)大人/);
    if (anachronisticHonorific) {
      issues.push({
        severity: 'error',
        type: 'han-honorific-error',
        message: `東漢官長不以「${anachronisticHonorific[0]}」稱呼（東漢「大人」多尊稱父母長輩），請改稱校尉、尚書、府君、使君、明公或書佐。`,
      });
    }
  }

  const lastPara = paragraphs[paragraphs.length - 1] || '';
  if (/(或許這就是|人生就像|告訴我們|一切才剛開始|歸於平靜)/.test(lastPara)) {
    issues.push({
      severity: 'error',
      type: 'moralizing-ending',
      message: '章末出現說教或公式化昇華收尾，請改為具體動作、對話或懸念鏡頭作結。',
    });
  }

  const errors = issues.filter((i) => i.severity === 'error');
  return {
    passed: errors.length === 0,
    wordCount,
    slopHits,
    issues,
  };
}

/**
 * Re3-inspired single targeted self-revision pass when the automated auditor detects violations.
 */
async function reviseDraftIfNeeded(bookId, parsed, guardrails) {
  const audit = auditChapterText(bookId, parsed.content, guardrails);
  if (audit.passed) {
    console.log(
      `[audit] 品管稽核一次通過（${audit.wordCount} 字，無 AI 套語超標、無設定紅線污染）。`
    );
    return { parsed, audit };
  }

  console.warn(
    `[audit] 檢出 ${audit.issues.length} 項品質問題，啟動 Re3 自動去 AI 味與設定修訂迴路：\n` +
      audit.issues.map((i) => `  - [${i.type}] ${i.message}`).join('\n')
  );

  const systemPrompt =
    '你是資深繁體中文文學主編。請在不改動既有劇情事件與硬事實的前提下，精準修正初稿中檢出的每一項問題，徹底去除 AI 味與違規詞彙。僅輸出純 JSON。';

  const userPrompt = `以下小說章節初稿未通過自動品管稽核，請逐條修正所有問題並回傳完整 JSON（保留相同欄位結構）：

【必須修正的稽核問題】
${audit.issues.map((i, idx) => `${idx + 1}. ${i.message}`).join('\n')}

【待修訂 JSON 初稿】
${JSON.stringify(parsed, null, 2)}

請回傳修正後的完整 JSON 物件（保持 title, subtitle, epigraph, summary, mood, tension, beatType, tags, content, worldStateUpdates, characterUpdates, newCharacters, updatedPlotThreads 欄位完整）。`;

  const { parsed: revised } = await callConfiguredAI({
    systemPrompt,
    userPrompt,
    temperature: 0.65,
  });

  const reAudit = auditChapterText(bookId, revised.content, guardrails);
  console.log(
    `[audit] 修訂後複檢：${reAudit.passed ? '通過' : `尚餘 ${reAudit.issues.length} 項提示`}（${reAudit.wordCount} 字）。`
  );
  return { parsed: revised, audit: reAudit };
}

function generateMockChapter(bookId, nextChapterNum, hint, rhythm) {
  const hintNote = hint ? `（依指定靈感「${hint}」延展）` : '';

  if (bookId === 'altar-hero') {
    return {
      providerLabel: 'mock-demo',
      parsed: {
        title: '神明在考驗握力，魔王捏碎了酒杯',
        subtitle: '扛著兩噸祭壇北上探親的勇者，與在黑曜王座上徹底破防的青梅',
        epigraph: '為了讓妳安心念書，我連神殿地基都扛來了——等等，妳怎麼坐在魔王椅上？',
        summary: `王都晨曦神殿拔劍大典上，熱血青年雷恩為防魔潮危及赴北方念書的青梅艾莉絲，莊嚴握劍卻因三百年鏽死而將兩噸花崗岩祭壇整座扛上肩啟程；遠在魔界黑曜王座上透過水晶球目睹實況的第七代魔王艾莉絲當場認出雷恩，捏碎酒杯急令全魔界死守自己「乖巧青梅」的秘密。${hintNote}`,
        mood: '莊嚴・爆笑',
        tension: rhythm.targetTension,
        beatType: rhythm.targetBeatType,
        tags: ['拔劍大典', '魔王青梅', '兩噸石座'],
        content: `王都晨曦神殿的鐘聲響徹雲霄，十二道彩繪玻璃將正午陽光折射成神聖金柱，筆直落在中央那柄沉睡了三百年的傳說聖劍「晨曦之誓」上。\n\n國王端坐高台，三千名白袍聖職者屏息斂聲。大祭司瑟拉菲娜手捧銀色聖典，聲音清冷如雪泉：「百年魔潮將至，凡能拔出此劍者，即為天命勇者！」\n\n輪到來自偏遠灰燼鐵匠村的十八歲少年雷恩走上階梯時，他的步伐莊嚴得令人動容。他單膝跪地向聖光行禮，腦海裡閃過三年前離村赴北方念「貴族學院」的鄰家青梅艾莉絲留下的字條，雙手穩穩握住了冰涼的劍柄。\n\n「為了晨曦大陸的和平——也為了絕不讓魔軍吵到艾莉絲在北方學院專心寫功課，請回應我的決心吧，聖劍！」\n\n喀、喀喀喀——\n\n沒有清越的龍吟出鞘聲。相反，聖劍與底下重達兩噸的花崗岩祭壇之間，傳來三百年沒上油、徹底鏽死咬合的刺耳摩擦聲。\n\n> 「等等……小子住手！老夫三百年沒人抹油，早就跟石墩黏死了！你先去找壺橄欖油——」\n\n劍靈莫爾德的靈魂傳音還沒喊完，全殿三千人便聽見一聲震徹穹頂的巨響——「轟隆！」\n\n煙塵漫天之中，雷恩雙眼含淚，硬生生把重達兩噸的整塊神殿花崗岩基座連著聖劍、連著三寸地磚拔離地面，穩穩扛上了右肩！\n\n「原來如此！是神明擔心我一路太輕鬆，特地賜下整座祭壇讓我負重修行！大祭司不必送了，我這就北上討伐魔王！」\n\n大祭司瑟拉菲娜手中的銀色聖典「啪嗒」落地，聽見身後國王顫聲下令：「立刻追上去，把我們神殿地基給我搶回來！」\n\n***\n\n同一時刻，千里之外的魔界黑曜王殿。\n\n雷鳴滾滾，第七代滅世魔王「深淵女帝・伊麗莎白」披著三米長暗黑斗篷，端坐於萬骨王座之上，指尖輕晃高腳銀杯，正準備對麾下四天王宣讀自己昨晚熬夜改了七遍的威嚴開戰宣言。\n\n「報——陛下！王都傳來最新偵查影像，人類新任天命勇者已於方才誕生！」魔界第一大將軍巴爾托斯單膝跪地，恭敬點亮殿中的傳影水晶球。\n\n水晶球光影一轉，赫然映出一名滿臉熱血正氣、肩頭扛著兩噸花崗岩神殿地基狂奔出王都城門，嘴裡還對著路邊衛兵大喊「請問往北方女子貴族學院走哪條官道比較近」的鐵匠村少年。\n\n大殿內死寂了足足五秒。\n\n「咔嚓！」\n\n威震魔界的第七代滅世魔王面具底下的紅瞳驟然縮成針尖，手中精雕銀杯瞬間被硬生生捏成一團廢鐵。她優雅的左腳不受控制地輕輕跺了一下地磚，原本低沉冷酷的魔帝聲線硬生生破音了半個八度：\n\n「……雷、雷恩？！那個笨蛋怎麼成了勇者，還把神殿地板整塊拆下來扛著跑來找我？！」\n\n巴爾托斯愣住：「陛下，您認識那位人類勇者？末將這就率三萬暗黑鐵騎前去將他斬於馬下——」\n\n「斬你個頭！誰敢碰他一根汗毛，本王就把誰調去掃熔岩廁所！」艾莉絲猛地從王座彈起身，暗黑披風獵獵翻飛，發出了繼位三年來最急迫、最莊嚴、卻也最離譜的最高魔界軍令：\n\n「傳令四天王！不惜一切代價拖住他，絕不能讓他發現本王就是魔王！立刻在魔界邊境給我連夜蓋一間像樣的『北方女子貴族學院』——順便把本王壓箱底那件粗布連衣裙找出來！」`,
        worldStateUpdates: {
          主要場景: '王都出城官道／魔界黑曜王殿',
          魔王身分曝光風險: '15%（艾莉絲已透過水晶球認出雷恩並啟動全員遮掩作戰）',
        },
        characterUpdates: [
          {
            name: '雷恩',
            currentState: '扛著兩噸花崗岩神殿祭壇與鏽死聖劍熱血出城北上，尋找青梅艾莉絲的北方學院。',
          },
          {
            name: '艾莉絲（魔王名號：深淵女帝・伊麗莎白）',
            currentState: '在水晶球認出雷恩後當場捏碎銀杯，急令巴爾托斯與四天王連夜在邊境趕建假貴族學院。',
          },
        ],
        newCharacters: [],
        updatedPlotThreads: [
          '魔王艾莉絲勒令四天王連夜在魔界邊境趕工建造假「北方女子貴族學院」，全員演技危機迫在眉睫。',
          '大祭司瑟拉菲娜攜帶鐵鑿與潤滑油急追雷恩出城，誓要敲回王都神殿地基。',
          '極度遵守禮儀的暗殺者格林已帶著火漆《正式暗殺預約通知書》埋伏在出城官道前方。',
          '劍靈莫爾德刻意隱瞞了三百年前初代勇者與初代魔王相愛罷工的黑歷史。',
        ],
      },
    };
  }

  if (bookId === 'hanmo-bianju') {
    return {
      providerLabel: 'mock-demo',
      parsed: {
        title: '濁醪論兵與考工老匠',
        subtitle: '上東門外一碗濁酒，換來泰山薦書與六石強弩之技',
        epigraph: '亂世裡最稀罕的不是千軍萬馬，而是還沒起風便已磨好弓弦的人。',
        summary: `陸衡赴騎都尉鮑信之約，兩人於食肆矮席對飲濁醪，痛陳北軍虛實與袁紹難斷之憂，鮑信遂手書薦札暗通泰山與關東舊部；歸途陸衡憑西園腰牌在少府考工坊外尋得兩名被拖欠廩米的漢弩機括老匠。${hintNote}`,
        mood: '濁酒・機括',
        tension: rhythm.targetTension,
        beatType: rhythm.targetBeatType,
        tags: ['鮑信結義', '少府弩匠', '北渡籌備'],
        content: `次日黃昏，上東門內那間不起眼的食肆只點著兩盞豆油陶燈。熱氣混著炙羊脂與麥醪的微酸香氣在低矮木梁下飄散。\n\n騎都尉鮑信卸去了沉重玄甲，只穿一件粗麻短褐，盤膝坐在矮席上替陸衡斟滿一碗濁醪。兩人之間擺著兩枚熱胡餅與一碟鹽豆。\n\n「今日入大將軍府覆命，我見過袁本初了。」鮑信仰頭喝乾半碗，濃眉擰成一道深溝，「我直言董卓遠來疲敝、實兵不過數千，不如遣精騎守牢函谷與澠池，絕不許其跨入司隸半步。你猜袁本初怎麼回我？」\n\n陸衡指尖摩挲著粗陶碗沿，語氣平靜：「袁司隸定說，外兵不過借威以懾太后，大將軍坐擁北軍五營與西園諸部，何懼區區并州牧？」\n\n鮑信苦笑一聲，重重把碗頓在矮案上：「一字不差！他眼中只有四世三公的威勢，哪裡肯信北軍滿編不足五千、一旦宮禁生變便會群龍無首？我今日看明白了，這座洛陽城裡，清醒的人說話沒人聽，掌權的人卻都在等著點火。」\n\n鮑信並未輕率許諾什麼虛浮大話，只壓低嗓音，從衣袖取出一塊刻著「平陽」二字的舊木牌讓陸衡辨認記下：「你我萍水相逢，我不問你一個小書佐暗中打聽河洛驛道意欲何為。但若日後京畿生變、你有確切關隘軍情可通報泰山軍中，持此暗號至上東門外馬市尋姓許的馬販傳信，我必按實情回報消息——彼此留條明眼人的路。」\n\n陸衡鄭重拱手記下暗號：「都尉務實，陸衡求之不得。彼此以實情報實情，絕不虛言。」\n\n***\n\n辭別鮑信後，天色已徹底沉黑。陸衡繞道轉進南城西隅的少府考工坊外巷。司隸校尉府方才已行文各署清點軍械、嚴禁官匠私離，硬闖絕無可能；他先回署裡翻遍大喪移交舊檔，才找到一線合乎規矩的縫隙——坊中主造六石青銅弩機的老匠周叔年逾六十、舊疾纏身，本就合乎「病免除籍」條例。\n\n陸衡亮出腰間「典軍司・行」腰牌作為核驗舊弩的合理由頭，進了坊外低矮土屋，見老匠周叔正對著半具青銅弩機發愁，案旁僅剩半袋粗麥。\n\n陸衡沒有空口畫餅，直接把與沈家簡肆湊出的四匹緊實麻布與兩斗細鹽擱在案上，攤開剛代為填好的致仕病免文書：「周師傅，官署拖欠的兩個月廩米，這點鹽布先按市價墊上，不白給——算預支的工價。這份病免除籍文書明天過印後，您與令姪便不再是官匠籍，可光明正大隨商隊回河內休養；日後開工造弩，每成一具按市價分利結算粟米，可願接這筆實打實的買賣？」\n\n周叔枯瘦的手指驟然停在青銅機括之上，低頭仔細驗過麻布支數與文書印格，沉默良久，終於緩緩點了點頭。\n\n只是剛跨出土屋巷口，陸衡眼角餘光一掃，卻見街對面熱湯飯棚陰影裡，一名穿著司隸校尉府屬吏青衣的文書正默默合上手中木牘，不聲不響轉身沒入夜色。`,
        worldStateUpdates: {
          關鍵隨身物品:
            '曹操『典軍司・行』玄鐵腰牌、西漢錯金虎符殘片、縮摹河內戶籍與考工名錄、鮑信泰山通行憑信竹簡',
          各方勢力關係:
            '曹操（有意招攬）、盧植（器重）、鮑信（結為深交並贈憑信）、袁紹（未知陸衡）、涼州斥候（已赴函谷與孟津）',
        },
        characterUpdates: [
          {
            name: '鮑信（字允誠）',
            currentState: '諫袁紹勿召董卓未果，與陸衡濁醪深談後贈予泰山舊部憑信竹簡。',
          },
          {
            name: '陸衡（字子衡）',
            currentState: '獲鮑信憑信竹簡，並以麻布細鹽暗中接洽少府考工令下兩名六石強弩青銅機括老匠。',
          },
        ],
        newCharacters: [],
        updatedPlotThreads: [
          '少府弩機老匠周叔叔姪尚未給出最終答覆，須趕在宮變前安排其隨流民北渡。',
          '陸衡與沈青梧準備趁夜親赴孟津渡口勘查船隻與涼州斥候動向。',
          '河南中牟任峻已回信願以縑帛易粟，背後牽連潁川陽翟棗祗與奇士戲志才。',
          '袁紹拜司隸校尉後召董卓之勢日急，歷史必然的洛陽巨變已進入倒數。',
          '西漢錯金虎符殘片背銘文尚未解開來歷。',
        ],
      },
    };
  }

  return {
    providerLabel: 'mock-demo',
    parsed: {
      title: '舊時刻表上的七點零七分',
      subtitle: '青嵐輕便鐵道最後一班霧中列車的去向',
      epigraph: '每一張未曾剪角的車票，都替某段猶豫保留了登車的權利。',
      summary: `沈硯之與林知微在白露書店舊檔櫃裡找到民國六十年代青嵐輕便鐵道時刻表，確認「七點零七分」正是當年停駛前夕的末班山城小火車發車時刻，並迎來一位握著受潮硬紙車票的年邁老站長。${hintNote}`,
      mood: '舊紙・鐵道霧',
      tension: rhythm.targetTension,
      beatType: rhythm.targetBeatType,
      tags: ['青嵐驛站', '懷錶之謎', '老站長'],
      content: `銀殼懷錶內側那行細小的刻字，在晨光裡泛著微冷的銀灰。\n\n「癸亥秋分，贈沈兄鶴鳴存照，柒-〇七。」林知微輕聲念出，指腹摩挲著微涼的銅殼，「我祖父和你的祖父，原來三十年前就是舊識？可這只錶為什麼留在鐘錶行裡，編號又偏偏出現在《未寄錄》上？」\n\n沈硯之沒有急著猜測，轉身走向書架最深處的「山部」，從貼著泛黃標籤的牛皮檔案夾裡，抽出一張折痕發白的《青嵐輕便鐵道沿線時刻表》。紙面早已被山嵐浸成淺茶色，鉛字數字卻依舊工整。\n\n他把時刻表平鋪在櫃檯上，指尖停在最末一欄：「妳看這裡。」\n\n「青嵐驛發車，往山腳松溪站——每日末班，晚間七時零七分。」林知微讀完微微一怔，「青嵐輕便鐵道不是三十年前就廢線了嗎？」\n\n「正好是癸亥年秋分大火之後。」沈硯之望向窗外白茫茫的石階，「許阿婆說過，那場火燒毀了半座舊車站貨倉。從那以後，七點零七分的末班車就再也沒有開出山谷。」\n\n***\n\n午後霧氣稍歇時，剛調校好的黃銅風鈴清脆響起。推門進來的是一位戴著深灰呢帽、拄著黑檀手杖的老先生。他步伐雖慢，脊背卻挺得筆直。\n\n墨團從櫃檯跳上木凳，朝老人輕輕「喵」了一聲。\n\n老先生摘下帽子，客氣朝沈硯之點頭：「請問，這裡是沈鶴鳴老先生的書店嗎？我姓陳，從前在青嵐驛當站長。昨晚夢見老沈跟我說，我遺落三十年的那張硬紙票，還在這裡等著補蓋站印。」\n\n他從懷裡小心取出一個油紙包。展開後，裡頭靜靜躺著一張邊角燻黑受潮的厚紙車票，票面依稀印著「青嵐—松溪」與一道模糊的秋分日期戳記。\n\n櫃檯角落那盞原本沉寂的第七盞銅燈，就在油紙展開的瞬間，悄無聲息漾起一圈清冷微藍的火光。`,
      worldStateUpdates: {
        第七盞銅燈狀態: '因老站長陳伯攜帶燻黑舊車票登門而再度亮起微藍火光',
      },
      characterUpdates: [
        {
          name: '沈硯之',
          currentState: '查出七點零七分為舊青嵐輕便鐵道末班車時刻，並迎來前來尋票的老站長陳伯。',
        },
        {
          name: '林知微',
          currentState: '確認兩位祖父為三十年前故交，決定留下協助沈硯之調查車票與秋分大火之謎。',
        },
      ],
      newCharacters: [
        {
          name: '陳伯（前青嵐驛站長）',
          role: '已退休的舊青嵐輕便鐵道老站長',
          age: '78歲',
          traits: "語氣規矩拘謹、舉止猶帶鐵道員準時作風，對三十年前末班車懷有深切虧欠。",
          currentState: '攜帶一張邊角燻黑受潮的舊硬紙車票來到白露書店求助，引燃第七盞銅燈微光。',
        },
      ],
      updatedPlotThreads: [
        '老站長陳伯帶來的燻黑硬紙車票背後似乎藏有夾層字跡，等待沈硯之以托裱技法修復。',
        '林知微祖父為何在癸亥秋分贈與沈鶴鳴這只停在七點零七分的「柒-〇七」銀殼懷錶？',
        '許清霜尚未完整說出的「癸亥年秋分大火」真相。',
        '書店閣樓那只以雙魚銅鎖封住的樟木箱，鑰匙究竟在何處？',
      ],
    },
  };
}

function validateGeneratedPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('生成結果不是有效的物件格式。');
  }
  if (!payload.title || typeof payload.title !== 'string') {
    throw new Error('生成結果缺少章節標題 (title)。');
  }
  if (!payload.content || typeof payload.content !== 'string' || payload.content.trim().length < 200) {
    throw new Error('生成結果的正文內容過短或無效 (content)。');
  }
  if (!payload.summary || typeof payload.summary !== 'string') {
    payload.summary = payload.content.replace(/\s+/g, ' ').slice(0, 95) + '……';
  }
  if (!Array.isArray(payload.tags)) {
    payload.tags = ['每日連載'];
  }
}

async function generateOneChapterForDate(bookEntry, args, targetDate, guardrails) {
  const { id, config, configPath, chaptersDir, draftsDir } = bookEntry;
  const bookTitle = config.novel.title;
  const schedule = config.schedule || {};
  const tz = process.env.PUBLISH_TIMEZONE || schedule.timezone || 'Asia/Taipei';
  const todayDate = getTodayInTimezone(tz);

  if (schedule.enabled === false && !args.force) {
    return { status: 'skipped', reason: 'disabled' };
  }

  if (schedule.startDate && targetDate < schedule.startDate && !args.force) {
    return { status: 'skipped', reason: `before-start:${schedule.startDate}` };
  }

  const weekday = getWeekdayForDateString(targetDate);
  if (
    Array.isArray(schedule.daysOfWeek) &&
    schedule.daysOfWeek.length > 0 &&
    !schedule.daysOfWeek.includes(weekday) &&
    !args.force
  ) {
    return { status: 'skipped', reason: 'off-day' };
  }

  const existingChapters = readBookChaptersIncludingDrafts(bookEntry, { bookId: id, bookTitle });
  const alreadyPublishedForDate = existingChapters.find((ch) => ch.publishDate === targetDate);

  if (alreadyPublishedForDate && !args.force) {
    return { status: 'skipped', reason: `exists:${alreadyPublishedForDate.chapter}` };
  }

  const nextChapterNum =
    existingChapters.length > 0
      ? Math.max(...existingChapters.map((c) => c.chapter)) + 1
      : 1;

  const plannedTotal = Number(config.novel?.plannedLength?.totalChapters) || 0;
  if (plannedTotal > 0 && nextChapterNum > plannedTotal && !args.force) {
    console.log(
      `[generate:daily] 《${bookTitle}》已達預計總章數（${plannedTotal} 章），自動標記已完結並停止排程。`
    );
    config.novel.status = '已完結';
    config.schedule = { ...(config.schedule || {}), enabled: false };
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
    return { status: 'completed' };
  }

  const rhythm = getChapterRhythmDirective(config.novel, config.chronicle || [], nextChapterNum);

  console.log(
    `[generate:daily] 準備生成《${bookTitle}》(${id}) 第 ${nextChapterNum} 章（推送日 ${targetDate}｜節拍：${rhythm.targetBeatType}｜張力 ${rhythm.targetTension}/5）……`
  );

  let parsed;
  let providerLabel;

  if (args.mock) {
    console.log(`[generate:daily] 《${bookTitle}》使用 --mock 離線示範模式生成測試章節。`);
    const mockRes = generateMockChapter(id, nextChapterNum, args.hint, rhythm);
    parsed = mockRes.parsed;
    providerLabel = mockRes.providerLabel;
    const mockAudit = auditChapterText(id, parsed.content, guardrails, {
      skipWordCountBounds: true,
    });
    console.log(
      `[audit] 離線示範章節稽核：${mockAudit.passed ? '通過' : `${mockAudit.issues.length} 項提醒`}（${mockAudit.wordCount} 字）。`
    );
  } else {
    // Stage 1: DOC auto-outline replenisher
    await replenishOutlineIfNeeded(bookEntry, nextChapterNum, rhythm);

    // Stage 2: Draft with full memory, worldState ledger, rhythm directive & guardrails
    const prompts = buildPrompts(
      id,
      config,
      existingChapters,
      nextChapterNum,
      targetDate,
      args.hint,
      guardrails,
      rhythm
    );
    const aiRes = await callConfiguredAI(prompts);
    providerLabel = aiRes.providerLabel;
    validateGeneratedPayload(aiRes.parsed);

    // Stage 3: EQ-Bench / ConStory-Bench deterministic audit + Re3 single revision pass
    const revised = await reviseDraftIfNeeded(id, aiRes.parsed, guardrails);
    parsed = revised.parsed;
  }

  validateGeneratedPayload(parsed);

  const paddedNum = String(nextChapterNum).padStart(3, '0');
  const fileName = `${paddedNum}-${targetDate}.md`;
  const isFutureDraft = Boolean(targetDate && targetDate > todayDate);
  const outputDir = isFutureDraft && draftsDir ? draftsDir : chaptersDir;
  const filePath = path.join(outputDir, fileName);

  const finalTension =
    Number.isFinite(Number(parsed.tension)) && Number(parsed.tension) >= 1 && Number(parsed.tension) <= 5
      ? Number(parsed.tension)
      : rhythm.targetTension;
  const finalBeatType = String(parsed.beatType || rhythm.targetBeatType).trim();

  const frontmatter = serializeFrontmatter({
    chapter: nextChapterNum,
    title: parsed.title.trim(),
    subtitle: (parsed.subtitle || '').trim(),
    publishDate: targetDate,
    epigraph: (parsed.epigraph || '').trim(),
    summary: parsed.summary.trim(),
    tags: parsed.tags.slice(0, 4).map((t) => String(t).trim()).filter(Boolean),
    mood: (parsed.mood || '每日連載').trim(),
    tension: finalTension,
    beatType: finalBeatType,
    generatedBy: providerLabel,
  });

  const markdownFile = `${frontmatter}\n\n${parsed.content.trim()}\n`;

  if (args.dryRun) {
    console.log(`\n--- DRY RUN PREVIEW: 《${bookTitle}》(${id}) ---\n`);
    console.log(markdownFile);
    return { status: 'generated' };
  }

  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(filePath, markdownFile, 'utf8');

  // Stage 4: SCORE worldState ledger + character updates + newCharacters + volume summary compression
  config.chronicle = Array.isArray(config.chronicle) ? config.chronicle : [];
  config.chronicle.push({
    chapter: nextChapterNum,
    date: targetDate,
    title: parsed.title.trim(),
    tension: finalTension,
    beatType: finalBeatType,
    summary: parsed.summary.trim(),
  });

  if (parsed.worldStateUpdates && typeof parsed.worldStateUpdates === 'object') {
    config.novel.worldState = { ...(config.novel.worldState || {}) };
    for (const [k, v] of Object.entries(parsed.worldStateUpdates)) {
      if (k && v !== undefined && v !== null && String(v).trim()) {
        config.novel.worldState[k] = String(v).trim();
      }
    }
    config.novel.worldStateHistory = Array.isArray(config.novel.worldStateHistory)
      ? config.novel.worldStateHistory.filter((h) => Number(h.chapter) !== nextChapterNum)
      : [];
    config.novel.worldStateHistory.push({
      chapter: nextChapterNum,
      state: { ...config.novel.worldState },
    });
  }

  config.novel.characters = Array.isArray(config.novel.characters) ? config.novel.characters : [];
  if (Array.isArray(parsed.characterUpdates)) {
    for (const update of parsed.characterUpdates) {
      if (!update?.name || !update?.currentState) continue;
      const existingChar = config.novel.characters.find((c) => c.name === update.name);
      if (existingChar) {
        const nextState = String(update.currentState).trim();
        existingChar.currentState = nextState;
        const historyEntry = { chapter: nextChapterNum, state: nextState };
        if (update.role && String(update.role).trim()) {
          existingChar.role = String(update.role).trim();
          historyEntry.role = existingChar.role;
        }
        if (update.age && String(update.age).trim()) {
          existingChar.age = String(update.age).trim();
          historyEntry.age = existingChar.age;
        }
        existingChar.stateHistory = Array.isArray(existingChar.stateHistory)
          ? existingChar.stateHistory.filter((h) => Number(h.chapter) !== nextChapterNum)
          : [];
        existingChar.stateHistory.push(historyEntry);
      }
    }
  }

  if (Array.isArray(parsed.newCharacters)) {
    for (const newChar of parsed.newCharacters) {
      if (!newChar?.name || !newChar?.role) continue;
      const already = config.novel.characters.some((c) => c.name === newChar.name);
      if (!already) {
        const initState = String(newChar.currentState || '').trim();
        const roleStr = String(newChar.role).trim();
        const ageStr = String(newChar.age || '不詳').trim();
        const charRecord = {
          name: String(newChar.name).trim(),
          introducedChapter: nextChapterNum,
          role: roleStr,
          age: ageStr,
          traits: String(newChar.traits || '').trim(),
          currentState: initState,
          stateHistory: [{ chapter: nextChapterNum, state: initState, role: roleStr, age: ageStr }],
        };
        if (newChar.voiceProfile && typeof newChar.voiceProfile === 'object') {
          charRecord.voiceProfile = newChar.voiceProfile;
        }
        if (newChar.capabilityBounds && typeof newChar.capabilityBounds === 'object') {
          charRecord.capabilityBounds = newChar.capabilityBounds;
        }
        if (typeof newChar.birthYear === 'number' && newChar.birthYear > 0) {
          charRecord.birthYear = newChar.birthYear;
        }
        config.novel.characters.push(charRecord);
        console.log(`[memory] 新角色自動建檔：《${bookTitle}》新增「${newChar.name}」（第 ${nextChapterNum} 章登場）。`);
      }
    }
  }

  if (Array.isArray(parsed.milestoneUpdates) && config.novel.storyMilestones) {
    const groups = ['shortTerm', 'midTerm', 'longTerm'];
    for (const upd of parsed.milestoneUpdates) {
      if (!upd?.id || !upd?.status) continue;
      for (const g of groups) {
        const list = config.novel.storyMilestones[g];
        if (!Array.isArray(list)) continue;
        const target = list.find((m) => m.id === upd.id);
        if (target) {
          target.status = String(upd.status).trim();
          if (target.status === '已達成') {
            target.completedChapter = nextChapterNum;
          }
        }
      }
    }
  }

  if (Array.isArray(parsed.updatedPlotThreads) && parsed.updatedPlotThreads.length > 0) {
    config.novel.activePlotThreads = parsed.updatedPlotThreads
      .map((t) => String(t).trim())
      .filter(Boolean)
      .slice(0, 8);
  }

  if (
    Array.isArray(parsed.foreshadowingUpdates) &&
    Array.isArray(config.novel.foreshadowingLedger)
  ) {
    for (const upd of parsed.foreshadowingUpdates) {
      if (!upd?.id || !upd?.status) continue;
      const entry = config.novel.foreshadowingLedger.find((f) => f.id === upd.id);
      if (entry) {
        entry.status = String(upd.status).trim();
        if (entry.status === '已埋設・待回收' && (!entry.plantedChapter || entry.plantedChapter > nextChapterNum)) {
          entry.plantedChapter = nextChapterNum;
        }
      }
    }
  }

  if (Array.isArray(config.novel.upcomingOutline) && config.novel.upcomingOutline.length > 0 && !args.hint) {
    config.novel.upcomingOutline.shift();
  }

  // Compress volume summary upon completing the final chapter of a volume
  if (rhythm.currentVol && nextChapterNum === rhythm.currentVol.endChapter) {
    config.novel.volumeSummaries = Array.isArray(config.novel.volumeSummaries)
      ? config.novel.volumeSummaries
      : [];
    const volChaps = config.chronicle.filter(
      (c) =>
        c.chapter >= rhythm.currentVol.startChapter && c.chapter <= rhythm.currentVol.endChapter
    );
    const compressed = volChaps
      .map((c) => `第${c.chapter}章《${c.title}》${c.summary}`)
      .join(' ')
      .slice(0, 600);
    config.novel.volumeSummaries.push({
      volume: rhythm.currentVol.volume,
      title: rhythm.currentVol.title,
      range: `${rhythm.currentVol.startChapter}–${rhythm.currentVol.endChapter}`,
      summary: compressed,
    });
    console.log(
      `[memory] 第 ${rhythm.currentVol.volume} 卷〈${rhythm.currentVol.title}〉完卷，已寫入卷級壓縮記憶！`
    );
  }

  if (nextChapterNum === 1 && config.novel.status && config.novel.status.includes('啟刊')) {
    config.novel.status = '每日連載中';
  }

  if (plannedTotal > 0 && nextChapterNum >= plannedTotal) {
    config.novel.status = '已完結';
    config.schedule = { ...(config.schedule || {}), enabled: false };
    console.log(
      `[generate:daily] 恭喜！《${bookTitle}》已完成最終第 ${nextChapterNum} 章，自動標記「已完結」並關閉排程。`
    );
  }

  config.lastGeneratedAt = new Date().toISOString();
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');

  console.log(
    `[generate:daily] 已寫入：${isFutureDraft ? `drafts/books/${id}/${fileName}（本機未發佈存稿）` : `content/books/${id}/chapters/${fileName}`}`
  );
  return { status: 'generated' };
}

function isWeatherOpening(content) {
  const firstLine = String(content || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('>') && !/^(\*{3,}|-{3,})$/.test(l)) || '';
  const head = firstLine.slice(0, 28);
  return /(霧氣|山霧|細雨|暴雨|暮色|晨光|破曉|黃昏|天剛|風雨|雨聲|夜霧|新年的第一道陽光|凌晨)/.test(head);
}

const CROSS_BOOK_SIGNATURE_NAMES = {
  'seventh-lamp-of-bailu': ['沈硯之', '林知微', '許清霜', '沈鶴鳴'],
  'hanmo-bianju': ['陸衡', '沈青梧', '曹操', '袁紹', '董卓', '鮑信', '任峻', '棗祗', '戲志才'],
  'altar-hero': ['雷恩', '艾莉絲', '瑟拉菲娜', '巴爾托斯', '莫爾德', '莫里亞蒂'],
};

function runAuditOnExistingChapters(allBooks, guardrails) {
  console.log('[audit:chapters] 開始對全館既有章節執行主編品管、排版、跨書防串名與紅線掃描……');
  let totalChecked = 0;
  let totalErrors = 0;
  let totalWarnings = 0;

  for (const book of allBooks) {
    const foreignNames = Object.entries(CROSS_BOOK_SIGNATURE_NAMES)
      .filter(([otherId]) => otherId !== book.id)
      .flatMap(([, names]) => names);

    const chapters = readBookChaptersIncludingDrafts(book, {
      bookId: book.id,
      bookTitle: book.config.novel.title,
    });
    let consecutiveWeather = 0;
    for (const ch of chapters) {
      totalChecked += 1;
      const draftTag = ch.isDraft ? '［本機存稿］' : '';
      const result = auditChapterText(book.id, ch.content, guardrails);
      const errs = result.issues.filter((i) => i.severity === 'error');
      const warns = result.issues.filter((i) => i.severity !== 'error');

      for (const foreignName of foreignNames) {
        if (ch.content.includes(foreignName)) {
          errs.push({
            severity: 'error',
            type: 'cross-book-character-leak',
            message: `偵測到他書專屬核心角色名「${foreignName}」誤串入本書，請立即修正！`,
          });
        }
      }

      if (isWeatherOpening(ch.content)) {
        consecutiveWeather += 1;
        if (consecutiveWeather >= 4) {
          warns.push({
            severity: 'warn',
            type: 'opening-weather-streak',
            message: `已連續 ${consecutiveWeather} 章以天氣／晨暮景物起頭，後續章節請輪換動作、對話或物件特寫開篇。`,
          });
        }
      } else {
        consecutiveWeather = 0;
      }

      totalErrors += errs.length;
      totalWarnings += warns.length;

      if (errs.length > 0 || warns.length > 0) {
        console.log(
          `  ${errs.length > 0 ? '✗' : '⚠'} 《${book.config.novel.title}》第 ${ch.chapter} 章《${ch.title}》${draftTag}（${result.wordCount} 字）：`
        );
        for (const issue of [...errs, ...warns]) {
          console.log(`      - [${issue.severity}/${issue.type}] ${issue.message}`);
        }
      } else {
        console.log(
          `  ✓ 《${book.config.novel.title}》第 ${ch.chapter} 章《${ch.title}》${draftTag}（${result.wordCount} 字）通過`
        );
      }
    }
  }

  console.log(
    `[audit:chapters] 掃描完畢：共檢查 ${totalChecked} 章，${totalErrors} 項錯誤、${totalWarnings} 項優化提醒。`
  );
  if (totalErrors > 0) {
    process.exit(1);
  }
}

function hasConfiguredApiKey() {
  const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  if (provider === 'openai') {
    const key = String(process.env.OPENAI_API_KEY || '').trim();
    return Boolean(key && key !== 'your_openai_api_key_here');
  }
  const key = String(process.env.GEMINI_API_KEY || '').trim();
  return Boolean(key && key !== 'your_gemini_api_key_here');
}

async function main() {
  loadEnvFile(ROOT_DIR);
  const args = parseArgs(process.argv.slice(2));
  const guardrails = loadGuardrails();

  const siteConfig = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'content', 'site.json'), 'utf8')
  );
  const timezone = process.env.PUBLISH_TIMEZONE || siteConfig.schedule?.timezone || 'Asia/Taipei';
  const todayDate = getTodayInTimezone(timezone);

  const allBooks = discoverBooks(ROOT_DIR);
  if (allBooks.length === 0) {
    throw new Error('在 content/books/ 下找不到任何書籍設定檔（novel.json）。');
  }

  const targetBooks = args.book ? allBooks.filter((b) => b.id === args.book) : allBooks;
  if (targetBooks.length === 0) {
    throw new Error(`找不到指定書籍 ID「${args.book}」。可用 ID：${allBooks.map((b) => b.id).join(', ')}`);
  }

  if (args.auditExisting) {
    runAuditOnExistingChapters(targetBooks, guardrails);
    return;
  }

  if (!args.mock && args.allowStockOnly && !hasConfiguredApiKey()) {
    console.log(
      `[generate:daily] 未偵測到外部 AI API 金鑰（AI_PROVIDER=${process.env.AI_PROVIDER || 'gemini'}），切換為「免金鑰・預寫存稿每日自動解鎖模式」：略過雲端 AI 生成。`
    );
    if (!args.dryRun) {
      buildContent();
      console.log(
        `[generate:daily] 已依台灣時間 ${todayDate} 完成存稿解鎖與靜態資料重編。`
      );
    }
    return;
  }

  // Resolve target dates: explicit --date (single day) OR rolling safety buffer [today .. today + bufferDays]
  const configuredBuffer =
    args.bufferDays !== null
      ? args.bufferDays
      : Number(siteConfig.schedule?.bufferDays ?? 7);
  const configuredMaxPerRun = args.fillBuffer
    ? 999
    : args.maxPerRun !== null
      ? args.maxPerRun
      : Number(siteConfig.schedule?.maxGeneratePerRun ?? 2);

  let totalGenerated = 0;

  for (const bookEntry of targetBooks) {
    const bookTitle = bookEntry.config.novel.title;
    const schedule = bookEntry.config.schedule || {};

    if (schedule.enabled === false && !args.force) {
      console.log(`[generate:daily] 《${bookTitle}》已停用排程，略過。`);
      continue;
    }

    if (args.date) {
      const res = await generateOneChapterForDate(bookEntry, args, args.date, guardrails);
      if (res.status === 'generated') totalGenerated += 1;
      else if (res.reason?.startsWith('before-start:')) {
        console.log(
          `[generate:daily] 《${bookTitle}》尚未到預定啟刊日（${schedule.startDate}），維持待機狀態。`
        );
      } else if (res.reason?.startsWith('exists:')) {
        console.log(
          `[generate:daily] 《${bookTitle}》於 ${args.date} 已有第 ${res.reason.split(':')[1]} 章，略過重複生成。`
        );
      }
      continue;
    }

    // Rolling 7-day buffer mode
    const windowEnd = addDaysToDateString(todayDate, configuredBuffer);
    if (schedule.startDate && windowEnd < schedule.startDate && !args.force) {
      console.log(
        `[generate:daily] 《${bookTitle}》預定啟刊日為 ${schedule.startDate}（尚在 ${configuredBuffer} 日緩衝窗口之外），維持待機狀態。`
      );
      continue;
    }

    let generatedForThisBook = 0;
    for (let offset = 0; offset <= configuredBuffer; offset += 1) {
      if (generatedForThisBook >= configuredMaxPerRun) {
        console.log(
          `[generate:daily] 《${bookTitle}》本次已達單次安全上限（${configuredMaxPerRun} 章），其餘緩衝將於後續排程補齊。`
        );
        break;
      }

      const d = addDaysToDateString(todayDate, offset);
      const res = await generateOneChapterForDate(bookEntry, args, d, guardrails);
      if (res.status === 'generated') {
        generatedForThisBook += 1;
        totalGenerated += 1;
        if (args.dryRun) break; // Dry-run previews the next single due chapter cleanly
      } else if (res.status === 'completed') {
        break;
      }
    }

    if (generatedForThisBook === 0) {
      console.log(
        `[generate:daily] 《${bookTitle}》未來 ${configuredBuffer} 日存稿皆已備妥（至 ${windowEnd}），無須重複生成。`
      );
    }
  }

  if (!args.dryRun) {
    buildContent();
    console.log(`[generate:daily] 排程完成，本次共生成 ${totalGenerated} 篇新章節。`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error(`[generate:daily] 執行失敗：${err.message}`);
    process.exit(1);
  });
}
