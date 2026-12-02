import { createBao3DStage, type Bao3DStageHandle } from '../components/Bao3DStage';
import type { BaoWardrobe } from '../services/db';
import { DEFAULT_WARDROBE } from '../services/shopCatalog';
import { escapeHtml } from '../utils/html';

interface DemoPreset {
  id: string;
  label: string;
  desc: string;
  wardrobe: Partial<BaoWardrobe>;
}

const PRESETS: DemoPreset[] = [
  {
    id: 'castle-vip',
    label: '🏰 Lâu đài + Vương miện + Trà sữa',
    desc: 'Hộp Diorama Lâu đài + Vương miện + Kính râm + Khăn đỏ + Trà sữa',
    wardrobe: {
      nha: 'lau-dai',
      hat: 'crown',
      glasses: 'cool-shades',
      outfit: 'red-scarf',
      prop: 'boba-tea',
      bg: 'starry-night',
    },
  },
  {
    id: 'villa-car',
    label: '🏡 Biệt thự + Xe hơi + Khăn đỏ',
    desc: 'Hộp Diorama Biệt thự + Standee Xe hơi + Mũ beret + Kính tròn',
    wardrobe: {
      nha: 'biet-thu',
      xe: 'xe-hoi',
      hat: 'tea-beret',
      glasses: 'round-scholar',
      outfit: 'red-scarf',
      bg: 'bamboo-grove',
    },
  },
  {
    id: 'courtyard-hanfu',
    label: '🏮 Tứ Hợp Viện + Thuyền rồng + Hán phục',
    desc: 'Hộp Diorama Tứ Hợp Viện + Standee Thuyền rồng & Thẻ Hán phục + Đèn lồng',
    wardrobe: {
      nha: 'tu-hop-vien',
      xe: 'thuyen-rong',
      outfit: 'hanfu-set',
      hat: 'zhuangyuan-hat',
      prop: 'lantern-pin',
      bg: 'forbidden-city-bg',
    },
  },
  {
    id: 'bamboo-bike',
    label: '🎋 Nhà tre + Xe đạp + Nón lá',
    desc: 'Hộp Diorama Nhà tre + Standee Xe đạp + Nón lá + Áo choàng tre',
    wardrobe: {
      nha: 'nha-tre',
      xe: 'xe-dap',
      hat: 'bamboo-hat',
      outfit: 'bamboo-cape',
      prop: 'bamboo-shoot',
      bg: 'west-lake-bg',
    },
  },
  {
    id: 'yurt-balloon',
    label: '⛺ Lều Mông Cổ + Khinh khí cầu',
    desc: 'Hộp Diorama Lều Mông Cổ + Standee Khinh khí cầu + Mũ lông + Kẹo hồ lô',
    wardrobe: {
      nha: 'leu-mong-co',
      xe: 'khinh-khi-cau',
      hat: 'winter-fur-hat',
      prop: 'tanghulu',
      bg: 'great-wall-bg',
    },
  },
  {
    id: 'clean-bao',
    label: '🐼 Bao nguyên bản',
    desc: 'Tượng Bao Pop Mart sạch không phụ kiện',
    wardrobe: {},
  },
];

const HOUSE_OPTS = [
  { id: 'none', label: 'Không nhà' },
  { id: 'lau-dai', label: '🏰 Lâu đài' },
  { id: 'biet-thu', label: '🏡 Biệt thự' },
  { id: 'nha-co', label: '🏯 Nhà cổ' },
  { id: 'tu-hop-vien', label: '🏮 Tứ Hợp Viện' },
  { id: 'nha-tre', label: '🎋 Nhà tre' },
  { id: 'leu-mong-co', label: '⛺ Lều Mông Cổ' },
];

const VEHICLE_OPTS = [
  { id: 'none', label: 'Không xe' },
  { id: 'xe-hoi', label: '🚗 Xe hơi' },
  { id: 'xe-dap', label: '🚲 Xe đạp' },
  { id: 'xe-may', label: '🛵 Xe máy' },
  { id: 'xe-lua', label: '🚂 Tàu hỏa' },
  { id: 'thuyen-rong', label: '🐉 Thuyền rồng' },
  { id: 'khinh-khi-cau', label: '🎈 Khinh khí cầu' },
];

export async function renderDemo3DScreen(root: HTMLElement): Promise<() => void> {
  let activePreset = PRESETS[0].id;
  let wardrobe: BaoWardrobe = { ...DEFAULT_WARDROBE, ...PRESETS[0].wardrobe };
  let stage: Bao3DStageHandle | null = null;

  const render = () => {
    const presetObj = PRESETS.find((p) => p.id === activePreset);
    root.innerHTML = `
      <div style="max-width:960px;margin:20px auto;padding:0 16px 40px;">
        <div class="clay-card" style="padding:18px 20px;margin-bottom:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
            <div>
              <h1 style="margin:0;font-size:20px;font-weight:800;">✨ Xem thử Bao 3D Pop Mart Showcase (Diorama + Acrylic Standee)</h1>
              <p style="margin:4px 0 0;font-size:13.5px;color:var(--ink-muted);">
                ${escapeHtml(presetObj?.desc ?? 'Kéo để xoay 360° kiểm tra Hộp Trưng Bày Nhà, Thẻ Acrylic Xe & phụ kiện trên tượng Bao mịn.')}
              </p>
            </div>
            <a href="#/" class="btn btn-sm btn-soft">← Về bản đồ</a>
          </div>
          <div data-demo-stage style="border-radius:18px;overflow:hidden;"></div>
          <div data-demo-quote style="margin-top:10px;padding:10px 14px;border-radius:14px;background:var(--bg);border:1.5px solid var(--border);font-size:13px;font-weight:700;color:var(--ink);">
            💬 Chạm Bao, vuốt đầu, nhấn đúp xoay 360°, chạm xe để Bao lên lái, chạm nhà để ghé thăm hoặc bấm vào mặt sân để dẫn Bao đi dạo!
          </div>
        </div>

        <div class="clay-card" style="padding:16px 18px;margin-bottom:14px;">
          <div style="font-weight:800;font-size:14px;margin-bottom:10px;">1. Chọn nhanh Combo mẫu (1 chạm)</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${PRESETS.map(
              (p) => `
              <button type="button" data-preset="${p.id}" class="btn btn-sm ${activePreset === p.id ? 'btn-comm' : 'btn-soft'}">
                ${escapeHtml(p.label)}
              </button>`
            ).join('')}
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;">
          <div class="clay-card" style="padding:14px 16px;">
            <div style="font-weight:800;font-size:14px;margin-bottom:8px;">2. Đổi Hộp Trưng Bày Nhà (Diorama Arch)</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${HOUSE_OPTS.map(
                (o) => `
                <button type="button" data-pick-nha="${o.id}" class="btn btn-sm ${wardrobe.nha === o.id ? 'btn-comm' : 'btn-soft'}">
                  ${escapeHtml(o.label)}
                </button>`
              ).join('')}
            </div>
          </div>

          <div class="clay-card" style="padding:14px 16px;">
            <div style="font-weight:800;font-size:14px;margin-bottom:8px;">3. Đổi Thẻ Acrylic Xe bên cạnh Bao</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${VEHICLE_OPTS.map(
                (o) => `
                <button type="button" data-pick-xe="${o.id}" class="btn btn-sm ${wardrobe.xe === o.id ? 'btn-comm' : 'btn-soft'}">
                  ${escapeHtml(o.label)}
                </button>`
              ).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    const host = root.querySelector('[data-demo-stage]');
    if (host) {
      if (!stage) {
        stage = createBao3DStage({
          height: 396,
          wardrobe,
          mood: 'happy',
          chromas: {},
          showPoseBar: true,
          onTap: (ev) => {
            const qBox = root.querySelector<HTMLElement>('[data-demo-quote]');
            if (qBox) {
              qBox.textContent = `💬 ${ev.quote.zh} (${ev.quote.py}) — ${ev.quote.vi}`;
            }
          },
        });
      } else {
        stage.update(wardrobe, 'happy', {});
      }
      host.appendChild(stage.element);
    }

    root.querySelectorAll<HTMLElement>('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = PRESETS.find((p) => p.id === btn.dataset.preset);
        if (!found) return;
        activePreset = found.id;
        wardrobe = { ...DEFAULT_WARDROBE, ...found.wardrobe };
        render();
      });
    });

    root.querySelectorAll<HTMLElement>('[data-pick-nha]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activePreset = '';
        wardrobe = { ...wardrobe, nha: btn.dataset.pickNha || 'none' };
        render();
      });
    });

    root.querySelectorAll<HTMLElement>('[data-pick-xe]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activePreset = '';
        wardrobe = { ...wardrobe, xe: btn.dataset.pickXe || 'none' };
        render();
      });
    });
  };

  render();

  return () => {
    stage?.dispose();
    stage = null;
  };
}
