import { describe, expect, it } from 'vitest';
import { generatePinyin, makeZhPhrase, resolveDisplayPinyin, validateZhPinyin } from './pinyinEngine';
import { WORLD_VEHICLES } from './vehicles2d';
import { WORLD_SCENES } from './worldMaps';
import { FISHING_ZONE_NPC_PHRASES } from './fishingZoneView';
import { FURNITURE_CATALOG, SURFACE_PACKS, WORLD_HOUSES } from './housingCatalog';

describe('pinyinEngine & 100% World Dialogue Audit (Task A2)', () => {
  it('sinh chuẩn Pinyin cho câu phản hồi trong ảnh (西边的购物街有新汉服哦！)', () => {
    const out = generatePinyin('西边的购物街有新汉服哦！');
    expect(out).toBe('Xī biān de gòu wù jiē yǒu xīn Hàn fú o!');
  });

  it('xử lý chuẩn đa âm tự, biến điệu 一/不 và danh từ riêng', () => {
    expect(generatePinyin('御剑飞行！一起去长安！')).toBe('Yù jiàn fēi xíng! Yì qǐ qù Cháng ān!');
    expect(generatePinyin('给我换一套新衣服吧！')).toBe('Gěi wǒ huàn yí tào xīn yī fu ba!');
    expect(generatePinyin('你好！要一杯少糖少冰的珍珠奶茶吗？')).toBe(
      'Nǐ hǎo! Yào yì bēi shǎo táng shǎo bīng de zhēn zhū nǎi chá ma?',
    );
    expect(generatePinyin('夜市的糖葫芦和灯谜太好玩了！')).toBe(
      'Yè shì de táng hú lu hé dēng mí tài hǎo wán le!',
    );
  });

  it('phát hiện Pinyin bị cắt thiếu vế và tự động hồi phục bằng resolveDisplayPinyin', () => {
    const bad = validateZhPinyin('正宗四川火锅！进来尝一尝吧！', 'Zhèng zōng Sì chuān huǒ guō!');
    expect(bad.ok).toBe(false);

    const fixed = resolveDisplayPinyin('正宗四川火锅！进来尝一尝吧！', 'Zhèng zōng Sì chuān huǒ guō!');
    expect(validateZhPinyin('正宗四川火锅！进来尝一尝吧！', fixed).ok).toBe(true);
    expect(fixed).toContain('Jìn lái');
  });

  it('makeZhPhrase luôn tạo thoại hợp lệ 100%', () => {
    const p = makeZhPhrase('正宗四川火锅！进来尝一尝吧！', 'Lẩu Tứ Xuyên chuẩn vị!');
    expect(validateZhPinyin(p.zh, p.py).ok).toBe(true);
  });

  it('100% câu thoại NPC trong toàn bộ WORLD_SCENES đều đủ âm tiết Pinyin khớp Hán tự', () => {
    const failures: string[] = [];
    for (const [sceneId, scene] of Object.entries(WORLD_SCENES)) {
      for (const npc of scene.npcs) {
        for (const ph of npc.phrases) {
          const check = validateZhPinyin(ph.zh, ph.py);
          if (!check.ok) {
            failures.push(`[${sceneId}/${npc.id}] "${ph.zh}" -> "${ph.py}" (${check.reason})`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('100% câu thoại actionBubble của 12 phương tiện trong WORLD_VEHICLES đều đủ âm tiết Pinyin', () => {
    const failures: string[] = [];
    for (const v of WORLD_VEHICLES) {
      const check = validateZhPinyin(v.actionBubble.zh, v.actionBubble.py);
      if (!check.ok) {
        failures.push(`[vehicle:${v.id}] "${v.actionBubble.zh}" -> "${v.actionBubble.py}" (${check.reason})`);
      }
    }
    expect(failures).toEqual([]);
  });

  it('100% câu thoại NPC tại 3 Khu Câu Cá (FISHING_ZONE_NPC_PHRASES) đều chuẩn Hán tự & Pinyin', () => {
    const failures: string[] = [];
    for (const ph of FISHING_ZONE_NPC_PHRASES) {
      const check = validateZhPinyin(ph.zh, ph.py);
      if (!check.ok) {
        failures.push(`[fishing_zone] "${ph.zh}" -> "${ph.py}" (${check.reason})`);
      }
    }
    expect(failures).toEqual([]);
  });

  it('100% tên Hán tự & Pinyin của 10 Nhà mới, 7 Bộ Bề Mặt & toàn bộ Tiệm Nội Thất đều khớp âm tiết chuẩn', () => {
    const failures: string[] = [];
    for (const h of WORLD_HOUSES) {
      const check = validateZhPinyin(h.nameZh, h.pinyin);
      if (!check.ok) failures.push(`[house:${h.id}] "${h.nameZh}" -> "${h.pinyin}" (${check.reason})`);
    }
    for (const s of SURFACE_PACKS) {
      const check = validateZhPinyin(s.nameZh, s.pinyin);
      if (!check.ok) failures.push(`[surface:${s.id}] "${s.nameZh}" -> "${s.pinyin}" (${check.reason})`);
    }
    for (const f of FURNITURE_CATALOG) {
      const check = validateZhPinyin(f.nameZh, f.pinyin);
      if (!check.ok) failures.push(`[furniture:${f.id}] "${f.nameZh}" -> "${f.pinyin}" (${check.reason})`);
    }
    expect(failures).toEqual([]);
  });
});
