# SKILLS.md

Reusable playbooks for recurring tasks in the **Folio** EPUB Reader repo.

---

## 1. Import and Parse an EPUB (Worker)
- **When to use**: Changing how `.epub` files are validated, hashed, checked for DRM, or have metadata/covers extracted during import.
- **Steps**:
  1. Validate the `File` in `src/lib/epub.ts` (extension/MIME and non-empty / max size warning).
  2. Post the `ArrayBuffer` (transferable) to `src/workers/parseEpub.worker.ts`.
  3. Inside the worker:
     - Compute SHA-256 hex digest using `crypto.subtle.digest('SHA-256', buffer)`.
     - Open the ZIP with `JSZip.loadAsync(buffer)`.
     - Check `META-INF/encryption.xml` for encrypted content (skip standard font obfuscation IDPF/Adobe font algorithms). If DRM is detected, return `{ ok: false, error: { code: 'DRM_PROTECTED', ... } }`.
     - Parse `META-INF/container.xml` to locate the OPF file path.
     - Parse OPF XML for `title`, `creator`, `language`, `description`, `identifier`, and cover item href (check EPUB 3 `properties="cover-image"` and EPUB 2 `<meta name="cover" content="..."/>`).
     - Extract cover bytes as a `Blob` (with MIME type).
  4. Return metadata + hash + cover blob to `useLibraryStore`.
  5. Check `db.getBookByHash(hash)` to prevent duplicates.
- **Gotchas**:
  - `DOMParser` is NOT available in Web Workers! Use a small regex/XML helper inside the worker, or keep `JSZip` + lightweight XML parsing pure-JS.
  - EPUB paths inside the ZIP may be URL-encoded (`%20`) or use relative segments (`../images/cover.jpg`). Resolve them relative to the OPF directory.
- **Example**:
  ```ts
  const hash = await sha256Hex(buffer);
  const existing = await getBookByHash(hash);
  if (existing) throw new DuplicateBookError(existing.title);
  ```

---

## 2. Render a Book with epub.js
- **When to use**: Modifying `Reader.tsx` layout, paginated vs scrolled mode, or iframe lifecycle.
- **Steps**:
  1. Retrieve the book `Blob` from IndexedDB (`getBookBlob(bookId)`).
  2. Pass `await blob.arrayBuffer()` to `ePub(buffer)`.
  3. Call `book.renderTo(containerEl, { width: '100%', height: '100%', flow, spread: 'none', allowScriptedContent: false })`.
  4. Register themes and apply current typography settings via `rendition.themes`.
  5. Call `rendition.display(savedCfi || undefined)`.
  6. Always clean up with `rendition.destroy()` and `book.destroy()` on unmount or book switch.
- **Gotchas**:
  - React 18 StrictMode double-mounts effects in dev: guard against stale async callbacks with a `cancelled` boolean or cleanup ref.
  - For continuous scroll, set `flow: 'scrolled-doc'` (or `'scrolled'`) and `manager: 'continuous'`. For paginated, use `flow: 'paginated'` and `manager: 'default'`.
  - Keep `allowScriptedContent: false` so book scripts never execute inside the sandboxed iframe.
- **Example**:
  ```ts
  const rendition = book.renderTo(el, {
    width: '100%',
    height: '100%',
    flow: settings.flowMode === 'scroll' ? 'scrolled-doc' : 'paginated',
    manager: settings.flowMode === 'scroll' ? 'continuous' : 'default',
    allowScriptedContent: false,
  });
  ```

---

## 3. Save and Restore Reading Position Using CFI
- **When to use**: Modifying progress tracking, page-turn handlers, or resume behavior.
- **Steps**:
  1. After `book.ready`, generate or load cached locations (`book.locations.generate(1024)`). Store locations JSON in IndexedDB so subsequent opens are instant.
  2. Subscribe to `rendition.on('relocated', location => ...)`.
  3. Extract `location.start.cfi`, `location.start.href`, and compute percentage via `book.locations.percentageFromCfi(cfi)` (fallback to `location.start.percentage`).
  4. Debounce writes (~400ms) to IndexedDB `progress` store (`saveProgress`).
  5. On reopen, pass `progress.cfi` directly to `rendition.display(progress.cfi)`.
- **Gotchas**:
  - `book.locations.generate()` can be slow on large books; run asynchronously after the first page renders and cache the serialized JSON per book.
  - Flush pending debounced progress save on `visibilitychange` (hidden) and `beforeunload` so closing the tab immediately after turning a page doesn't lose position.

---

## 4. Add or Change a Theme or Font Setting End to End
- **When to use**: Adding a new theme palette, font family, margin/line-height/alignment option, or per-book override.
- **Steps**:
  1. Update types and defaults in `src/types/index.ts` and `src/store/useSettingsStore.ts`.
  2. Add CSS custom properties for the app chrome in `src/styles/index.css` (ensure WCAG AA contrast ≥ 4.5:1).
  3. Map the theme/font values in `src/lib/readerTheme.ts` (applied via `rendition.themes.register()` / `rendition.themes.default()` / `rendition.themes.fontSize()`).
  4. Add the control to `src/components/SettingsPanel.tsx` with proper ARIA labels.
  5. Verify live update in both paginated and scroll modes.
- **Gotchas**:
  - `epub.js` injects theme rules into the iframe; use `!important` sparingly on `body`/`p` color and background so book-level inline styles don't break dark mode contrast.

---

## 5. Add a Highlight or Note
- **When to use**: Changing text selection handling, highlight colors, notes, or annotation rendering.
- **Steps**:
  1. Listen to `rendition.on('selected', (cfiRange, contents) => ...)`.
  2. Capture selected text via `contents.window.getSelection()?.toString()` and bounding rect adjusted by the iframe's offset for positioning the popover.
  3. Save the annotation record (`id`, `bookId`, `cfiRange`, `text`, `note`, `color`, `chapterHref`, `chapterTitle`, `createdAt`, `updatedAt`) to IndexedDB.
  4. Call `rendition.annotations.highlight(cfiRange, { id }, onClick, 'folio-hl', { fill, 'fill-opacity': '0.35' })`.
  5. On `rendition.on('rendered', ...)`, re-apply all highlights for the book so reloaded chapters display them.
- **Gotchas**:
  - Always sanitize or render notes as plain text in React.
  - Guard against empty/whitespace-only selections.

---

## 6. Add an IndexedDB Schema Change Safely
- **When to use**: Adding a new object store or index in `src/lib/db.ts`.
- **Steps**:
  1. Increment `DB_VERSION` in `src/lib/db.ts`.
  2. Update the `FolioDBSchema` TypeScript interface.
  3. Inside `upgrade(db, oldVersion, _newVersion, tx)`, add conditional blocks `if (oldVersion < N)` to create new stores/indexes without destroying existing data.
  4. Update unit tests to verify the new store/index works cleanly.
- **Gotchas**:
  - Never delete an existing object store or clear user data during a schema bump.

---

## 7. Debug a Malformed or DRM-Protected EPUB
- **When to use**: A book fails to import, displays a blank page, or throws inside `epub.js`.
- **Steps**:
  1. Inspect `META-INF/encryption.xml` inside the archive to distinguish DRM (Adobe ADEPT, FairPlay, etc.) from font obfuscation (`http://www.idpf.org/2008/embedding`, `http://ns.adobe.com/pdf/enc#RC`).
  2. Check `META-INF/container.xml` exists and points to a valid `.opf` path.
  3. Wrap `book.ready` and `rendition.display()` in `try/catch` and surface friendly UI messages through `ErrorBoundary` or the reader error state.
  4. Log structured diagnostics to `console.warn` during development without leaking raw stack traces to the user.

---

## 8. Test a New Feature
- **When to use**: Completing any task or milestone.
- **Steps**:
  1. Write/update focused Vitest unit tests in `src/tests/`.
  2. Run `npm run typecheck`, `npm run lint`, and `npm test`.
  3. Run `npm run build` for milestone completions.
  4. Test against sample EPUBs in `samples/` (including one with images and one with nested TOC).
- **Gotchas**:
  - In jsdom tests, mock `URL.createObjectURL`, `ResizeObserver`, and IndexedDB if needed.

---

## 9. Update PROJECT.md and Commit Properly
- **When to use**: End of every task or milestone.
- **Steps**:
  1. Update `PROJECT.md`: Current status, milestone checkboxes, What works right now, In progress, Next up, Known bugs/limitations, Decisions log, Test EPUB results, Last updated date.
  2. Stage changes and verify `git status` / `git diff --staged`.
  3. Commit with a Conventional Commit message (e.g., `chore: scaffold repo and agent memory files`).

