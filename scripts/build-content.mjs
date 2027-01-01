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
  const guardrailsPath = path.join(ROOT_DIR, 'content', 'editorial-guardrails.json');
  const generatedDir = path.join(ROOT_DIR, 'src', 'generated');
  const publicDir = path.join(ROOT_DIR, 'public');

  const siteConfig = JSON.parse(fs.readFileSync(siteConfigPath, 'utf8'));
  const guidePath = path.join(ROOT_DIR, 'content', 'reader-guide.json');
  const introductions = fs.existsSync(guidePath)
    ? JSON.parse(fs.readFileSync(guidePath, 'utf8'))
    : {};
  const editorialGuardrails = fs.existsSync(guardrailsPath)
    ? JSON.parse(fs.readFileSync(guardrailsPath, 'utf8'))
    : null;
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

    // Spoiler-safe chapter-accurate sanitization:
    // 1. Keep raw editorial histories and unpublished notes out of the public bundle.
    // 2. Resolve each character's role/age/currentState and worldState strictly as of publishedCount
    //    so even with a 5-7 day pre-authored buffer, "登場人物誌" and "即時狀態帳本" update live
    //    every morning at 08:00 with ZERO future-chapter spoilers.
    const publishedCount = publishedChapters.length;
    const hasLockedFutureBuffer = scheduledChapters.length > 0;
    const {
      upcomingOutline: _upcomingOutline,
      secretAuthorNotes: _secretAuthorNotes,
      worldState: rawWorldState,
      worldStateHistory: rawWorldStateHistory,
      storyMilestones: rawStoryMilestones,
      plannedLength: rawPlannedLength,
      recruitmentStrategy: rawRecruitmentStrategy,
      historicalReference: rawHistoricalReference,
      activePlotThreads: rawActivePlotThreads,
      characters: rawCharacters,
      plannedCastPool: _rawPlannedCastPool,
      foreshadowingLedger: rawForeshadowing,
      ...restNovel
    } = config.novel;

    const resolveLatestUpTo = (historyList, maxChapter) => {
      if (!Array.isArray(historyList) || historyList.length === 0) return null;
      const eligible = historyList
        .filter((h) => Number(h.chapter) <= maxChapter)
        .sort((a, b) => Number(a.chapter) - Number(b.chapter));
      return eligible.length > 0 ? eligible[eligible.length - 1] : null;
    };

    const sanitizedCharacters = Array.isArray(rawCharacters)
      ? rawCharacters
          .filter((c) => !c.introducedChapter || c.introducedChapter <= publishedCount)
          .map(({ stateHistory, ...charPublic }) => {
            const snap = resolveLatestUpTo(stateHistory, publishedCount);
            if (snap) {
              return {
                ...charPublic,
                role: snap.role || charPublic.role,
                age: snap.age || charPublic.age,
                currentState: snap.state || charPublic.currentState,
              };
            }
            if (hasLockedFutureBuffer) {
              return {
                ...charPublic,
                currentState: `已於已公開章節中登場（全書現公開至第 ${publishedCount} 章，最新動態隨每日 08:00 解鎖同步更新）。`,
              };
            }
            return charPublic;
          })
      : [];

    const worldSnap = resolveLatestUpTo(rawWorldStateHistory, publishedCount);
    const sanitizedWorldState = worldSnap?.state
      ? worldSnap.state
      : hasLockedFutureBuffer
        ? undefined
        : rawWorldState;

    const sanitizedPlotThreads = hasLockedFutureBuffer
      ? publishedChapters
          .slice(-4)
          .reverse()
          .map((ch) => `第 ${ch.chapter} 章《${ch.title}》：${ch.summary}`)
      : Array.isArray(rawActivePlotThreads)
        ? rawActivePlotThreads
        : [];

    const sanitizedForeshadowing = Array.isArray(rawForeshadowing)
      ? rawForeshadowing
          .filter(
            (item) =>
              item.status !== '待埋設' &&
              (!item.plantedChapter || item.plantedChapter <= publishedCount)
          )
          .map(({ hiddenTruth: _hiddenTruth, ...publicClue }) => {
            if (
              hasLockedFutureBuffer &&
              publicClue.payoffStart &&
              publicClue.payoffStart > publishedCount
            ) {
              return { ...publicClue, status: '已埋設・待回收' };
            }
            if (
              hasLockedFutureBuffer &&
              publicClue.status === '已圓滿回收' &&
              publicClue.payoffEnd &&
              publicClue.payoffEnd > publishedCount
            ) {
              return { ...publicClue, status: '已埋設・待回收' };
            }
            return publicClue;
          })
      : undefined;

    // Never leak future volume twists, beats, or future recruited character names on the public site
    const sanitizedPlannedLength = rawPlannedLength
      ? {
          ...rawPlannedLength,
          volumes: Array.isArray(rawPlannedLength.volumes)
            ? rawPlannedLength.volumes.map(({ beats: _beats, ...vol }) => {
                const isStarted = vol.startChapter <= publishedCount;
                return {
                  ...vol,
                  arc: isStarted
                    ? vol.arc
                    : '尚未開啟卷次——待連載推進至本卷時逐步公開，具體登場人物與轉折嚴格保密不劇透。',
                };
              })
            : [],
        }
      : undefined;

    // Keep public milestones strictly spoiler-free (reveal full goal only after completion is published)
    const sanitizeMilestoneList = (items, isShortTerm) => {
      if (!Array.isArray(items)) return [];
      return items
        .filter((m) => !isShortTerm || !m.startChapter || m.startChapter <= publishedCount)
        .map(({ driftCheck: _dc, maxForceCap: _cap, ...m }) => {
          const completedByNow =
            m.status === '已達成' &&
            (!m.completedChapter || m.completedChapter <= publishedCount);
          const startedByNow = !m.startChapter || m.startChapter <= publishedCount;
          const publicStatus = completedByNow
            ? '已達成'
            : startedByNow
              ? '進行中'
              : '規劃中';

          const publicGoal = completedByNow
            ? m.goal
            : startedByNow
              ? `${m.chapterRange}進度推進中（現公開至第 ${publishedCount} 章，具體轉折與登場人物嚴格保密，待本階段解鎖完畢後自動揭示成果）。`
              : `${m.chapterRange}規劃中（待連載推進至本階段時展開，內容保密不劇透）。`;

          return {
            ...m,
            goal: publicGoal,
            status: publicStatus,
            completedChapter: completedByNow ? m.completedChapter : undefined,
          };
        });
    };

    const sanitizedStoryMilestones = rawStoryMilestones
      ? {
          northStarRules: Array.isArray(rawStoryMilestones.northStarRules)
            ? rawStoryMilestones.northStarRules
            : [],
          shortTerm: sanitizeMilestoneList(rawStoryMilestones.shortTerm, true),
          midTerm: sanitizeMilestoneList(rawStoryMilestones.midTerm, false),
          longTerm: sanitizeMilestoneList(rawStoryMilestones.longTerm, false),
        }
      : undefined;

    // Public recruitmentStrategy: show realistic philosophy only, strip future named rosters & military assignments
    const sanitizedRecruitmentStrategy = rawRecruitmentStrategy
      ? {
          corePrinciple: rawRecruitmentStrategy.corePrinciple,
          differentiationVsCaoYuan: rawRecruitmentStrategy.differentiationVsCaoYuan,
          fourStepTrustArc: rawRecruitmentStrategy.fourStepTrustArc || [],
        }
      : undefined;

    // Public historicalReference: strip author-only historicalFiguresPool & future named tech-tree unlocks
    const sanitizedHistoricalReference = rawHistoricalReference
      ? {
          ...rawHistoricalReference,
          historicalFiguresPool: undefined,
          realisticTechTree: rawHistoricalReference.realisticTechTree
            ? {
                philosophy: rawHistoricalReference.realisticTechTree.philosophy,
                impossibleRedlines: rawHistoricalReference.realisticTechTree.impossibleRedlines,
              }
            : undefined,
        }
      : undefined;

    const sanitizedNovel = {
      ...restNovel,
      plannedLength: sanitizedPlannedLength,
      recruitmentStrategy: sanitizedRecruitmentStrategy,
      historicalReference: sanitizedHistoricalReference,
      characters: sanitizedCharacters,
      activePlotThreads: sanitizedPlotThreads,
      worldState: sanitizedWorldState,
      storyMilestones: sanitizedStoryMilestones,
      foreshadowingLedger: sanitizedForeshadowing,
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
    annualPlan: siteConfig.annualPlan || null,
    editorialGuardrails,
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
