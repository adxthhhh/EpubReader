# PROJECT.md

## Overview and Goals
**Folio** is an offline-capable EPUB 2 & EPUB 3 reader Progressive Web App with zero backend. Users import `.epub` files into IndexedDB, read in paginated or continuous scroll mode with customizable themes and typography, annotate with highlights/notes/bookmarks, search inside books, and export annotations — all entirely on-device and offline after first load.

## Current Status
Milestone 0 complete — Milestone 1 in progress (building Library & BookCard UI).

## Milestone Checklist
- [x] **Milestone 0 — Scaffold & Agent Memory**
  - [x] Create `PLAN.md`
  - [x] Create `AGENTS.md`, `PROJECT.md`, `SKILLS.md`
  - [x] Install dependencies & verify Vite/TS/Tailwind/PWA/Vitest config
  - [x] Initial git commit
- [ ] **Milestone 1 — Library & Persistence**
  - [x] IndexedDB schema (`src/lib/db.ts`) with versioned migrations
  - [x] Hashing (`src/lib/hash.ts`) and Web Worker (`src/workers/parseEpub.worker.ts`)
  - [x] EPUB validation, metadata/cover extraction, DRM detection (`src/lib/epub.ts`)
  - [x] `useLibraryStore` (import, duplicate detection, search, sort, delete with confirmation)
  - [ ] `Library` & `BookCard` UI (grid, progress bars, drag-and-drop, skeleton loaders, empty/error states)
  - [ ] Test with 3 sample EPUBs
- [ ] **Milestone 2 — Reader Core**
  - [ ] `useReaderStore`
  - [ ] `Reader` component (paginated & continuous scroll modes)
  - [ ] Navigation (click/tap zones, arrow keys, swipe, progress slider)
  - [ ] Auto-hiding chrome (tap center to toggle)
  - [ ] `TocDrawer` with nested chapters and active chapter highlight
  - [ ] Debounced CFI persistence & exact resume on reopen
  - [ ] Chapter title, percent complete, estimated time left (chapter & book)
  - [ ] Internal links, footnote popup preview (sanitized), safe external links
- [ ] **Milestone 3 — Themes & Typography**
  - [ ] `useSettingsStore` (persisted + optional per-book overrides)
  - [ ] `SettingsPanel` (live preview)
  - [ ] Font size, line height, margins, alignment, font family (serif, sans, dyslexia-friendly, monospace)
  - [ ] Themes: Light, Sepia, Dark, True Black (OLED), Follow System
  - [ ] Brightness overlay
- [ ] **Milestone 4 — Annotations & Export**
  - [ ] Selection menu: highlight (4 colors), add note, copy, look up
  - [ ] Render saved highlights on chapter load
  - [ ] Bookmarks (toggle + list view)
  - [ ] `AnnotationPanel` grouped by chapter, jump to location, edit/delete
  - [ ] Export annotations as Markdown and JSON (`src/lib/export.ts`)
- [ ] **Milestone 5 — Search, PWA & Performance**
  - [ ] `SearchPanel` full-text in-book search with snippets & jump-to-result
  - [ ] PWA manifest, icons, service worker offline caching
  - [ ] Accessibility & error boundary audit
- [ ] **Milestone 6 — Tests, README & Polish**
  - [ ] Vitest unit tests (db/hash/export/stores/components)
  - [ ] Playwright E2E smoke test
  - [ ] Nice-to-have: Web Speech API TTS (`src/lib/tts.ts`)
  - [ ] Complete `README.md`
  - [ ] Final production build & commit

## What Works Right Now
- Repository initialized with `PLAN.md`, `AGENTS.md`, `PROJECT.md`, `SKILLS.md`, and Vite/TS/Tailwind/ESLint/PWA configuration files.

## In Progress
- Installing npm dependencies for Milestone 0.

## Next Up
1. Finish Milestone 0 (verify build/typecheck, add minimal app shell + icons, commit).
2. Begin Milestone 1 (IndexedDB schema, Web Worker parser/hasher, Library UI).

## Known Bugs and Limitations
- None yet (initial scaffold).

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

## Test EPUBs Used and Results
- *None tested yet (scheduled for Milestone 1+).*

## Last Updated
- **Date**: 2026-12-19
- **By**: Antigravity (AI agent)
