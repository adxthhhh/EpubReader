import { create } from 'zustand';
import {
  deleteBookCascade,
  getAllBooks,
  getAllProgress,
  getBookByHash,
  getCoverBlob,
  saveBookBundle,
  updateBookRecord,
} from '../lib/db';
import { parseEpubFile } from '../lib/epub';
import type {
  BookRecord,
  LibrarySortOption,
  ParseErrorInfo,
  ReadingProgress,
} from '../types';

export interface ImportNotice {
  id: string;
  kind: 'success' | 'warning' | 'error';
  message: string;
}

interface LibraryState {
  books: BookRecord[];
  progressMap: Record<string, ReadingProgress>;
  coverUrls: Record<string, string>;
  loading: boolean;
  importingCount: number;
  searchQuery: string;
  sortBy: LibrarySortOption;
  notices: ImportNotice[];
  loadLibrary: () => Promise<void>;
  importFiles: (files: FileList | File[]) => Promise<void>;
  removeBook: (id: string) => Promise<void>;
  markBookOpened: (id: string) => Promise<void>;
  updateProgressLocal: (progress: ReadingProgress) => void;
  updateBookLocationsCount: (id: string, totalLocations: number) => Promise<void>;
  setSearchQuery: (q: string) => void;
  setSortBy: (sort: LibrarySortOption) => void;
  dismissNotice: (id: string) => void;
  clearNotices: () => void;
  getFilteredBooks: () => BookRecord[];
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const useLibraryStore = create<LibraryState>((set, get) => ({
  books: [],
  progressMap: {},
  coverUrls: {},
  loading: true,
  importingCount: 0,
  searchQuery: '',
  sortBy: 'recent',
  notices: [],

  loadLibrary: async () => {
    set({ loading: true });
    try {
      const [books, progressList] = await Promise.all([getAllBooks(), getAllProgress()]);
      const progressMap: Record<string, ReadingProgress> = {};
      for (const p of progressList) {
        progressMap[p.bookId] = p;
      }

      // Revoke any old object URLs before rebuilding
      const prevUrls = get().coverUrls;
      for (const url of Object.values(prevUrls)) {
        URL.revokeObjectURL(url);
      }

      const coverUrls: Record<string, string> = {};
      await Promise.all(
        books.map(async (b) => {
          if (!b.hasCover) return;
          const blob = await getCoverBlob(b.id);
          if (blob) {
            coverUrls[b.id] = URL.createObjectURL(blob);
          }
        })
      );

      set({ books, progressMap, coverUrls, loading: false });
    } catch {
      set({
        loading: false,
        notices: [
          ...get().notices,
          {
            id: makeId(),
            kind: 'error',
            message: 'Could not load your library from IndexedDB.',
          },
        ],
      });
    }
  },

  importFiles: async (fileList) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    set((s) => ({ importingCount: s.importingCount + files.length }));

    for (const file of files) {
      try {
        const parsed = await parseEpubFile(file);

        // Duplicate detection by SHA-256 hash
        const existing = await getBookByHash(parsed.hash);
        if (existing) {
          set((s) => ({
            notices: [
              ...s.notices,
              {
                id: makeId(),
                kind: 'warning',
                message: `"${existing.title}" is already in your library (duplicate skipped).`,
              },
            ],
          }));
          continue;
        }

        const id = makeId();
        const book: BookRecord = {
          id,
          hash: parsed.hash,
          title: parsed.title,
          author: parsed.author,
          language: parsed.language,
          description: parsed.description,
          identifier: parsed.identifier,
          fileSize: file.size,
          dateAdded: Date.now(),
          lastOpened: null,
          hasCover: Boolean(parsed.coverBytes),
          coverMimeType: parsed.coverMimeType,
          totalLocations: 0,
        };

        const coverBlobObj =
          parsed.coverBytes && parsed.coverMimeType
            ? {
                blob: new Blob([parsed.coverBytes], { type: parsed.coverMimeType }),
                mimeType: parsed.coverMimeType,
              }
            : null;

        await saveBookBundle(book, file, coverBlobObj);

        const nextCoverUrls = { ...get().coverUrls };
        if (coverBlobObj) {
          nextCoverUrls[id] = URL.createObjectURL(coverBlobObj.blob);
        }

        set((s) => ({
          books: [book, ...s.books],
          coverUrls: nextCoverUrls,
          notices: [
            ...s.notices,
            {
              id: makeId(),
              kind: 'success',
              message: `Added "${book.title}" to your library.`,
            },
          ],
        }));
      } catch (err) {
        const info = err as Partial<ParseErrorInfo>;
        set((s) => ({
          notices: [
            ...s.notices,
            {
              id: makeId(),
              kind: 'error',
              message: info.message || `Failed to import "${file.name}".`,
            },
          ],
        }));
      } finally {
        set((s) => ({ importingCount: Math.max(0, s.importingCount - 1) }));
      }
    }
  },

  removeBook: async (id) => {
    await deleteBookCascade(id);
    set((s) => {
      const nextCoverUrls = { ...s.coverUrls };
      if (nextCoverUrls[id]) {
        URL.revokeObjectURL(nextCoverUrls[id]);
        delete nextCoverUrls[id];
      }
      const nextProgress = { ...s.progressMap };
      delete nextProgress[id];
      return {
        books: s.books.filter((b) => b.id !== id),
        coverUrls: nextCoverUrls,
        progressMap: nextProgress,
      };
    });
  },

  markBookOpened: async (id) => {
    const book = get().books.find((b) => b.id === id);
    if (!book) return;
    const updated: BookRecord = { ...book, lastOpened: Date.now() };
    await updateBookRecord(updated);
    set((s) => ({
      books: s.books.map((b) => (b.id === id ? updated : b)),
    }));
  },

  updateProgressLocal: (progress) => {
    set((s) => ({
      progressMap: { ...s.progressMap, [progress.bookId]: progress },
    }));
  },

  updateBookLocationsCount: async (id, totalLocations) => {
    const book = get().books.find((b) => b.id === id);
    if (!book || book.totalLocations === totalLocations) return;
    const updated: BookRecord = { ...book, totalLocations };
    await updateBookRecord(updated);
    set((s) => ({
      books: s.books.map((b) => (b.id === id ? updated : b)),
    }));
  },

  setSearchQuery: (q) => set({ searchQuery: q }),
  setSortBy: (sort) => set({ sortBy: sort }),
  dismissNotice: (id) =>
    set((s) => ({ notices: s.notices.filter((n) => n.id !== id) })),
  clearNotices: () => set({ notices: [] }),

  getFilteredBooks: () => {
    const { books, searchQuery, sortBy } = get();
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? books.filter(
          (b) =>
            b.title.toLowerCase().includes(q) ||
            b.author.toLowerCase().includes(q) ||
            b.language.toLowerCase().includes(q)
        )
      : [...books];

    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'title':
          return a.title.localeCompare(b.title);
        case 'author':
          return a.author.localeCompare(b.author);
        case 'dateAdded':
          return b.dateAdded - a.dateAdded;
        case 'recent':
        default: {
          const aTime = a.lastOpened ?? a.dateAdded;
          const bTime = b.lastOpened ?? b.dateAdded;
          return bTime - aTime;
        }
      }
    });

    return filtered;
  },
}));

