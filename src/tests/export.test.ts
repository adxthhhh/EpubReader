import { describe, expect, it } from 'vitest';
import {
  formatAnnotationsAsJson,
  formatAnnotationsAsMarkdown,
  groupAnnotationsByChapter,
  slugifyFilename,
} from '../lib/export';
import type { Annotation, Bookmark } from '../types';

const sampleAnnotations: Annotation[] = [
  {
    id: 'a1',
    bookId: 'b1',
    cfiRange: 'epubcfi(/6/2!/4/2/1:0,/4/2/1:10)',
    text: 'Call me Ishmael.',
    note: 'Iconic opening line.',
    color: 'yellow',
    chapterHref: 'ch1.xhtml',
    chapterTitle: 'Chapter 1',
    createdAt: 1000,
    updatedAt: 1000,
  },
  {
    id: 'a2',
    bookId: 'b1',
    cfiRange: 'epubcfi(/6/4!/4/2/1:0,/4/2/1:12)',
    text: 'The sea was calm.',
    note: '',
    color: 'blue',
    chapterHref: 'ch2.xhtml',
    chapterTitle: 'Chapter 2',
    createdAt: 2000,
    updatedAt: 2000,
  },
];

const sampleBookmarks: Bookmark[] = [
  {
    id: 'bm1',
    bookId: 'b1',
    cfi: 'epubcfi(/6/2!/4/2)',
    chapterHref: 'ch1.xhtml',
    chapterTitle: 'Chapter 1',
    snippet: 'Loomings',
    createdAt: 1500,
  },
];

describe('annotation export helpers', () => {
  it('groups annotations by chapter in creation order', () => {
    const groups = groupAnnotationsByChapter(sampleAnnotations);
    expect(groups).toHaveLength(2);
    expect(groups[0].chapterTitle).toBe('Chapter 1');
    expect(groups[1].chapterTitle).toBe('Chapter 2');
  });

  it('formats Markdown with highlights, notes, and bookmarks', () => {
    const md = formatAnnotationsAsMarkdown(
      { title: 'Moby-Dick', author: 'Herman Melville' },
      sampleAnnotations,
      sampleBookmarks
    );
    expect(md).toContain('# Moby-Dick');
    expect(md).toContain('*by Herman Melville*');
    expect(md).toContain('> Call me Ishmael.');
    expect(md).toContain('**Note:** Iconic opening line.');
    expect(md).toContain('## Bookmarks');
    expect(md).toContain('**Chapter 1**');
  });

  it('formats valid JSON export payload', () => {
    const raw = formatAnnotationsAsJson(
      { id: 'b1', title: 'Moby-Dick', author: 'Herman Melville', identifier: 'isbn-1' },
      sampleAnnotations,
      sampleBookmarks
    );
    const parsed = JSON.parse(raw) as {
      book: { title: string };
      highlights: Annotation[];
      bookmarks: Bookmark[];
    };
    expect(parsed.book.title).toBe('Moby-Dick');
    expect(parsed.highlights).toHaveLength(2);
    expect(parsed.bookmarks).toHaveLength(1);
  });

  it('slugifies filenames safely', () => {
    expect(slugifyFilename('Moby-Dick: Or, The Whale!')).toBe('moby-dick-or-the-whale');
  });
});

