import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  discoverBooks,
  getTodayInTimezone,
  readAllChapters,
  readBookChaptersIncludingDrafts,
} from './lib/content-utils.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const KADOKADO_META = {
  'altar-hero': {
    category: '奇幻小說（輕小說／反套路喜劇）',
    tags: ['奇幻', '喜劇', '青梅竹馬', '勇者', '魔王', '反套路', '日更', '百章季番'],
    pacingNote: '全書規劃 100 章（三個月日更完本），首日建議一次上架第 1–5 章，第 2 日起每日固定 08:00 或 20:00 更新 1 章。',
  },
  'hanmo-bianju': {
    category: '類型小說（歷史架空／權謀戰略）',
    tags: ['歷史', '三國', '東漢末年', '穿越', '權謀', '爭霸', '種田基建', '寫實考據'],
    pacingNote: '全書規劃 360 章，首日建議一次上架第 1–5 章，第 2 日起每日固定時段更新 1 章。',
  },
  'seventh-lamp-of-bailu': {
    category: '類型小說（奇幻治癒／日常微懸疑）',
    tags: ['台灣原創', '奇幻', '治癒', '古籍修復', '書店', '山城', '微懸疑', '溫情'],
    pacingNote: '全書規劃 180 章，首日建議一次上架第 1–5 章，第 2 日起每日固定時段更新 1 章。',
  },
};

function cleanMarkdownForKadoKado(md) {
  const blocks = md
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks
    .map((block) => {
      if (/^(\*{3,}|-{3,})$/.test(block)) {
        return '　　　　─── ❦ ───';
      }
      if (block.startsWith('>')) {
        const lines = block
          .split('\n')
          .map((line) => line.replace(/^>\s?/, '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').trim())
          .filter(Boolean);
        return `【\n${lines.join('\n')}\n】`;
      }
      if (block.startsWith('## ')) {
        return `■ ${block.slice(3).trim()}`;
      }
      return block
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1');
    })
    .join('\n\n');
}

function safeFileSegment(text) {
  return String(text || '')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 28);
}

function exportKadoKadoPack() {
  const includeDrafts = process.argv.includes('--include-drafts');
  const onlyBookArg = process.argv.find((arg) => arg.startsWith('--book='));
  const onlyBookId = onlyBookArg ? onlyBookArg.slice('--book='.length) : null;

  const siteConfig = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'content', 'site.json'), 'utf8')
  );
  const timezone = siteConfig.schedule?.timezone || 'Asia/Taipei';
  const todayDate = getTodayInTimezone(timezone);
  const siteUrl = (siteConfig.defaultSiteUrl || 'https://margin-ink.github.io/novel').replace(/\/+$/, '');

  const outRoot = path.join(ROOT_DIR, 'drafts', 'kadokado-pack');
  fs.mkdirSync(outRoot, { recursive: true });

  const books = discoverBooks(ROOT_DIR).filter((b) => !onlyBookId || b.id === onlyBookId);
  let totalExportedChapters = 0;

  for (const book of books) {
    const { id, config, chaptersDir } = book;
    const novel = config.novel || {};
    const chapters = includeDrafts
      ? readBookChaptersIncludingDrafts(book, { bookId: id, bookTitle: novel.title })
      : readAllChapters(chaptersDir, { bookId: id, bookTitle: novel.title }).filter(
          (ch) => !ch.publishDate || ch.publishDate <= todayDate
        );

    if (chapters.length === 0) continue;

    const bookOutDir = path.join(outRoot, id);
    const chOutDir = path.join(bookOutDir, 'chapters');
    fs.rmSync(bookOutDir, { recursive: true, force: true });
    fs.mkdirSync(chOutDir, { recursive: true });

    const meta = KADOKADO_META[id] || {
      category: '奇幻／類型小說',
      tags: novel.genre || [],
      pacingNote: '建議首日上架第 1–5 章，之後維持固定時段日更 1 章。',
    };

    const totalWords = chapters.reduce((sum, ch) => sum + (ch.wordCount || 0), 0);
    const bookCard = [
      `==================================================`,
      `KadoKado（角角者）建書資料卡｜${novel.title}`,
      `==================================================`,
      ``,
      `【正式筆名】${novel.author || '墨緣掌櫃'}`,
      `【作品名稱】${novel.title}`,
      `【副標賣點】${novel.subtitle || ''}`,
      `【建議分類】${meta.category}`,
      `【推薦標籤】${meta.tags.map((t) => `#${t}`).join(' ')}`,
      `【連載規劃】全書共 ${novel.plannedLength?.totalChapters || '?'} 章（${novel.plannedLength?.estimatedWordsLabel || ''}）`,
      `【本次匯出】共 ${chapters.length} 章（約 ${totalWords.toLocaleString('zh-TW')} 字｜${includeDrafts ? '含本機存稿，供預先存草稿夾' : `僅含 ${todayDate} 以前已公開章節`}）`,
      `【更新策略】${meta.pacingNote}`,
      ``,
      `--------------------------------------------------`,
      `【作品簡介（可直接複製貼上）】`,
      `--------------------------------------------------`,
      `${novel.synopsis || ''}`,
      ``,
      `✦ 每日穩定更新，歡迎按下愛心收藏追更！`,
      `✦ 完整紙本閱讀、語音聽書、繁體直排與 EPUB 電子書同步收錄於自架館「墨緣書屋」：`,
      `  ${siteUrl}/#/book/${id}/archive`,
      ``,
      `--------------------------------------------------`,
      `【上架操作清單】`,
      `--------------------------------------------------`,
      `1. 登入 KadoKado 創作中心（https://creator.kadokado.com.tw/）並建立新作品。`,
      `2. 貼上方作品名稱、簡介與推薦標籤；封面可選用無版權爭議或可商用原創書封。`,
      `3. 第一天先將 chapters/ 內的第 1–5 章依序貼上並點「⋮ → 發布文章」作為首發五連更。`,
      `4. 後續存稿可先貼入 KadoKado 草稿夾暫存不公開，每日固定時間點「發布文章」即可穩定日更。`,
      ``,
    ].join('\n');

    fs.writeFileSync(path.join(bookOutDir, '00-建書資料卡.txt'), bookCard, 'utf8');

    for (const ch of chapters) {
      const numStr = String(ch.chapter).padStart(3, '0');
      const isDraft = Boolean(ch.publishDate && ch.publishDate > todayDate);
      const statusTag = isDraft ? `[預存草稿-${ch.publishDate}]` : `[已公開-${ch.publishDate}]`;
      const cleanBody = cleanMarkdownForKadoKado(ch.content || '');
      const chapterTxt = [
        `章節標題：第 ${ch.chapter} 章　${ch.title}`,
        `排程狀態：${statusTag}｜字數約 ${ch.wordCount} 字`,
        `--------------------------------------------------`,
        ch.epigraph ? `「${ch.epigraph}」\n` : '',
        cleanBody,
        ``,
      ]
        .filter((line, idx, arr) => !(line === '' && idx === 3 && arr[idx] === ''))
        .join('\n');

      const fileName = `ch${numStr}-${safeFileSegment(ch.title)}${isDraft ? '-草稿' : ''}.txt`;
      fs.writeFileSync(path.join(chOutDir, fileName), chapterTxt, 'utf8');
      totalExportedChapters += 1;
    }

    console.log(
      `[export:kadokado] ✓ 《${novel.title}》已匯出 ${chapters.length} 章 → drafts/kadokado-pack/${id}/`
    );
  }

  console.log(
    `[export:kadokado] 完成！共輸出 ${totalExportedChapters} 章至本機 drafts/kadokado-pack/（此目錄已受 .gitignore 保護，絕不推送上 GitHub）。`
  );
}

exportKadoKadoPack();
