import type { Annotation, Bookmark, BookRecord } from '../types';

export interface AnnotationsExportPayload {
  book: {
    id: string;
    title: string;
    author: string;
    identifier: string;
  };
  exportedAt: string;
  highlights: Annotation[];
  bookmarks: Bookmark[];
}

export function groupAnnotationsByChapter(
  annotations: Annotation[]
): Array<{ chapterTitle: string; items: Annotation[] }> {
  const map = new Map<string, Annotation[]>();
  const sorted = [...annotations].sort((a, b) => a.createdAt - b.createdAt);
  for (const ann of sorted) {
    const key = ann.chapterTitle || 'Untitled Section';
    const existing = map.get(key) ?? [];
    existing.push(ann);
    map.set(key, existing);
  }
  return Array.from(map.entries()).map(([chapterTitle, items]) => ({
    chapterTitle,
    items,
  }));
}

export function formatAnnotationsAsMarkdown(
  book: Pick<BookRecord, 'title' | 'author'>,
  annotations: Annotation[],
  bookmarks: Bookmark[]
): string {
  const lines: string[] = [];
  lines.push(`# ${book.title}`);
  if (book.author) {
    lines.push(`*by ${book.author}*`);
  }
  lines.push('');
  lines.push(`Exported on ${new Date().toISOString().slice(0, 10)}`);
  lines.push('');

  if (annotations.length > 0) {
    lines.push('## Highlights & Notes');
    lines.push('');
    const groups = groupAnnotationsByChapter(annotations);
    for (const group of groups) {
      lines.push(`### ${group.chapterTitle}`);
      lines.push('');
      for (const ann of group.items) {
        const quoted = ann.text
          .split('\n')
          .map((l) => `> ${l}`)
          .join('\n');
        lines.push(`${quoted}`);
        lines.push('');
        lines.push(`- **Color:** ${ann.color}`);
        if (ann.note.trim()) {
          lines.push(`- **Note:** ${ann.note.trim()}`);
        }
        lines.push(`- **Saved:** ${new Date(ann.createdAt).toISOString().slice(0, 10)}`);
        lines.push('');
      }
    }
  } else {
    lines.push('## Highlights & Notes');
    lines.push('');
    lines.push('_No highlights saved yet._');
    lines.push('');
  }

  if (bookmarks.length > 0) {
    lines.push('## Bookmarks');
    lines.push('');
    for (const bm of [...bookmarks].sort((a, b) => a.createdAt - b.createdAt)) {
      const label = bm.chapterTitle || 'Bookmark';
      const snippet = bm.snippet ? ` — "${bm.snippet}"` : '';
      lines.push(`- **${label}**${snippet}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function formatAnnotationsAsJson(
  book: Pick<BookRecord, 'id' | 'title' | 'author' | 'identifier'>,
  annotations: Annotation[],
  bookmarks: Bookmark[]
): string {
  const payload: AnnotationsExportPayload = {
    book: {
      id: book.id,
      title: book.title,
      author: book.author,
      identifier: book.identifier,
    },
    exportedAt: new Date().toISOString(),
    highlights: annotations,
    bookmarks,
  };
  return JSON.stringify(payload, null, 2);
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function slugifyFilename(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'book'
  );
}

