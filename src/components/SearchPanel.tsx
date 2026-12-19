import { useState, type FormEvent } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import type { SearchResult } from '../types';

interface SearchPanelProps {
  open: boolean;
  onSearch: (query: string) => Promise<SearchResult[]>;
  onSelectResult: (cfi: string) => void;
  onClose: () => void;
}

function renderHighlightedExcerpt(excerpt: string, query: string) {
  const trimmed = query.trim();
  if (!trimmed) return excerpt;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = excerpt.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, idx) =>
    part.toLowerCase() === trimmed.toLowerCase() ? (
      <mark key={idx} className="rounded bg-amber-300/60 px-0.5 text-fg">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export function SearchPanel({ open, onSearch, onSelectResult, onClose }: SearchPanelProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (q.length < 2) return;
    setSearching(true);
    setHasSearched(true);
    try {
      const hits = await onSearch(q);
      setResults(hits);
    } finally {
      setSearching(false);
    }
  };

  return (
    <aside
      aria-label="Search in book"
      className="fixed inset-y-0 right-0 z-40 flex w-80 max-w-[90vw] flex-col border-l border-border bg-elevated text-fg shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
        <h2 className="text-sm font-semibold">Search Book</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close search"
          className="rounded-md p-1.5 text-muted hover:bg-subtle hover:text-fg"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="border-b border-border p-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search text…"
              aria-label="Search text inside book"
              autoFocus
              className="w-full rounded-lg border border-border bg-surface py-2 pl-8 pr-2 text-sm text-fg placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={searching || query.trim().length < 2}
            className="rounded-lg bg-accent px-3 py-2 text-xs font-medium text-white transition hover:bg-accent-hover disabled:opacity-50"
          >
            {searching ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : 'Go'}
          </button>
        </div>
      </form>

      <div className="flex-1 overflow-y-auto p-3">
        {searching ? (
          <div className="flex flex-col items-center justify-center py-12 text-sm text-muted">
            <Loader2 className="mb-2 h-5 w-5 animate-spin text-accent" aria-hidden="true" />
            Searching chapters…
          </div>
        ) : !hasSearched ? (
          <p className="px-3 py-10 text-center text-sm text-muted">
            Enter at least 2 characters to search across the entire book.
          </p>
        ) : results.length === 0 ? (
          <p className="px-3 py-10 text-center text-sm text-muted">
            No matches found for “{query}”.
          </p>
        ) : (
          <div className="space-y-2">
            <p className="px-1 text-[11px] font-medium text-muted">
              {results.length} {results.length === 1 ? 'result' : 'results'}
            </p>
            {results.map((r, idx) => (
              <button
                key={`${r.cfi}-${idx}`}
                type="button"
                onClick={() => onSelectResult(r.cfi)}
                className="w-full rounded-lg border border-border bg-subtle/50 p-2.5 text-left text-xs transition hover:border-accent hover:bg-subtle"
              >
                {r.chapterTitle && (
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">
                    {r.chapterTitle}
                  </p>
                )}
                <p className="leading-relaxed text-fg">
                  {renderHighlightedExcerpt(r.excerpt, query)}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}

