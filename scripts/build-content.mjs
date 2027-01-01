import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  escapeXml,
  getTodayInTimezone,
  loadEnvFile,
  readAllChapters,
} from './lib/content-utils.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export function buildContent() {
  loadEnvFile(ROOT_DIR);

  const novelConfigPath = path.join(ROOT_DIR, 'content', 'novel.json');
  const chaptersDir = path.join(ROOT_DIR, 'content', 'chapters');
  const generatedDir = path.join(ROOT_DIR, 'src', 'generated');
  const publicDir = path.join(ROOT_DIR, 'public');

  const config = JSON.parse(fs.readFileSync(novelConfigPath, 'utf8'));
  const timezone = process.env.PUBLISH_TIMEZONE || config.schedule?.timezone || 'Asia/Taipei';
  const todayDate = process.env.PREVIEW_DATE || getTodayInTimezone(timezone);
  const siteUrl = (process.env.SITE_URL || 'https://margin-ink.github.io/novel').replace(/\/+$/, '');

  const allChapters = readAllChapters(chaptersDir);

  // Strict date-gating: chapters dated after today are kept out of the published bundle
  const publishedChapters = allChapters
    .filter((ch) => !ch.publishDate || ch.publishDate <= todayDate)
    .map((ch) => ({
      ...ch,
      isToday: ch.publishDate === todayDate,
    }));

  const scheduledChapters = allChapters
    .filter((ch) => ch.publishDate && ch.publishDate > todayDate)
    .map((ch) => ({
      chapter: ch.chapter,
      publishDate: ch.publishDate,
      mood: ch.mood,
      status: 'scheduled',
    }));

  const latestChapter =
    publishedChapters.length > 0 ? publishedChapters[publishedChapters.length - 1] : null;
  const todayChapter =
    publishedChapters.find((ch) => ch.publishDate === todayDate) || latestChapter;

  const totalWords = publishedChapters.reduce((sum, ch) => sum + ch.wordCount, 0);

  const output = {
    builtAt: new Date().toISOString(),
    todayDate,
    timezone,
    siteName: config.siteName,
    siteTagline: config.siteTagline,
    siteDescription: config.siteDescription,
    schedule: config.schedule,
    novel: config.novel,
    stats: {
      publishedCount: publishedChapters.length,
      scheduledCount: scheduledChapters.length,
      totalWords,
      latestPublishDate: latestChapter?.publishDate || todayDate,
    },
    todayChapterNumber: todayChapter?.chapter ?? null,
    chapters: publishedChapters,
    scheduled: scheduledChapters,
  };

  fs.mkdirSync(generatedDir, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });

  fs.writeFileSync(
    path.join(generatedDir, 'novel-data.json'),
    JSON.stringify(output, null, 2),
    'utf8'
  );

  // Lightweight public JSON feed (metadata only, useful for widgets or integrations)
  const publicFeed = {
    siteName: output.siteName,
    novelTitle: output.novel.title,
    updatedAt: output.builtAt,
    todayDate: output.todayDate,
    chapters: publishedChapters.map(({ content: _content, ...meta }) => meta),
  };
  fs.writeFileSync(
    path.join(publicDir, 'chapters.json'),
    JSON.stringify(publicFeed, null, 2),
    'utf8'
  );

  // Generate RSS 2.0 feed for readers who subscribe to daily chapters
  const rssItems = [...publishedChapters]
    .reverse()
    .map((ch) => {
      const link = `${siteUrl}/#/chapter/${ch.chapter}`;
      const pubDate = new Date(`${ch.publishDate}T08:00:00+08:00`).toUTCString();
      const desc = ch.summary || ch.excerpt.join(' ');
      return `    <item>
      <title>${escapeXml(`第 ${ch.chapter} 章：${ch.title}`)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <description>${escapeXml(desc)}</description>
    </item>`;
    })
    .join('\n');

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(`${config.siteName}｜${config.novel.title}`)}</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>${escapeXml(config.novel.synopsis)}</description>
    <language>zh-Hant</language>
    <lastBuildDate>${escapeXml(new Date().toUTCString())}</lastBuildDate>
    <atom:link href="${escapeXml(`${siteUrl}/rss.xml`)}" rel="self" type="application/rss+xml" />
${rssItems}
  </channel>
</rss>
`;

  fs.writeFileSync(path.join(publicDir, 'rss.xml'), rssXml, 'utf8');

  console.log(
    `[build:content] 已編譯 ${publishedChapters.length} 篇公開章節（基準日期 ${todayDate}，${scheduledChapters.length} 篇待解鎖），總字數 ${totalWords.toLocaleString('zh-TW')} 字。`
  );

  return output;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  buildContent();
}
