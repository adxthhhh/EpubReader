import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ePub, { type Book, type Contents, type NavItem, type Rendition } from 'epubjs';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Highlighter,
  List,
  Loader2,
  Search,
  Settings,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getBookBlob, getProgress, saveProgress } from '../lib/db';
import { estimateReadingMinutes, formatMinutes } from '../lib/epub';
import { buildEpubThemeRules } from '../lib/readerTheme';
import { sanitizeHtml } from '../lib/sanitize';
import { isTtsSupported, speakText, stopSpeech } from '../lib/tts';
import { useLibraryStore } from '../store/useLibraryStore';
import { useReaderStore } from '../store/useReaderStore';
import { useSettingsStore } from '../store/useSettingsStore';
import {
  HIGHLIGHT_COLORS,
  type BookRecord,
  type HighlightColor,
  type SearchResult,
  type TocItem,
} from '../types';
import { AnnotationPanel } from './AnnotationPanel';
import { SearchPanel } from './SearchPanel';
import { SettingsPanel } from './SettingsPanel';
import { TocDrawer } from './TocDrawer';

interface ReaderProps {
  book: BookRecord;
  onBack: () => void;
}

interface SelectionPopoverState {
  cfiRange: string;
  text: string;
  x: number;
  y: number;
  showNoteInput: boolean;
  noteDraft: string;
  selectedColor: HighlightColor;
}

interface FootnotePopupState {
  title: string;
  html: string;
}

interface SpineSectionLike {
  href: string;
  load: (loader: unknown) => Promise<Document>;
  find: (query: string) => Array<{ cfi: string; excerpt: string }>;
  unload: () => void;
}

function mapNavItems(items: NavItem[]): TocItem[] {
  return items.map((item) => ({
    id: item.id,
    href: item.href,
    label: item.label.trim(),
    subitems: item.subitems ? mapNavItems(item.subitems) : [],
  }));
}

function findChapterTitle(toc: TocItem[], href: string): string {
  const cleanHref = href.split('#')[0].replace(/^\.\//, '');
  let best = '';
  const walk = (items: TocItem[]) => {
    for (const item of items) {
      const itemClean = item.href.split('#')[0].replace(/^\.\//, '');
      if (
        cleanHref &&
        (itemClean === cleanHref ||
          cleanHref.endsWith(itemClean) ||
          itemClean.endsWith(cleanHref))
      ) {
        best = item.label;
        return;
      }
      if (item.subitems.length > 0) walk(item.subitems);
      if (best) return;
    }
  };
  walk(toc);
  return best;
}

export function Reader({ book, onBack }: ReaderProps) {
  const viewerRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<Book | null>(null);
  const renditionRef = useRef<Rendition | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingProgressRef = useRef<{
    cfi: string;
    percentage: number;
    chapterHref: string;
    chapterTitle: string;
    locationsJson?: string;
  } | null>(null);
  const locationsJsonRef = useRef<string | undefined>(undefined);
  const tocRef = useRef<TocItem[]>([]);
  const touchStartXRef = useRef<number | null>(null);

  const [loadingBook, setLoadingBook] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sliderValue, setSliderValue] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [selection, setSelection] = useState<SelectionPopoverState | null>(null);
  const [footnote, setFootnote] = useState<FootnotePopupState | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const {
    toc,
    currentCfi,
    currentHref,
    currentChapterTitle,
    percentage,
    bookmarks,
    annotations,
    chromeVisible,
    activePanel,
    openBook,
    closeBook,
    setToc,
    setLocation,
    toggleChrome,
    setActivePanel,
    addBookmark,
    removeBookmark,
    addAnnotation,
    updateAnnotation,
    removeAnnotation,
  } = useReaderStore();

  const updateProgressLocal = useLibraryStore((s) => s.updateProgressLocal);
  const markBookOpened = useLibraryStore((s) => s.markBookOpened);
  const updateBookLocationsCount = useLibraryStore((s) => s.updateBookLocationsCount);

  const globalSettings = useSettingsStore((s) => s.global);
  const bookOverride = useSettingsStore((s) => s.bookOverride);
  const loadBookOverride = useSettingsStore((s) => s.loadBookOverride);

  const settings = useMemo(
    () => (bookOverride ? { ...globalSettings, ...bookOverride } : globalSettings),
    [globalSettings, bookOverride]
  );

  // Sync tocRef for epub.js callbacks
  useEffect(() => {
    tocRef.current = toc;
  }, [toc]);

  // Flush pending debounced progress save to IndexedDB
  const flushProgressSave = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingProgressRef.current;
    if (!pending) return;
    pendingProgressRef.current = null;
    const record = {
      bookId: book.id,
      cfi: pending.cfi,
      percentage: pending.percentage,
      chapterHref: pending.chapterHref,
      chapterTitle: pending.chapterTitle,
      updatedAt: Date.now(),
      locationsJson: pending.locationsJson ?? locationsJsonRef.current,
    };
    updateProgressLocal(record);
    void saveProgress(record);
  }, [book.id, updateProgressLocal]);

  const scheduleProgressSave = useCallback(
    (payload: {
      cfi: string;
      percentage: number;
      chapterHref: string;
      chapterTitle: string;
    }) => {
      pendingProgressRef.current = {
        ...payload,
        locationsJson: locationsJsonRef.current,
      };
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        flushProgressSave();
      }, 400);
    },
    [flushProgressSave]
  );

  // Flush on tab hide / unload
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushProgressSave();
    };
    window.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', flushProgressSave);
    return () => {
      window.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', flushProgressSave);
      flushProgressSave();
      stopSpeech();
    };
  }, [flushProgressSave]);

  // Apply theme & typography rules whenever settings change
  const applySettingsToRendition = useCallback(
    (rendition: Rendition) => {
      const rules = buildEpubThemeRules(settings);
      rendition.themes.register('folio-active', rules);
      rendition.themes.select('folio-active');
      rendition.themes.fontSize(`${settings.fontSize}px`);
    },
    [settings]
  );

  useEffect(() => {
    if (renditionRef.current) {
      applySettingsToRendition(renditionRef.current);
    }
  }, [applySettingsToRendition]);

  // Re-apply all saved highlights whenever annotations change
  const applyAllHighlights = useCallback(
    (rendition: Rendition) => {
      const list = useReaderStore.getState().annotations;
      for (const ann of list) {
        const fill = HIGHLIGHT_COLORS[ann.color].fill;
        try {
          rendition.annotations.remove(ann.cfiRange, 'highlight');
        } catch {
          // ignore if not mounted yet
        }
        try {
          rendition.annotations.highlight(
            ann.cfiRange,
            { id: ann.id },
            () => {
              setActivePanel('annotations');
            },
            'folio-hl',
            {
              fill,
              'fill-opacity': '0.35',
              'mix-blend-mode': 'multiply',
            }
          );
        } catch {
          // ignore invalid range for unloaded section
        }
      }
    },
    [setActivePanel]
  );

  // Main book initialization effect (re-runs when book or flowMode changes)
  useEffect(() => {
    let cancelled = false;
    const container = viewerRef.current;
    if (!container) return;

    const init = async () => {
      setLoadingBook(true);
      setErrorMsg(null);
      setSelection(null);
      setFootnote(null);

      await loadBookOverride(book.id);
      await openBook(book.id);
      await markBookOpened(book.id);

      const blob = await getBookBlob(book.id);
      if (cancelled) return;
      if (!blob) {
        setErrorMsg('The EPUB file for this book could not be found in local storage.');
        setLoadingBook(false);
        return;
      }

      const savedProgress = await getProgress(book.id);
      if (cancelled) return;
      locationsJsonRef.current = savedProgress?.locationsJson;

      const buffer = await blob.arrayBuffer();
      if (cancelled) return;

      const epubBook = ePub(buffer);
      bookRef.current = epubBook;

      container.innerHTML = '';
      const rendition = epubBook.renderTo(container, {
        width: '100%',
        height: '100%',
        flow: settings.flowMode === 'scroll' ? 'scrolled-doc' : 'paginated',
        manager: settings.flowMode === 'scroll' ? 'continuous' : 'default',
        spread: 'none',
        allowScriptedContent: false,
      });
      renditionRef.current = rendition;

      applySettingsToRendition(rendition);

      // Register click/link hooks inside the sandboxed iframe
      rendition.hooks.content.register((contents: Contents) => {
        const doc = contents.document;

        // Safe link & footnote handling
        doc.addEventListener('click', (e: MouseEvent) => {
          const target = (e.target as HTMLElement | null)?.closest('a');
          if (!target) return;
          const href = target.getAttribute('href');
          if (!href) return;

          // External link -> open safely in new tab
          if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href)) {
            e.preventDefault();
            window.open(href, '_blank', 'noopener,noreferrer');
            return;
          }

          // Footnote heuristic: epub:type="noteref" or anchor target with aside/note
          const epubType = target.getAttribute('epub:type') ?? target.getAttribute('role') ?? '';
          if (href.includes('#') && /noteref|doc-noteref/i.test(epubType)) {
            const hashId = href.split('#')[1];
            const noteEl = hashId ? doc.getElementById(hashId) : null;
            if (noteEl) {
              e.preventDefault();
              setFootnote({
                title: target.textContent?.trim() ? `Note ${target.textContent.trim()}` : 'Footnote',
                html: sanitizeHtml(noteEl.innerHTML),
              });
              return;
            }
          }
        });

        // Touch swipe inside iframe for paginated mode
        doc.addEventListener(
          'touchstart',
          (e: TouchEvent) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          },
          { passive: true }
        );
        doc.addEventListener(
          'touchend',
          (e: TouchEvent) => {
            const startX = touchStartXRef.current;
            touchStartXRef.current = null;
            if (startX === null) return;
            const endX = e.changedTouches[0]?.clientX;
            if (endX === undefined) return;
            const delta = endX - startX;
            if (Math.abs(delta) > 55 && settings.flowMode === 'paginated') {
              if (delta < 0) void rendition.next();
              else void rendition.prev();
            }
          },
          { passive: true }
        );
      });

      // Selection popover for highlights/notes/copy/lookup
      rendition.on('selected', (cfiRange: string, contents: Contents) => {
        const win = contents.window;
        const sel = win.getSelection();
        const text = sel?.toString().trim() ?? '';
        if (!text || !sel || sel.rangeCount === 0) return;

        const rangeRect = sel.getRangeAt(0).getBoundingClientRect();
        const iframe = container.querySelector('iframe');
        const iframeRect = iframe?.getBoundingClientRect();
        const x = (iframeRect?.left ?? 0) + rangeRect.left + rangeRect.width / 2;
        const y = (iframeRect?.top ?? 0) + rangeRect.top;

        setSelection({
          cfiRange,
          text,
          x: Math.max(16, Math.min(window.innerWidth - 16, x)),
          y: Math.max(64, y - 12),
          showNoteInput: false,
          noteDraft: '',
          selectedColor: 'yellow',
        });
      });

      // Clear selection popover when clicking elsewhere in iframe
      rendition.on('click', () => {
        setSelection(null);
      });

      // Re-apply highlights when sections render
      rendition.on('rendered', () => {
        applyAllHighlights(rendition);
      });

      // Track position on every relocation
      rendition.on(
        'relocated',
        (location: { start: { cfi: string; href: string; percentage?: number } }) => {
          if (cancelled) return;
          const cfi = location.start.cfi;
          const href = location.start.href;
          let pct = (location.start.percentage ?? 0) * 100;
          try {
            if (epubBook.locations.length() > 0) {
              const computed = epubBook.locations.percentageFromCfi(cfi);
              if (Number.isFinite(computed)) pct = computed * 100;
            }
          } catch {
            // fallback to location.start.percentage
          }
          const chapterTitle = findChapterTitle(tocRef.current, href) || book.title;
          setLocation({ cfi, href, chapterTitle, percentage: pct });
          setSliderValue(pct);
          scheduleProgressSave({ cfi, percentage: pct, chapterHref: href, chapterTitle });
        }
      );

      // Display saved position (or start)
      await rendition.display(savedProgress?.cfi || undefined);
      if (cancelled) return;
      setLoadingBook(false);

      // Load TOC
      try {
        const nav = await epubBook.loaded.navigation;
        if (!cancelled) {
          const mapped = mapNavItems(nav.toc ?? []);
          setToc(mapped);
        }
      } catch {
        // book may lack navigation
      }

      // Generate or restore locations asynchronously for accurate % and slider scrubbing
      try {
        await epubBook.ready;
        if (cancelled) return;
        if (savedProgress?.locationsJson) {
          epubBook.locations.load(savedProgress.locationsJson);
        } else {
          await epubBook.locations.generate(1024);
          if (!cancelled) {
            locationsJsonRef.current = epubBook.locations.save();
            void updateBookLocationsCount(book.id, epubBook.locations.length());
          }
        }
      } catch {
        // locations generation is non-critical
      }
    };

    init().catch((err) => {
      console.warn('Reader failed to open book:', err);
      if (!cancelled) {
        setErrorMsg(
          'Could not render this EPUB file. It may be corrupted or use an unsupported structure.'
        );
        setLoadingBook(false);
      }
    });

    return () => {
      cancelled = true;
      flushProgressSave();
      stopSpeech();
      setIsSpeaking(false);
      try {
        renditionRef.current?.destroy();
      } catch {
        // ignore cleanup error
      }
      try {
        bookRef.current?.destroy();
      } catch {
        // ignore cleanup error
      }
      renditionRef.current = null;
      bookRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id, settings.flowMode]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'Escape') {
        if (selection) setSelection(null);
        else if (footnote) setFootnote(null);
        else if (activePanel) setActivePanel(null);
        return;
      }
      if (settings.flowMode === 'paginated') {
        if (e.key === 'ArrowRight' || e.key === 'PageDown') {
          e.preventDefault();
          void renditionRef.current?.next();
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          void renditionRef.current?.prev();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selection, footnote, activePanel, setActivePanel, settings.flowMode]);

  const handleClose = () => {
    flushProgressSave();
    stopSpeech();
    closeBook();
    void loadBookOverride(null);
    onBack();
  };

  const handleJumpToHref = (href: string) => {
    void renditionRef.current?.display(href);
  };

  const handleJumpToCfi = (cfi: string) => {
    void renditionRef.current?.display(cfi);
  };

  const handleSliderChange = (value: number) => {
    setSliderValue(value);
  };

  const handleSliderCommit = () => {
    setIsScrubbing(false);
    const epubBook = bookRef.current;
    if (!epubBook || epubBook.locations.length() === 0) return;
    const cfi = epubBook.locations.cfiFromPercentage(sliderValue / 100);
    if (cfi) {
      void renditionRef.current?.display(cfi);
    }
  };

  const isCurrentBookmarked = useMemo(
    () => bookmarks.some((b) => b.cfi === currentCfi),
    [bookmarks, currentCfi]
  );

  const handleToggleBookmark = async () => {
    if (!currentCfi) return;
    const existing = bookmarks.find((b) => b.cfi === currentCfi);
    if (existing) {
      await removeBookmark(existing.id);
    } else {
      await addBookmark(currentChapterTitle || `Page at ${Math.round(percentage)}%`);
    }
  };

  const handleSaveHighlight = async (color: HighlightColor, note = '') => {
    if (!selection) return;
    const created = await addAnnotation({
      cfiRange: selection.cfiRange,
      text: selection.text,
      note,
      color,
    });
    if (created && renditionRef.current) {
      applyAllHighlights(renditionRef.current);
    }
    setSelection(null);
  };

  const handleCopySelection = async () => {
    if (!selection) return;
    try {
      await navigator.clipboard.writeText(selection.text);
    } catch {
      // ignore clipboard errors
    }
    setSelection(null);
  };

  const handleLookupSelection = () => {
    if (!selection) return;
    const word = selection.text.split(/\s+/)[0];
    window.open(
      `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}`,
      '_blank',
      'noopener,noreferrer'
    );
    setSelection(null);
  };

  const handleSearchBook = useCallback(async (query: string): Promise<SearchResult[]> => {
    const epubBook = bookRef.current;
    if (!epubBook) return [];
    const results: SearchResult[] = [];
    const spine = epubBook.spine as unknown as { spineItems: SpineSectionLike[] };
    for (const item of spine.spineItems) {
      try {
        await item.load(epubBook.load.bind(epubBook));
        const hits = item.find(query);
        const chapterTitle = findChapterTitle(tocRef.current, item.href);
        for (const hit of hits) {
          results.push({
            cfi: hit.cfi,
            excerpt: hit.excerpt.trim(),
            chapterTitle,
            chapterHref: item.href,
          });
          if (results.length >= 80) break;
        }
      } catch {
        // skip unreadable spine item
      } finally {
        try {
          item.unload();
        } catch {
          // ignore
        }
      }
      if (results.length >= 80) break;
    }
    return results;
  }, []);

  const handleToggleTts = () => {
    if (!isTtsSupported()) return;
    if (isSpeaking) {
      stopSpeech();
      setIsSpeaking(false);
      return;
    }
    const iframe = viewerRef.current?.querySelector('iframe');
    const text = iframe?.contentDocument?.body?.innerText?.trim() ?? '';
    if (!text) return;
    setIsSpeaking(true);
    speakText(text.slice(0, 6000), 1, {
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const { bookMinutesLeft, chapterMinutesLeft } = estimateReadingMinutes(
    percentage,
    book.totalLocations
  );

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-surface text-fg select-none">
      {/* Top auto-hiding chrome */}
      <header
        className={`fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-elevated/95 px-3 py-2.5 backdrop-blur-md transition-transform duration-200 sm:px-4 ${
          chromeVisible ? 'translate-y-0' : '-translate-y-full'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleClose}
            aria-label="Back to library"
            className="rounded-lg p-2 text-muted transition hover:bg-subtle hover:text-fg"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setActivePanel('toc')}
            aria-label="Table of contents"
            className={`rounded-lg p-2 transition ${
              activePanel === 'toc'
                ? 'bg-accent/15 text-accent'
                : 'text-muted hover:bg-subtle hover:text-fg'
            }`}
          >
            <List className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="ml-1 min-w-0">
            <h1 className="truncate text-sm font-semibold leading-tight">{book.title}</h1>
            <p className="truncate text-[11px] text-muted">
              {currentChapterTitle || book.author}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {isTtsSupported() && (
            <button
              type="button"
              onClick={handleToggleTts}
              aria-label={isSpeaking ? 'Stop reading aloud' : 'Read aloud'}
              title={isSpeaking ? 'Stop reading aloud' : 'Read aloud'}
              className={`rounded-lg p-2 transition ${
                isSpeaking
                  ? 'bg-accent/15 text-accent'
                  : 'text-muted hover:bg-subtle hover:text-fg'
              }`}
            >
              {isSpeaking ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setActivePanel('search')}
            aria-label="Search in book"
            className={`rounded-lg p-2 transition ${
              activePanel === 'search'
                ? 'bg-accent/15 text-accent'
                : 'text-muted hover:bg-subtle hover:text-fg'
            }`}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => void handleToggleBookmark()}
            aria-label={isCurrentBookmarked ? 'Remove bookmark' : 'Add bookmark'}
            className={`rounded-lg p-2 transition ${
              isCurrentBookmarked
                ? 'text-accent'
                : 'text-muted hover:bg-subtle hover:text-fg'
            }`}
          >
            {isCurrentBookmarked ? (
              <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Bookmark className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActivePanel('annotations')}
            aria-label="Notes and bookmarks"
            className={`rounded-lg p-2 transition ${
              activePanel === 'annotations'
                ? 'bg-accent/15 text-accent'
                : 'text-muted hover:bg-subtle hover:text-fg'
            }`}
          >
            <Highlighter className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setActivePanel('settings')}
            aria-label="Appearance settings"
            className={`rounded-lg p-2 transition ${
              activePanel === 'settings'
                ? 'bg-accent/15 text-accent'
                : 'text-muted hover:bg-subtle hover:text-fg'
            }`}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main reader viewport */}
      <main className="relative flex-1 overflow-hidden bg-surface">
        <div
          ref={viewerRef}
          className="mx-auto h-full w-full max-w-4xl"
          aria-label="Book content"
        />

        {/* Tap zones for paginated mode + center toggle */}
        {!loadingBook && !errorMsg && (
          <>
            {settings.flowMode === 'paginated' && (
              <>
                <button
                  type="button"
                  onClick={() => void renditionRef.current?.prev()}
                  aria-label="Previous page"
                  className="group fixed inset-y-16 left-0 z-10 flex w-[14%] max-w-[96px] items-center justify-start bg-transparent pl-2 focus-visible:ring-inset"
                >
                  <span className="rounded-full bg-elevated/80 p-1.5 text-muted opacity-0 shadow-sm backdrop-blur transition group-hover:opacity-100">
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void renditionRef.current?.next()}
                  aria-label="Next page"
                  className="group fixed inset-y-16 right-0 z-10 flex w-[14%] max-w-[96px] items-center justify-end bg-transparent pr-2 focus-visible:ring-inset"
                >
                  <span className="rounded-full bg-elevated/80 p-1.5 text-muted opacity-0 shadow-sm backdrop-blur transition group-hover:opacity-100">
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </span>
                </button>
              </>
            )}
            {/* Subtle top-center chrome toggle handle when hidden */}
            {!chromeVisible && (
              <button
                type="button"
                onClick={toggleChrome}
                aria-label="Show reader controls"
                className="fixed left-1/2 top-0 z-20 h-6 w-32 -translate-x-1/2 rounded-b-full bg-elevated/70 text-[10px] font-medium text-muted opacity-50 backdrop-blur transition hover:opacity-100"
              >
                Show menu
              </button>
            )}
            {chromeVisible && (
              <button
                type="button"
                onClick={toggleChrome}
                aria-label="Hide reader controls"
                className="fixed bottom-16 left-1/2 z-10 -translate-x-1/2 rounded-full bg-elevated/85 px-3 py-1 text-[11px] font-medium text-muted shadow-sm backdrop-blur transition hover:text-fg"
              >
                Hide menu
              </button>
            )}
          </>
        )}

        {/* Loading state */}
        {loadingBook && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-surface text-muted">
            <Loader2 className="h-7 w-7 animate-spin text-accent" aria-hidden="true" />
            <p className="mt-3 text-sm">Opening “{book.title}”…</p>
          </div>
        )}

        {/* Error state */}
        {errorMsg && (
          <div
            role="alert"
            className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-surface p-6 text-center"
          >
            <BookOpen className="h-10 w-10 text-red-500" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold">Unable to open book</h2>
            <p className="mt-1.5 max-w-md text-sm text-muted">{errorMsg}</p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
            >
              Return to library
            </button>
          </div>
        )}
      </main>

      {/* Bottom auto-hiding chrome with progress slider */}
      <footer
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-border bg-elevated/95 px-4 py-2.5 backdrop-blur-md transition-transform duration-200 ${
          chromeVisible ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-1.5">
          <div className="flex items-center gap-3">
            <span className="w-10 text-xs font-medium text-muted">
              {Math.round(isScrubbing ? sliderValue : percentage)}%
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={0.1}
              value={isScrubbing ? sliderValue : percentage}
              onMouseDown={() => setIsScrubbing(true)}
              onTouchStart={() => setIsScrubbing(true)}
              onChange={(e) => handleSliderChange(Number(e.target.value))}
              onMouseUp={handleSliderCommit}
              onTouchEnd={handleSliderCommit}
              aria-label="Reading progress slider"
              className="flex-1 accent-[var(--accent-color)]"
            />
            <span className="text-right text-[11px] text-muted">
              {formatMinutes(bookMinutesLeft)}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-muted">
            <span className="truncate pr-4">{currentChapterTitle || book.title}</span>
            <span className="shrink-0">Ch. ~{formatMinutes(chapterMinutesLeft)}</span>
          </div>
        </div>
      </footer>

      {/* Brightness overlay */}
      {settings.brightness < 1 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 bg-black"
          style={{ opacity: Math.max(0, Math.min(0.5, 1 - settings.brightness)) }}
        />
      )}

      {/* Selection Popover */}
      {selection && (
        <div
          role="dialog"
          aria-label="Text selection actions"
          style={{
            left: `${selection.x}px`,
            top: `${selection.y}px`,
          }}
          className="fixed z-50 -translate-x-1/2 -translate-y-full rounded-xl border border-border bg-elevated p-2 shadow-2xl"
        >
          {selection.showNoteInput ? (
            <div className="w-64 space-y-2">
              <textarea
                value={selection.noteDraft}
                onChange={(e) =>
                  setSelection((s) => (s ? { ...s, noteDraft: e.target.value } : null))
                }
                rows={2}
                placeholder="Add a note…"
                autoFocus
                className="w-full rounded-md border border-border bg-surface p-2 text-xs text-fg focus:border-accent focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <div className="flex gap-1">
                  {(['yellow', 'green', 'blue', 'pink'] as HighlightColor[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() =>
                        setSelection((s) => (s ? { ...s, selectedColor: c } : null))
                      }
                      aria-label={`${HIGHLIGHT_COLORS[c].label} highlight`}
                      style={{ backgroundColor: HIGHLIGHT_COLORS[c].fill }}
                      className={`h-5 w-5 rounded-full border ${
                        selection.selectedColor === c ? 'ring-2 ring-fg' : 'border-black/20'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setSelection(null)}
                    className="rounded px-2 py-1 text-xs text-muted hover:bg-subtle"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleSaveHighlight(selection.selectedColor, selection.noteDraft)
                    }
                    className="rounded bg-accent px-2.5 py-1 text-xs font-medium text-white hover:bg-accent-hover"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              {(['yellow', 'green', 'blue', 'pink'] as HighlightColor[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => void handleSaveHighlight(c)}
                  aria-label={`Highlight ${HIGHLIGHT_COLORS[c].label}`}
                  title={`Highlight ${HIGHLIGHT_COLORS[c].label}`}
                  style={{ backgroundColor: HIGHLIGHT_COLORS[c].fill }}
                  className="h-6 w-6 rounded-full border border-black/15 transition hover:scale-110"
                />
              ))}
              <div className="mx-0.5 h-5 w-px bg-border" />
              <button
                type="button"
                onClick={() =>
                  setSelection((s) => (s ? { ...s, showNoteInput: true } : null))
                }
                aria-label="Add note"
                title="Add note"
                className="rounded-md px-2 py-1 text-xs font-medium hover:bg-subtle"
              >
                Note
              </button>
              <button
                type="button"
                onClick={() => void handleCopySelection()}
                aria-label="Copy text"
                title="Copy text"
                className="rounded-md p-1.5 hover:bg-subtle"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleLookupSelection}
                aria-label="Look up word"
                title="Look up word"
                className="rounded-md p-1.5 hover:bg-subtle"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Footnote Preview Popup */}
      {footnote && (
        <div
          role="dialog"
          aria-label={footnote.title}
          className="fixed bottom-20 left-1/2 z-50 w-[90vw] max-w-md -translate-x-1/2 rounded-xl border border-border bg-elevated p-4 shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-accent">
              {footnote.title}
            </h3>
            <button
              type="button"
              onClick={() => setFootnote(null)}
              aria-label="Close footnote"
              className="rounded p-1 text-muted hover:bg-subtle hover:text-fg"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div
            className="mt-2 max-h-48 overflow-y-auto text-sm leading-relaxed text-fg"
            dangerouslySetInnerHTML={{ __html: footnote.html }}
          />
        </div>
      )}

      {/* Drawers & Side Panels */}
      <TocDrawer
        open={activePanel === 'toc'}
        toc={toc}
        currentHref={currentHref}
        onSelect={handleJumpToHref}
        onClose={() => setActivePanel(null)}
      />

      <SettingsPanel
        open={activePanel === 'settings'}
        onClose={() => setActivePanel(null)}
      />

      <AnnotationPanel
        open={activePanel === 'annotations'}
        book={book}
        annotations={annotations}
        bookmarks={bookmarks}
        onJump={(cfi) => {
          handleJumpToCfi(cfi);
          setActivePanel(null);
        }}
        onUpdateNote={(id, note) => void updateAnnotation(id, { note })}
        onDeleteAnnotation={(id) => {
          const target = annotations.find((a) => a.id === id);
          if (target) {
            try {
              renditionRef.current?.annotations.remove(target.cfiRange, 'highlight');
            } catch {
              // ignore
            }
          }
          void removeAnnotation(id);
        }}
        onDeleteBookmark={(id) => void removeBookmark(id)}
        onClose={() => setActivePanel(null)}
      />

      <SearchPanel
        open={activePanel === 'search'}
        onSearch={handleSearchBook}
        onSelectResult={(cfi) => {
          handleJumpToCfi(cfi);
          setActivePanel(null);
        }}
        onClose={() => setActivePanel(null)}
      />
    </div>
  );
}

