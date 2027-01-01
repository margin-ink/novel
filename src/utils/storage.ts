import type {
  BookReadingProgress,
  BookDataset,
  LibraryReadingState,
  ReaderPreferences,
} from '../types/novel';

const PREFS_KEY = 'shimo_reader_prefs_v1';
const STATE_KEY_V2 = 'shimo_library_reading_v2';
const LEGACY_STATE_KEY_V1 = 'shimo_reading_state_v1';

export const DEFAULT_PREFERENCES: ReaderPreferences = {
  theme: 'paper',
  fontSize: 19,
  lineHeight: 2.05,
  fontFamily: 'serif',
  firstLineIndent: true,
  continuous: false,
  layout: 'scroll',
  turn: 'scroll',
  column: 710,
  margin: 24,
  paragraphGap: 1.25,
  tracking: 0.03,
  weight: 400,
  nightTone: 'warm',
  texture: true,
  keepAwake: false,
  vertical: false,
  inlineNotes: true,
};

export const EMPTY_BOOK_PROGRESS: BookReadingProgress = {
  lastChapter: null,
  readChapters: [],
  bookmarks: [],
  scrollProgress: {},
};

export const DEFAULT_LIBRARY_STATE: LibraryReadingState = {
  lastBookId: null,
  byBook: {},
};

export function getBookProgress(
  state: LibraryReadingState,
  bookId: string
): BookReadingProgress {
  return Object.hasOwn(state.byBook, bookId) ? state.byBook[bookId] : EMPTY_BOOK_PROGRESS;
}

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
    // Ignore storage errors
  }
}

export function loadLibraryReadingState(): LibraryReadingState {
  try {
    const rawV2 = window.localStorage.getItem(STATE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<LibraryReadingState>;
      return {
        lastBookId: typeof parsed.lastBookId === 'string' ? parsed.lastBookId : null,
        byBook: parsed.byBook && typeof parsed.byBook === 'object' ? parsed.byBook : {},
      };
    }

    // Seamless migration from single-book v1 storage
    const rawV1 = window.localStorage.getItem(LEGACY_STATE_KEY_V1);
    if (rawV1) {
      const legacy = JSON.parse(rawV1) as Partial<BookReadingProgress>;
      const migrated: LibraryReadingState = {
        lastBookId: 'seventh-lamp-of-bailu',
        byBook: {
          'seventh-lamp-of-bailu': {
            lastChapter: typeof legacy.lastChapter === 'number' ? legacy.lastChapter : null,
            readChapters: Array.isArray(legacy.readChapters) ? legacy.readChapters : [],
            bookmarks: Array.isArray(legacy.bookmarks) ? legacy.bookmarks : [],
            scrollProgress:
              legacy.scrollProgress && typeof legacy.scrollProgress === 'object'
                ? legacy.scrollProgress
                : {},
          },
        },
      };
      return migrated;
    }

    return DEFAULT_LIBRARY_STATE;
  } catch {
    return DEFAULT_LIBRARY_STATE;
  }
}

export function saveLibraryReadingState(state: LibraryReadingState): void {
  try {
    window.localStorage.setItem(STATE_KEY_V2, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function resumeTarget(book: BookDataset, state: LibraryReadingState) {
  const progress = getBookProgress(state, book.id);
  const index = book.chapters.findIndex(c => c.chapter === progress.lastChapter);
  if (index < 0) return null;
  const last = book.chapters[index];
  const pct = progress.scrollProgress[last.chapter] ?? 0;
  const complete = pct >= 100 || (!progress.positions?.[last.chapter] && progress.readChapters.includes(last.chapter));
  const unread = book.chapters.filter(c => !progress.readChapters.includes(c.chapter));
  const next = complete && unread.find(c => c.chapter > last.chapter);
  return {
    chapter: next || last,
    percent: next ? 0 : complete ? 100 : pct,
    label: next ? '閱讀下一章' : complete ? '重讀本章' : '繼續閱讀',
    unread: unread.length,
  };
}

export function persistReadingBackup(state: LibraryReadingState, preferences?: ReaderPreferences) {
  const previousState = localStorage.getItem(STATE_KEY_V2);
  localStorage.setItem(STATE_KEY_V2, JSON.stringify(state));
  try {
    if (preferences) localStorage.setItem(PREFS_KEY, JSON.stringify(preferences));
  } catch (error) {
    if (previousState === null) localStorage.removeItem(STATE_KEY_V2);
    else localStorage.setItem(STATE_KEY_V2, previousState);
    throw error;
  }
}
