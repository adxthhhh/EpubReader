import { BookOpen, Trash2 } from 'lucide-react';
import { formatFileSize } from '../lib/epub';
import type { BookRecord, ReadingProgress } from '../types';

interface BookCardProps {
  book: BookRecord;
  coverUrl?: string;
  progress?: ReadingProgress;
  onOpen: (bookId: string) => void;
  onRequestDelete: (book: BookRecord) => void;
}

const FALLBACK_COLORS = [
  'from-amber-700 to-stone-800',
  'from-emerald-700 to-slate-800',
  'from-sky-700 to-indigo-900',
  'from-rose-700 to-stone-900',
  'from-violet-700 to-slate-900',
];

function pickGradient(title: string): string {
  let sum = 0;
  for (let i = 0; i < title.length; i += 1) sum += title.charCodeAt(i);
  return FALLBACK_COLORS[sum % FALLBACK_COLORS.length];
}

export function BookCard({
  book,
  coverUrl,
  progress,
  onOpen,
  onRequestDelete,
}: BookCardProps) {
  const pct = Math.round(progress?.percentage ?? 0);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-elevated shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <button
        type="button"
        onClick={() => onOpen(book.id)}
        className="flex flex-1 flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset"
        aria-label={`Open ${book.title} by ${book.author}`}
      >
        <div className="relative aspect-[2/3] w-full overflow-hidden bg-subtle">
          {coverUrl ? (
            <img
              src={coverUrl}
              alt={`Cover of ${book.title}`}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
              loading="lazy"
            />
          ) : (
            <div
              className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br p-4 text-center text-white ${pickGradient(
                book.title
              )}`}
            >
              <BookOpen className="mb-3 h-8 w-8 opacity-80" aria-hidden="true" />
              <span className="line-clamp-3 font-serif text-sm font-semibold leading-snug">
                {book.title}
              </span>
              <span className="mt-1 line-clamp-1 text-xs opacity-75">{book.author}</span>
            </div>
          )}

          {pct > 0 && (
            <span className="absolute right-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
              {pct}%
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col p-3">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-fg">
            {book.title}
          </h3>
          <p className="mt-1 line-clamp-1 text-xs text-muted">{book.author}</p>

          <div className="mt-auto pt-3">
            <div className="flex items-center justify-between text-[11px] text-muted">
              <span>{pct > 0 ? `${pct}% read` : 'Not started'}</span>
              <span>{formatFileSize(book.fileSize)}</span>
            </div>
            <div
              className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-subtle"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Reading progress for ${book.title}`}
            >
              <div
                className="h-full rounded-full bg-accent transition-all"
                style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
              />
            </div>
          </div>
        </div>
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRequestDelete(book);
        }}
        aria-label={`Delete ${book.title}`}
        title={`Delete ${book.title}`}
        className="absolute left-2 top-2 rounded-full bg-black/65 p-1.5 text-white opacity-0 transition hover:bg-red-600 focus-visible:opacity-100 group-hover:opacity-100"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </article>
  );
}

