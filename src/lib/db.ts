import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  Annotation,
  AppearanceSettings,
  BookBlobRecord,
  Bookmark,
  BookRecord,
  BookSettingsOverride,
  CoverBlobRecord,
  ReadingProgress,
} from '../types';

export const DB_NAME = 'folio-epub-reader';
export const DB_VERSION = 1;

interface FolioDBSchema extends DBSchema {
  books: {
    key: string;
    value: BookRecord;
    indexes: { 'by-hash': string; 'by-dateAdded': number; 'by-lastOpened': number };
  };
  bookBlobs: {
    key: string;
    value: BookBlobRecord;
  };
  covers: {
    key: string;
    value: CoverBlobRecord;
  };
  progress: {
    key: string;
    value: ReadingProgress;
  };
  bookmarks: {
    key: string;
    value: Bookmark;
    indexes: { 'by-bookId': string };
  };
  annotations: {
    key: string;
    value: Annotation;
    indexes: { 'by-bookId': string };
  };
  settings: {
    key: string;
    value: { key: string; value: AppearanceSettings };
  };
  bookOverrides: {
    key: string;
    value: BookSettingsOverride;
  };
}

let dbPromise: Promise<IDBPDatabase<FolioDBSchema>> | null = null;

export function getDb(): Promise<IDBPDatabase<FolioDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<FolioDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          const books = db.createObjectStore('books', { keyPath: 'id' });
          books.createIndex('by-hash', 'hash', { unique: true });
          books.createIndex('by-dateAdded', 'dateAdded');
          books.createIndex('by-lastOpened', 'lastOpened');

          db.createObjectStore('bookBlobs', { keyPath: 'id' });
          db.createObjectStore('covers', { keyPath: 'id' });
          db.createObjectStore('progress', { keyPath: 'bookId' });

          const bookmarks = db.createObjectStore('bookmarks', { keyPath: 'id' });
          bookmarks.createIndex('by-bookId', 'bookId');

          const annotations = db.createObjectStore('annotations', { keyPath: 'id' });
          annotations.createIndex('by-bookId', 'bookId');

          db.createObjectStore('settings', { keyPath: 'key' });
          db.createObjectStore('bookOverrides', { keyPath: 'bookId' });
        }
      },
    });
  }
  return dbPromise;
}

/**
 * Resets the cached DB connection (used in tests).
 */
export function resetDbConnection(): void {
  dbPromise = null;
}

// --- Books ---

export async function getAllBooks(): Promise<BookRecord[]> {
  const db = await getDb();
  return db.getAll('books');
}

export async function getBookById(id: string): Promise<BookRecord | undefined> {
  const db = await getDb();
  return db.get('books', id);
}

export async function getBookByHash(hash: string): Promise<BookRecord | undefined> {
  const db = await getDb();
  return db.getFromIndex('books', 'by-hash', hash);
}

export async function saveBookBundle(
  book: BookRecord,
  epubBlob: Blob,
  coverBlob?: { blob: Blob; mimeType: string } | null
): Promise<void> {
  const db = await getDb();
  const stores: Array<'books' | 'bookBlobs' | 'covers'> = coverBlob
    ? ['books', 'bookBlobs', 'covers']
    : ['books', 'bookBlobs'];
  const tx = db.transaction(stores, 'readwrite');
  await tx.objectStore('books').put(book);
  await tx.objectStore('bookBlobs').put({ id: book.id, blob: epubBlob });
  if (coverBlob) {
    await tx.objectStore('covers').put({
      id: book.id,
      blob: coverBlob.blob,
      mimeType: coverBlob.mimeType,
    });
  }
  await tx.done;
}

export async function updateBookRecord(book: BookRecord): Promise<void> {
  const db = await getDb();
  await db.put('books', book);
}

export async function getBookBlob(id: string): Promise<Blob | undefined> {
  const db = await getDb();
  const rec = await db.get('bookBlobs', id);
  return rec?.blob;
}

export async function getCoverBlob(id: string): Promise<Blob | undefined> {
  const db = await getDb();
  const rec = await db.get('covers', id);
  return rec?.blob;
}

export async function deleteBookCascade(id: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(
    ['books', 'bookBlobs', 'covers', 'progress', 'bookmarks', 'annotations', 'bookOverrides'],
    'readwrite'
  );
  await tx.objectStore('books').delete(id);
  await tx.objectStore('bookBlobs').delete(id);
  await tx.objectStore('covers').delete(id);
  await tx.objectStore('progress').delete(id);
  await tx.objectStore('bookOverrides').delete(id);

  const bmKeys = await tx.objectStore('bookmarks').index('by-bookId').getAllKeys(id);
  for (const key of bmKeys) {
    await tx.objectStore('bookmarks').delete(key);
  }
  const annKeys = await tx.objectStore('annotations').index('by-bookId').getAllKeys(id);
  for (const key of annKeys) {
    await tx.objectStore('annotations').delete(key);
  }
  await tx.done;
}

// --- Progress ---

export async function getAllProgress(): Promise<ReadingProgress[]> {
  const db = await getDb();
  return db.getAll('progress');
}

export async function getProgress(bookId: string): Promise<ReadingProgress | undefined> {
  const db = await getDb();
  return db.get('progress', bookId);
}

export async function saveProgress(progress: ReadingProgress): Promise<void> {
  const db = await getDb();
  await db.put('progress', progress);
}

// --- Bookmarks ---

export async function getBookmarksForBook(bookId: string): Promise<Bookmark[]> {
  const db = await getDb();
  return db.getAllFromIndex('bookmarks', 'by-bookId', bookId);
}

export async function saveBookmark(bookmark: Bookmark): Promise<void> {
  const db = await getDb();
  await db.put('bookmarks', bookmark);
}

export async function deleteBookmark(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('bookmarks', id);
}

// --- Annotations ---

export async function getAnnotationsForBook(bookId: string): Promise<Annotation[]> {
  const db = await getDb();
  return db.getAllFromIndex('annotations', 'by-bookId', bookId);
}

export async function saveAnnotation(annotation: Annotation): Promise<void> {
  const db = await getDb();
  await db.put('annotations', annotation);
}

export async function deleteAnnotation(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('annotations', id);
}

// --- Settings ---

export async function getSavedSettings(): Promise<AppearanceSettings | undefined> {
  const db = await getDb();
  const row = await db.get('settings', 'global');
  return row?.value;
}

export async function saveSettings(value: AppearanceSettings): Promise<void> {
  const db = await getDb();
  await db.put('settings', { key: 'global', value });
}

export async function getBookOverride(
  bookId: string
): Promise<Partial<AppearanceSettings> | undefined> {
  const db = await getDb();
  const row = await db.get('bookOverrides', bookId);
  return row?.settings;
}

export async function saveBookOverride(
  bookId: string,
  settings: Partial<AppearanceSettings>
): Promise<void> {
  const db = await getDb();
  await db.put('bookOverrides', { bookId, settings });
}

export async function deleteBookOverride(bookId: string): Promise<void> {
  const db = await getDb();
  await db.delete('bookOverrides', bookId);
}

