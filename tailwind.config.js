/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        serif: ['Georgia', 'Cambria', '"Times New Roman"', 'serif'],
        sans: ['system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'monospace'],
        dyslexic: ['"OpenDyslexic"', '"Comic Sans MS"', 'system-ui', 'sans-serif'],
      },
      colors: {
        surface: 'var(--bg-surface)',
        elevated: 'var(--bg-elevated)',
        subtle: 'var(--bg-subtle)',
        fg: 'var(--text-primary)',
        muted: 'var(--text-secondary)',
        border: 'var(--border-color)',
        accent: 'var(--accent-color)',
        'accent-hover': 'var(--accent-hover)',
      },
    },
  },
  plugins: [],
};

