import { create } from 'zustand';

/**
 * Per-device display preferences (theme, text size, bold text).
 * Kept in localStorage rather than the IndexedDB data so the theme can be
 * applied before first paint (see the inline script in index.html — keep the
 * key and attribute names in sync with it).
 */

export type ThemePref = 'dark' | 'light' | 'steel' | 'system';

export interface DisplayPrefs {
  theme: ThemePref;
  /** Multiplier applied to every font size (CSS var --ts). */
  textScale: number;
  boldText: boolean;
  /** Opaque glass with no blur (CSS: html[data-solid]). */
  reduceTransparency: boolean;
  /** Liquid Glass bars and controls; off = classic solid style (CSS: html[data-glass="off"]). */
  glass: boolean;
}

export const TEXT_SIZES = [
  { value: 0.875, label: 'Small' },
  { value: 1, label: 'Default' },
  { value: 1.125, label: 'Large' },
  { value: 1.25, label: 'Larger' },
  { value: 1.375, label: 'Largest' },
];

const KEY = 'atlas.display';
export const DEFAULTS: DisplayPrefs = { theme: 'dark', textScale: 1, boldText: false, reduceTransparency: false, glass: false };

function load(): DisplayPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    /* storage unavailable: use defaults */
  }
  return DEFAULTS;
}

const systemLight = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: light)').matches;

export function resolvedTheme(p: DisplayPrefs): 'dark' | 'light' {
  return p.theme === 'system' ? (systemLight() ? 'light' : 'dark') : p.theme === 'steel' ? 'light' : p.theme;
}

export function applyDisplay(p: DisplayPrefs) {
  const root = document.documentElement;
  const theme = resolvedTheme(p);
  root.dataset.theme = theme;
  root.dataset.finish = p.theme === 'steel' ? 'steel' : theme;
  root.style.setProperty('--ts', String(p.textScale));
  root.style.setProperty('--wb', p.boldText ? '150' : '0');
  // Layouts that only reflow at big sizes key off this (CSS can't query --ts).
  root.toggleAttribute('data-large-text', p.textScale >= 1.2);
  root.toggleAttribute('data-solid', p.reduceTransparency);
  if (p.glass) root.removeAttribute('data-glass');
  else root.setAttribute('data-glass', 'off');
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', p.theme === 'steel' ? '#c6cbce' : theme === 'light' ? '#ece9df' : '#202222');
}

interface DisplayState extends DisplayPrefs {
  set: (p: Partial<DisplayPrefs>) => void;
}

export const useDisplay = create<DisplayState>((set, get) => ({
  ...load(),
  set(p) {
    set(p);
    const { theme, textScale, boldText, reduceTransparency, glass } = get();
    const next = { theme, textScale, boldText, reduceTransparency, glass };
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* not persisted; still applied for this session */
    }
    applyDisplay(next);
  },
}));

/** Apply saved prefs now and follow the OS theme while "Match system" is chosen. */
export function initDisplay() {
  applyDisplay(useDisplay.getState());
  if (typeof matchMedia === 'undefined') return;
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    const s = useDisplay.getState();
    if (s.theme === 'system') applyDisplay(s);
  });
}

/** Font size for inline styles that follows the text-size setting. */
export const fs = (px: number) => `calc(${px}px * var(--ts))`;
