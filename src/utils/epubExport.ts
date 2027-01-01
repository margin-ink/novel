import type { BookDataset, ChapterItem } from '../types/novel';
import { toChineseNumeral } from './format';
import { loadChapterContent } from './chapterLoader';

interface ZipEntry {
  name: string;
  data: Uint8Array;
}

const encoder = new TextEncoder();

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildStoreZip(entries: ZipEntry[]): Uint8Array {
  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const checksum = crc32(data);
    const size = data.length;

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // compression: store
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    localChunks.push(local, data);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralChunks.push(central);

    offset += local.length + size;
  }

  let centralSize = 0;
  for (const chunk of centralChunks) centralSize += chunk.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const output = new Uint8Array(totalSize);
  let pos = 0;
  for (const chunk of localChunks) {
    output.set(chunk, pos);
    pos += chunk.length;
  }
  for (const chunk of centralChunks) {
    output.set(chunk, pos);
    pos += chunk.length;
  }
  output.set(eocd, pos);
  return output;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function renderInlineXhtml(text: string): string {
  const escaped = escapeXml(text);
  return escaped
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

function markdownToXhtmlBlocks(content: string): string {
  const blocks = content
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks
    .map((block) => {
      if (/^(\*{3,}|-{3,})$/.test(block)) {
        return '<div class="scene-break" aria-hidden="true">❦</div>';
      }
      if (block.startsWith('>')) {
        const lines = block
          .split('\n')
          .map((l) => l.replace(/^>\s?/, '').trim())
          .filter(Boolean)
          .map((l) => `<p>${renderInlineXhtml(l)}</p>`)
          .join('');
        return `<blockquote>${lines}</blockquote>`;
      }
      if (block.startsWith('## ')) {
        return `<h2>${renderInlineXhtml(block.slice(3).trim())}</h2>`;
      }
      const isDialogue = block.startsWith('「') || block.startsWith('『');
      const lines = block.split('\n').map(renderInlineXhtml).join('<br/>');
      return `<p class="${isDialogue ? 'dialogue' : 'prose'}">${lines}</p>`;
    })
    .join('\n');
}

const EPUB_CSS = `body {
  font-family: "Noto Serif TC", "Songti TC", "PMingLiU", serif;
  line-height: 1.9;
  margin: 1.2em 1em;
  color: #1f1b16;
}
h1.chapter-title {
  font-size: 1.45em;
  text-align: center;
  margin: 0.35em 0 1em;
}
p.ordinal {
  text-align: center;
  font-size: 0.9em;
  letter-spacing: 0.16em;
  color: #7c5c3e;
  margin: 0;
}
div.epigraph {
  margin: 0 auto 1.6em;
  padding: 0.7em 1em;
  border-left: 3px solid #a83b2d;
  font-style: italic;
  color: #54493e;
}
p.prose {
  text-indent: 2em;
  margin: 0 0 0.95em;
  text-align: justify;
}
p.dialogue {
  text-indent: 0;
  margin: 0 0 0.95em;
}
blockquote {
  margin: 1.2em 1em;
  padding-left: 0.9em;
  border-left: 2px solid #b6894c;
  color: #4b4137;
}
div.scene-break {
  text-align: center;
  margin: 1.6em 0;
  color: #8c6a43;
}
div.title-page {
  text-align: center;
  margin-top: 22%;
}
div.title-page h1 {
  font-size: 1.8em;
  margin-bottom: 0.5em;
}
div.title-page p.subtitle {
  color: #6a5b4d;
  margin-bottom: 1.8em;
}
div.title-page p.logline {
  text-align: justify;
  margin: 1.5em auto;
  max-width: 28em;
  line-height: 1.85;
}
div.title-page p.meta {
  margin-top: 2.5em;
  font-size: 0.85em;
  color: #7c6d5d;
}
`;

function chapterFilename(chapter: ChapterItem): string {
  return `ch${String(chapter.chapter).padStart(3, '0')}.xhtml`;
}

export async function exportBookEpub(
  book: BookDataset,
  onProgress?: (loaded: number, total: number) => void
): Promise<void> {
  const chapters = [...book.chapters].sort((a, b) => a.chapter - b.chapter);
  if (!chapters.length) {
    throw new Error('本書目前尚無已發佈章節可匯出');
  }

  const bodies: { chapter: ChapterItem; content: string }[] = [];
  for (let i = 0; i < chapters.length; i++) {
    const ch = chapters[i];
    const content = ch.content || (await loadChapterContent(book.id, ch.chapter));
    bodies.push({ chapter: ch, content });
    onProgress?.(i + 1, chapters.length);
  }

  const modifiedIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const bookUid = `urn:uuid:margin-ink-${book.id}`;
  const titleEsc = escapeXml(book.novel.title);
  const authorEsc = escapeXml(book.novel.author || '墨緣掌櫃');
  const todayStr = new Date().toISOString().slice(0, 10);

  const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
`;

  const manifestItems = [
    `    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
    `    <item id="css" href="style.css" media-type="text/css"/>`,
    `    <item id="titlepage" href="title.xhtml" media-type="application/xhtml+xml"/>`,
    ...chapters.map(
      (ch) =>
        `    <item id="ch${ch.chapter}" href="${chapterFilename(ch)}" media-type="application/xhtml+xml"/>`
    ),
  ].join('\n');

  const spineItems = [
    `    <itemref idref="titlepage"/>`,
    ...chapters.map((ch) => `    <itemref idref="ch${ch.chapter}"/>`),
  ].join('\n');

  const contentOpf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="zh-Hant">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${escapeXml(bookUid)}</dc:identifier>
    <dc:title>${titleEsc}</dc:title>
    <dc:creator>${authorEsc}</dc:creator>
    <dc:language>zh-Hant</dc:language>
    <dc:publisher>墨緣書屋</dc:publisher>
    <dc:description>${escapeXml(book.novel.synopsis)}</dc:description>
    <meta property="dcterms:modified">${modifiedIso}</meta>
  </metadata>
  <manifest>
${manifestItems}
  </manifest>
  <spine toc="ncx">
${spineItems}
  </spine>
</package>
`;

  const navLis = chapters
    .map(
      (ch) =>
        `      <li><a href="${chapterFilename(ch)}">第${toChineseNumeral(ch.chapter)}章　${escapeXml(ch.title)}</a></li>`
    )
    .join('\n');

  const navXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="zh-Hant">
<head>
  <meta charset="UTF-8"/>
  <title>目錄｜${titleEsc}</title>
  <link rel="stylesheet" type="text/css" href="style.css"/>
</head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>目錄</h1>
    <ol>
      <li><a href="title.xhtml">扉頁</a></li>
${navLis}
    </ol>
  </nav>
</body>
</html>
`;

  const ncxPoints = chapters
    .map(
      (ch, idx) => `    <navPoint id="navPoint-${idx + 2}" playOrder="${idx + 2}">
      <navLabel><text>第${toChineseNumeral(ch.chapter)}章　${escapeXml(ch.title)}</text></navLabel>
      <content src="${chapterFilename(ch)}"/>
    </navPoint>`
    )
    .join('\n');

  const tocNcx = `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${escapeXml(bookUid)}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${titleEsc}</text></docTitle>
  <navMap>
    <navPoint id="navPoint-1" playOrder="1">
      <navLabel><text>扉頁</text></navLabel>
      <content src="title.xhtml"/>
    </navPoint>
${ncxPoints}
  </navMap>
</ncx>
`;

  const titleXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="zh-Hant">
<head>
  <meta charset="UTF-8"/>
  <title>${titleEsc}</title>
  <link rel="stylesheet" type="text/css" href="style.css"/>
</head>
<body>
  <div class="title-page">
    <h1>${titleEsc}</h1>
    <p class="subtitle">${escapeXml(book.novel.subtitle)}</p>
    <p class="logline">${escapeXml(book.novel.synopsis)}</p>
    <p class="meta">作者：${authorEsc}<br/>收錄：第 1 至第 ${chapters[chapters.length - 1].chapter} 章（共 ${chapters.length} 章）<br/>墨緣書屋匯出 · ${todayStr}</p>
  </div>
</body>
</html>
`;

  const entries: ZipEntry[] = [
    // mimetype MUST be first and stored uncompressed
    { name: 'mimetype', data: encoder.encode('application/epub+zip') },
    { name: 'META-INF/container.xml', data: encoder.encode(containerXml) },
    { name: 'OEBPS/content.opf', data: encoder.encode(contentOpf) },
    { name: 'OEBPS/nav.xhtml', data: encoder.encode(navXhtml) },
    { name: 'OEBPS/toc.ncx', data: encoder.encode(tocNcx) },
    { name: 'OEBPS/style.css', data: encoder.encode(EPUB_CSS) },
    { name: 'OEBPS/title.xhtml', data: encoder.encode(titleXhtml) },
  ];

  for (const { chapter, content } of bodies) {
    const epigraphHtml = chapter.epigraph
      ? `<div class="epigraph"><p>「${escapeXml(chapter.epigraph)}」</p></div>`
      : '';
    const chXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="zh-Hant">
<head>
  <meta charset="UTF-8"/>
  <title>第${toChineseNumeral(chapter.chapter)}章　${escapeXml(chapter.title)}</title>
  <link rel="stylesheet" type="text/css" href="style.css"/>
</head>
<body>
  <p class="ordinal">第 ${toChineseNumeral(chapter.chapter)} 章</p>
  <h1 class="chapter-title">${escapeXml(chapter.title)}</h1>
  ${epigraphHtml}
  ${markdownToXhtmlBlocks(content)}
</body>
</html>
`;
    entries.push({
      name: `OEBPS/${chapterFilename(chapter)}`,
      data: encoder.encode(chXhtml),
    });
  }

  const zipBytes = buildStoreZip(entries);
  const blob = new Blob([zipBytes.buffer as ArrayBuffer], { type: 'application/epub+zip' });
  const url = URL.createObjectURL(blob);
  const shortTitle = book.novel.title.split('：')[0];
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${shortTitle}-第1至${chapters[chapters.length - 1].chapter}章.epub`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
