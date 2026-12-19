# AGENTS.md

## Project Overview
**Folio** is a polished, offline-capable, privacy-first EPUB 2 and EPUB 3 reader built as a Progressive Web App (PWA). There is no backend: books, covers, reading progress (EPUB CFIs), bookmarks, highlights, notes, and appearance settings are stored entirely on the user's device in IndexedDB. Parsing and hashing run off the main thread in a Web Worker so large files (50 MB+) stay responsive.

## Tech Stack
- **Vite** `^6.1.0` + **React** `^18.3.1` + **TypeScript** `^5.7.3` (strict mode)
- **epub.js** (`epubjs` `^0.3.93`) for parsing and rendering EPUB 2 & EPUB 3 inside sandboxed iframes
- **JSZip** (`jszip` `^3.10.1`) for fast worker-side ZIP/OPF/DRM inspection
- **Zustand** `^5.0.3` for state management
- **Tailwind CSS** `^3.4.17` with CSS custom properties for theming
- **IndexedDB** via **`idb`** `^8.0.2`
- **DOMPurify** `^3.2.4` for sanitizing any HTML displayed outside the reader iframe (e.g. footnotes, descriptions)
- **Lucide React** (`lucide-react` `^0.475.0`) for icons
- **vite-plugin-pwa** `^0.21.1` for service worker, offline precaching, and installability
- **Vitest** `^3.0.5` + **React Testing Library** `^16.2.0` for unit tests
- **Playwright** (`@playwright/test`) for end-to-end smoke test

## Commands
- `npm install` — install dependencies
- `npm run dev` — start Vite dev server
- `npm run typecheck` — run `tsc --noEmit`
- `npm run lint` — run ESLint across `src/`
- `npm test` — run Vitest unit tests once (`vitest run`)
- `npm run test:watch` — run Vitest in watch mode
- `npm run build` — typecheck and build production bundle to `dist/`
- `npm run preview` — preview the production build locally
- `npm run test:e2e` — run Playwright E2E smoke test

## Folder Structure
```text
src/
  components/       # Focused UI components (Library, BookCard, Reader, TocDrawer, SettingsPanel, AnnotationPanel, SearchPanel, ConfirmDialog, ErrorBoundary, etc.)
  lib/              # Framework-agnostic helpers (db.ts, epub.ts, hash.ts, export.ts, tts.ts, sanitize.ts)
  store/            # Zustand stores (useLibraryStore.ts, useReaderStore.ts, useSettingsStore.ts)
  types/            # Shared TypeScript interfaces and ambient declarations (epubjs extensions, DB schema types)
  workers/          # Web Workers (parseEpub.worker.ts)
  styles/           # Tailwind entrypoint and theme CSS variables
  tests/            # Vitest setup and unit tests
e2e/                # Playwright smoke test
public/             # Static assets, favicon.svg, PWA PNG icons
samples/            # Local sample EPUBs for manual/E2E testing (gitignored *.epub)
```

## Coding Conventions
- **TypeScript strict mode**: no implicit `any`, no explicit `any` (`@typescript-eslint/no-explicit-any: error`), handle `null`/`undefined` explicitly.
- **Small, focused files**: keep components and helpers single-responsibility.
- **Naming**: PascalCase for React components and types/interfaces, camelCase for functions/variables/hooks, `use*Store.ts` for Zustand stores.
- **State management**: Keep async IndexedDB calls in stores or `src/lib/*`. Keep UI components declarative.
- **Security**: Always keep `epub.js` book content inside its sandboxed iframe. Never execute scripts from EPUBs. Always sanitize any HTML rendered outside the iframe using `DOMPurify`. Validate file type and size before parsing.
- **Accessibility**: Semantic HTML, ARIA labels on icon buttons, keyboard navigation, visible focus rings, respect `prefers-reduced-motion`, WCAG AA contrast across all themes.

## Hard Rules
- Never commit secrets, API keys, or `.env` files.
- Never attempt to bypass DRM. Detect DRM (`META-INF/encryption.xml` with encrypted content/rights) and display a clear, friendly error.
- Never delete user data without explicit confirmation in the UI.
- Do not add dependencies without recording the dependency and reason in `PROJECT.md`'s Decisions Log.

## Workflow Rules
1. Read `PROJECT.md` and `SKILLS.md` before starting any task.
2. Work one milestone at a time in order.
3. Run `npm run lint`, `npm run typecheck`, and `npm test` before every commit.
4. Use clear Conventional Commit messages (e.g. `feat(library): add drag-and-drop import`).
5. Update `PROJECT.md` at the end of every task or milestone — never leave it stale.

## Definition of Done (Per Task)
- Feature works as specified with proper empty, loading, and error states.
- Zero TypeScript errors (`npm run typecheck`), zero lint errors (`npm run lint`).
- Relevant unit tests pass (`npm test`).
- `npm run build` succeeds for milestone completions.
- `PROJECT.md` updated and changes committed.

