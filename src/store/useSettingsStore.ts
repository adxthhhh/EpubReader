import { create } from 'zustand';
import {
  deleteBookOverride,
  getBookOverride,
  getSavedSettings,
  saveBookOverride,
  saveSettings,
} from '../lib/db';
import { resolveTheme } from '../lib/readerTheme';
import { DEFAULT_SETTINGS, type AppearanceSettings, type ResolvedTheme } from '../types';

interface SettingsState {
  global: AppearanceSettings;
  activeBookId: string | null;
  bookOverride: Partial<AppearanceSettings> | null;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  loadBookOverride: (bookId: string | null) => Promise<void>;
  updateSetting: <K extends keyof AppearanceSettings>(
    key: K,
    value: AppearanceSettings[K],
    scope?: 'global' | 'book'
  ) => Promise<void>;
  resetBookOverride: () => Promise<void>;
  getEffectiveSettings: () => AppearanceSettings;
  getResolvedTheme: () => ResolvedTheme;
}

function applyThemeToDocument(settings: AppearanceSettings): void {
  if (typeof document === 'undefined') return;
  const resolved = resolveTheme(settings.theme);
  document.documentElement.setAttribute('data-theme', resolved);
  if (resolved === 'dark' || resolved === 'oled') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  global: { ...DEFAULT_SETTINGS },
  activeBookId: null,
  bookOverride: null,
  hydrated: false,

  hydrate: async () => {
    try {
      const saved = await getSavedSettings();
      const merged = { ...DEFAULT_SETTINGS, ...(saved ?? {}) };
      set({ global: merged, hydrated: true });
      applyThemeToDocument(merged);
    } catch {
      set({ hydrated: true });
      applyThemeToDocument(DEFAULT_SETTINGS);
    }
  },

  loadBookOverride: async (bookId) => {
    if (!bookId) {
      set({ activeBookId: null, bookOverride: null });
      applyThemeToDocument(get().global);
      return;
    }
    const override = (await getBookOverride(bookId)) ?? null;
    set({ activeBookId: bookId, bookOverride: override });
    applyThemeToDocument(get().getEffectiveSettings());
  },

  updateSetting: async (key, value, scope = 'global') => {
    const { activeBookId, global, bookOverride } = get();
    if (scope === 'book' && activeBookId) {
      const nextOverride = { ...(bookOverride ?? {}), [key]: value };
      set({ bookOverride: nextOverride });
      applyThemeToDocument({ ...global, ...nextOverride });
      await saveBookOverride(activeBookId, nextOverride);
      return;
    }
    const nextGlobal = { ...global, [key]: value };
    set({ global: nextGlobal });
    applyThemeToDocument({ ...nextGlobal, ...(bookOverride ?? {}) });
    await saveSettings(nextGlobal);
  },

  resetBookOverride: async () => {
    const { activeBookId, global } = get();
    if (!activeBookId) return;
    set({ bookOverride: null });
    applyThemeToDocument(global);
    await deleteBookOverride(activeBookId);
  },

  getEffectiveSettings: () => {
    const { global, bookOverride } = get();
    return bookOverride ? { ...global, ...bookOverride } : global;
  },

  getResolvedTheme: () => {
    return resolveTheme(get().getEffectiveSettings().theme);
  },
}));

