import JSZip from 'jszip';
import { sha256Hex } from '../lib/hash';
import type {
  ParsedBookMetadata,
  WorkerParseRequest,
  WorkerParseResponse,
} from '../types';

const FONT_OBFUSCATION_ALGORITHMS = new Set([
  'http://www.idpf.org/2008/embedding',
  'http://ns.adobe.com/pdf/enc#RC',
]);

function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .replace(/&amp;/g, '&');
}

function stripTags(html: string): string {
  return decodeXmlEntities(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

function getTagText(xml: string, localName: string): string {
  const regex = new RegExp(
    `<(?:[\\w-]+:)?${localName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[\\w-]+:)?${localName}>`,
    'i'
  );
  const match = xml.match(regex);
  return match ? stripTags(match[1]) : '';
}

function getAllTagTexts(xml: string, localName: string): string[] {
  const regex = new RegExp(
    `<(?:[\\w-]+:)?${localName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[\\w-]+:)?${localName}>`,
    'gi'
  );
  const results: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    const cleaned = stripTags(match[1]);
    if (cleaned) results.push(cleaned);
  }
  return results;
}

function getAttr(tag: string, name: string): string | null {
  const regex = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const match = tag.match(regex);
  if (!match) return null;
  return decodeXmlEntities(match[1] ?? match[2] ?? '');
}

function resolveZipPath(baseDir: string, href: string): string {
  const cleanHref = decodeURIComponent(href.split('#')[0].split('?')[0]);
  if (cleanHref.startsWith('/')) {
    return cleanHref.slice(1);
  }
  const combined = baseDir ? `${baseDir}/${cleanHref}` : cleanHref;
  const segments = combined.split('/');
  const out: string[] = [];
  for (const seg of segments) {
    if (!seg || seg === '.') continue;
    if (seg === '..') {
      out.pop();
    } else {
      out.push(seg);
    }
  }
  return out.join('/');
}

function hasDrmProtection(encryptionXml: string): boolean {
  const encryptedDataRegex = /<(?:[\w-]+:)?EncryptedData\b[\s\S]*?<\/(?:[\w-]+:)?EncryptedData>/gi;
  let match: RegExpExecArray | null;
  while ((match = encryptedDataRegex.exec(encryptionXml)) !== null) {
    const block = match[0];
    const algMatch = block.match(
      /<(?:[\w-]+:)?EncryptionMethod\b[^>]*Algorithm\s*=\s*(?:"([^"]*)"|'([^']*)')/i
    );
    const algorithm = (algMatch?.[1] ?? algMatch?.[2] ?? '').trim();
    if (!FONT_OBFUSCATION_ALGORITHMS.has(algorithm)) {
      return true;
    }
  }
  return false;
}

interface ManifestItem {
  id: string;
  href: string;
  mediaType: string;
  properties: string;
}

function parseManifest(opfXml: string): ManifestItem[] {
  const items: ManifestItem[] = [];
  const itemRegex = /<(?:[\w-]+:)?item\b[^>]*\/?>/gi;
  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(opfXml)) !== null) {
    const tag = match[0];
    const id = getAttr(tag, 'id');
    const href = getAttr(tag, 'href');
    if (!id || !href) continue;
    items.push({
      id,
      href,
      mediaType: getAttr(tag, 'media-type') ?? '',
      properties: getAttr(tag, 'properties') ?? '',
    });
  }
  return items;
}

function findCoverItem(opfXml: string, manifest: ManifestItem[]): ManifestItem | null {
  // EPUB 3: properties="cover-image"
  const epub3Cover = manifest.find((item) =>
    item.properties.split(/\s+/).includes('cover-image')
  );
  if (epub3Cover) return epub3Cover;

  // EPUB 2: <meta name="cover" content="item-id" />
  const metaRegex = /<(?:[\w-]+:)?meta\b[^>]*\/?>/gi;
  let match: RegExpExecArray | null;
  while ((match = metaRegex.exec(opfXml)) !== null) {
    const tag = match[0];
    const name = getAttr(tag, 'name');
    if (name?.toLowerCase() === 'cover') {
      const coverId = getAttr(tag, 'content');
      if (coverId) {
        const found = manifest.find((i) => i.id === coverId);
        if (found) return found;
      }
    }
  }

  // Fallback: first image item whose id or href contains "cover"
  const heuristic = manifest.find(
    (item) =>
      item.mediaType.startsWith('image/') &&
      (item.id.toLowerCase().includes('cover') || item.href.toLowerCase().includes('cover'))
  );
  return heuristic ?? null;
}

function getZipFileCaseInsensitive(zip: JSZip, targetPath: string): JSZip.JSZipObject | null {
  const direct = zip.file(targetPath);
  if (direct) return direct;
  const lower = targetPath.toLowerCase();
  const keys = Object.keys(zip.files);
  const foundKey = keys.find((k) => k.toLowerCase() === lower);
  return foundKey ? zip.file(foundKey) : null;
}

function titleFromFileName(fileName: string): string {
  return fileName.replace(/\.epub$/i, '').replace(/[_-]+/g, ' ').trim() || 'Untitled Book';
}

export async function parseEpubBuffer(
  buffer: ArrayBuffer,
  fileName: string
): Promise<ParsedBookMetadata> {
  const hash = await sha256Hex(buffer);

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw {
      code: 'CORRUPT_EPUB',
      message: 'This file is not a valid EPUB archive or appears to be corrupted.',
    };
  }

  // Check for DRM encryption (never attempt to bypass)
  const rightsFile = getZipFileCaseInsensitive(zip, 'META-INF/rights.xml');
  const encryptionFile = getZipFileCaseInsensitive(zip, 'META-INF/encryption.xml');
  if (encryptionFile) {
    const encryptionXml = await encryptionFile.async('text');
    if (hasDrmProtection(encryptionXml)) {
      throw {
        code: 'DRM_PROTECTED',
        message:
          'This EPUB appears to be protected by DRM and cannot be opened. Only DRM-free EPUB files are supported.',
      };
    }
  } else if (rightsFile) {
    throw {
      code: 'DRM_PROTECTED',
      message:
        'This EPUB includes DRM rights metadata and cannot be opened. Only DRM-free EPUB files are supported.',
    };
  }

  // Locate OPF via container.xml
  const containerFile = getZipFileCaseInsensitive(zip, 'META-INF/container.xml');
  if (!containerFile) {
    throw {
      code: 'CORRUPT_EPUB',
      message: 'Missing META-INF/container.xml — this EPUB appears to be malformed.',
    };
  }
  const containerXml = await containerFile.async('text');
  const rootfileMatch = containerXml.match(/<(?:[\w-]+:)?rootfile\b[^>]*>/i);
  const fullPath = rootfileMatch ? getAttr(rootfileMatch[0], 'full-path') : null;
  if (!fullPath) {
    throw {
      code: 'CORRUPT_EPUB',
      message: 'Could not find the package document (OPF) inside container.xml.',
    };
  }

  const opfFile = getZipFileCaseInsensitive(zip, fullPath);
  if (!opfFile) {
    throw {
      code: 'CORRUPT_EPUB',
      message: `Package document "${fullPath}" was not found in the archive.`,
    };
  }

  const opfXml = await opfFile.async('text');
  const opfDir = fullPath.includes('/') ? fullPath.slice(0, fullPath.lastIndexOf('/')) : '';

  const title = getTagText(opfXml, 'title') || titleFromFileName(fileName);
  const authors = getAllTagTexts(opfXml, 'creator');
  const author = authors.length > 0 ? authors.join(', ') : 'Unknown Author';
  const language = getTagText(opfXml, 'language') || 'en';
  const description = getTagText(opfXml, 'description');
  const identifier = getTagText(opfXml, 'identifier') || hash;

  const manifest = parseManifest(opfXml);
  const coverItem = findCoverItem(opfXml, manifest);
  let coverBytes: ArrayBuffer | null = null;
  let coverMimeType: string | null = null;

  if (coverItem) {
    const coverPath = resolveZipPath(opfDir, coverItem.href);
    const coverFile = getZipFileCaseInsensitive(zip, coverPath);
    if (coverFile) {
      coverBytes = await coverFile.async('arraybuffer');
      coverMimeType = coverItem.mediaType || 'image/jpeg';
    }
  }

  return {
    hash,
    title,
    author,
    language,
    description,
    identifier,
    coverBytes,
    coverMimeType,
  };
}

// Worker message listener (guarded so parseEpubBuffer can also be imported in unit tests)
const isWorkerScope =
  typeof self !== 'undefined' &&
  typeof (self as { importScripts?: unknown }).importScripts !== 'undefined';

const isModuleWorkerScope =
  typeof self !== 'undefined' &&
  typeof window === 'undefined' &&
  typeof self.postMessage === 'function';

if (isWorkerScope || isModuleWorkerScope) {
  self.onmessage = async (event: MessageEvent<WorkerParseRequest>) => {
    const { id, buffer, fileName } = event.data;
    try {
      const data = await parseEpubBuffer(buffer, fileName);
      const response: WorkerParseResponse = { id, ok: true, data };
      if (data.coverBytes) {
        (self as DedicatedWorkerGlobalScope).postMessage(response, [data.coverBytes]);
      } else {
        (self as DedicatedWorkerGlobalScope).postMessage(response);
      }
    } catch (err) {
      const parsedError = err as { code?: string; message?: string };
      const response: WorkerParseResponse = {
        id,
        ok: false,
        error: {
          code:
            parsedError.code === 'DRM_PROTECTED' ||
            parsedError.code === 'CORRUPT_EPUB' ||
            parsedError.code === 'INVALID_FILE'
              ? parsedError.code
              : 'UNKNOWN',
          message:
            parsedError.message || 'An unexpected error occurred while reading this EPUB.',
        },
      };
      (self as DedicatedWorkerGlobalScope).postMessage(response);
    }
  };
}

