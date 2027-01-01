import type { ThemeMode } from '../types/novel';
import { toChineseNumeral } from './format';

interface QuoteCardOptions {
  quote: string;
  bookTitle: string;
  chapterNum: number;
  chapterTitle: string;
  sealText: string;
  theme: ThemeMode;
}

const PALETTES: Record<
  ThemeMode,
  {
    bg: string;
    card: string;
    border: string;
    borderLight: string;
    ink: string;
    secondary: string;
    muted: string;
    accent: string;
    gold: string;
  }
> = {
  paper: {
    bg: '#f4ede0',
    card: '#fbf8f1',
    border: '#c7b89d',
    borderLight: '#e3d8c4',
    ink: '#2a241e',
    secondary: '#5d5347',
    muted: '#8a7f71',
    accent: '#a83b2d',
    gold: '#9a7b4f',
  },
  sepia: {
    bg: '#e6d8be',
    card: '#f1e7d2',
    border: '#b8a380',
    borderLight: '#d4c3a4',
    ink: '#31271c',
    secondary: '#5c4e3d',
    muted: '#806f5b',
    accent: '#983a28',
    gold: '#8c6c3f',
  },
  night: {
    bg: '#161412',
    card: '#211e1b',
    border: '#4b433b',
    borderLight: '#332e29',
    ink: '#e4dac9',
    secondary: '#b3a795',
    muted: '#8a7f70',
    accent: '#cc5c4a',
    gold: '#c1a16f',
  },
};

function wrapCjkLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    let current = '';
    for (const ch of trimmed) {
      const next = current + ch;
      if (ctx.measureText(next).width > maxWidth && current.length > 0) {
        // Avoid orphan leading punctuation when wrapping
        if (/^[，。、；：！？）」』》】…—]/.test(ch)) {
          lines.push(next);
          current = '';
        } else {
          lines.push(current);
          current = ch;
        }
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

/**
 * Render an editorial 1080×1350 paper-book quote bookmark PNG purely in browser Canvas.
 */
export async function exportQuoteCardPng(opts: QuoteCardOptions): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('無法初始化繪圖畫布');

  const p = PALETTES[opts.theme] || PALETTES.paper;
  const serif = '"Noto Serif TC", "Songti TC", "PMingLiU", Georgia, serif';

  // Outer backdrop
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle paper fiber speckles
  ctx.fillStyle = opts.theme === 'night' ? 'rgba(255,255,255,0.018)' : 'rgba(60,40,20,0.025)';
  for (let i = 0; i < 650; i += 1) {
    const x = ((i * 7919) % width);
    const y = ((i * 6271) % height);
    ctx.fillRect(x, y, 2, 2);
  }

  // Inner card panel
  const pad = 54;
  ctx.fillStyle = p.card;
  ctx.fillRect(pad, pad, width - pad * 2, height - pad * 2);

  // Antique double hairline border
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(pad + 18, pad + 18, width - (pad + 18) * 2, height - (pad + 18) * 2);
  ctx.strokeStyle = p.borderLight;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(pad + 28, pad + 28, width - (pad + 28) * 2, height - (pad + 28) * 2);

  // Top decorative header
  ctx.fillStyle = p.muted;
  ctx.font = `500 24px ${serif}`;
  ctx.textAlign = 'center';
  ctx.fillText('墨 緣 書 屋  ·  摘 句', width / 2, 152);

  ctx.strokeStyle = p.borderLight;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 120, 178);
  ctx.lineTo(width / 2 + 120, 178);
  ctx.stroke();

  // Opening quotation ornament
  ctx.fillStyle = p.accent;
  ctx.font = `600 84px ${serif}`;
  ctx.textAlign = 'left';
  ctx.fillText('「', 124, 290);

  // Auto-fit quote font size based on character count
  const cleanQuote = opts.quote.trim().slice(0, 260);
  let fontSize = 44;
  if (cleanQuote.length > 150) fontSize = 32;
  else if (cleanQuote.length > 90) fontSize = 36;
  else if (cleanQuote.length > 50) fontSize = 40;

  ctx.font = `500 ${fontSize}px ${serif}`;
  const textMaxWidth = width - 272;
  let lines = wrapCjkLines(ctx, cleanQuote, textMaxWidth);

  // Ensure it never overflows the central quote zone
  while (lines.length * (fontSize * 1.75) > 650 && fontSize > 26) {
    fontSize -= 2;
    ctx.font = `500 ${fontSize}px ${serif}`;
    lines = wrapCjkLines(ctx, cleanQuote, textMaxWidth);
  }
  if (lines.length > 13) {
    lines = lines.slice(0, 13);
    lines[12] = lines[12].slice(0, -1) + '……';
  }

  const lineStep = Math.round(fontSize * 1.78);
  const blockHeight = lines.length * lineStep;
  const startY = Math.max(338, Math.round(300 + (640 - blockHeight) / 2));

  ctx.fillStyle = p.ink;
  ctx.textAlign = 'left';
  lines.forEach((line, idx) => {
    ctx.fillText(line, 144, startY + idx * lineStep);
  });

  // Closing quotation ornament
  ctx.fillStyle = p.accent;
  ctx.font = `600 84px ${serif}`;
  ctx.textAlign = 'right';
  const closingY = Math.min(1015, startY + blockHeight + 22);
  ctx.fillText('」', width - 120, closingY);

  // Footer colophon separator
  const footY = 1074;
  ctx.strokeStyle = p.borderLight;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(136, footY);
  ctx.lineTo(width - 136, footY);
  ctx.stroke();

  // Book title & chapter info
  const shortTitle = opts.bookTitle.split('：')[0];
  ctx.fillStyle = p.ink;
  ctx.font = `600 32px ${serif}`;
  ctx.textAlign = 'left';
  ctx.fillText(`《${shortTitle}》`, 136, footY + 62);

  ctx.fillStyle = p.secondary;
  ctx.font = `400 24px ${serif}`;
  ctx.fillText(
    `第${toChineseNumeral(opts.chapterNum)}章・${opts.chapterTitle}`,
    136,
    footY + 108
  );

  // Vermilion square book seal stamp on bottom-right
  const sealSize = 86;
  const sealX = width - 136 - sealSize;
  const sealY = footY + 34;
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(sealX, sealY, sealSize, sealSize);
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 1;
  ctx.strokeRect(sealX + 6, sealY + 6, sealSize - 12, sealSize - 12);

  const sealChars = (opts.sealText || '墨緣').slice(0, 2);
  ctx.fillStyle = p.accent;
  ctx.font = `700 30px ${serif}`;
  ctx.textAlign = 'center';
  ctx.fillText(sealChars[0] || '墨', sealX + sealSize / 2, sealY + 38);
  ctx.fillText(sealChars[1] || '緣', sealX + sealSize / 2, sealY + 72);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png', 0.96)
  );
  if (!blob) throw new Error('無法輸出圖片檔案');

  const safeFile = `${shortTitle}-第${opts.chapterNum}章-摘句.png`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeFile;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
