import { ensureSettings } from './services/srsEngine';
import { escapeHtml } from './utils/html';
import { applySettingsToDocument } from './utils/settingsDom';

let currentCleanup: (() => void) | null = null;
let navSeq = 0;

/** Tách phần path khỏi query string trong hash (vd `#/pass?paid=123` -> `['pass']`). */
export function parseHashRoute(hash: string): { parts: string[]; query: URLSearchParams } {
  const raw = (hash || '#/').replace(/^#/, '');
  const qIdx = raw.indexOf('?');
  const pathPart = qIdx >= 0 ? raw.slice(0, qIdx) : raw;
  const queryPart = qIdx >= 0 ? raw.slice(qIdx + 1) : '';
  return {
    parts: pathPart.split('/').filter(Boolean),
    query: new URLSearchParams(queryPart),
  };
}

export async function startRouter(root: HTMLElement): Promise<void> {
  const settings = await ensureSettings();
  applySettingsToDocument(settings);

  const navigate = async () => {
    const seq = ++navSeq;
    if (currentCleanup) {
      currentCleanup();
      currentCleanup = null;
    }

    const { parts } = parseHashRoute(window.location.hash);

    try {
      let cleanup: (() => void) | void = undefined;
      if (parts.length === 0 || parts[0] === 'world' || parts[0] === 'shop' || parts[0] === 'profile') {
        const { renderWorldScreen } = await import('./screens/WorldScreen');
        if (seq !== navSeq) return;
        cleanup = await renderWorldScreen(root);
      } else if (parts[0] === 'day' && parts[1]) {
        const { renderJourneyDayScreen } = await import('./screens/JourneyDayScreen');
        if (seq !== navSeq) return;
        cleanup = await renderJourneyDayScreen(root, Number(parts[1]));
      } else if (parts[0] === 'lesson' && parts[1]) {
        const { renderVocabLessonScreen } = await import('./screens/VocabLessonScreen');
        if (seq !== navSeq) return;
        cleanup = await renderVocabLessonScreen(root, parts[1]);
      } else if (parts[0] === 'dialogue' && parts[1]) {
        const { renderDialogueScreen } = await import('./screens/DialogueScreen');
        if (seq !== navSeq) return;
        cleanup = await renderDialogueScreen(root, parts[1]);
      } else if (parts[0] === 'practice' || parts[0] === 'vocab') {
        const { renderPracticeHubScreen } = await import('./screens/PracticeHubScreen');
        if (seq !== navSeq) return;
        cleanup = await renderPracticeHubScreen(root, {
          initialTab: parts[0] === 'vocab' ? 'vocab' : 'hub',
        });
      } else if (parts[0] === 'path') {
        const { renderLearningPathScreen } = await import('./screens/LearningPathScreen');
        if (seq !== navSeq) return;
        cleanup = await renderLearningPathScreen(root);
      } else if (parts[0] === 'duo') {
        const { renderDuoLessonScreen } = await import('./screens/DuoLessonScreen');
        if (seq !== navSeq) return;
        if (parts[1] === 'mistakes') {
          cleanup = await renderDuoLessonScreen(root, { mode: 'mistakes' });
        } else {
          const tid = Number(parts[2] ?? parts[1]) || 1;
          cleanup = await renderDuoLessonScreen(root, { mode: 'unit', topicId: tid });
        }
      } else if (parts[0] === 'pinyin-lab') {
        const { renderPinyinLabScreen } = await import('./screens/PinyinLabScreen');
        if (seq !== navSeq) return;
        cleanup = await renderPinyinLabScreen(root);
      } else if (parts[0] === 'match-madness') {
        const { renderMatchMadnessScreen } = await import('./screens/MatchMadnessScreen');
        if (seq !== navSeq) return;
        cleanup = await renderMatchMadnessScreen(root);
      } else if (parts[0] === 'speaking') {
        const { renderSpeakingScreen } = await import('./screens/SpeakingScreen');
        if (seq !== navSeq) return;
        cleanup = await renderSpeakingScreen(root);
      } else if (parts[0] === 'reading') {
        if ((parts[1] ?? '').startsWith('story')) {
          window.location.hash = '#/speaking';
          return;
        }
        const { renderReadingScreen } = await import('./screens/ReadingScreen');
        if (seq !== navSeq) return;
        cleanup = await renderReadingScreen(root, parts[1] ?? 'r-t1');
      } else if (parts[0] === 'listening') {
        const { renderListeningScreen } = await import('./screens/ListeningScreen');
        if (seq !== navSeq) return;
        cleanup = await renderListeningScreen(root, parts[1] ?? 't1-nghe');
      } else if (parts[0] === 'writing') {
        const { renderWritingScreen } = await import('./screens/WritingScreen');
        if (seq !== navSeq) return;
        cleanup = await renderWritingScreen(root, parts[1] ?? 't1-viet');
      } else if (parts[0] === 'stage-test') {
        const { renderStageTestScreen } = await import('./screens/StageTestScreen');
        if (seq !== navSeq) return;
        cleanup = await renderStageTestScreen(root, parts[1] ?? 'stage-1-test');
      } else if (parts[0] === 'review') {
        const { renderReviewScreen } = await import('./screens/ReviewScreen');
        if (seq !== navSeq) return;
        cleanup = await renderReviewScreen(root, { quick: parts[1] === 'quick' });
      } else if (parts[0] === 'pass') {
        const { renderPassScreen } = await import('./screens/PassScreen');
        if (seq !== navSeq) return;
        cleanup = await renderPassScreen(root);
      } else if (parts[0] === 'achievements') {
        const { renderAchievementsScreen } = await import('./screens/AchievementsScreen');
        if (seq !== navSeq) return;
        cleanup = await renderAchievementsScreen(root);
      } else if (import.meta.env.DEV && parts[0] === 'design') {
        const { renderDesignScreen } = await import('./screens/DesignScreen');
        if (seq !== navSeq) return;
        renderDesignScreen(root);
      } else {
        const { renderWorldScreen } = await import('./screens/WorldScreen');
        if (seq !== navSeq) return;
        cleanup = await renderWorldScreen(root);
      }

      if (seq !== navSeq) {
        if (typeof cleanup === 'function') cleanup();
        return;
      }
      currentCleanup = typeof cleanup === 'function' ? cleanup : null;
    } catch (err) {
      if (seq !== navSeq) return;
      root.innerHTML = `
        <div style="max-width:520px;margin:48px auto;padding:24px;" class="clay-card">
          <h2 style="margin:0 0 8px;">Không tải được màn hình</h2>
          <p style="color:var(--ink-muted);margin:0 0 16px;">${escapeHtml(err instanceof Error ? err.message : 'Lỗi không xác định')}</p>
          <a href="#/" class="btn btn-comm">Về trang chủ</a>
        </div>
      `;
    }
  };

  window.addEventListener('hashchange', navigate);
  await navigate();
}
