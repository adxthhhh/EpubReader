import { create } from 'zustand';
import {
  deleteAnnotation,
  deleteBookmark,
  getAnnotationsForBook,
  getBookmarksForBook,
  saveAnnotation,
  saveBookmark,
} from '../lib/db';
import type { Annotation, Bookmark, HighlightColor, TocItem } from '../types';

export type ActivePanel = 'toc' | 'settings' | 'annotations' | 'search' | null;

interface ReaderState {
  activeBookId: string | null;
  toc: TocItem[];
  currentCfi: string;
  currentHref: string;
  currentChapterTitle: string;
  percentage: number;
  bookmarks: Bookmark[];
  annotations: Annotation[];
  chromeVisible: boolean;
  activePanel: ActivePanel;
  openBook: (bookId: string) => Promise<void>;
  closeBook: () => void;
  setToc: (toc: TocItem[]) => void;
  setLocation: (payload: {
    cfi: string;
    href: string;
    chapterTitle: string;
    percentage: number;
  }) => void;
  toggleChrome: () => void;
  setChromeVisible: (visible: boolean) => void;
  setActivePanel: (panel: ActivePanel) => void;
  addBookmark: (snippet: string) => Promise<Bookmark | null>;
  removeBookmark: (id: string) => Promise<void>;
  addAnnotation: (payload: {
    cfiRange: string;
    text: string;
    note?: string;
    color: HighlightColor;
  }) => Promise<Annotation | null>;
  updateAnnotation: (id: string, patch: { note?: string; color?: HighlightColor }) => Promise<void>;
  removeAnnotation: (id: string) => Promise<void>;
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const useReaderStore = create<ReaderState>((set, get) => ({
  activeBookId: null,
  toc: [],
  currentCfi: '',
  currentHref: '',
  currentChapterTitle: '',
  percentage: 0,
  bookmarks: [],
  annotations: [],
  chromeVisible: true,
  activePanel: null,

  openBook: async (bookId) => {
    const [bookmarks, annotations] = await Promise.all([
      getBookmarksForBook(bookId),
      getAnnotationsForBook(bookId),
    ]);
    set({
      activeBookId: bookId,
      toc: [],
      currentCfi: '',
      currentHref: '',
      currentChapterTitle: '',
      percentage: 0,
      bookmarks,
      annotations,
      chromeVisible: true,
      activePanel: null,
    });
  },

  closeBook: () => {
    set({
      activeBookId: null,
      toc: [],
      currentCfi: '',
      currentHref: '',
      currentChapterTitle: '',
      percentage: 0,
      bookmarks: [],
      annotations: [],
      activePanel: null,
    });
  },

  setToc: (toc) => set({ toc }),

  setLocation: ({ cfi, href, chapterTitle, percentage }) =>
    set({
      currentCfi: cfi,
      currentHref: href,
      currentChapterTitle: chapterTitle,
      percentage: Math.max(0, Math.min(100, percentage)),
    }),

  toggleChrome: () => set((s) => ({ chromeVisible: !s.chromeVisible })),
  setChromeVisible: (visible) => set({ chromeVisible: visible }),
  setActivePanel: (panel) =>
    set((s) => ({ activePanel: s.activePanel === panel ? null : panel })),

  addBookmark: async (snippet) => {
    const { activeBookId, currentCfi, currentHref, currentChapterTitle } = get();
    if (!activeBookId || !currentCfi) return null;
    const bookmark: Bookmark = {
      id: makeId(),
      bookId: activeBookId,
      cfi: currentCfi,
      chapterHref: currentHref,
      chapterTitle: currentChapterTitle || 'Bookmark',
      snippet: snippet.trim().slice(0, 140),
      createdAt: Date.now(),
    };
    await saveBookmark(bookmark);
    set((s) => ({ bookmarks: [bookmark, ...s.bookmarks] }));
    return bookmark;
  },

  removeBookmark: async (id) => {
    await deleteBookmark(id);
    set((s) => ({ bookmarks: s.bookmarks.filter((b) => b.id !== id) }));
  },

  addAnnotation: async ({ cfiRange, text, note = '', color }) => {
    const { activeBookId, currentHref, currentChapterTitle } = get();
    if (!activeBookId || !cfiRange || !text.trim()) return null;
    const now = Date.now();
    const annotation: Annotation = {
      id: makeId(),
      bookId: activeBookId,
      cfiRange,
      text: text.trim(),
      note: note.trim(),
      color,
      chapterHref: currentHref,
      chapterTitle: currentChapterTitle || 'Untitled Section',
      createdAt: now,
      updatedAt: now,
    };
    await saveAnnotation(annotation);
    set((s) => ({ annotations: [...s.annotations, annotation] }));
    return annotation;
  },

  updateAnnotation: async (id, patch) => {
    const existing = get().annotations.find((a) => a.id === id);
    if (!existing) return;
    const updated: Annotation = {
      ...existing,
      ...patch,
      updatedAt: Date.now(),
    };
    await saveAnnotation(updated);
    set((s) => ({
      annotations: s.annotations.map((a) => (a.id === id ? updated : a)),
    }));
  },

  removeAnnotation: async (id) => {
    await deleteAnnotation(id);
    set((s) => ({
      annotations: s.annotations.filter((a) => a.id !== id),
    }));
  },
}));

