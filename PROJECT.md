# PROJECT.md

## Overview and Goals
**Folio** is an offline-capable EPUB 2 & EPUB 3 reader Progressive Web App with zero backend. Users import `.epub` files into IndexedDB, read in paginated or continuous scroll mode with customizable themes and typography, annotate with highlights/notes/bookmarks, search inside books, and export annotations — all entirely on-device and offline after first load.

## Current Status
Milestones 0–6 complete — production build, PWA service worker, typecheck, lint, and 15/15 Vitest unit tests passing. Ready for manual browser testing with real sample EPUBs and Playwright E2E run.

## Milestone Checklist
- [x] **Milestone 0 — Scaffold & Agent Memory**
  - [x] Create `PLAN.md`
  - [x] Create `AGENTS.md`, `PROJECT.md`, `SKILLS.md`
  - [x] Install dependencies & verify Vite/TS/Tailwind/PWA/Vitest config
  - [x] Initial git commit
- [x] **Milestone 1 — Library & Persistence**
  - [x] IndexedDB schema (`src/lib/db.ts`) with versioned migrations
  - [x] Hashing (`src/lib/hash.ts`) and Web Worker (`src/workers/parseEpub.worker.ts`)
  - [x] EPUB validation, metadata/cover extraction, DRM detection (`src/lib/epub.ts`)
  - [x] `useLibraryStore` (import, duplicate detection, search, sort, delete with confirmation)
  - [x] `Library` & `BookCard` UI (grid, progress bars, drag-and-drop, skeleton loaders, empty/error states)
  - [ ] Manual test with 3 real Project Gutenberg EPUBs in browser (synthetic EPUB 3 worker tests pass)
- [x] **Milestone 2 — Reader Core**
  - [x] `useReaderStore`
  - [x] `Reader` component (paginated & continuous scroll modes)
  - [x] Navigation (click/tap zones, arrow keys, swipe, progress slider)
  - [x] Auto-hiding chrome (toggle control)
  - [x] `TocDrawer` with nested chapters and active chapter highlight
  - [x] Debounced CFI persistence & exact resume on reopen
  - [x] Chapter title, percent complete, estimated time left (chapter & book)
  - [x] Internal links, footnote popup preview (sanitized with DOMPurify), safe external links
- [x] **Milestone 3 — Themes & Typography**
  - [x] `useSettingsStore` (persisted + per-book overrides)
  - [x] `SettingsPanel` (live preview)
  - [x] Font size, line height, margins, alignment, font family (serif, sans, dyslexia-friendly, monospace)
  - [x] Themes: Light, Sepia, Dark, True Black (OLED), Follow System
  - [x] Brightness overlay
- [x] **Milestone 4 — Annotations & Export**
  - [x] Selection menu: highlight (4 colors), add note, copy, look up
  - [x] Render saved highlights on chapter load
  - [x] Bookmarks (toggle + list view)
  - [x] `AnnotationPanel` grouped by chapter, jump to location, edit/delete
  - [x] Export annotations as Markdown and JSON (`src/lib/export.ts`)
- [x] **Milestone 5 — Search, PWA & Performance**
  - [x] `SearchPanel` full-text in-book search with snippets & jump-to-result
  - [x] PWA manifest, icons (`favicon.svg`, `icon-192.png`, `icon-512.png`), service worker offline caching (`dist/sw.js`)
  - [x] Accessibility & error boundary audit
- [x] **Milestone 6 — Tests, README & Polish**
  - [x] Vitest unit tests (`epub.test.ts`, `export.test.ts`, `worker.test.ts`, `components.test.tsx`) — 15/15 passing
  - [x] Playwright E2E smoke test written (`e2e/smoke.spec.ts`, `playwright.config.ts`)
  - [x] Nice-to-have: Web Speech API TTS (`src/lib/tts.ts`)
  - [x] Complete `README.md`
  - [x] Final production build & commit

## What Works Right Now
- Full Library flow: multi-file picker & drag-and-drop import, SHA-256 duplicate detection, worker-based parsing & DRM detection, cover extraction, IndexedDB persistence, search/sort, delete confirmation dialog, skeleton loaders, empty/error states.
- Full Reader flow: paginated & scroll modes, tap/click zones, arrow keys, swipe, progress slider, auto-hiding chrome, nested `TocDrawer`, debounced CFI save/flush & resume, chapter title / percent / time left, sanitized footnote popups, safe external links, optional Web Speech API read-aloud.
- Appearance settings: Light/Sepia/Dark/OLED/System themes, font family/size/line-height/margins/alignment, brightness overlay, global or per-book overrides.
- Annotations & Export: 4-color highlights, notes, copy, Wiktionary lookup, bookmarks, chapter-grouped `AnnotationPanel`, Markdown & JSON export.
- In-book full-text search with highlighted snippets and jump-to-result.
- Production PWA build generates `dist/sw.js`, `dist/manifest.webmanifest`, and precaches 13 entries (835.31 KiB).

## In Progress
- None — ready for final commit.

## Next Up
1. Manually test with 3 real Project Gutenberg EPUBs (including images and nested TOC) in a browser.
2. Run Lighthouse audit (PWA & Accessibility) and Playwright E2E smoke test (`npm install -D @playwright/test && npx playwright install chromium && npm run test:e2e`).
3. Optional nice-to-haves: reading statistics, zip library backup, keyboard shortcut cheat sheet, tags/collections.

## Known Bugs and Limitations
- Large EPUBs (50 MB+) may take a few seconds during initial `book.locations.generate(1024)`; locations are cached in IndexedDB after the first run.
- OpenDyslexic uses a local/system font stack rather than bundling a large webfont binary.
- `@playwright/test` and Playwright browsers are not installed in `node_modules` by default.
- Manual testing with external Project Gutenberg EPUBs and Lighthouse scoring have not yet been executed in this environment.
- Main JS bundle chunk is ~617 kB (191 kB gzipped) due to `epubjs`; can be code-split with dynamic `import()` if desired.

## Decisions Log
| Date | Decision | Reason |
| --- | --- | --- |
| 2026-12-19 | Use `epubjs` (`^0.3.93`) | Mature client-side EPUB 2/3 parser and CFI-based renderer with sandboxed iframe support by default. |
| 2026-12-19 | Use `idb` (`^8.0.2`) for IndexedDB | Lightweight, strongly typed wrapper over native IndexedDB with clean versioned upgrade hooks. |
| 2026-12-19 | Add `jszip` (`^3.10.1`) | Needed inside the Web Worker to read `META-INF/container.xml`, `META-INF/encryption.xml` (DRM check), OPF metadata, and cover images without DOM dependency or freezing the UI. |
| 2026-12-19 | Add `dompurify` (`^3.2.4`) | Sanitize any HTML extracted from EPUBs (footnotes, book descriptions) before rendering outside the sandboxed iframe. |
| 2026-12-19 | Add `lucide-react` (`^0.475.0`) | Clean, accessible, tree-shakable SVG icons with minimal bundle footprint. |
| 2026-12-19 | Use Tailwind CSS v3 + CSS variables | Stable PostCSS integration with Vite and instant theme switching across Light/Sepia/Dark/OLED. |
| 2026-12-19 | Use Web Worker for hashing & metadata extraction | Keeps UI responsive when importing large (50 MB+) EPUB files. |
| 2026-12-19 | Keep `@playwright/test` out of default `node_modules` | Avoids downloading large browser binaries during base install; smoke test and `playwright.config.ts` are ready to run. |

## Test EPUBs Used and Results
- **Synthetic EPUB 3 (`odyssey.epub`)** in `src/tests/worker.test.ts`: PASS — metadata, SHA-256 hash, PNG cover extracted.
- **Synthetic EPUB 3 with IDPF font obfuscation (`fonts.epub`)**: PASS — allowed without false DRM positive.
- **Synthetic DRM EPUB (`locked.epub`)**: PASS — rejected with `DRM_PROTECTED`.
- **Corrupt non-ZIP buffer (`broken.epub`)**: PASS — rejected with `CORRUPT_EPUB`.

## Last Updated
- **Date**: 2026-12-19
- **By**: Antigravity (AI agent)
