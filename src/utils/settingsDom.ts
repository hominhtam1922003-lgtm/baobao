import { audioService } from '../services/audioPlayer';

export const THEME_STORAGE_KEY = 'yubao-theme';

export function getSavedTheme(): 'light' | 'dark' {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    if (v === 'dark' || v === 'light') return v;
  } catch {
    // Bỏ qua khi trình duyệt chặn localStorage
  }
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function applyThemeToDocument(theme: 'light' | 'dark'): void {
  const html = document.documentElement;
  if (theme === 'dark') {
    html.dataset.theme = 'dark';
  } else {
    delete html.dataset.theme;
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Bỏ qua khi trình duyệt chặn localStorage
  }
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) {
    meta.content = theme === 'dark' ? '#12101B' : '#F8F5F0';
  }
}

export function applySettingsToDocument(s: {
  hanziSize: 'sm' | 'md' | 'lg';
  reducedMotion: boolean;
  sfxEnabled: boolean;
  theme?: 'light' | 'dark';
}): void {
  const html = document.documentElement;
  html.classList.remove('hanzi-sm', 'hanzi-md', 'hanzi-lg', 'reduced-motion');
  html.classList.add(`hanzi-${s.hanziSize}`);
  if (s.reducedMotion) html.classList.add('reduced-motion');
  applyThemeToDocument(s.theme ?? getSavedTheme());
  audioService.setSfxEnabled(s.sfxEnabled);
}
