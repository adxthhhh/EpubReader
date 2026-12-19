import { X } from 'lucide-react';
import type { TocItem } from '../types';

interface TocDrawerProps {
  open: boolean;
  toc: TocItem[];
  currentHref: string;
  onSelect: (href: string) => void;
  onClose: () => void;
}

function normalizeHref(href: string): string {
  return href.split('#')[0].replace(/^\.\//, '');
}

function TocList({
  items,
  currentHref,
  onSelect,
  depth = 0,
}: {
  items: TocItem[];
  currentHref: string;
  onSelect: (href: string) => void;
  depth?: number;
}) {
  const normCurrent = normalizeHref(currentHref);

  return (
    <ul className={depth > 0 ? 'ml-3 border-l border-border pl-2' : 'space-y-0.5'}>
      {items.map((item) => {
        const normItem = normalizeHref(item.href);
        const isActive =
          normCurrent.length > 0 &&
          (normItem === normCurrent ||
            normCurrent.endsWith(normItem) ||
            normItem.endsWith(normCurrent));

        return (
          <li key={`${item.id}-${item.href}`}>
            <button
              type="button"
              onClick={() => onSelect(item.href)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                isActive
                  ? 'bg-accent/15 font-medium text-accent'
                  : 'text-fg hover:bg-subtle'
              }`}
            >
              <span className="line-clamp-2">{item.label}</span>
            </button>
            {item.subitems.length > 0 && (
              <TocList
                items={item.subitems}
                currentHref={currentHref}
                onSelect={onSelect}
                depth={depth + 1}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function TocDrawer({ open, toc, currentHref, onSelect, onClose }: TocDrawerProps) {
  if (!open) return null;

  return (
    <aside
      aria-label="Table of contents"
      className="fixed inset-y-0 left-0 z-40 flex w-80 max-w-[85vw] flex-col border-r border-border bg-elevated text-fg shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
        <h2 className="text-sm font-semibold">Table of Contents</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close table of contents"
          className="rounded-md p-1.5 text-muted hover:bg-subtle hover:text-fg"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        {toc.length === 0 ? (
          <p className="px-2 py-8 text-center text-sm text-muted">
            No table of contents available for this book.
          </p>
        ) : (
          <TocList
            items={toc}
            currentHref={currentHref}
            onSelect={(href) => {
              onSelect(href);
              onClose();
            }}
          />
        )}
      </div>
    </aside>
  );
}

