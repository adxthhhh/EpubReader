import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Loader2,
  Moon,
  Plus,
  Search,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { useLibraryStore } from '../store/useLibraryStore';
import { useSettingsStore } from '../store/useSettingsStore';
import type { BookRecord, LibrarySortOption } from '../types';
import { BookCard } from './BookCard';
import { ConfirmDialog } from './ConfirmDialog';

interface LibraryProps {
  onOpenBook: (bookId: string) => void;
}

export function Library({ onOpenBook }: LibraryProps) {
  const {
    books,
    progressMap,
    coverUrls,
    loading,
    importingCount,
    searchQuery,
    sortBy,
    notices,
    loadLibrary,
    importFiles,
    removeBook,
    setSearchQuery,
    setSortBy,
    dismissNotice,
    getFilteredBooks,
  } = useLibraryStore();

  const resolvedTheme = useSettingsStore((s) => s.getResolvedTheme());
  const updateSetting = useSettingsStore((s) => s.updateSetting);

  const [isDragging, setIsDragging] = useState(false);
  const [bookToDelete, setBookToDelete] = useState<BookRecord | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  // Auto-dismiss success notices after 5 seconds
  useEffect(() => {
    const successes = notices.filter((n) => n.kind === 'success');
    if (successes.length === 0) return;
    const timers = successes.map((n) => setTimeout(() => dismissNotice(n.id), 5000));
    return () => timers.forEach(clearTimeout);
  }, [notices, dismissNotice]);

  const handleDragEnter = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  }, []);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      dragDepthRef.current = 0;
      setIsDragging(false);
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        void importFiles(e.dataTransfer.files);
      }
    },
    [importFiles]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void importFiles(e.target.files);
      e.target.value = '';
    }
  };

  const toggleThemeQuick = () => {
    const next = resolvedTheme === 'dark' || resolvedTheme === 'oled' ? 'light' : 'dark';
    void updateSetting('theme', next, 'global');
  };

  const filteredBooks = getFilteredBooks();

  return (
    <div
      className="relative min-h-full bg-surface text-fg"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag overlay */}
      {isDragging && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-surface/90 p-6 backdrop-blur-sm"
          aria-live="polite"
        >
          <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-accent bg-elevated px-12 py-10 text-center shadow-lg">
            <Upload className="h-10 w-10 text-accent" aria-hidden="true" />
            <p className="mt-3 text-lg font-semibold">Drop EPUB files to import</p>
            <p className="mt-1 text-sm text-muted">
              Supports multiple .epub files at once — stored privately on your device
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-white shadow-sm">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-none tracking-tight">Folio</h1>
              <p className="mt-0.5 text-xs text-muted">
                {books.length} {books.length === 1 ? 'book' : 'books'} · Offline ready
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleThemeQuick}
              aria-label={`Switch to ${
                resolvedTheme === 'dark' || resolvedTheme === 'oled' ? 'light' : 'dark'
              } theme`}
              className="rounded-lg border border-border bg-elevated p-2 text-muted transition hover:bg-subtle hover:text-fg"
            >
              {resolvedTheme === 'dark' || resolvedTheme === 'oled' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".epub,application/epub+zip"
              multiple
              onChange={handleFileChange}
              className="hidden"
              aria-label="Import EPUB files"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={importingCount > 0}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-accent-hover disabled:opacity-60"
            >
              {importingCount > 0 ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{importingCount > 0 ? `Importing (${importingCount})…` : 'Import EPUB'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {/* Notices / Toasts */}
        {notices.length > 0 && (
          <div className="mb-5 space-y-2" aria-live="polite">
            {notices.map((n) => (
              <div
                key={n.id}
                role={n.kind === 'error' ? 'alert' : 'status'}
                className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-sm ${
                  n.kind === 'error'
                    ? 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
                    : n.kind === 'warning'
                    ? 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  {n.kind === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{n.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => dismissNotice(n.id)}
                  aria-label="Dismiss notification"
                  className="rounded p-1 hover:bg-black/10"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Search & Sort Toolbar */}
        {books.length > 0 && (
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title or author…"
                aria-label="Search library"
                className="w-full rounded-lg border border-border bg-elevated py-2 pl-9 pr-3 text-sm text-fg placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="library-sort" className="text-xs font-medium text-muted">
                Sort by
              </label>
              <select
                id="library-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as LibrarySortOption)}
                className="rounded-lg border border-border bg-elevated px-3 py-2 text-sm text-fg focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              >
                <option value="recent">Recently read</option>
                <option value="title">Title (A–Z)</option>
                <option value="author">Author (A–Z)</option>
                <option value="dateAdded">Date added</option>
              </select>
            </div>
          </div>
        )}

        {/* Loading skeletons */}
        {loading ? (
          <div
            className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
            aria-label="Loading library"
          >
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-border bg-elevated"
              >
                <div className="aspect-[2/3] animate-pulse bg-subtle" />
                <div className="space-y-2 p-3">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-subtle" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-subtle" />
                  <div className="h-1.5 w-full animate-pulse rounded bg-subtle pt-2" />
                </div>
              </div>
            ))}
          </div>
        ) : books.length === 0 ? (
          /* Empty state */
          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-elevated/60 px-6 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-accent">
              <Upload className="h-7 w-7" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-semibold">Your library is empty</h2>
            <p className="mt-1.5 max-w-md text-sm text-muted">
              Import DRM-free <code className="rounded bg-subtle px-1 py-0.5">.epub</code> files
              by clicking the button below or dragging and dropping them anywhere on this page.
              Everything stays privately on your device.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Import your first book
            </button>
          </div>
        ) : filteredBooks.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-muted">
              No books match “<span className="font-medium text-fg">{searchQuery}</span>”.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-3 text-sm font-medium text-accent hover:underline"
            >
              Clear search
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filteredBooks.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                coverUrl={coverUrls[book.id]}
                progress={progressMap[book.id]}
                onOpen={onOpenBook}
                onRequestDelete={setBookToDelete}
              />
            ))}
          </div>
        )}
      </main>

      <ConfirmDialog
        open={bookToDelete !== null}
        title="Delete book?"
        description={
          bookToDelete
            ? `Remove "${bookToDelete.title}" along with its reading progress, bookmarks, and highlights from this device? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete book"
        destructive
        onCancel={() => setBookToDelete(null)}
        onConfirm={() => {
          if (bookToDelete) {
            void removeBook(bookToDelete.id);
          }
          setBookToDelete(null);
        }}
      />
    </div>
  );
}

