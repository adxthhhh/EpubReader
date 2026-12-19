import DOMPurify from 'dompurify';

/**
 * Sanitizes HTML extracted from an EPUB (e.g. footnotes or book descriptions)
 * before rendering it outside the sandboxed reader iframe.
 */
export function sanitizeHtml(dirty: string): string {
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS: [
      'p',
      'br',
      'em',
      'strong',
      'i',
      'b',
      'u',
      'sup',
      'sub',
      'span',
      'a',
      'ul',
      'ol',
      'li',
      'blockquote',
      'code',
      'pre',
      'small',
    ],
    ALLOWED_ATTR: ['href', 'title', 'target', 'rel'],
    ALLOW_DATA_ATTR: false,
  });
}

/**
 * Strips all HTML tags and returns clean plain text.
 */
export function stripHtml(dirty: string): string {
  return DOMPurify.sanitize(dirty, { ALLOWED_TAGS: [] }).trim();
}

