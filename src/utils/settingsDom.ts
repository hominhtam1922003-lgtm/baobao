import { audioService } from '../services/audioPlayer';

export function applySettingsToDocument(s: {
  hanziSize: 'sm' | 'md' | 'lg';
  reducedMotion: boolean;
  sfxEnabled: boolean;
}): void {
  const html = document.documentElement;
  html.classList.remove('hanzi-sm', 'hanzi-md', 'hanzi-lg', 'reduced-motion');
  html.classList.add(`hanzi-${s.hanziSize}`);
  if (s.reducedMotion) html.classList.add('reduced-motion');
  audioService.setSfxEnabled(s.sfxEnabled);
}
