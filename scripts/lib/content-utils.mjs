import fs from 'node:fs';
import path from 'node:path';

/**
 * Load simple KEY=VALUE entries from .env without overriding existing process.env vars.
 */
export function loadEnvFile(rootDir) {
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

/**
 * Get YYYY-MM-DD in the specified IANA timezone (default Asia/Taipei).
 */
export function getTodayInTimezone(timeZone = 'Asia/Taipei', date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Get day of week (0 = Sun .. 6 = Sat) for a YYYY-MM-DD calendar date.
 */
export function getWeekdayForDateString(yyyyMmDd) {
  const match = String(yyyyMmDd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return new Date().getDay();
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month - 1, day, 4, 0, 0)).getUTCDay();
}

/**
 * Discover all book directories under content/books containing a novel.json file.
 */
export function discoverBooks(rootDir) {
  const booksRoot = path.join(rootDir, 'content', 'books');
  if (!fs.existsSync(booksRoot)) return [];

  const entries = fs.readdirSync(booksRoot, { withFileTypes: true });
  const books = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const bookDir = path.join(booksRoot, entry.name);
    const configPath = path.join(bookDir, 'novel.json');
    if (!fs.existsSync(configPath)) continue;

    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const id = config.id || config.novel?.id || entry.name;

    books.push({
      id,
      order: typeof config.order === 'number' ? config.order : 999,
      bookDir,
      configPath,
      chaptersDir: path.join(bookDir, 'chapters'),
      draftsDir: path.join(rootDir, 'drafts', 'books', id),
      config,
    });
  }

  books.sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return a.id.localeCompare(b.id);
  });

  return books;
}

/**
 * Parse YAML-like frontmatter delimited by --- lines.
 */
export function parseFrontmatter(raw) {
  const normalized = raw.replace(/^\uFEFF/, '');
  const match = normalized.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { data: {}, body: normalized.trim() };
  }

  const [, yamlBlock, body] = match;
  const data = {};

  for (const rawLine of yamlBlock.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const colonIndex = line.indexOf(':');
    if (colonIndex <= 0) continue;

    const key = line.slice(0, colonIndex).trim();
    const rawVal = line.slice(colonIndex + 1).trim();
    data[key] = parseYamlValue(rawVal);
  }

  return { data, body: body.trim() };
}

function parseYamlValue(rawVal) {
  if (!rawVal) return '';

  if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
    try {
      return JSON.parse(rawVal);
    } catch {
      const inner = rawVal.slice(1, -1).trim();
      if (!inner) return [];
      return inner.split(',').map((item) => stripQuotes(item.trim()));
    }
  }

  if (
    (rawVal.startsWith('"') && rawVal.endsWith('"')) ||
    (rawVal.startsWith("'") && rawVal.endsWith("'"))
  ) {
    try {
      if (rawVal.startsWith('"')) return JSON.parse(rawVal);
    } catch {
      // Fallback below
    }
    return rawVal.slice(1, -1);
  }

  if (rawVal === 'true') return true;
  if (rawVal === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(rawVal)) return Number(rawVal);

  return rawVal;
}

function stripQuotes(str) {
  if (
    (str.startsWith('"') && str.endsWith('"')) ||
    (str.startsWith("'") && str.endsWith("'"))
  ) {
    return str.slice(1, -1);
  }
  return str;
}

/**
 * Serialize chapter metadata into clean frontmatter.
 */
export function serializeFrontmatter(meta) {
  const lines = ['---'];
  for (const [key, value] of Object.entries(meta)) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'number' || typeof value === 'boolean') {
      lines.push(`${key}: ${value}`);
    } else if (Array.isArray(value)) {
      lines.push(`${key}: ${JSON.stringify(value)}`);
    } else {
      lines.push(`${key}: ${JSON.stringify(String(value))}`);
    }
  }
  lines.push('---');
  return lines.join('\n');
}

/**
 * Count CJK ideographs plus Latin/numeric words for accurate Chinese novel word counts.
 */
export function countLiteraryWords(markdown) {
  const plain = markdown
    .replace(/^>\s?/gm, '')
    .replace(/^\*{3,}$/gm, '')
    .replace(/[*_`#~\[\]()]/g, '')
    .trim();

  const cjkMatches = plain.match(/[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF]/g) || [];
  const latinMatches = plain.match(/[A-Za-z0-9]+/g) || [];
  return cjkMatches.length + latinMatches.length;
}

export function estimateReadingMinutes(wordCount) {
  return Math.max(1, Math.round(wordCount / 420));
}

/**
 * Extract the opening paragraphs as plain literary text for preview cards and RSS.
 */
export function extractExcerpt(markdown, maxParagraphs = 2) {
  const paragraphs = markdown
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter((p) => p && !/^(\*{3,}|-{3,}|#{1,6}\s)/.test(p))
    .map((p) =>
      p
        .replace(/^>\s?/gm, '')
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/\*(.*?)\*/g, '$1')
        .replace(/\r?\n/g, ' ')
        .trim()
    );

  return paragraphs.slice(0, maxParagraphs);
}

export function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Read and parse all chapter Markdown files from a chapters directory.
 */
export function readAllChapters(chaptersDir, bookMeta = {}) {
  if (!fs.existsSync(chaptersDir)) return [];

  const files = fs
    .readdirSync(chaptersDir)
    .filter((file) => file.endsWith('.md'))
    .sort();

  const chapters = files.map((fileName) => {
    const filePath = path.join(chaptersDir, fileName);
    const raw = fs.readFileSync(filePath, 'utf8');
    const { data, body } = parseFrontmatter(raw);
    const wordCount = countLiteraryWords(body);

    return {
      bookId: bookMeta.bookId || '',
      bookTitle: bookMeta.bookTitle || '',
      fileName,
      slug: fileName.replace(/\.md$/, ''),
      chapter: Number(data.chapter) || 0,
      title: String(data.title || '無題'),
      subtitle: String(data.subtitle || ''),
      publishDate: String(data.publishDate || ''),
      epigraph: String(data.epigraph || ''),
      summary: String(data.summary || ''),
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      mood: String(data.mood || ''),
      generatedBy: String(data.generatedBy || 'manual'),
      wordCount,
      readingMinutes: estimateReadingMinutes(wordCount),
      excerpt: extractExcerpt(body, 2),
      content: body,
    };
  });

  chapters.sort((a, b) => {
    if (a.chapter !== b.chapter) return a.chapter - b.chapter;
    return a.publishDate.localeCompare(b.publishDate);
  });

  return chapters;
}

/**
 * Merge published chapters (content/books/<id>/chapters) with local unpublished stock chapters
 * (drafts/books/<id>, gitignored and never pushed to public GitHub).
 */
export function readBookChaptersIncludingDrafts(book, bookMeta = {}) {
  const published = readAllChapters(book.chaptersDir, bookMeta).map((ch) => ({
    ...ch,
    isDraft: false,
  }));
  const drafts = book.draftsDir
    ? readAllChapters(book.draftsDir, bookMeta).map((ch) => ({
        ...ch,
        isDraft: true,
      }))
    : [];

  const byChapter = new Map();
  for (const ch of published) byChapter.set(ch.chapter, ch);
  for (const ch of drafts) {
    if (!byChapter.has(ch.chapter)) byChapter.set(ch.chapter, ch);
  }

  return [...byChapter.values()].sort((a, b) => {
    if (a.chapter !== b.chapter) return a.chapter - b.chapter;
    return a.publishDate.localeCompare(b.publishDate);
  });
}
