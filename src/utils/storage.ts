import type { ReaderPreferences, ReadingState } from '../types/novel';

const PREFS_KEY = 'shimo_reader_prefs_v1';
const STATE_KEY = 'shimo_reading_state_v1';

export const DEFAULT_PREFERENCES: ReaderPreferences = {
  theme: 'paper',
  fontSize: 19,
  lineHeight: 2.05,
  fontFamily: 'serif',
  firstLineIndent: true,
};

export const DEFAULT_READING_STATE: ReadingState = {
  lastChapter: null,
  readChapters: [],
  bookmarks: [],
  scrollProgress: {},
};

export function loadPreferences(): ReaderPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<ReaderPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: ReaderPreferences): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export function loadReadingState(): ReadingState {
  try {
    const raw = window.localStorage.getItem(STATE_KEY);
    if (!raw) return DEFAULT_READING_STATE;
    const parsed = JSON.parse(raw) as Partial<ReadingState>;
    return {
      lastChapter: typeof parsed.lastChapter === 'number' ? parsed.lastChapter : null,
      readChapters: Array.isArray(parsed.readChapters) ? parsed.readChapters : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      scrollProgress:
        parsed.scrollProgress && typeof parsed.scrollProgress === 'object'
          ? parsed.scrollProgress
          : {},
    };
  } catch {
    return DEFAULT_READING_STATE;
  }
}

export function saveReadingState(state: ReadingState): void {
  try {
    window.localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}
