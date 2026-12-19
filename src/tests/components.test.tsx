import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BookCard } from '../components/BookCard';
import { TocDrawer } from '../components/TocDrawer';
import type { BookRecord, TocItem } from '../types';

const sampleBook: BookRecord = {
  id: 'book-1',
  hash: 'abc123',
  title: 'Pride and Prejudice',
  author: 'Jane Austen',
  language: 'en',
  description: 'A classic novel.',
  identifier: 'id-1',
  fileSize: 512000,
  dateAdded: Date.now(),
  lastOpened: null,
  hasCover: false,
  coverMimeType: null,
  totalLocations: 200,
};

describe('BookCard', () => {
  it('renders title, author, and reading progress', () => {
    const onOpen = vi.fn();
    const onDelete = vi.fn();
    render(
      <BookCard
        book={sampleBook}
        progress={{
          bookId: 'book-1',
          cfi: 'epubcfi(/6/2)',
          percentage: 42,
          chapterHref: 'ch1.xhtml',
          chapterTitle: 'Chapter 1',
          updatedAt: Date.now(),
        }}
        onOpen={onOpen}
        onRequestDelete={onDelete}
      />
    );
    expect(screen.getAllByText('Pride and Prejudice').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Jane Austen').length).toBeGreaterThan(0);
    expect(screen.getByText('42% read')).toBeInTheDocument();
  });
});

describe('TocDrawer', () => {
  it('renders nested TOC and highlights the active chapter', () => {
    const toc: TocItem[] = [
      {
        id: '1',
        href: 'part1.xhtml',
        label: 'Part I',
        subitems: [{ id: '1-1', href: 'ch1.xhtml', label: 'Chapter 1', subitems: [] }],
      },
    ];
    render(
      <TocDrawer
        open
        toc={toc}
        currentHref="ch1.xhtml"
        onSelect={vi.fn()}
        onClose={vi.fn()}
      />
    );
    expect(screen.getByText('Part I')).toBeInTheDocument();
    const active = screen.getByRole('button', { name: 'Chapter 1' });
    expect(active).toHaveAttribute('aria-current', 'page');
  });
});

