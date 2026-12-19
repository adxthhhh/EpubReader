# Folio — Offline EPUB Reader PWA

A polished, offline-capable, privacy-first **EPUB 2 & EPUB 3** reader built as a Progressive Web App. There is no backend — your books, covers, reading progress, bookmarks, highlights, notes, and settings stay entirely on your device in IndexedDB.

## Features

### Library
- Import `.epub` files via file picker or drag-and-drop (multiple at once)
- Background Web Worker (`parseEpub.worker.ts`) for SHA-256 hashing and metadata/cover extraction so large (50 MB+) files stay responsive
- Duplicate detection by SHA-256 hash
- DRM detection (`META-INF/encryption.xml` / `rights.xml`) with friendly error messages (allows standard IDPF/Adobe font obfuscation; never attempts to bypass DRM)
- Cover grid with reading progress bars, search, sort (recently read, title, author, date added), skeleton loaders, empty states, and delete confirmation dialog

### Reader
- Two reading modes: **Paginated** and **Continuous Scroll**
- Navigation: click/tap left & right zones, arrow keys (`ArrowLeft`/`ArrowRight`, `PageUp`/`PageDown`), touch swipe, and progress slider
- Auto-hiding top/bottom chrome with center toggle
- Nested **Table of Contents** drawer with active chapter highlight
- Exact resume using EPUB **CFI** (debounced save + flush on tab hide/unload)
- Chapter title, percent complete, and estimated time left in chapter and book
- Internal links, sanitized footnote popup previews (`DOMPurify`), and safe external links (`noopener noreferrer`)
- Read-aloud toggle using the Web Speech API (`src/lib/tts.ts`)

### Appearance Settings (Live Preview & Persisted)
- Themes: **Light**, **Sepia**, **Dark**, **True Black (OLED)**, and **Follow System**
- Font families: Serif, Sans, Dyslexia-friendly (OpenDyslexic stack), and Monospace
- Font size, line height, margins, text alignment (left / justify)
- Brightness overlay
- Global or per-book override toggle

### Annotations & Export
- Text selection popover: highlight (4 colors: yellow, green, blue, pink), add note, copy, look up (Wiktionary)
- Highlights re-rendered on chapter load via `rendition.annotations`
- Bookmarks with list view and quick toggle
- Notes & Highlights panel grouped by chapter with click-to-jump, edit, and delete
- Export annotations & bookmarks as **Markdown** and **JSON**

### Search & Offline PWA
- Full-text in-book search with highlighted snippets and jump-to-result
- Service worker precaching and installable manifest via `vite-plugin-pwa`
- Works offline after first load

## Tech Stack
- Vite + React 18 + TypeScript (strict mode)
- `epubjs` (sandboxed iframe rendering, `allowScriptedContent: false`)
- `jszip` (worker-side ZIP/OPF/DRM parsing)
- Zustand (`useLibraryStore`, `useReaderStore`, `useSettingsStore`)
- Tailwind CSS with CSS custom properties
- IndexedDB via `idb`
- `dompurify` for HTML sanitization outside the iframe
- `vite-plugin-pwa` (Workbox)
- Vitest + React Testing Library & Playwright smoke test

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Typecheck, lint, and run unit tests
npm run typecheck
npm run lint
npm test

# Build production bundle (includes service worker & manifest)
npm run build

# Preview production build locally
npm run preview
```

### E2E Smoke Test (Playwright)
`@playwright/test` is optional to keep the base install lightweight. To run the smoke test in `e2e/smoke.spec.ts`:
```bash
npm install -D @playwright/test
npx playwright install chromium
npm run build
npm run test:e2e
```

## Security & Robustness
- Book content is rendered inside `epub.js`'s sandboxed iframe with `allowScriptedContent: false`.
- HTML displayed outside the iframe (e.g. footnote popups) is sanitized with `DOMPurify`.
- File type and size are validated before parsing.
- Top-level React `ErrorBoundary` prevents malformed books from crashing the app.

## Known Limitations
- Very large EPUBs (50 MB+) may take a few seconds during initial `book.locations.generate(1024)` for exact percentage scrubbing; locations are cached in IndexedDB after the first run.
- OpenDyslexic font uses the local/system font stack if installed; no large webfont is bundled to keep offline precache size small.
- Playwright browser binaries and `@playwright/test` are not pre-installed in the repo's `node_modules`.
- Manual testing against 3 real Project Gutenberg EPUBs is pending an environment with external network access.
- Nice-to-have items (reading statistics, full zip library backup, keyboard shortcut cheat sheet, tags/collections) are not yet implemented.

