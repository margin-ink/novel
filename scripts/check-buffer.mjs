import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  discoverBooks,
  getTodayInTimezone,
  readBookChaptersIncludingDrafts,
} from './lib/content-utils.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function addDays(yyyyMmDd, offsetDays) {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays, 4, 0, 0));
  const yr = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dy = String(dt.getUTCDate()).padStart(2, '0');
  return `${yr}-${mo}-${dy}`;
}

function diffDays(fromDate, toDate) {
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = toDate.split('-').map(Number);
  const a = Date.UTC(fy, fm - 1, fd);
  const b = Date.UTC(ty, tm - 1, td);
  return Math.round((b - a) / 86400000);
}

const siteConfig = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'content', 'site.json'), 'utf8')
);
const tz = process.env.PUBLISH_TIMEZONE || siteConfig.schedule?.timezone || 'Asia/Taipei';
const today = getTodayInTimezone(tz);
const minRequiredDate = addDays(today, 5);
const targetTopUpDate = addDays(today, 6);

console.log(
  `[check:buffer] 基準日期（${tz}）：${today}｜警戒線：${minRequiredDate}（+5日）｜補稿目標：${targetTopUpDate}（+6日）`
);

const ciWarnMode = process.argv.includes('--ci-warn');
const lowBufferAlerts = [];

const books = discoverBooks(ROOT_DIR);
const hasAnyLocalDrafts = books.some(
  (b) => b.draftsDir && fs.existsSync(b.draftsDir) && fs.readdirSync(b.draftsDir).some((f) => f.endsWith('.md'))
);
const isPublicCiWithoutDrafts = process.env.CI === 'true' && !hasAnyLocalDrafts;

for (const book of books) {
  const { id, config } = book;
  const title = config.novel.title;
  const enabled = config.schedule?.enabled !== false;
  const startDate = config.schedule?.startDate || '';
  const totalPlanned = Number(config.novel?.plannedLength?.totalChapters) || 0;
  const chapters = readBookChaptersIncludingDrafts(book, { bookId: id, bookTitle: title });
  const publishedCount = chapters.filter((c) => !c.isDraft).length;
  const draftCount = chapters.filter((c) => c.isDraft).length;
  const latestChapter = chapters.length > 0 ? chapters[chapters.length - 1] : null;
  const latestNum = latestChapter?.chapter || 0;
  const latestDate = latestChapter?.publishDate || '';

  if (!enabled) {
    console.log(`  - [${id}] 《${title}》：已停用排程，略過`);
    continue;
  }
  if (totalPlanned > 0 && latestNum >= totalPlanned) {
    console.log(`  - [${id}] 《${title}》：已達完結總章數（${latestNum}/${totalPlanned}），略過`);
    continue;
  }
  if (startDate && startDate > targetTopUpDate) {
    console.log(`  - [${id}] 《${title}》：待機中（啟刊日 ${startDate} > 目標日 ${targetTopUpDate}）`);
    continue;
  }

  const remainingBufferDays = latestDate ? diffDays(today, latestDate) : -1;
  const needsTopUp = !latestDate || latestDate < minRequiredDate;
  const nextStartDate = latestDate
    ? addDays(latestDate, 1)
    : startDate && startDate > today
      ? startDate
      : today;
  const neededCount = needsTopUp
    ? Math.min(6, Math.max(0, diffDays(nextStartDate, targetTopUpDate) + 1))
    : 0;

  console.log(
    `  - [${id}] 《${title}》：已公開 ${publishedCount} 章＋本機存稿 ${draftCount} 章（共 ${latestNum}/${totalPlanned || '?'} 章）｜最新日 ${latestDate || '無'}（剩餘緩衝 ${remainingBufferDays} 天）｜狀態：${
      isPublicCiWithoutDrafts
        ? '雲端僅含已公開章節（未發佈預存稿保存於本機 drafts/）'
        : needsTopUp
          ? `需補寫 ${neededCount} 章（第 ${latestNum + 1}～${latestNum + neededCount} 章，${nextStartDate} 至 ${addDays(nextStartDate, neededCount - 1)}）`
          : '存稿充足（免補寫）'
    }`
  );

  if (!isPublicCiWithoutDrafts && remainingBufferDays <= 1) {
    lowBufferAlerts.push(
      `《${title}》存稿僅餘 ${Math.max(0, remainingBufferDays)} 天（最新排程至 ${latestDate || '無'}），請儘速補寫新存稿避免斷更！`
    );
  }
}

if (ciWarnMode && lowBufferAlerts.length > 0) {
  for (const msg of lowBufferAlerts) {
    console.log(`::warning title=墨緣書屋存稿告急::${msg}`);
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    const summaryMd =
      `\n### ⚠️ 墨緣書屋存稿告急預警（${today}）\n` +
      lowBufferAlerts.map((m) => `- ${m}`).join('\n') +
      '\n';
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summaryMd, 'utf8');
  }
}
