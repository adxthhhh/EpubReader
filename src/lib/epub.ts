import type {
  ParsedBookMetadata,
  ParseErrorInfo,
  WorkerParseRequest,
  WorkerParseResponse,
} from '../types';

export const MAX_RECOMMENDED_FILE_SIZE = 200 * 1024 * 1024; // 200 MB hard cap

export function validateEpubFile(file: File): ParseErrorInfo | null {
  const lowerName = file.name.toLowerCase();
  const hasEpubExt = lowerName.endsWith('.epub');
  const validMime =
    file.type === '' ||
    file.type === 'application/epub+zip' ||
    file.type === 'application/octet-stream';

  if (!hasEpubExt || !validMime) {
    return {
      code: 'INVALID_FILE',
      message: `"${file.name}" is not a supported EPUB file. Please select a .epub file.`,
    };
  }
  if (file.size === 0) {
    return {
      code: 'CORRUPT_EPUB',
      message: `"${file.name}" is empty (0 bytes).`,
    };
  }
  if (file.size > MAX_RECOMMENDED_FILE_SIZE) {
    return {
      code: 'INVALID_FILE',
      message: `"${file.name}" exceeds the 200 MB browser import limit.`,
    };
  }
  return null;
}

let workerInstance: Worker | null = null;
let messageSeq = 0;

function getParseWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (!workerInstance) {
    try {
      workerInstance = new Worker(
        new URL('../workers/parseEpub.worker.ts', import.meta.url),
        { type: 'module' }
      );
    } catch {
      return null;
    }
  }
  return workerInstance;
}

/**
 * Parses and hashes an EPUB file off the main thread using a Web Worker.
 * Returns metadata, SHA-256 hash, and extracted cover bytes.
 */
export async function parseEpubFile(file: File): Promise<ParsedBookMetadata> {
  const validationError = validateEpubFile(file);
  if (validationError) {
    throw validationError;
  }

  const buffer = await file.arrayBuffer();
  const worker = getParseWorker();

  if (!worker) {
    const mod = await import('../workers/parseEpub.worker');
    return mod.parseEpubBuffer(buffer, file.name);
  }

  return new Promise<ParsedBookMetadata>((resolve, reject) => {
    const id = `parse-${++messageSeq}`;
    const onMessage = (event: MessageEvent<WorkerParseResponse>) => {
      if (event.data.id !== id) return;
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      if (event.data.ok) {
        resolve(event.data.data);
      } else {
        reject(event.data.error);
      }
    };
    const onError = () => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      reject({
        code: 'CORRUPT_EPUB',
        message: 'Failed to parse this EPUB file in the background worker.',
      } satisfies ParseErrorInfo);
    };

    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);

    const request: WorkerParseRequest = { id, buffer, fileName: file.name };
    worker.postMessage(request, [buffer]);
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function estimateReadingMinutes(percentage: number, totalLocations: number): {
  bookMinutesLeft: number;
  chapterMinutesLeft: number;
} {
  // Approximate 220 words per epub.js location (1024 chars ≈ 170-200 words) / 230 wpm
  const totalWords = Math.max(totalLocations, 10) * 180;
  const totalMinutes = Math.max(1, Math.round(totalWords / 230));
  const remainingFraction = Math.max(0, Math.min(1, 1 - percentage / 100));
  const bookMinutesLeft = Math.max(0, Math.round(totalMinutes * remainingFraction));
  // Estimate average chapter as ~1/12 of book
  const chapterMinutesLeft = Math.max(1, Math.round(Math.min(bookMinutesLeft, totalMinutes / 12)));
  return { bookMinutesLeft, chapterMinutesLeft };
}

export function formatMinutes(minutes: number): string {
  if (minutes <= 0) return 'Done';
  if (minutes < 60) return `${minutes} min left`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m left` : `${h}h left`;
}

