import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { discoverBooks, readAllChapters } from './lib/content-utils.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function extractLeadingInteger(text) {
  const m = String(text || '').match(/(\d[\d,]*)/);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

function auditBookRoadmap(book) {
  const { id, config, chaptersDir } = book;
  const novel = config.novel || {};
  const title = novel.title || id;
  const chapters = readAllChapters(chaptersDir, { bookId: id, bookTitle: title });
  const latestChapter = chapters.length > 0 ? Math.max(...chapters.map((c) => c.chapter)) : 0;
  const totalPlanned = Number(novel.plannedLength?.totalChapters) || 0;
  const chronicle = Array.isArray(config.chronicle) ? config.chronicle : [];

  const errors = [];
  const warnings = [];
  const notes = [];

  if (latestChapter === 0) {
    notes.push(`尚未開更（啟刊日：${config.schedule?.startDate || '未定'}），檢查預置設定完整性`);
  }

  // 1. Short / Mid / Long storyMilestones deadline & drift audit
  const ms = novel.storyMilestones;
  if (!ms) {
    errors.push('缺少 storyMilestones（短中長期進度里程碑檢核表）');
  } else {
    const groups = [
      { key: 'shortTerm', label: '短期' },
      { key: 'midTerm', label: '中期' },
      { key: 'longTerm', label: '長期' },
    ];
    let activeForceCap = null;
    let activeForceCapId = null;

    for (const g of groups) {
      for (const item of ms[g.key] || []) {
        if (item.completedChapter && item.completedChapter > latestChapter) {
          errors.push(
            `[${item.id}｜${g.label}] completedChapter(${item.completedChapter}) 超過現有章數(${latestChapter})`
          );
        }
        if (latestChapter > 0 && latestChapter >= item.deadlineChapter && item.status !== '已達成') {
          errors.push(
            `[${item.id}｜${g.label}逾期] 已達第 ${latestChapter} 章（期限第 ${item.deadlineChapter} 章），里程碑仍為「${item.status}」：${item.goal}`
          );
        }
        if (
          latestChapter > 0 &&
          item.status !== '已達成' &&
          (!item.startChapter || latestChapter >= item.startChapter) &&
          latestChapter < item.deadlineChapter
        ) {
          const remain = item.deadlineChapter - latestChapter;
          notes.push(
            `[${item.id}｜${g.label}推進中] 距檢核點（第 ${item.deadlineChapter} 章）尚餘 ${remain} 章｜檢核要點：${item.driftCheck || item.goal}`
          );
          if (item.maxForceCap && (activeForceCap === null || item.maxForceCap < activeForceCap)) {
            activeForceCap = item.maxForceCap;
            activeForceCapId = item.id;
          }
        }
      }
    }

    // Force ceiling check (for historical realism books like hanmo-bianju)
    if (latestChapter > 0 && activeForceCap !== null && novel.worldState?.['直屬兵力規模']) {
      const currentForce = extractLeadingInteger(novel.worldState['直屬兵力規模']);
      if (currentForce !== null && currentForce > activeForceCap) {
        errors.push(
          `[兵力超標｜${activeForceCapId}] 當前直屬兵力（${currentForce} 人）超過本階段天花板（≤${activeForceCap} 人），請修正以維持東漢寫實邏輯！`
        );
      } else if (currentForce !== null) {
        notes.push(
          `[兵力合規] 當前直屬兵力 ${currentForce} 人，符合 ${activeForceCapId} 階段上限（≤${activeForceCap} 人）`
        );
      }
    }
  }

  // 2. Foreshadowing planting & payoff window audit
  for (const f of novel.foreshadowingLedger || []) {
    if (latestChapter > 0 && f.status === '待埋設' && latestChapter > f.plantedChapter + 2) {
      warnings.push(
        `[伏筆未埋設｜${f.id}] 預定第 ${f.plantedChapter} 章前後埋設，現已至第 ${latestChapter} 章仍為「待埋設」`
      );
    }
    if (latestChapter > 0 && f.status !== '已圓滿回收' && latestChapter > f.payoffEnd) {
      errors.push(
        `[伏筆逾期未收｜${f.id}] 回收窗口為第 ${f.payoffStart}–${f.payoffEnd} 章，現已至第 ${latestChapter} 章仍為「${f.status}」`
      );
    }
    if (
      latestChapter > 0 &&
      f.status !== '已圓滿回收' &&
      f.status !== '待埋設' &&
      latestChapter >= f.payoffStart &&
      latestChapter <= f.payoffEnd
    ) {
      notes.push(
        `[伏筆回收窗口｜${f.id}] 第 ${f.payoffStart}–${f.payoffEnd} 章內可安排回收（目前：${f.status}）`
      );
    }
  }

  // 3. Tension curve & anti-flatness / anti-burnout audit
  if (latestChapter > 10 && chronicle.length >= 3) {
    const recent3 = chronicle.slice(-3).map((c) => Number(c.tension));
    if (recent3.every((t) => Number.isFinite(t) && t <= 2)) {
      warnings.push(
        `[節奏偏平淡] 最近 3 章張力皆 ≤ 2（${recent3.join('→')}），下一章務必拉升衝突或轉折！`
      );
    }
    if (chronicle.length >= 4) {
      const recent4 = chronicle.slice(-4).map((c) => Number(c.tension));
      const volumes = novel.plannedLength?.volumes || [];
      const curVol = volumes.find(
        (v) => latestChapter >= v.startChapter && latestChapter <= v.endChapter
      );
      const nearVolEnd = curVol && curVol.endChapter - latestChapter <= 5;
      if (!nearVolEnd && recent4.every((t) => Number.isFinite(t) && t >= 4)) {
        warnings.push(
          `[節奏過載提醒] 非卷末期連續 4 章高張力（${recent4.join('→')}），下章宜安排留白或幽默調劑。`
        );
      }
    }
  }

  // 4. Short-term outline runway check
  const outlineCount = Array.isArray(novel.upcomingOutline) ? novel.upcomingOutline.length : 0;
  if (latestChapter < totalPlanned - 1 && outlineCount < 2) {
    warnings.push(`[細綱偏低] upcomingOutline 僅餘 ${outlineCount} 條，建議立即補齊未來 3–5 章細綱防跑偏。`);
  }

  // 5. Voice guide, per-character voiceProfile & timeline stateHistory sync check
  if (!novel.voiceGuide) {
    warnings.push('缺少 voiceGuide（角色語域與幽默調劑總則）');
  }
  const missingVoice = (novel.characters || []).filter((c) => !c.voiceProfile).map((c) => c.name);
  if (missingVoice.length > 0) {
    warnings.push(`[缺少語氣檔] 以下角色尚未設定 voiceProfile：${missingVoice.join('、')}`);
  }
  const missingIntro = (novel.characters || [])
    .filter((c) => typeof c.introducedChapter !== 'number')
    .map((c) => c.name);
  if (missingIntro.length > 0) {
    warnings.push(`[缺少初登場章號] 以下角色缺少 introducedChapter：${missingIntro.join('、')}`);
  }

  if (latestChapter > 0) {
    const wsHist = Array.isArray(novel.worldStateHistory) ? novel.worldStateHistory : [];
    const maxWsChap = wsHist.reduce((mx, h) => Math.max(mx, Number(h.chapter) || 0), 0);
    if (maxWsChap < latestChapter) {
      warnings.push(
        `[世界狀態軌跡落後] worldStateHistory 最新僅至第 ${maxWsChap} 章，落後目前第 ${latestChapter} 章（影響網站逐章同步）。`
      );
    }

    const latestEra =
      novel.worldState?.['當前紀年與季節'] || novel.worldState?.['當前時節'] || '';
    if (latestEra) {
      notes.push(`[當前時間線錨點] ${latestEra}`);
    }
  }

  return { id, title, latestChapter, totalPlanned, errors, warnings, notes };
}

function main() {
  console.log('[audit:roadmap] 開始執行全館短・中・長期進度里程碑、防跑偏與角色設定一致性檢驗……\n');
  const books = discoverBooks(ROOT_DIR);
  let totalErrors = 0;
  let totalWarnings = 0;

  for (const book of books) {
    const res = auditBookRoadmap(book);
    totalErrors += res.errors.length;
    totalWarnings += res.warnings.length;

    const statusBadge =
      res.errors.length > 0 ? '✗ 有偏差需修正' : res.warnings.length > 0 ? '⚠ 有提醒' : '✓ 路線吻合';
    console.log(
      `${statusBadge} 《${res.title}》（${res.id}｜進度 ${res.latestChapter}/${res.totalPlanned} 章）`
    );
    for (const e of res.errors) console.log(`    [錯誤] ${e}`);
    for (const w of res.warnings) console.log(`    [提醒] ${w}`);
    for (const n of res.notes) console.log(`    [進度] ${n}`);
    console.log('');
  }

  console.log(
    `[audit:roadmap] 檢驗完成：共檢查 ${books.length} 部作品，${totalErrors} 項錯誤、${totalWarnings} 項提醒。`
  );

  if (totalErrors > 0) {
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main();
}
