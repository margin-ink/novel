import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { discoverBooks, readBookChaptersIncludingDrafts } from './lib/content-utils.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const CANON_LOCK_PATH = path.join(ROOT_DIR, 'content', 'canon-lock.json');

function extractImmutableCanonSlice(novel) {
  return {
    worldBuilding: novel.worldBuilding || '',
    powerCeilingLock: novel.powerCeilingLock || null,
    informationAccessRules: novel.informationAccessRules || null,
    familyAndLineage: novel.familyAndLineage || null,
    worldDetails: novel.worldDetails || null,
    plannedCastPool: novel.plannedCastPool || null,
    secretAuthorNotes: novel.secretAuthorNotes || null,
    northStarRules: novel.storyMilestones?.northStarRules || [],
    historicalCastRules: novel.historicalReference?.historicalCastRules || null,
    womenInEasternHan: novel.historicalReference?.womenInEasternHan || null,
    techImpossibleRedlines: novel.historicalReference?.realisticTechTree?.impossibleRedlines || null,
    unrecruitableRedlines: novel.recruitmentStrategy?.unrecruitableRedlines || null,
  };
}

function hashObject(obj) {
  return crypto.createHash('sha256').update(JSON.stringify(obj), 'utf8').digest('hex');
}

function updateCanonLockFile(books) {
  const payload = {
    version: '1.0',
    description:
      '墨緣書屋不可變核心設定指紋鎖（SHA-256）。防止百章自動續寫過程中意外篡改世界觀、戰力封頂、肉體老化鐵律、禁招紅線與主軸紅線；僅在作者明確核准修訂設定時以 --update-canon-lock 更新。',
    updatedAt: new Date().toISOString(),
    books: {},
  };

  for (const book of books) {
    const slice = extractImmutableCanonSlice(book.config.novel || {});
    const fieldHashes = {};
    for (const [k, v] of Object.entries(slice)) {
      fieldHashes[k] = hashObject(v);
    }
    payload.books[book.id] = {
      title: book.config.novel?.title || book.id,
      combinedHash: hashObject(slice),
      fieldHashes,
    };
  }

  fs.writeFileSync(CANON_LOCK_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`[canon-lock] 已更新不可變核心設定指紋鎖：content/canon-lock.json（共鎖定 ${books.length} 部作品）`);
}

function extractLeadingInteger(text) {
  const m = String(text || '').match(/(\d[\d,]*)/);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

function auditBookRoadmap(book, canonLockData) {
  const { id, config } = book;
  const novel = config.novel || {};
  const title = novel.title || id;
  const chapters = readBookChaptersIncludingDrafts(book, { bookId: id, bookTitle: title });
  const diskLatestChapter = chapters.length > 0 ? Math.max(...chapters.map((c) => c.chapter)) : 0;
  const totalPlanned = Number(novel.plannedLength?.totalChapters) || 0;
  const chronicle = Array.isArray(config.chronicle) ? config.chronicle : [];
  const chronicleLatest = chronicle.reduce((mx, c) => Math.max(mx, Number(c.chapter) || 0), 0);
  const hasLocalDrafts =
    book.draftsDir &&
    fs.existsSync(book.draftsDir) &&
    fs.readdirSync(book.draftsDir).some((f) => f.endsWith('.md'));
  const latestChapter =
    !hasLocalDrafts && chronicleLatest > diskLatestChapter ? chronicleLatest : diskLatestChapter;

  const errors = [];
  const warnings = [];
  const notes = [];

  if (latestChapter === 0) {
    notes.push(`尚未開更（啟刊日：${config.schedule?.startDate || '未定'}），檢查預置設定完整性`);
  }

  // 0. Immutable Canon Lock, Power Ceiling & Information Clearance verification
  if (!novel.powerCeilingLock) {
    errors.push('缺少 powerCeilingLock（戰力天花板與肉體老化鐵律鎖）');
  }
  if (
    !novel.informationAccessRules ||
    !novel.informationAccessRules.corePrinciple ||
    !Array.isArray(novel.informationAccessRules.prohibitedLeaks) ||
    novel.informationAccessRules.prohibitedLeaks.length === 0
  ) {
    errors.push('缺少 informationAccessRules（依身分與職級劃分之資料與情報權限邊界鎖）');
  }
  if (canonLockData?.books?.[id]) {
    const locked = canonLockData.books[id];
    const currentSlice = extractImmutableCanonSlice(novel);
    const currentHash = hashObject(currentSlice);
    if (currentHash !== locked.combinedHash) {
      const changedFields = Object.keys(currentSlice).filter(
        (k) => hashObject(currentSlice[k]) !== locked.fieldHashes?.[k]
      );
      errors.push(
        `[核心設定鎖觸發警報] 偵測到不可變核心設定遭更動（變動欄位：${changedFields.join('、')}）！為防百章連載中途吃書或戰力通膨，自動續寫嚴禁修改核心設定；若為作者親自修訂，請執行 node scripts/audit-roadmap.mjs --update-canon-lock 重新封存。`
      );
    } else {
      notes.push('[設定鎖完整] 世界觀、戰力封頂鎖、肉體老化與禁招紅線指紋比對一致（未被篡改）');
    }
  } else {
    warnings.push('content/canon-lock.json 尚未建立或缺少本書指紋，請執行 --update-canon-lock 封存核心設定');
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
  const missingBounds = (novel.characters || [])
    .filter((c) => !c.capabilityBounds || !c.capabilityBounds.hardWeaknesses)
    .map((c) => c.name);
  if (missingBounds.length > 0) {
    warnings.push(
      `[缺少能力邊界] 以下角色尚未設定 capabilityBounds（擅長邊界／短板／年齡上限）：${missingBounds.join('、')}`
    );
  }
  if (id === 'hanmo-bianju') {
    const missingBirth = (novel.characters || [])
      .filter((c) => typeof c.birthYear !== 'number')
      .map((c) => c.name);
    if (missingBirth.length > 0) {
      warnings.push(
        `[缺少生年錨點] 《中平六年》以下角色尚未標註 birthYear（供跨年老化核對）：${missingBirth.join('、')}`
      );
    }
  }

  // 5b. Intra-book duplicate character name check (characters + plannedCastPool)
  const baseName = (s) => String(s || '').split(/[（(]/)[0].trim();
  const seenNames = new Map();
  for (const c of novel.characters || []) {
    const key = baseName(c.name);
    if (!key) continue;
    if (seenNames.has(key)) {
      errors.push(`[同書人物撞名] 角色清單重複出現「${key}」`);
    } else {
      seenNames.set(key, 'characters');
    }
  }
  for (const p of novel.plannedCastPool || []) {
    const key = baseName(p.name);
    if (!key) continue;
    if (seenNames.get(key) === 'plannedCastPool') {
      errors.push(`[預定人物池撞名] plannedCastPool 重複出現「${key}」`);
    } else if (!seenNames.has(key)) {
      seenNames.set(key, 'plannedCastPool');
    }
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
  const books = discoverBooks(ROOT_DIR);

  if (process.argv.includes('--update-canon-lock')) {
    updateCanonLockFile(books);
    return;
  }

  const canonLockData = fs.existsSync(CANON_LOCK_PATH)
    ? JSON.parse(fs.readFileSync(CANON_LOCK_PATH, 'utf8'))
    : null;

  console.log('[audit:roadmap] 開始執行全館短・中・長期進度里程碑、戰力防通膨與核心設定指紋鎖檢驗……\n');
  let totalErrors = 0;
  let totalWarnings = 0;

  for (const book of books) {
    const res = auditBookRoadmap(book, canonLockData);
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
