const CHINESE_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const CHINESE_WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

export function toChineseNumeral(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return String(num);
  if (num < 10) return CHINESE_DIGITS[num];
  if (num < 20) return num === 10 ? '十' : `十${CHINESE_DIGITS[num % 10]}`;
  if (num < 100) {
    const tens = Math.floor(num / 10);
    const ones = num % 10;
    return `${CHINESE_DIGITS[tens]}十${ones === 0 ? '' : CHINESE_DIGITS[ones]}`;
  }
  if (num < 1000) {
    const hundreds = Math.floor(num / 100);
    const rest = num % 100;
    if (rest === 0) return `${CHINESE_DIGITS[hundreds]}百`;
    if (rest < 10) return `${CHINESE_DIGITS[hundreds]}百零${CHINESE_DIGITS[rest]}`;
    const tens = Math.floor(rest / 10);
    const ones = rest % 10;
    return `${CHINESE_DIGITS[hundreds]}百${CHINESE_DIGITS[tens]}十${ones === 0 ? '' : CHINESE_DIGITS[ones]}`;
  }
  return String(num);
}

export function formatIssueNumber(num: number): string {
  return String(num).padStart(3, '0');
}

export function formatTaiwanDate(yyyyMmDd: string): string {
  if (!yyyyMmDd) return '';
  const match = yyyyMmDd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return yyyyMmDd;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dateObj = new Date(Date.UTC(year, month - 1, day, 4, 0, 0));
  const weekday = CHINESE_WEEKDAYS[dateObj.getUTCDay()];
  return `${year} 年 ${month} 月 ${day} 日・週${weekday}`;
}

export function formatShortDate(yyyyMmDd: string): string {
  if (!yyyyMmDd) return '';
  const match = yyyyMmDd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return yyyyMmDd;
  return `${match[1]}.${match[2]}.${match[3]}`;
}

export function formatWordCount(count: number): string {
  return `${count.toLocaleString('zh-TW')} 字`;
}

export interface CountdownParts {
  hours: string;
  minutes: string;
  seconds: string;
  nextLabel: string;
}

/**
 * Compute remaining time until the next scheduled daily push in Asia/Taipei (UTC+8).
 */
export function getCountdownToNextPush(hour = 8, minute = 0): CountdownParts {
  const now = new Date();
  // Convert current instant to UTC+8 clock components cleanly
  const taipeiOffsetMs = 8 * 60 * 60 * 1000;
  const nowTaipeiMs = now.getTime() + taipeiOffsetMs;
  const taipeiDate = new Date(nowTaipeiMs);

  const targetTaipei = new Date(
    Date.UTC(
      taipeiDate.getUTCFullYear(),
      taipeiDate.getUTCMonth(),
      taipeiDate.getUTCDate(),
      hour,
      minute,
      0
    )
  );

  let isTomorrow = false;
  if (targetTaipei.getTime() <= nowTaipeiMs) {
    targetTaipei.setUTCDate(targetTaipei.getUTCDate() + 1);
    isTomorrow = true;
  }

  const diffSec = Math.max(0, Math.floor((targetTaipei.getTime() - nowTaipeiMs) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;

  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');

  return {
    hours: String(hrs).padStart(2, '0'),
    minutes: String(mins).padStart(2, '0'),
    seconds: String(secs).padStart(2, '0'),
    nextLabel: `${isTomorrow ? '明日' : '今日'} ${hh}:${mm}`,
  };
}

export function formatGeneratorBadge(generatedBy: string): string {
  if (!generatedBy || generatedBy === 'seed') return '開卷精校章節';
  if (generatedBy === 'manual') return '作者手稿連載';
  if (generatedBy === 'mock-demo') return '排程示範章節';
  if (generatedBy.startsWith('gemini:')) return `AI 每日續寫・${generatedBy.slice(7)}`;
  if (generatedBy.startsWith('openai:')) return `AI 每日續寫・${generatedBy.slice(7)}`;
  return `AI 每日續寫・${generatedBy}`;
}
