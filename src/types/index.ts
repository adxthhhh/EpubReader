export type ThemeMode = 'light' | 'sepia' | 'dark' | 'oled' | 'system';
export type ResolvedTheme = 'light' | 'sepia' | 'dark' | 'oled';
export type FontFamilyOption = 'serif' | 'sans' | 'dyslexic' | 'mono';
export type TextAlignOption = 'left' | 'justify';
export type FlowMode = 'paginated' | 'scroll';
export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink';
export type LibrarySortOption = 'recent' | 'title' | 'author' | 'dateAdded';

export interface BookRecord {
  id: string;
  hash: string;
  title: string;
  author: string;
  language: string;
  description: string;
  identifier: string;
  fileSize: number;
  dateAdded: number;
  lastOpened: number | null;
  hasCover: boolean;
  coverMimeType: string | null;
  totalLocations: number;
  tags?: string[];
}

export interface BookBlobRecord {
  id: string;
  blob: Blob;
}

export interface CoverBlobRecord {
  id: string;
  blob: Blob;
  mimeType: string;
}

export interface ReadingProgress {
  bookId: string;
  cfi: string;
  percentage: number; // 0..100
  chapterHref: string;
  chapterTitle: string;
  updatedAt: number;
  locationsJson?: string;
}

export interface Bookmark {
  id: string;
  bookId: string;
  cfi: string;
  chapterHref: string;
  chapterTitle: string;
  snippet: string;
  createdAt: number;
}

export interface Annotation {
  id: string;
  bookId: string;
  cfiRange: string;
  text: string;
  note: string;
  color: HighlightColor;
  chapterHref: string;
  chapterTitle: string;
  createdAt: number;
  updatedAt: number;
}

export interface AppearanceSettings {
  theme: ThemeMode;
  fontFamily: FontFamilyOption;
  fontSize: number; // px, 12..32
  lineHeight: number; // 1.2..2.2
  margin: number; // px horizontal padding / margin, 12..80
  textAlign: TextAlignOption;
  flowMode: FlowMode;
  brightness: number; // 0.5..1.0
}

export interface BookSettingsOverride {
  bookId: string;
  settings: Partial<AppearanceSettings>;
}

export interface TocItem {
  id: string;
  href: string;
  label: string;
  subitems: TocItem[];
}

export interface SearchResult {
  cfi: string;
  excerpt: string;
  chapterTitle: string;
  chapterHref: string;
}

export type ParseErrorCode =
  | 'INVALID_FILE'
  | 'DRM_PROTECTED'
  | 'CORRUPT_EPUB'
  | 'DUPLICATE_BOOK'
  | 'UNKNOWN';

export interface ParseErrorInfo {
  code: ParseErrorCode;
  message: string;
  existingTitle?: string;
}

export interface ParsedBookMetadata {
  hash: string;
  title: string;
  author: string;
  language: string;
  description: string;
  identifier: string;
  coverBytes: ArrayBuffer | null;
  coverMimeType: string | null;
}

export type WorkerParseRequest = {
  id: string;
  buffer: ArrayBuffer;
  fileName: string;
};

export type WorkerParseResponse =
  | { id: string; ok: true; data: ParsedBookMetadata }
  | { id: string; ok: false; error: ParseErrorInfo };

export const HIGHLIGHT_COLORS: Record<
  HighlightColor,
  { label: string; fill: string; bgClass: string; borderClass: string }
> = {
  yellow: {
    label: 'Yellow',
    fill: '#facc15',
    bgClass: 'bg-yellow-200/80 dark:bg-yellow-500/30',
    borderClass: 'border-yellow-500',
  },
  green: {
    label: 'Green',
    fill: '#4ade80',
    bgClass: 'bg-green-200/80 dark:bg-green-500/30',
    borderClass: 'border-green-500',
  },
  blue: {
    label: 'Blue',
    fill: '#60a5fa',
    bgClass: 'bg-blue-200/80 dark:bg-blue-500/30',
    borderClass: 'border-blue-500',
  },
  pink: {
    label: 'Pink',
    fill: '#f472b6',
    bgClass: 'bg-pink-200/80 dark:bg-pink-500/30',
    borderClass: 'border-pink-500',
  },
};

export const DEFAULT_SETTINGS: AppearanceSettings = {
  theme: 'light',
  fontFamily: 'serif',
  fontSize: 18,
  lineHeight: 1.65,
  margin: 32,
  textAlign: 'left',
  flowMode: 'paginated',
  brightness: 1,
};

