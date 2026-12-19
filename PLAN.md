# EPUB Reader PWA — Implementation Plan

A polished, offline-capable, privacy-first EPUB 2 & EPUB 3 reader built as a Progressive Web App with zero backend.

## Architecture Decisions
- **Framework**: Vite + React 18 + TypeScript (strict mode)
- **EPUB Engine**: `epubjs` inside sandboxed iframes (default) with custom error boundaries and DRM detection
- **State**: Zustand stores (`useLibraryStore`, `useReaderStore`, `useSettingsStore`)
- **Storage**: IndexedDB via `idb` for books (raw Blob), covers, metadata, reading progress (CFI), bookmarks, highlights, notes, and settings
- **Off-main-thread work**: Web Worker (`src/workers/parseEpub.worker.ts`) for SHA-256 hashing and heavy ZIP/OPF metadata parsing so 50 MB+ files don't freeze the UI
- **Styling**: Tailwind CSS with CSS custom properties for themes (Light, Sepia, Dark, OLED Black, Follow System) and WCAG AA contrast
- **PWA**: `vite-plugin-pwa` with Workbox precaching, manifest, and custom app icons
- **Testing**: Vitest + React Testing Library for unit tests, Playwright for E2E smoke test

## Milestones

### Milestone 0 — Scaffold & Agent Memory
- Initialize git repo and Vite + React 18 + TypeScript + Tailwind + ESLint + Vitest + PWA setup
- Create `PLAN.md`, `AGENTS.md`, `PROJECT.md`, `SKILLS.md`
- Verify build/typecheck and commit Milestone 0

### Milestone 1 — Library & Persistence
- IndexedDB schema (`src/lib/db.ts`) with versioned migrations
- SHA-256 hashing (`src/lib/hash.ts`) and Web Worker (`src/workers/parseEpub.worker.ts`) for hashing and metadata/cover extraction
- `src/lib/epub.ts` helpers (validation, DRM detection, metadata fallback)
- `useLibraryStore` (import, duplicate detection, search, sort, delete with confirmation)
- `Library` and `BookCard` components with drag-and-drop multi-file import, skeleton loaders, progress bar, empty states, friendly errors
- Generate/download sample EPUBs and test importing

### Milestone 2 — Reader Core
- `useReaderStore` for open book, rendition state, CFI position, chapter, percent, time left, TOC
- `Reader` component with paginated and continuous scroll modes
- Navigation: left/right click/tap zones, arrow keys, touch swipe, progress slider
- Auto-hiding chrome (tap center to toggle)
- `TocDrawer` with nested chapters and active chapter highlight
- Debounced CFI persistence and exact resume on reopen
- Internal links, footnote popup preview (sanitized HTML), safe external links (`target="_blank" rel="noopener noreferrer"`)

### Milestone 3 — Appearance Settings
- `useSettingsStore` with persistence (and optional per-book overrides)
- `SettingsPanel` with live preview: font size, line height, margins, alignment, font family (serif, sans, OpenDyslexic-style/dyslexia-friendly, monospace)
- Themes: Light, Sepia, Dark, True Black (OLED), Follow System
- Brightness overlay slider
- Inject styles cleanly via `rendition.themes`

### Milestone 4 — Annotations & Export
- Text selection popover inside reader: highlight (4 colors), add note, copy, look up (dictionary link)
- Re-render highlights on chapter load using `rendition.annotations`
- Bookmarks (toggle current position + list view)
- `AnnotationPanel` grouped by chapter with jump-to-location, edit/delete note/highlight
- Export annotations as Markdown and JSON (`src/lib/export.ts`)

### Milestone 5 — Search, PWA & Performance
- `SearchPanel` for full-text in-book search with highlighted snippets and jump-to-result
- PWA manifest, icons (SVG/PNG), Workbox offline caching via `vite-plugin-pwa`
- Performance & accessibility pass (focus states, ARIA labels, `prefers-reduced-motion`, error boundaries)
- Verify offline build

### Milestone 6 — Tests, Nice-to-Have TTS & Polish
- Unit tests with Vitest + React Testing Library
- Playwright E2E smoke test (import -> read -> reload -> verify position)
- Optional TTS (`src/lib/tts.ts`) using Web Speech API (if clean and fast)
- Complete `README.md`, update `PROJECT.md` with known limitations and test results
- Final build, lint, typecheck, test pass, and commit

