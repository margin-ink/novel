export type CoverTheme = 'pine-lantern' | 'cinnabar-scroll' | 'indigo-amber';

export interface CharacterVoiceProfile {
  cadence: string;
  diction: string;
  addressStyle: string;
  avoid: string;
}

export interface CharacterCapabilityBounds {
  strengths: string;
  hardWeaknesses: string;
  ageLimitNote: string;
}

export interface CharacterInfo {
  name: string;
  introducedChapter?: number;
  birthYear?: number;
  role: string;
  age: string;
  traits: string;
  capabilityBounds?: CharacterCapabilityBounds;
  voiceProfile?: CharacterVoiceProfile;
  currentState: string;
}

export interface VoiceRegisterInfo {
  group: string;
  tone: string;
  diction: string;
  avoid: string;
}

export interface VoiceGuideInfo {
  summary: string;
  registers: VoiceRegisterInfo[];
  addressAndEtiquette: string;
  humorAndWarmth?: string;
}

export interface PublicMilestoneItem {
  id: string;
  startChapter: number;
  deadlineChapter: number;
  chapterRange: string;
  goal: string;
  status: string;
  completedChapter?: number;
}

export interface PublicStoryMilestonesInfo {
  northStarRules: string[];
  shortTerm: PublicMilestoneItem[];
  midTerm: PublicMilestoneItem[];
  longTerm: PublicMilestoneItem[];
}

export interface WritingStyleInfo {
  language: string;
  tone: string;
  pacing: string;
  rules: string[];
}

export interface FactionStrategyInfo {
  alignment: string;
  diplomacy: string;
  roadmap: string[];
}

export interface RecruitmentStrategyInfo {
  corePrinciple: string;
  differentiationVsCaoYuan: string;
  threeTierLadder?: string[];
  fourStepTrustArc: string[];
  militaryBranches?: string[];
  unrecruitableRedlines?: string[];
}

export interface HistoricalFigureEntry {
  name: string;
  category: string;
  origin: string;
  source: string;
  realImpact: string;
  storyHook: string;
}

export interface AgricultureAndGeographyInfo {
  cropCycles: string[];
  seasonalConstraints: string[];
  cityDistanceTable: string[];
  trainingAndBreedingCycles: string[];
}

export interface TechTreeTierInfo {
  tier: string;
  unlocks: string;
  realisticCosts: string;
}

export interface RealisticTechTreeInfo {
  philosophy: string;
  tiers?: TechTreeTierInfo[];
  impossibleRedlines: string[];
}

export interface HistoricalReferenceInfo {
  eraOverview: string;
  geographyAndRegions: string[];
  demographicsAndSociety: string[];
  institutionsAndMilitary: string[];
  militaryAndLogisticsRules: string[];
  economyAndDailyLife: string[];
  agricultureAndGeography?: AgricultureAndGeographyInfo;
  realisticTechTree?: RealisticTechTreeInfo;
  governanceRealities?: string[];
  womenInEasternHan?: string[];
  historicalCastRules?: string[];
  historicalFiguresPool?: HistoricalFigureEntry[];
  historicalInevitability?: string[];
  timelineAnchors: string[];
}

export interface VolumePlanInfo {
  volume: number;
  title: string;
  startChapter: number;
  endChapter: number;
  arc: string;
  beats?: string;
}

export interface PlannedLengthInfo {
  totalChapters: number;
  estimatedWordsLabel: string;
  rhythmStyle?: string;
  volumes: VolumePlanInfo[];
}

export interface PublicForeshadowingClue {
  id: string;
  tier: string;
  plantedChapter: number;
  payoffStart: number;
  payoffEnd: number;
  clue: string;
  status: string;
}

export interface WorldDetailsInfo {
  livelihoodAndEconomics?: string[];
  climateAndGeography?: string[];
  foodAndDailyFlavor?: string[];
}

export interface PlannedCastEntry {
  name: string;
  role: string;
  plannedWindow: string;
  traits: string;
}

export interface FamilyAndLineageInfo {
  protagonistRoots: string;
  partnerFamily: string;
  marriageAndSuccession: string;
}

export interface PowerCeilingLockInfo {
  ceilingSummary: string;
  hardLimits: string[];
  agingAndMortality: string;
}

export interface InformationAccessRulesInfo {
  corePrinciple: string;
  clearanceTiers: string[];
  prohibitedLeaks: string[];
}

export interface ReaderAlmanacSection {
  title: string;
  items: string[];
}

export interface ReaderAlmanacInfo {
  kicker: string;
  title: string;
  intro: string;
  sections: ReaderAlmanacSection[];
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
  plannedLength?: PlannedLengthInfo;
  readerAlmanac?: ReaderAlmanacInfo;
  worldState?: Record<string, string>;
  storyMilestones?: PublicStoryMilestonesInfo;
  powerCeilingLock?: PowerCeilingLockInfo;
  informationAccessRules?: InformationAccessRulesInfo;
  familyAndLineage?: FamilyAndLineageInfo;
  worldDetails?: WorldDetailsInfo;
  plannedCastPool?: PlannedCastEntry[];
  voiceGuide?: VoiceGuideInfo;
  foreshadowingLedger?: PublicForeshadowingClue[];
  worldBuilding?: string;
  factionStrategy?: FactionStrategyInfo;
  recruitmentStrategy?: RecruitmentStrategyInfo;
  historicalReference?: HistoricalReferenceInfo;
  writingStyle?: WritingStyleInfo;
  characters?: CharacterInfo[];
  activePlotThreads?: string[];
  upcomingOutline?: string[];
}

export interface ChapterItem {
  bookId: string;
  bookTitle: string;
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
  content?: string;
  isToday: boolean;
}

export interface ScheduledChapter {
  bookId: string;
  bookTitle: string;
  chapter: number;
  publishDate: string;
  mood: string;
  status: 'scheduled';
}

export interface SiteScheduleInfo {
  hour: number;
  minute: number;
  timezone: string;
  label: string;
}

export interface BookScheduleInfo extends SiteScheduleInfo {
  enabled: boolean;
  daysOfWeek: number[];
}

export interface ReaderCharacter {
  name: string;
  chapter: number;
  identity?: string;
  updates: { chapter: number; text: string }[];
}

export interface BookDataset {
  id: string;
  order: number;
  coverTheme: CoverTheme;
  editionLabel: string;
  sealText: string;
  rssFile: string;
  schedule: BookScheduleInfo;
  novel: NovelInfo;
  readerCharacters?: ReaderCharacter[];
  stats: {
    publishedCount: number;
    scheduledCount: number;
    totalWords: number;
    latestPublishDate: string;
  };
  hasTodayChapter: boolean;
  todayChapterNumber: number | null;
  chapters: ChapterItem[];
  scheduled: ScheduledChapter[];
}

export interface TodayDispatch {
  bookId: string;
  bookTitle: string;
  bookSubtitle: string;
  coverTheme: CoverTheme;
  editionLabel: string;
  sealText: string;
  chapter: ChapterItem;
}

export interface AnnualPlanSlot {
  slot: string;
  bookId: string | null;
  title: string;
  period: string;
  plannedChapters: number;
  status: string;
}

export interface AnnualPlanInfo {
  title: string;
  description: string;
  slots: AnnualPlanSlot[];
}

export interface EditorialGuardrailsInfo {
  version: string;
  proseAndPacingPrinciples: string[];
  tensionScale: Record<string, string>;
  operationalSafeguards: string[];
}

export interface LibraryDataset {
  builtAt: string;
  todayDate: string;
  timezone: string;
  siteName: string;
  siteTagline: string;
  siteDescription: string;
  schedule: SiteScheduleInfo;
  annualPlan?: AnnualPlanInfo | null;
  editorialGuardrails?: EditorialGuardrailsInfo | null;
  stats: {
    bookCount: number;
    totalPublishedChapters: number;
    totalScheduledChapters: number;
    totalWords: number;
    todayPushCount: number;
  };
  todayDispatches: TodayDispatch[];
  books: BookDataset[];
}

export type ThemeMode = 'paper' | 'sepia' | 'night';
export type ReaderFontFamily = 'serif' | 'sans';

export interface ReaderPreferences {
  theme: ThemeMode;
  fontSize: number;
  lineHeight: number;
  fontFamily: ReaderFontFamily;
  firstLineIndent: boolean;
  continuous: boolean;
  layout: 'scroll' | 'pages';
  turn: 'scroll' | 'right' | 'left';
  column: number;
  margin: number;
  paragraphGap: number;
  tracking: number;
  weight: number;
  nightTone: 'warm' | 'black' | 'gray';
  texture: boolean;
  keepAwake: boolean;
  vertical: boolean;
  inlineNotes: boolean;
}

export interface ReadingPosition {
  paragraph: number;
  fraction: number;
  percent: number;
}

export interface ReadingMark {
  kind: 'quote' | 'paragraph';
  chapter: number;
  block: number;
  anchor: string;
  text: string;
}

export interface BookReadingProgress {
  lastChapter: number | null;
  readChapters: number[];
  bookmarks: number[];
  scrollProgress: Record<number, number>;
  positions?: Record<number, ReadingPosition>;
  marks?: ReadingMark[];
}

export interface LibraryReadingState {
  lastBookId: string | null;
  byBook: Record<string, BookReadingProgress>;
}
