import { describe, expect, it } from 'vitest';
import { HEAD_ANCHORS, headOverlayFor } from './headAnchors';
import { renderBaoStage } from '../components/BaoStage';
import type { BaoWardrobe } from './db';
import { DEFAULT_WARDROBE } from './shopCatalog';

const empty: BaoWardrobe = { ...DEFAULT_WARDROBE };

describe('Neo đầu trên ảnh cảnh xe', () => {
  it('đủ 6 ảnh xe có neo', () => {
    for (const id of ['xe-dap', 'xe-may', 'xe-hoi', 'xe-lua', 'thuyen-rong', 'khinh-khi-cau']) {
      expect(HEAD_ANCHORS[id]).toBeDefined();
    }
  });

  it('vương miện lên xe đạp: khớp số đã kiểm bằng mắt (proof ghép pixel)', () => {
    const g = headOverlayFor('crown', 'xe-dap');
    expect(g).toBeDefined();
    // Proof Python: mũ rộng 181/700 = 25.9% bề ngang ảnh, đỉnh mũ ở -8/700 = -1.1%.
    // Từ hình học lớp: mũ chiếm (173/640) của ảnh lớp → bề rộng mũ hiển thị:
    const hatWidthPct = (g!.widthPct * 173) / 640;
    expect(hatWidthPct).toBeGreaterThan(24);
    expect(hatWidthPct).toBeLessThan(28);
    const hatTopPct = g!.topPct + (50 / 640) * g!.widthPct;
    expect(hatTopPct).toBeGreaterThan(-3);
    expect(hatTopPct).toBeLessThan(1);
  });

  it('món không có hình học / cảnh không có neo → undefined', () => {
    expect(headOverlayFor('boba-tea', 'xe-dap')).toBeUndefined();
    expect(headOverlayFor('crown', 'nha-co')).toBeUndefined();
  });
});

describe('BaoStage — tương tác cảnh/lớp', () => {
  it('xem thử xe khi đang đội vương miện → ảnh xe + lớp vương miện neo đầu', () => {
    const html = renderBaoStage({ ...empty, xe: 'xe-dap', hat: 'crown' }, { focusId: 'xe-dap' });
    expect(html).toContain('items/art-xe-dap.webp');
    expect(html).toContain('layers/crown.webp');
  });

  it('xem thử xe không đội gì → chỉ ảnh xe, không lớp', () => {
    const html = renderBaoStage({ ...empty, xe: 'xe-dap' }, { focusId: 'xe-dap' });
    expect(html).toContain('items/art-xe-dap.webp');
    expect(html).not.toContain('layers/');
  });

  it('kính không theo lên xe đạp (mắt nhắm), theo lên xe máy (mắt mở)', () => {
    const w: BaoWardrobe = { ...empty, xe: 'xe-dap', glasses: 'star-glasses' };
    expect(renderBaoStage(w, { focusId: 'xe-dap' })).not.toContain('layers/star-glasses.webp');
    const w2: BaoWardrobe = { ...empty, xe: 'xe-may', glasses: 'star-glasses' };
    expect(renderBaoStage(w2, { focusId: 'xe-may' })).toContain('layers/star-glasses.webp');
  });

  it('hồi quy v49: thử xe xong thử mũ → sân khấu là Bao gốc + lớp mũ, không kẹt ảnh xe', () => {
    const w: BaoWardrobe = { ...empty, xe: 'xe-dap', hat: 'grad-cap' };
    const html = renderBaoStage(w, { focusId: 'grad-cap' });
    expect(html).toContain('bao/bao-base.webp');
    expect(html).toContain('layers/grad-cap.webp');
    expect(html).not.toContain('items/art-xe-dap.webp');
  });

  it('có lớp mặc được → xếp lớp thắng, cảnh xe không nuốt phụ kiện', () => {
    const w: BaoWardrobe = { ...empty, xe: 'xe-dap', hat: 'crown', outfit: 'school-uniform' };
    const html = renderBaoStage(w, {});
    expect(html).toContain('bao/bao-base.webp');
    expect(html).toContain('layers/crown.webp');
    expect(html).toContain('layers/school-uniform.webp');
    expect(html).not.toContain('items/art-xe-dap.webp');
  });

  it('mặc thật hiện ở mọi sân khấu: hero/profile dùng cùng renderBaoStage', () => {
    const w: BaoWardrobe = { ...empty, hat: 'crown', glasses: 'round-scholar', shoes: 'red-sneakers' };
    const html = renderBaoStage(w, { height: 170, chips: false });
    expect(html).toContain('layers/crown.webp');
    expect(html).toContain('layers/round-scholar.webp');
    expect(html).toContain('layers/red-sneakers.webp');
  });
});
