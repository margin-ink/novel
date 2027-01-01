import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  discoverBooks,
  escapeXml,
  getTodayInTimezone,
  loadEnvFile,
  readAllChapters,
} from './lib/content-utils.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function buildRssDocument({ title, link, description, feedSelfUrl, items }) {
  const itemXml = items
    .map(
      (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="true">${escapeXml(item.link)}</guid>
      <pubDate>${escapeXml(item.pubDate)}</pubDate>
      <description>${escapeXml(item.description)}</description>
    </item>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${escapeXml(link)}</link>
    <description>${escapeXml(description)}</description>
    <language>zh-Hant</language>
    <lastBuildDate>${escapeXml(new Date().toUTCString())}</lastBuildDate>
    <atom:link href="${escapeXml(feedSelfUrl)}" rel="self" type="application/rss+xml" />
${itemXml}
  </channel>
</rss>
`;
}

function buildReaderCharacters(characters, introductions, chapters) {
  const published = new Map(chapters.map(chapter => [chapter.chapter, chapter]));

  return (characters ?? []).flatMap(character => {
    const chapter = character.introducedChapter;
    const firstAppearance = published.get(chapter);
    // Use the name as it appears in the story. Editorial labels may reveal later identities.
    const name = character.name.split(/[（(]/u)[0].trim();
    if (!name || !firstAppearance?.content.includes(name)) return [];

    const introduction = introductions?.[name];
    const identity = introduction?.chapter === chapter ? introduction.identity : undefined;
    const updates = (character.stateHistory ?? [])
      .filter(entry => entry.chapter >= chapter && published.has(entry.chapter)
        && typeof entry.state === 'string' && entry.state.trim())
      .map(entry => ({ chapter: entry.chapter, text: entry.state.trim() }))
      .sort((a, b) => b.chapter - a.chapter);

    return [{ name, chapter, identity, updates }];
  }).sort((a, b) => a.chapter - b.chapter);
}

export function buildContent() {
  loadEnvFile(ROOT_DIR);

  const siteConfigPath = path.join(ROOT_DIR, 'content', 'site.json');
  const generatedDir = path.join(ROOT_DIR, 'src', 'generated');
  const publicDir = path.join(ROOT_DIR, 'public');

  const siteConfig = JSON.parse(fs.readFileSync(siteConfigPath, 'utf8'));
  const guidePath = path.join(ROOT_DIR, 'content', 'reader-guide.json');
  const almanacPath = path.join(ROOT_DIR, 'content', 'reader-almanac.json');
  const introductions = fs.existsSync(guidePath)
    ? JSON.parse(fs.readFileSync(guidePath, 'utf8'))
    : {};
  const readerAlmanacAll = fs.existsSync(almanacPath)
    ? JSON.parse(fs.readFileSync(almanacPath, 'utf8'))
    : {};
  const timezone = process.env.PUBLISH_TIMEZONE || siteConfig.schedule?.timezone || 'Asia/Taipei';
  const todayDate = process.env.PREVIEW_DATE || getTodayInTimezone(timezone);
  const siteUrl = (
    process.env.SITE_URL ||
    siteConfig.defaultSiteUrl ||
    'https://margin-ink.github.io/novel'
  ).replace(/\/+$/, '');

  const discovered = discoverBooks(ROOT_DIR);
  const publicChaptersRoot = path.join(publicDir, 'chapters');
  fs.mkdirSync(generatedDir, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });
  // Clean stale per-chapter JSON cache so future/unpublished chapters are never left behind
  fs.rmSync(publicChaptersRoot, { recursive: true, force: true });
  fs.mkdirSync(publicChaptersRoot, { recursive: true });

  const compiledBooks = [];
  const allCombinedRssItems = [];

  for (const entry of discovered) {
    const { id, order, config, chaptersDir } = entry;
    const allChapters = readAllChapters(chaptersDir, {
      bookId: id,
      bookTitle: config.novel.title,
    });

    // Strict date-gating: chapters dated after today are never leaked into the static bundle
    const publishedChaptersFull = allChapters
      .filter((ch) => !ch.publishDate || ch.publishDate <= todayDate)
      .map((ch) => ({
        ...ch,
        isToday: ch.publishDate === todayDate,
      }));

    // Standby future books (startDate > todayDate and 0 published chapters) remain hidden from shelf until launch day
    const startDate = config.schedule?.startDate || '';
    if (startDate && todayDate < startDate && publishedChaptersFull.length === 0) {
      continue;
    }

    // Emit per-chapter JSON files under public/chapters/<bookId>/<chapter>.json for O(1) lazy loading
    const bookChaptersPublicDir = path.join(publicChaptersRoot, id);
    fs.mkdirSync(bookChaptersPublicDir, { recursive: true });
    for (const ch of publishedChaptersFull) {
      fs.writeFileSync(
        path.join(bookChaptersPublicDir, `${ch.chapter}.json`),
        JSON.stringify({
          bookId: id,
          chapter: ch.chapter,
          publishDate: ch.publishDate,
          content: ch.content,
        }),
        'utf8'
      );
    }

    // Keep library-data.json lightweight (omit full prose body so 500+ chapters still load instantly)
    const publishedChapters = publishedChaptersFull.map(({ content: _content, ...meta }) => meta);

    const scheduledChapters = allChapters
      .filter((ch) => ch.publishDate && ch.publishDate > todayDate)
      .map((ch) => ({
        bookId: id,
        bookTitle: config.novel.title,
        chapter: ch.chapter,
        publishDate: ch.publishDate,
        mood: ch.mood,
        status: 'scheduled',
      }));

    const latestChapter =
      publishedChapters.length > 0 ? publishedChapters[publishedChapters.length - 1] : null;
    const todayMatch = publishedChapters.find((ch) => ch.publishDate === todayDate) || null;
    const featuredChapter = todayMatch || latestChapter;
    const totalWords = publishedChapters.reduce((sum, ch) => sum + ch.wordCount, 0);

    const bookSchedule = {
      enabled: config.schedule?.enabled !== false,
      startDate: config.schedule?.startDate || null,
      daysOfWeek: Array.isArray(config.schedule?.daysOfWeek)
        ? config.schedule.daysOfWeek
        : [0, 1, 2, 3, 4, 5, 6],
      hour: config.schedule?.hour ?? siteConfig.schedule?.hour ?? 8,
      minute: config.schedule?.minute ?? siteConfig.schedule?.minute ?? 0,
      timezone: config.schedule?.timezone || timezone,
      label: config.schedule?.label || siteConfig.schedule?.label || '每日 08:00 更新',
    };

    const rssFileName = `rss-${id}.xml`;

    // Strict zero-spoiler public build:
    // Keep internal Story Bible (roadmaps, family/lineage, milestones, power ceilings,
    // foreshadowing ledgers, future volume titles/arcs, writing guardrails, secret notes)
    // strictly inside content/ for the author & automated writing pipeline.
    // The public site ONLY receives safe book metadata, started volume ranges,
    // reader-progress-gated StoryGuide characters, and curated zero-spoiler readerAlmanac.
    const publishedCount = publishedChapters.length;
    const rawPlannedLength = config.novel.plannedLength;
    const rawCharacters = config.novel.characters;

    const sanitizedPlannedLength = rawPlannedLength
      ? {
          totalChapters: rawPlannedLength.totalChapters,
          estimatedWordsLabel: rawPlannedLength.estimatedWordsLabel,
          volumes: Array.isArray(rawPlannedLength.volumes)
            ? rawPlannedLength.volumes
                .filter((vol) => vol.startChapter <= publishedCount)
                .map(({ volume, title, startChapter, endChapter }) => ({
                  volume,
                  title,
                  startChapter,
                  endChapter,
                  arc: '',
                }))
            : [],
        }
      : undefined;

    const sanitizedNovel = {
      id: config.novel.id,
      title: config.novel.title,
      subtitle: config.novel.subtitle,
      author: config.novel.author,
      genre: config.novel.genre,
      status: config.novel.status,
      startedAt: config.novel.startedAt,
      synopsis: config.novel.synopsis,
      plannedLength: sanitizedPlannedLength,
      readerAlmanac: readerAlmanacAll[id] || undefined,
    };

    const bookCompiled = {
      id,
      order,
      coverTheme: config.coverTheme || 'pine-lantern',
      editionLabel: config.editionLabel || '每日連載・卷之一',
      sealText: config.sealText || '墨緣',
      rssFile: `./${rssFileName}`,
      schedule: bookSchedule,
      novel: sanitizedNovel,
      readerCharacters: buildReaderCharacters(rawCharacters, introductions[id], publishedChaptersFull),
      stats: {
        publishedCount: publishedChapters.length,
        scheduledCount: scheduledChapters.length,
        totalWords,
        latestPublishDate: latestChapter?.publishDate || todayDate,
      },
      hasTodayChapter: Boolean(todayMatch),
      todayChapterNumber: featuredChapter?.chapter ?? null,
      chapters: publishedChapters,
      scheduled: scheduledChapters,
    };

    compiledBooks.push(bookCompiled);

    // Build per-book RSS feed
    const perBookItems = [...publishedChapters].reverse().map((ch) => ({
      sortDate: ch.publishDate,
      bookOrder: order,
      title: `第 ${ch.chapter} 章：${ch.title}`,
      link: `${siteUrl}/#/book/${id}/chapter/${ch.chapter}`,
      pubDate: new Date(`${ch.publishDate}T08:00:00+08:00`).toUTCString(),
      description: ch.summary || ch.excerpt.join(' '),
    }));

    const perBookRss = buildRssDocument({
      title: `${siteConfig.siteName}｜${config.novel.title}`,
      link: `${siteUrl}/#/book/${id}/archive`,
      description: config.novel.synopsis,
      feedSelfUrl: `${siteUrl}/${rssFileName}`,
      items: perBookItems,
    });

    fs.writeFileSync(path.join(publicDir, rssFileName), perBookRss, 'utf8');

    for (const ch of publishedChapters) {
      allCombinedRssItems.push({
        sortDate: ch.publishDate,
        bookOrder: order,
        chapterNum: ch.chapter,
        title: `《${config.novel.title}》第 ${ch.chapter} 章：${ch.title}`,
        link: `${siteUrl}/#/book/${id}/chapter/${ch.chapter}`,
        pubDate: new Date(`${ch.publishDate}T08:00:00+08:00`).toUTCString(),
        description: ch.summary || ch.excerpt.join(' '),
      });
    }
  }

  // Build combined RSS feed sorted newest-first across all books
  allCombinedRssItems.sort((a, b) => {
    const dateDiff = b.sortDate.localeCompare(a.sortDate);
    if (dateDiff !== 0) return dateDiff;
    if (a.bookOrder !== b.bookOrder) return a.bookOrder - b.bookOrder;
    return b.chapterNum - a.chapterNum;
  });

  const combinedRss = buildRssDocument({
    title: `${siteConfig.siteName}｜全館每日連載推送`,
    link: siteUrl,
    description: siteConfig.siteDescription,
    feedSelfUrl: `${siteUrl}/rss.xml`,
    items: allCombinedRssItems,
  });
  fs.writeFileSync(path.join(publicDir, 'rss.xml'), combinedRss, 'utf8');

  // Today's dispatches: prioritize books that actually pushed today; fallback to each book's latest
  const booksWithToday = compiledBooks.filter((b) => b.hasTodayChapter);
  const dispatchSource = booksWithToday.length > 0 ? booksWithToday : compiledBooks;

  const todayDispatches = dispatchSource
    .map((book) => {
      const ch = book.chapters.find((c) => c.chapter === book.todayChapterNumber);
      if (!ch) return null;
      return {
        bookId: book.id,
        bookTitle: book.novel.title,
        bookSubtitle: book.novel.subtitle,
        coverTheme: book.coverTheme,
        editionLabel: book.editionLabel,
        sealText: book.sealText,
        chapter: ch,
      };
    })
    .filter(Boolean);

  const totalPublishedChapters = compiledBooks.reduce(
    (sum, b) => sum + b.stats.publishedCount,
    0
  );
  const totalScheduledChapters = compiledBooks.reduce(
    (sum, b) => sum + b.stats.scheduledCount,
    0
  );
  const totalWords = compiledBooks.reduce((sum, b) => sum + b.stats.totalWords, 0);

  const libraryOutput = {
    builtAt: new Date().toISOString(),
    todayDate,
    timezone,
    siteName: siteConfig.siteName,
    siteTagline: siteConfig.siteTagline,
    siteDescription: siteConfig.siteDescription,
    schedule: siteConfig.schedule,
    stats: {
      bookCount: compiledBooks.length,
      totalPublishedChapters,
      totalScheduledChapters,
      totalWords,
      todayPushCount: booksWithToday.length,
    },
    todayDispatches,
    books: compiledBooks,
  };

  fs.writeFileSync(
    path.join(generatedDir, 'library-data.json'),
    JSON.stringify(libraryOutput, null, 2),
    'utf8'
  );

  // Clean up legacy single-book generated file if present
  const legacyPath = path.join(generatedDir, 'novel-data.json');
  if (fs.existsSync(legacyPath)) {
    fs.unlinkSync(legacyPath);
  }

  // Public JSON index snapshot
  const publicFeed = {
    siteName: libraryOutput.siteName,
    updatedAt: libraryOutput.builtAt,
    todayDate: libraryOutput.todayDate,
    books: compiledBooks.map((book) => ({
      id: book.id,
      title: book.novel.title,
      subtitle: book.novel.subtitle,
      status: book.novel.status,
      rssFile: book.rssFile,
      stats: book.stats,
      chapters: book.chapters.map(({ content: _content, ...meta }) => meta),
    })),
  };
  fs.writeFileSync(
    path.join(publicDir, 'chapters.json'),
    JSON.stringify(publicFeed, null, 2),
    'utf8'
  );

  const summaryPerBook = compiledBooks
    .map(
      (b) =>
        `《${b.novel.title}》${b.stats.publishedCount}章` +
        (b.stats.scheduledCount > 0 ? `(${b.stats.scheduledCount}待解鎖)` : '')
    )
    .join('、');

  console.log(
    `[build:content] 已編譯 ${compiledBooks.length} 部作品（基準日期 ${todayDate}）：${summaryPerBook}，全館共 ${totalWords.toLocaleString('zh-TW')} 字。`
  );

  return libraryOutput;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  buildContent();
}
