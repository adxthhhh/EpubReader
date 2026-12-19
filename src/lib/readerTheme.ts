import type {
  AppearanceSettings,
  FontFamilyOption,
  ResolvedTheme,
  ThemeMode,
} from '../types';

export interface ThemePalette {
  bg: string;
  fg: string;
  muted: string;
  link: string;
}

export const THEME_PALETTES: Record<ResolvedTheme, ThemePalette> = {
  light: {
    bg: '#fafaf9',
    fg: '#1c1917',
    muted: '#57534e',
    link: '#b45309',
  },
  sepia: {
    bg: '#f4ecd8',
    fg: '#3b2f23',
    muted: '#685541',
    link: '#9a3412',
  },
  dark: {
    bg: '#18181b',
    fg: '#f4f4f5',
    muted: '#a1a1aa',
    link: '#f59e0b',
  },
  oled: {
    bg: '#000000',
    fg: '#e4e4e7',
    muted: '#a1a1aa',
    link: '#fbbf24',
  },
};

export const FONT_FAMILY_CSS: Record<FontFamilyOption, string> = {
  serif: 'Georgia, Cambria, "Times New Roman", Times, serif',
  sans: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  dyslexic: '"OpenDyslexic", "Comic Sans MS", "Trebuchet MS", system-ui, sans-serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
};

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode !== 'system') return mode;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function buildEpubThemeRules(settings: AppearanceSettings): Record<string, Record<string, string>> {
  const resolved = resolveTheme(settings.theme);
  const palette = THEME_PALETTES[resolved];
  const fontFamily = FONT_FAMILY_CSS[settings.fontFamily];
  const marginPx = `${settings.margin}px`;

  return {
    html: {
      background: `${palette.bg} !important`,
      color: `${palette.fg} !important`,
    },
    body: {
      background: `${palette.bg} !important`,
      color: `${palette.fg} !important`,
      'font-family': `${fontFamily} !important`,
      'font-size': `${settings.fontSize}px !important`,
      'line-height': `${settings.lineHeight} !important`,
      'text-align': `${settings.textAlign} !important`,
      'padding-left': `${marginPx} !important`,
      'padding-right': `${marginPx} !important`,
      'padding-top': '16px !important',
      'padding-bottom': '24px !important',
      'box-sizing': 'border-box !important',
    },
    'p, li, dd, dt, blockquote, td, th': {
      color: `${palette.fg} !important`,
      'font-family': `${fontFamily} !important`,
      'line-height': `${settings.lineHeight} !important`,
      'text-align': `${settings.textAlign} !important`,
    },
    'h1, h2, h3, h4, h5, h6': {
      color: `${palette.fg} !important`,
      'line-height': '1.3 !important',
    },
    a: {
      color: `${palette.link} !important`,
    },
    img: {
      'max-width': '100% !important',
      height: 'auto !important',
    },
  };
}

