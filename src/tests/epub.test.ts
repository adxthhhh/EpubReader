import { describe, expect, it } from 'vitest';
import {
  estimateReadingMinutes,
  formatFileSize,
  formatMinutes,
  validateEpubFile,
} from '../lib/epub';

describe('validateEpubFile', () => {
  it('accepts a valid .epub file', () => {
    const file = new File([new Uint8Array([80, 75, 3, 4])], 'sample.epub', {
      type: 'application/epub+zip',
    });
    expect(validateEpubFile(file)).toBeNull();
  });

  it('rejects non-epub extensions', () => {
    const file = new File(['hello'], 'notes.pdf', { type: 'application/pdf' });
    const err = validateEpubFile(file);
    expect(err?.code).toBe('INVALID_FILE');
  });

  it('rejects empty .epub files', () => {
    const file = new File([], 'empty.epub', { type: 'application/epub+zip' });
    const err = validateEpubFile(file);
    expect(err?.code).toBe('CORRUPT_EPUB');
  });
});

describe('formatting helpers', () => {
  it('formats file sizes cleanly', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.0 MB');
  });

  it('estimates and formats reading time', () => {
    const est = estimateReadingMinutes(50, 100);
    expect(est.bookMinutesLeft).toBeGreaterThan(0);
    expect(est.chapterMinutesLeft).toBeGreaterThan(0);
    expect(formatMinutes(0)).toBe('Done');
    expect(formatMinutes(25)).toBe('25 min left');
    expect(formatMinutes(90)).toBe('1h 30m left');
    expect(formatMinutes(120)).toBe('2h left');
  });
});

