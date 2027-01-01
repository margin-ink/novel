export interface CharacterInfo {
  name: string;
  role: string;
  age: string;
  traits: string;
  currentState: string;
}

export interface WritingStyleInfo {
  language: string;
  tone: string;
  pacing: string;
  rules: string[];
}

export interface NovelInfo {
  id: string;
  title: string;
  subtitle: string;
  author: string;
  genre: string[];
  status: string;
  startedAt: string;
  synopsis: string;
  worldBuilding: string;
  writingStyle: WritingStyleInfo;
  characters: CharacterInfo[];
  activePlotThreads: string[];
  upcomingOutline: string[];
}

export interface ChapterItem {
  fileName: string;
  slug: string;
  chapter: number;
  title: string;
  subtitle: string;
  publishDate: string;
  epigraph: string;
  summary: string;
  tags: string[];
  mood: string;
  generatedBy: string;
  wordCount: number;
  readingMinutes: number;
  excerpt: string[];
  content: string;
  isToday: boolean;
}

export interface ScheduledChapter {
  chapter: number;
  publishDate: string;
  mood: string;
  status: 'scheduled';
}

export interface ScheduleInfo {
  hour: number;
  minute: number;
  timezone: string;
  label: string;
}

export interface NovelDataset {
  builtAt: string;
  todayDate: string;
  timezone: string;
  siteName: string;
  siteTagline: string;
  siteDescription: string;
  schedule: ScheduleInfo;
  novel: NovelInfo;
  stats: {
    publishedCount: number;
    scheduledCount: number;
    totalWords: number;
    latestPublishDate: string;
  };
  todayChapterNumber: number | null;
  chapters: ChapterItem[];
  scheduled: ScheduledChapter[];
}

export type ThemeMode = 'paper' | 'sepia' | 'night';
export type ReaderFontFamily = 'serif' | 'sans';

export interface ReaderPreferences {
  theme: ThemeMode;
  fontSize: number;
  lineHeight: number;
  fontFamily: ReaderFontFamily;
  firstLineIndent: boolean;
}

export interface ReadingState {
  lastChapter: number | null;
  readChapters: number[];
  bookmarks: number[];
  scrollProgress: Record<number, number>;
}
