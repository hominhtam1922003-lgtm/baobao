/**
 * Sổ Cá Hán Tự — 81 loài (30 Cá Sông + 51 Cá Biển gồm 鲲) theo SPEC-CAU-CA-YUBAO.md mục 8.
 * - Mở khóa lần đầu mỗi loài thưởng +20 Xu.
 * - Đủ 30 Cá Sông → mở huy hiệu "Ngư Vương Sông Hồ"; đủ 51 Cá Biển → mở "Bá Chủ Bắc Minh".
 */

import { escapeHtml } from '../utils/html';
import {
  FISH_RARITY_META,
  RIVER_FISH,
  SEA_FISH,
  type FishSpeciesDef,
} from './fishingCatalog';
import { drawFishIllustration } from './fishingArt';
import { countDexProgress, type FishingSaveState } from './fishingState';

function speakZhFish(hanzi: string): void {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(hanzi);
    u.lang = 'zh-CN';
    u.rate = 0.88;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore speech errors
  }
}

export function openFishDexModal(
  hostOverlayParent: HTMLElement,
  state: FishingSaveState,
): () => void {
  const overlay = document.createElement('div');
  overlay.className = 'yw-modal-backdrop';
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:85;background:rgba(15,23,42,0.48);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:12px;';

  const card = document.createElement('div');
  card.style.cssText =
    'width:min(940px,100%);max-height:90vh;overflow:auto;background:#FAF6F0;border:2.5px solid #5C4033;border-radius:22px;padding:16px 18px;box-shadow:0 20px 48px rgba(15,23,42,0.34);color:#352832;font-family:"Baloo 2","Segoe UI",sans-serif;';
  overlay.appendChild(card);

  let tab: 'river' | 'sea' = 'river';
  const close = () => overlay.remove();
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  const render = () => {
    const prog = countDexProgress(state.dex);
    const list: readonly FishSpeciesDef[] = tab === 'river' ? RIVER_FISH : SEA_FISH;
    const badgeGoal =
      tab === 'river'
        ? `🏅 Huy hiệu Ngư Vương Sông Hồ: ${prog.riverUnlocked}/${prog.riverTotal} loài`
        : `👑 Huy hiệu Bá Chủ Bắc Minh: ${prog.seaUnlocked}/${prog.seaTotal} loài`;

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
        <div>
          <div style="font-size:20px;font-weight:900;color:#186E8C;">📖 Sổ Cá Hán Tự · 鱼谱 (${prog.totalUnlocked}/81 loài)</div>
          <div style="font-size:12.5px;color:#57534E;">Câu lần đầu mỗi loài mở thẻ từ vựng (Hán tự · Pinyin · Nghĩa Việt) & thưởng <b>+20 Xu</b>!</div>
        </div>
        <button type="button" data-close-dex style="width:36px;height:36px;border-radius:99px;border:2px solid #3B2A2E;background:#FFF3E4;font:900 16px inherit;cursor:pointer;">✕</button>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
        <div style="display:flex;gap:8px;">
          <button type="button" data-dex-tab="river" style="padding:7px 14px;border-radius:12px;border:2px solid #3B2A2E;font:800 13px inherit;cursor:pointer;background:${
            tab === 'river' ? '#15B89A' : '#FFF6EA'
          };color:${tab === 'river' ? '#fff' : '#3B2A2E'};">🏞️ Cá Sông & Hồ Tây (${prog.riverUnlocked}/30)</button>
          <button type="button" data-dex-tab="sea" style="padding:7px 14px;border-radius:12px;border:2px solid #3B2A2E;font:800 13px inherit;cursor:pointer;background:${
            tab === 'sea' ? '#1D4ED8' : '#FFF6EA'
          };color:${tab === 'sea' ? '#fff' : '#3B2A2E'};">🌊 Cá Biển & Thần Thoại (${prog.seaUnlocked}/51)</button>
        </div>
        <span style="font-size:12.5px;font-weight:800;padding:5px 10px;border-radius:99px;background:#FEF3C7;border:1.5px solid #F59E0B;color:#92400E;">${badgeGoal}</span>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:9px;">
        ${list
          .map((sp) => {
            const entry = state.dex[sp.id];
            const rm = FISH_RARITY_META[sp.rarity];
            const unlocked = Boolean(entry);
            return `
              <div style="background:${unlocked ? '#FFFFFF' : '#F3EFE8'};border:2px solid ${
                unlocked ? rm.color : '#DED5C7'
              };border-radius:14px;padding:9px;display:flex;flex-direction:column;gap:4px;opacity:${unlocked ? 1 : 0.78};">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span style="font-size:10.5px;font-weight:800;padding:1px 6px;border-radius:99px;background:${rm.bg};color:${rm.color};">${rm.labelVi}</span>
                  <span style="font-size:10.5px;color:#78716C;font-weight:700;">#${sp.index}</span>
                </div>
                <canvas data-dex-fish="${sp.id}" data-locked="${unlocked ? '0' : '1'}" width="140" height="78" style="width:100%;height:70px;background:${
                  unlocked ? '#EFF8FC' : '#E7E2D8'
                };border-radius:10px;border:1.5px solid #D8E6EE;"></canvas>
                ${
                  unlocked
                    ? `
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                        <span style="font-size:16px;font-weight:900;font-family:'Noto Sans SC',sans-serif;">${escapeHtml(sp.hanzi)}</span>
                        <button type="button" data-speak-zh="${escapeHtml(sp.hanzi)}" title="Nghe phát âm tiếng Trung" style="border:1.5px solid #3B2A2E;background:#FFF4D6;border-radius:8px;padding:1px 6px;font-size:11px;cursor:pointer;">🔊</button>
                      </div>
                      <div style="font-size:11.5px;color:#0D826C;font-weight:700;">${escapeHtml(sp.pinyin)}</div>
                      <div style="font-size:12px;font-weight:800;">${escapeHtml(sp.nameVi)}</div>
                      <div style="font-size:10.5px;color:#57534E;">Đã câu: ${entry.count} · Kỷ lục ${entry.bestWeightKg}kg</div>
                    `
                    : `
                      <div style="font-size:14px;font-weight:800;color:#78716C;">???</div>
                      <div style="font-size:11px;color:#A8A29E;">Chưa mở khóa · +20 Xu khi câu lần đầu</div>
                    `
                }
              </div>
            `;
          })
          .join('')}
      </div>
    `;

    card.querySelectorAll<HTMLCanvasElement>('[data-dex-fish]').forEach((cv) => {
      const fid = cv.dataset.dexFish;
      const locked = cv.dataset.locked === '1';
      const ctx = cv.getContext('2d');
      if (!fid || !ctx) return;
      if (locked) {
        ctx.save();
        ctx.filter = 'brightness(0) opacity(0.22)';
        drawFishIllustration(ctx, fid, cv.width / 2, cv.height / 2, 0.92, 0);
        ctx.restore();
      } else {
        drawFishIllustration(ctx, fid, cv.width / 2, cv.height / 2, 0.96, 0.4);
      }
    });

    card.querySelector('[data-close-dex]')?.addEventListener('click', close);
    card.querySelectorAll<HTMLElement>('[data-dex-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        tab = b.dataset.dexTab === 'sea' ? 'sea' : 'river';
        render();
      });
    });
    card.querySelectorAll<HTMLElement>('[data-speak-zh]').forEach((b) => {
      b.addEventListener('click', () => {
        if (b.dataset.speakZh) speakZhFish(b.dataset.speakZh);
      });
    });
  };

  hostOverlayParent.appendChild(overlay);
  render();
  return close;
}
