import { useState } from 'react';
import {
  AlignJustify,
  AlignLeft,
  BookOpen,
  RotateCcw,
  ScrollText,
  Sun,
  X,
} from 'lucide-react';
import { useSettingsStore } from '../store/useSettingsStore';
import type {
  AppearanceSettings,
  FontFamilyOption,
  TextAlignOption,
  ThemeMode,
} from '../types';

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
}

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; swatch: string }> = [
  { id: 'light', label: 'Light', swatch: 'bg-[#fafaf9] border-stone-300' },
  { id: 'sepia', label: 'Sepia', swatch: 'bg-[#f4ecd8] border-amber-300' },
  { id: 'dark', label: 'Dark', swatch: 'bg-[#18181b] border-zinc-600' },
  { id: 'oled', label: 'OLED', swatch: 'bg-black border-zinc-700' },
  {
    id: 'system',
    label: 'System',
    swatch: 'bg-gradient-to-br from-[#fafaf9] to-[#18181b] border-zinc-400',
  },
];

const FONT_OPTIONS: Array<{ id: FontFamilyOption; label: string; className: string }> = [
  { id: 'serif', label: 'Serif', className: 'font-serif' },
  { id: 'sans', label: 'Sans', className: 'font-sans' },
  { id: 'dyslexic', label: 'Dyslexic', className: 'font-dyslexic' },
  { id: 'mono', label: 'Mono', className: 'font-mono' },
];

export function SettingsPanel({ open, onClose }: SettingsPanelProps) {
  const [scope, setScope] = useState<'global' | 'book'>('global');
  const getEffectiveSettings = useSettingsStore((s) => s.getEffectiveSettings);
  const bookOverride = useSettingsStore((s) => s.bookOverride);
  const updateSetting = useSettingsStore((s) => s.updateSetting);
  const resetBookOverride = useSettingsStore((s) => s.resetBookOverride);

  if (!open) return null;

  const settings = getEffectiveSettings();
  const hasOverride = bookOverride !== null && Object.keys(bookOverride).length > 0;

  const set = <K extends keyof AppearanceSettings>(key: K, value: AppearanceSettings[K]) => {
    void updateSetting(key, value, scope);
  };

  return (
    <aside
      aria-label="Appearance settings"
      className="fixed inset-y-0 right-0 z-40 flex w-80 max-w-[90vw] flex-col border-l border-border bg-elevated text-fg shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
        <h2 className="text-sm font-semibold">Appearance</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close appearance settings"
          className="rounded-md p-1.5 text-muted hover:bg-subtle hover:text-fg"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto p-4">
        {/* Scope toggle */}
        <div className="flex items-center justify-between rounded-lg bg-subtle p-1">
          <button
            type="button"
            onClick={() => setScope('global')}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${
              scope === 'global'
                ? 'bg-elevated text-fg shadow-sm'
                : 'text-muted hover:text-fg'
            }`}
          >
            All books
          </button>
          <button
            type="button"
            onClick={() => setScope('book')}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${
              scope === 'book'
                ? 'bg-elevated text-fg shadow-sm'
                : 'text-muted hover:text-fg'
            }`}
          >
            This book only
          </button>
        </div>

        {/* Reading mode */}
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
            Reading mode
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => set('flowMode', 'paginated')}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                settings.flowMode === 'paginated'
                  ? 'border-accent bg-accent/10 text-accent'
                  : 'border-border hover:bg-subtle'
              }`}
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Paginated
            </button>
            <button
              type="button"
              onClick={() => set('flowMode', 'scroll')}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                settings.flowMode === 'scroll'
                  ? 'border-accent bg-accent/10 text-accent'
                  : 'border-border hover:bg-subtle'
              }`}
            >
              <ScrollText className="h-4 w-4" aria-hidden="true" />
              Scroll
            </button>
          </div>
        </section>

        {/* Themes */}
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
            Theme
          </h3>
          <div className="grid grid-cols-5 gap-2">
            {THEME_OPTIONS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => set('theme', t.id)}
                aria-label={`${t.label} theme`}
                aria-pressed={settings.theme === t.id}
                className="flex flex-col items-center gap-1"
              >
                <span
                  className={`h-9 w-9 rounded-full border-2 transition ${t.swatch} ${
                    settings.theme === t.id ? 'ring-2 ring-accent ring-offset-2 ring-offset-elevated' : ''
                  }`}
                />
                <span className="text-[10px] text-muted">{t.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Font family */}
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
            Font
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {FONT_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => set('fontFamily', f.id)}
                aria-pressed={settings.fontFamily === f.id}
                className={`rounded-lg border px-3 py-2 text-sm transition ${f.className} ${
                  settings.fontFamily === f.id
                    ? 'border-accent bg-accent/10 text-accent'
                    : 'border-border hover:bg-subtle'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </section>

        {/* Font size */}
        <section>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="font-size-slider"
              className="text-xs font-semibold uppercase tracking-wide text-muted"
            >
              Font size
            </label>
            <span className="text-xs font-medium">{settings.fontSize} px</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => set('fontSize', Math.max(12, settings.fontSize - 1))}
              aria-label="Decrease font size"
              className="rounded-md border border-border px-2.5 py-1 text-xs font-semibold hover:bg-subtle"
            >
              A−
            </button>
            <input
              id="font-size-slider"
              type="range"
              min={12}
              max={32}
              step={1}
              value={settings.fontSize}
              onChange={(e) => set('fontSize', Number(e.target.value))}
              className="flex-1 accent-[var(--accent-color)]"
            />
            <button
              type="button"
              onClick={() => set('fontSize', Math.min(32, settings.fontSize + 1))}
              aria-label="Increase font size"
              className="rounded-md border border-border px-2.5 py-1 text-sm font-semibold hover:bg-subtle"
            >
              A+
            </button>
          </div>
        </section>

        {/* Line height */}
        <section>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="line-height-slider"
              className="text-xs font-semibold uppercase tracking-wide text-muted"
            >
              Line height
            </label>
            <span className="text-xs font-medium">{settings.lineHeight.toFixed(2)}</span>
          </div>
          <input
            id="line-height-slider"
            type="range"
            min={1.2}
            max={2.2}
            step={0.05}
            value={settings.lineHeight}
            onChange={(e) => set('lineHeight', Number(e.target.value))}
            className="w-full accent-[var(--accent-color)]"
          />
        </section>

        {/* Margins */}
        <section>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="margin-slider"
              className="text-xs font-semibold uppercase tracking-wide text-muted"
            >
              Margins
            </label>
            <span className="text-xs font-medium">{settings.margin} px</span>
          </div>
          <input
            id="margin-slider"
            type="range"
            min={12}
            max={80}
            step={4}
            value={settings.margin}
            onChange={(e) => set('margin', Number(e.target.value))}
            className="w-full accent-[var(--accent-color)]"
          />
        </section>

        {/* Alignment */}
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
            Alignment
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {(['left', 'justify'] as TextAlignOption[]).map((align) => (
              <button
                key={align}
                type="button"
                onClick={() => set('textAlign', align)}
                aria-pressed={settings.textAlign === align}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm capitalize transition ${
                  settings.textAlign === align
                    ? 'border-accent bg-accent/10 text-accent'
                    : 'border-border hover:bg-subtle'
                }`}
              >
                {align === 'left' ? (
                  <AlignLeft className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <AlignJustify className="h-4 w-4" aria-hidden="true" />
                )}
                {align}
              </button>
            ))}
          </div>
        </section>

        {/* Brightness */}
        <section>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="brightness-slider"
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted"
            >
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              Brightness
            </label>
            <span className="text-xs font-medium">{Math.round(settings.brightness * 100)}%</span>
          </div>
          <input
            id="brightness-slider"
            type="range"
            min={0.5}
            max={1}
            step={0.05}
            value={settings.brightness}
            onChange={(e) => set('brightness', Number(e.target.value))}
            className="w-full accent-[var(--accent-color)]"
          />
        </section>

        {hasOverride && (
          <button
            type="button"
            onClick={() => void resetBookOverride()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-border py-2 text-xs font-medium text-muted transition hover:bg-subtle hover:text-fg"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset per-book overrides
          </button>
        )}
      </div>
    </aside>
  );
}

