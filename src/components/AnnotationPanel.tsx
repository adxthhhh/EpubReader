import { useState } from 'react';
import { Bookmark, Download, Highlighter, Pencil, Trash2, X } from 'lucide-react';
import {
  formatAnnotationsAsJson,
  formatAnnotationsAsMarkdown,
  groupAnnotationsByChapter,
  slugifyFilename,
  triggerFileDownload,
} from '../lib/export';
import {
  HIGHLIGHT_COLORS,
  type Annotation,
  type Bookmark as BookmarkType,
  type BookRecord,
} from '../types';

interface AnnotationPanelProps {
  open: boolean;
  book: BookRecord;
  annotations: Annotation[];
  bookmarks: BookmarkType[];
  onJump: (cfi: string) => void;
  onUpdateNote: (id: string, note: string) => void;
  onDeleteAnnotation: (id: string) => void;
  onDeleteBookmark: (id: string) => void;
  onClose: () => void;
}

export function AnnotationPanel({
  open,
  book,
  annotations,
  bookmarks,
  onJump,
  onUpdateNote,
  onDeleteAnnotation,
  onDeleteBookmark,
  onClose,
}: AnnotationPanelProps) {
  const [tab, setTab] = useState<'highlights' | 'bookmarks'>('highlights');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');

  if (!open) return null;

  const grouped = groupAnnotationsByChapter(annotations);
  const slug = slugifyFilename(book.title);

  const handleExportMd = () => {
    const md = formatAnnotationsAsMarkdown(book, annotations, bookmarks);
    triggerFileDownload(md, `${slug}-notes.md`, 'text/markdown;charset=utf-8');
  };

  const handleExportJson = () => {
    const json = formatAnnotationsAsJson(book, annotations, bookmarks);
    triggerFileDownload(json, `${slug}-notes.json`, 'application/json;charset=utf-8');
  };

  return (
    <aside
      aria-label="Annotations and bookmarks"
      className="fixed inset-y-0 right-0 z-40 flex w-80 max-w-[90vw] flex-col border-l border-border bg-elevated text-fg shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
        <h2 className="text-sm font-semibold">Notes & Bookmarks</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close notes and bookmarks"
          className="rounded-md p-1.5 text-muted hover:bg-subtle hover:text-fg"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 border-b border-border text-xs font-medium">
        <button
          type="button"
          onClick={() => setTab('highlights')}
          className={`flex items-center justify-center gap-1.5 py-2.5 transition ${
            tab === 'highlights'
              ? 'border-b-2 border-accent text-accent'
              : 'text-muted hover:text-fg'
          }`}
        >
          <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
          Highlights ({annotations.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('bookmarks')}
          className={`flex items-center justify-center gap-1.5 py-2.5 transition ${
            tab === 'bookmarks'
              ? 'border-b-2 border-accent text-accent'
              : 'text-muted hover:text-fg'
          }`}
        >
          <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
          Bookmarks ({bookmarks.length})
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3">
        {tab === 'highlights' ? (
          grouped.length === 0 ? (
            <p className="px-3 py-10 text-center text-sm text-muted">
              Select text in the book to highlight or add a note.
            </p>
          ) : (
            <div className="space-y-5">
              {grouped.map((group) => (
                <section key={group.chapterTitle}>
                  <h3 className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
                    {group.chapterTitle}
                  </h3>
                  <div className="space-y-2.5">
                    {group.items.map((ann) => {
                      const style = HIGHLIGHT_COLORS[ann.color];
                      const isEditing = editingId === ann.id;
                      return (
                        <article
                          key={ann.id}
                          className={`rounded-lg border-l-4 bg-subtle/70 p-2.5 text-sm ${style.borderClass}`}
                        >
                          <button
                            type="button"
                            onClick={() => onJump(ann.cfiRange)}
                            className="w-full text-left"
                          >
                            <p className="line-clamp-4 leading-snug text-fg">“{ann.text}”</p>
                          </button>

                          {isEditing ? (
                            <div className="mt-2 space-y-2">
                              <textarea
                                value={draftNote}
                                onChange={(e) => setDraftNote(e.target.value)}
                                rows={2}
                                placeholder="Write a note…"
                                aria-label="Edit note"
                                className="w-full rounded-md border border-border bg-elevated p-2 text-xs text-fg focus:border-accent focus:outline-none"
                              />
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="rounded px-2 py-1 text-xs text-muted hover:bg-subtle"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUpdateNote(ann.id, draftNote);
                                    setEditingId(null);
                                  }}
                                  className="rounded bg-accent px-2.5 py-1 text-xs font-medium text-white hover:bg-accent-hover"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              {ann.note && (
                                <p className="mt-2 rounded bg-elevated px-2 py-1.5 text-xs text-muted">
                                  {ann.note}
                                </p>
                              )}
                              <div className="mt-2 flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(ann.id);
                                    setDraftNote(ann.note);
                                  }}
                                  aria-label="Edit note"
                                  className="rounded p-1 text-muted hover:bg-elevated hover:text-fg"
                                >
                                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteAnnotation(ann.id)}
                                  aria-label="Delete highlight"
                                  className="rounded p-1 text-muted hover:bg-red-500/10 hover:text-red-500"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )
        ) : bookmarks.length === 0 ? (
          <p className="px-3 py-10 text-center text-sm text-muted">
            No bookmarks yet. Tap the bookmark icon in the top bar to save your place.
          </p>
        ) : (
          <ul className="space-y-2">
            {bookmarks.map((bm) => (
              <li
                key={bm.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-border bg-subtle/50 p-2.5"
              >
                <button
                  type="button"
                  onClick={() => onJump(bm.cfi)}
                  className="flex-1 text-left"
                >
                  <p className="text-xs font-semibold text-fg">{bm.chapterTitle}</p>
                  {bm.snippet && (
                    <p className="mt-1 line-clamp-2 text-xs text-muted">{bm.snippet}</p>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteBookmark(bm.id)}
                  aria-label="Remove bookmark"
                  className="rounded p-1 text-muted hover:bg-red-500/10 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Export Footer */}
      <div className="border-t border-border p-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExportMd}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border py-2 text-xs font-medium text-fg transition hover:bg-subtle"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Markdown
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border py-2 text-xs font-medium text-fg transition hover:bg-subtle"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            JSON
          </button>
        </div>
      </div>
    </aside>
  );
}

