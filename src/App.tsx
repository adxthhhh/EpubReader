import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Library } from './components/Library';
import { Reader } from './components/Reader';
import { useLibraryStore } from './store/useLibraryStore';
import { useSettingsStore } from './store/useSettingsStore';

export default function App() {
  const [openBookId, setOpenBookId] = useState<string | null>(null);
  const hydrateSettings = useSettingsStore((s) => s.hydrate);
  const books = useLibraryStore((s) => s.books);

  useEffect(() => {
    void hydrateSettings();
  }, [hydrateSettings]);

  const activeBook = openBookId ? books.find((b) => b.id === openBookId) ?? null : null;

  return (
    <ErrorBoundary
      fallbackTitle="Folio encountered an unexpected error"
      onReset={() => setOpenBookId(null)}
    >
      {activeBook ? (
        <Reader book={activeBook} onBack={() => setOpenBookId(null)} />
      ) : (
        <Library onOpenBook={setOpenBookId} />
      )}
    </ErrorBoundary>
  );
}
