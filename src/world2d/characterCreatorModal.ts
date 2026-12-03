/**
 * Màn hình Tạo Nhân Vật Nam / Nữ khi mới vào Yubao World 2D.
 * Mở rộng lựa chọn phong phú: Giới tính Nam/Nữ (chọn 1 lần miễn phí khi tạo, đổi sau tại Salon tốn 99 Ngọc),
 * 14 kiểu tóc, 9 màu tóc, 5 tông da, 6 kiểu mắt, 5 kiểu mặt, 5 trang phục khởi đầu & 4 quần/váy!
 */

import { escapeHtml } from '../utils/html';
import { drawChibiCharacter, drawPetBao } from './characterRenderer';
import { validateDisplayName } from './chatModeration';
import {
  markCharacterCreated,
  presetAvatarForGender,
  saveChibiAvatar,
  type AvatarGender,
  type BottomStyleId,
  type ChibiAvatarConfig,
  type EyeStyleId,
  type FaceStyleId,
  type FacingDir,
  type OutfitId,
} from './types';

const MALE_HAIRS: { id: ChibiAvatarConfig['hairStyle']; label: string }[] = [
  { id: 'boy_short', label: 'Nam 7/3 lãng tử' },
  { id: 'spiky', label: 'Nam cá tính' },
  { id: 'side_part', label: 'Rẽ ngôi Hàn' },
  { id: 'wolf_cut', label: 'Wolf Cut' },
  { id: 'samurai_bun', label: 'Búi kiếm khách' },
  { id: 'prince_flow', label: 'Công tử cổ trang' },
];

const FEMALE_HAIRS: { id: ChibiAvatarConfig['hairStyle']; label: string }[] = [
  { id: 'twin_bun', label: 'Búi Na Tra' },
  { id: 'bob', label: 'Tóc Bob ngắn' },
  { id: 'ponytail', label: 'Đuôi ngựa' },
  { id: 'twin_tails', label: 'Hai bím dài' },
  { id: 'hime_cut', label: 'Tóc Hime' },
  { id: 'braid_crown', label: 'Tết vương miện' },
  { id: 'wavy_princess', label: 'Xoăn công chúa' },
  { id: 'long_hanfu', label: 'Dài cổ trang' },
];

const STARTER_EYES: { id: EyeStyleId; label: string }[] = [
  { id: 'bright', label: 'Long lanh' },
  { id: 'gentle', label: 'Cười dịu' },
  { id: 'star', label: 'Ánh sao' },
  { id: 'cool', label: 'Lạnh lùng' },
  { id: 'cat_eye', label: 'Mắt mèo' },
  { id: 'wink', label: 'Nháy mắt' },
];

const STARTER_FACES: { id: FaceStyleId; label: string }[] = [
  { id: 'smile', label: 'Cười tươi' },
  { id: 'cat_mouth', label: 'Miệng mèo :3' },
  { id: 'smirk', label: 'Nhếch mép' },
  { id: 'blush_freckles', label: 'Tàn nhang' },
  { id: 'bandage_cheek', label: 'Băng cá nhân' },
];

const STARTER_OUTFITS: { id: OutfitId; label: string }[] = [
  { id: 'hanfu_blue', label: 'Hán phục Thanh Ngọc' },
  { id: 'modern_mint', label: 'Đồ dạo phố Mint' },
  { id: 'school_navy', label: 'Đồng phục Học Viện' },
  { id: 'hoodie_panda', label: 'Hoodie Gấu Trúc' },
  { id: 'blazer_cream', label: 'Vest Kem Quý Tộc' },
];

const STARTER_BOTTOMS: { id: BottomStyleId; label: string }[] = [
  { id: 'match_top', label: 'Theo áo' },
  { id: 'jeans_blue', label: 'Quần Jean' },
  { id: 'pleated_white', label: 'Váy xếp ly' },
  { id: 'shorts_khaki', label: 'Short Kaki' },
];

const SKIN_SWATCHES = ['#FFF0E6', '#FFE8D8', '#FFE0C8', '#F3C7A2', '#DBA47B'];
const HAIR_SWATCHES = ['#2B2433', '#362730', '#6B3E26', '#C49A74', '#E07A9A', '#A63A50', '#3D7BC8', '#279B82', '#E5B24C'];

export function openCharacterCreatorModal(
  initialAvatar: ChibiAvatarConfig,
  opts: {
    allowClose: boolean;
    initialName?: string;
    onComplete: (nextAvatar: ChibiAvatarConfig, chosenName?: string) => void;
  },
): () => void {
  let draft: ChibiAvatarConfig = { ...initialAvatar };
  let dir: FacingDir = 'down';
  let nameDraft = opts.initialName && opts.initialName !== 'Bạn mới' ? opts.initialName : '';
  let nameError = '';
  let rafId: number | null = null;

  const backdrop = document.createElement('div');
  backdrop.className = 'yw-modal-backdrop';
  backdrop.style.zIndex = '75';

  const card = document.createElement('div');
  card.className = 'yw-modal-card';
  card.style.maxWidth = '840px';
  backdrop.appendChild(card);
  document.body.appendChild(backdrop);

  const cleanup = () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    backdrop.remove();
  };

  const render = () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    const hairList = draft.gender === 'male' ? MALE_HAIRS : FEMALE_HAIRS;

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:10px;">
        <div>
          <h3 style="margin:0;font-size:21px;color:#261B2E;">Tạo Nhân Vật Yubao World</h3>
          <div style="font-size:12.5px;color:#6A637B;">Chọn nhân vật <strong>Nam</strong> hoặc <strong>Nữ</strong> miễn phí lần đầu (sau này đổi giới tính tại <strong>Salon Tóc</strong> tốn <strong>99 Ngọc</strong>).</div>
        </div>
        ${opts.allowClose ? '<button type="button" class="btn btn-sm btn-soft" data-cc-close>✕</button>' : ''}
      </div>

      <div class="yw-shop-layout" style="grid-template-columns:230px 1fr;gap:16px;">
        <!-- Khung xem trước 3 góc sống động -->
        <div style="display:flex;flex-direction:column;align-items:center;gap:10px;padding:14px 12px;border-radius:20px;background:linear-gradient(165deg,#FFF4DC 0%,#E8FAF4 100%);border:2px solid #EAE0D2;">
          <canvas data-cc-cv width="200" height="210" style="width:200px;height:210px;"></canvas>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-sm ${dir === 'down' ? 'btn-comm' : 'btn-soft'}" data-cc-dir="down" style="padding:4px 10px;">Trước</button>
            <button type="button" class="btn btn-sm ${dir === 'right' ? 'btn-comm' : 'btn-soft'}" data-cc-dir="right" style="padding:4px 10px;">Ngang</button>
            <button type="button" class="btn btn-sm ${dir === 'up' ? 'btn-comm' : 'btn-soft'}" data-cc-dir="up" style="padding:4px 10px;">Sau</button>
          </div>
          <div style="font-size:11.5px;color:#574E66;text-align:center;line-height:1.4;">
            Hơn <strong>120+ món</strong> thời trang, phụ kiện tay trái/phải/2 tay & lưng đang chờ trong Phố Mua Sắm!
          </div>
        </div>

        <!-- Tuỳ chọn phong phú -->
        <div style="display:flex;flex-direction:column;gap:10px;max-height:430px;overflow-y:auto;padding-right:4px;">
          <div>
            <label for="cc-name-input" style="display:block;font-size:12px;font-weight:800;color:#4B3D4E;margin-bottom:5px;">1. Đặt tên nhân vật</label>
            <input id="cc-name-input" type="text" data-cc-name value="${escapeHtml(nameDraft)}" maxlength="24" placeholder="Nhập tên nhân vật của bạn..." style="width:100%;padding:9px 12px;border-radius:12px;border:1.5px solid #D8CFC2;font:inherit;font-size:14px;font-weight:700;background:#FFFFFF;" />
            ${nameError ? `<div style="font-size:11.5px;color:#C5314E;font-weight:700;margin-top:4px;">${escapeHtml(nameError)}</div>` : ''}
          </div>

          <div>
            <div style="font-size:12px;font-weight:800;color:#4B3D4E;margin-bottom:5px;">2. Chọn giới tính nhân vật</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <button type="button" class="yw-item-btn ${draft.gender === 'male' ? 'is-active' : ''}" data-cc-gender="male" style="padding:10px;flex-direction:row;justify-content:center;gap:8px;font-size:14px;font-weight:800;color:#1F1B2E;">
                <span>👦 Nhân vật Nam</span>
              </button>
              <button type="button" class="yw-item-btn ${draft.gender === 'female' ? 'is-active' : ''}" data-cc-gender="female" style="padding:10px;flex-direction:row;justify-content:center;gap:8px;font-size:14px;font-weight:800;color:#1F1B2E;">
                <span>👧 Nhân vật Nữ</span>
              </button>
            </div>
          </div>

          <div>
            <div style="font-size:12px;font-weight:800;color:#4B3D4E;margin-bottom:5px;">2. Kiểu tóc khởi đầu</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${hairList
                .map(
                  (h) => `<button type="button" class="btn btn-sm ${draft.hairStyle === h.id ? 'btn-read' : 'btn-soft'}" data-cc-hair="${h.id}" style="padding:4px 9px;font-size:12px;">${h.label}</button>`,
                )
                .join('')}
            </div>
          </div>

          <div style="display:flex;gap:16px;flex-wrap:wrap;">
            <div>
              <div style="font-size:12px;font-weight:800;color:#4B3D4E;margin-bottom:5px;">3. Màu tóc</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${HAIR_SWATCHES.map(
                  (hex) => `<button type="button" data-cc-hcol="${hex}" style="width:24px;height:24px;border-radius:999px;background:${hex};border:${draft.hairColor === hex ? '3px solid #EE5270' : '2px solid #D6CEC4'};cursor:pointer;"></button>`,
                ).join('')}
              </div>
            </div>
            <div>
              <div style="font-size:12px;font-weight:800;color:#4B3D4E;margin-bottom:5px;">4. Tông da</div>
              <div style="display:flex;gap:6px;">
                ${SKIN_SWATCHES.map(
                  (hex) => `<button type="button" data-cc-skin="${hex}" style="width:24px;height:24px;border-radius:999px;background:${hex};border:${draft.skinColor === hex ? '3px solid #15B89A' : '2px solid #D6CEC4'};cursor:pointer;"></button>`,
                ).join('')}
              </div>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div>
              <div style="font-size:12px;font-weight:800;color:#4B3D4E;margin-bottom:5px;">5. Kiểu mắt</div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                ${STARTER_EYES.map(
                  (e) => `<button type="button" class="btn btn-sm ${draft.eyeStyle === e.id ? 'btn-read' : 'btn-soft'}" data-cc-eye="${e.id}" style="padding:3px 8px;font-size:11.5px;">${e.label}</button>`,
                ).join('')}
              </div>
            </div>
            <div>
              <div style="font-size:12px;font-weight:800;color:#4B3D4E;margin-bottom:5px;">6. Kiểu mặt</div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                ${STARTER_FACES.map(
                  (f) => `<button type="button" class="btn btn-sm ${draft.faceStyle === f.id ? 'btn-read' : 'btn-soft'}" data-cc-face="${f.id}" style="padding:3px 8px;font-size:11.5px;">${f.label}</button>`,
                ).join('')}
              </div>
            </div>
          </div>

          <div>
            <div style="font-size:12px;font-weight:800;color:#4B3D4E;margin-bottom:5px;">7. Trang phục & Quần/Váy khởi đầu miễn phí</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:6px;">
              ${STARTER_OUTFITS.map(
                (o) => `<button type="button" class="btn btn-sm ${draft.outfit === o.id ? 'btn-comm' : 'btn-soft'}" data-cc-outfit="${o.id}" style="padding:4px 9px;font-size:12px;">${o.label}</button>`,
              ).join('')}
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${STARTER_BOTTOMS.map(
                (b) => `<button type="button" class="btn btn-sm ${draft.bottom === b.id ? 'btn-read' : 'btn-soft'}" data-cc-bottom="${b.id}" style="padding:3px 8px;font-size:11.5px;">${b.label}</button>`,
              ).join('')}
            </div>
          </div>

          <div style="margin-top:4px;display:flex;justify-content:flex-end;">
            <button type="button" class="btn btn-comm" data-cc-confirm style="padding:10px 24px;font-size:15px;">
              Vào Thành Phố Ngay
            </button>
          </div>
        </div>
      </div>
    `;

    const cv = card.querySelector('[data-cc-cv]') as HTMLCanvasElement;
    const ctx = cv.getContext('2d');
    const tick = (ts: number) => {
      if (ctx) {
        ctx.clearRect(0, 0, cv.width, cv.height);
        const t = ts / 1000;
        const charX = dir === 'up' ? 116 : dir === 'right' ? 108 : 84;
        const petX = dir === 'up' ? 42 : dir === 'right' ? 44 : 158;
        const petDir: FacingDir = dir === 'up' ? 'up' : dir === 'right' ? 'right' : 'down';
        drawPetBao(ctx, petX, 176, { dir: petDir, species: draft.petSpecies, skin: draft.petSkin, walking: false, time: t, scale: 1.15 });
        drawChibiCharacter(ctx, draft, charX, 174, { dir, pose: 'walk', walking: false, time: t, scale: 1.65 });
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    card.querySelector('[data-cc-close]')?.addEventListener('click', cleanup);
    card.querySelectorAll<HTMLElement>('[data-cc-dir]').forEach((b) => {
      b.addEventListener('click', () => {
        dir = (b.dataset.ccDir as FacingDir) ?? 'down';
        render();
      });
    });
    card.querySelectorAll<HTMLElement>('[data-cc-gender]').forEach((b) => {
      b.addEventListener('click', () => {
        const g = (b.dataset.ccGender as AvatarGender) ?? 'female';
        if (g !== draft.gender) {
          const preset = presetAvatarForGender(g);
          draft = {
            ...preset,
            outfit: draft.outfit,
            bottom: draft.bottom,
            eyeStyle: draft.eyeStyle,
            faceStyle: draft.faceStyle,
            petSpecies: draft.petSpecies,
            petSkin: draft.petSkin,
          };
          render();
        }
      });
    });
    card.querySelectorAll<HTMLElement>('[data-cc-hair]').forEach((b) => {
      b.addEventListener('click', () => {
        draft = { ...draft, hairStyle: b.dataset.ccHair as ChibiAvatarConfig['hairStyle'] };
        render();
      });
    });
    card.querySelectorAll<HTMLElement>('[data-cc-hcol]').forEach((b) => {
      b.addEventListener('click', () => {
        draft = { ...draft, hairColor: b.dataset.ccHcol ?? draft.hairColor };
        render();
      });
    });
    card.querySelectorAll<HTMLElement>('[data-cc-skin]').forEach((b) => {
      b.addEventListener('click', () => {
        draft = { ...draft, skinColor: b.dataset.ccSkin ?? draft.skinColor };
        render();
      });
    });
    card.querySelectorAll<HTMLElement>('[data-cc-eye]').forEach((b) => {
      b.addEventListener('click', () => {
        draft = { ...draft, eyeStyle: b.dataset.ccEye as EyeStyleId };
        render();
      });
    });
    card.querySelectorAll<HTMLElement>('[data-cc-face]').forEach((b) => {
      b.addEventListener('click', () => {
        draft = { ...draft, faceStyle: b.dataset.ccFace as FaceStyleId };
        render();
      });
    });
    card.querySelectorAll<HTMLElement>('[data-cc-outfit]').forEach((b) => {
      b.addEventListener('click', () => {
        draft = { ...draft, outfit: b.dataset.ccOutfit as OutfitId };
        render();
      });
    });
    card.querySelectorAll<HTMLElement>('[data-cc-bottom]').forEach((b) => {
      b.addEventListener('click', () => {
        draft = { ...draft, bottom: b.dataset.ccBottom as BottomStyleId };
        render();
      });
    });
    card.querySelector('[data-cc-name]')?.addEventListener('input', (ev) => {
      nameDraft = (ev.target as HTMLInputElement).value;
      nameError = '';
    });
    card.querySelector('[data-cc-confirm]')?.addEventListener('click', () => {
      const trimmed = nameDraft.trim();
      if (trimmed) {
        const chk = validateDisplayName(trimmed);
        if (!chk.allowed) {
          nameError = chk.reason ?? 'Tên nhân vật chưa hợp lệ.';
          render();
          return;
        }
      }
      saveChibiAvatar(draft);
      markCharacterCreated();
      cleanup();
      opts.onComplete(draft, trimmed || undefined);
    });
  };

  render();
  return cleanup;
}
