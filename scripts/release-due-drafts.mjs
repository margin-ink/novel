import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  discoverBooks,
  getTodayInTimezone,
  loadEnvFile,
  readAllChapters,
} from './lib/content-utils.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function main() {
  loadEnvFile(ROOT_DIR);

  const siteConfig = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'content', 'site.json'), 'utf8')
  );
  const tz = process.env.PUBLISH_TIMEZONE || siteConfig.schedule?.timezone || 'Asia/Taipei';
  const today = process.env.PREVIEW_DATE || getTodayInTimezone(tz);
  const verifyOnly = process.argv.includes('--verify-no-future');
  const books = discoverBooks(ROOT_DIR);

  let releasedCount = 0;

  if (!verifyOnly) {
    console.log(`[release:drafts] 檢查本機存稿箱（drafts/）截至 ${today}（${tz}）之到期章節……`);

    for (const book of books) {
      if (!book.draftsDir || !fs.existsSync(book.draftsDir)) continue;
      const drafts = readAllChapters(book.draftsDir, {
        bookId: book.id,
        bookTitle: book.config.novel.title,
      });

      for (const ch of drafts) {
        if (ch.publishDate && ch.publishDate <= today) {
          fs.mkdirSync(book.chaptersDir, { recursive: true });
          const src = path.join(book.draftsDir, ch.fileName);
          const dest = path.join(book.chaptersDir, ch.fileName);
          if (fs.existsSync(dest)) {
            console.log(
              `  - [略過] 《${book.config.novel.title}》第 ${ch.chapter} 章已存在於公開目錄，清理重複草稿：${ch.fileName}`
            );
            fs.unlinkSync(src);
            continue;
          }
          fs.renameSync(src, dest);
          releasedCount += 1;
          console.log(
            `  ✓ [放行公開] 《${book.config.novel.title}》第 ${ch.chapter} 章《${ch.title}》（${ch.publishDate}）→ content/books/${book.id}/chapters/${ch.fileName}`
          );
        }
      }
    }

    if (releasedCount === 0) {
      console.log('[release:drafts] 今日無到期新稿需放行。');
    } else {
      console.log(`[release:drafts] 本次共放行 ${releasedCount} 章至公開目錄。`);
    }
  }

  // Hard safety gate: NEVER allow future-dated unpublished chapters inside tracked content/
  const leakedFuture = [];
  for (const book of books) {
    const trackedChapters = readAllChapters(book.chaptersDir, {
      bookId: book.id,
      bookTitle: book.config.novel.title,
    });
    for (const ch of trackedChapters) {
      if (ch.publishDate && ch.publishDate > today) {
        leakedFuture.push(
          `content/books/${book.id}/chapters/${ch.fileName}（第 ${ch.chapter} 章，排定 ${ch.publishDate} > 今日 ${today}）`
        );
      }
    }
  }

  if (leakedFuture.length > 0) {
    console.error('[check:no-future] ✗ 偵測到尚未到期的預存章節放在 Git 公開目錄 content/ 內：');
    for (const item of leakedFuture) {
      console.error(`    - ${item}`);
    }
    console.error('請將未到期章節移至本機 .gitignore 的 drafts/books/<bookId>/ 以避免推送到 GitHub！');
    process.exit(1);
  }

  console.log(`[check:no-future] ✓ 公開目錄安全檢核通過（基準日期 ${today}，0 篇未到期章節）。`);
}

main();
