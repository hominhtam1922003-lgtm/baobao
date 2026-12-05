import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Cổng chặn đường đổi tên MIỄN PHÍ (v62):
 * trong toàn bộ src/, chỉ ĐÚNG 2 nơi được ghi learnerName qua saveSettings —
 *   1. services/srsEngine.ts → renameLearner(), nơi DUY NHẤT trừ 99 Xu
 *      (bắt buộc qua planNameChange trước khi ghi).
 *   2. components/OnboardingGate.ts → popup chào sau đăng nhập, đặt tên
 *      lần đầu MIỄN PHÍ theo thiết kế.
 * Bất kỳ chỗ nào khác ghi thẳng learnerName (kiểu ô nhập cũ ở Hồ sơ lưu
 * thẳng khi đổi) đều làm test này đỏ.
 */

const SRC_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listTsFiles(full));
    else if (entry.endsWith('.ts') && !entry.endsWith('.test.ts')) out.push(full);
  }
  return out;
}

const NAME_WRITE = /saveSettings\(\s*\{[\s\S]{0,200}?learnerName\s*:/;

describe('khoá đường đổi tên miễn phí — chỉ qua planNameChange hoặc onboarding', () => {
  it('toàn src chỉ có srsEngine (renameLearner) và OnboardingGate được ghi learnerName', () => {
    const writers = listTsFiles(SRC_ROOT)
      .filter((f) => NAME_WRITE.test(readFileSync(f, 'utf8')))
      .map((f) => relative(SRC_ROOT, f).split('\\').join('/'))
      .sort();
    expect(writers).toEqual(['components/OnboardingGate.ts', 'services/srsEngine.ts']);
  });

  it('renameLearner trong srsEngine phải tính planNameChange trước khi ghi tên', () => {
    const src = readFileSync(join(SRC_ROOT, 'services/srsEngine.ts'), 'utf8');
    const fnStart = src.indexOf('export async function renameLearner');
    expect(fnStart).toBeGreaterThan(-1);
    const fnBody = src.slice(fnStart, fnStart + 1200);
    const planIdx = fnBody.indexOf('planNameChange(');
    const writeIdx = fnBody.search(NAME_WRITE);
    expect(planIdx).toBeGreaterThan(-1);
    expect(writeIdx).toBeGreaterThan(planIdx);
  });

  it('Đổi tên trong Cài đặt Yubao World 2D: không ghi trực tiếp learnerName, chỉ đi qua planNameChange/renameLearner', () => {
    const worldSrc = readFileSync(join(SRC_ROOT, 'screens/WorldScreen.ts'), 'utf8');
    const settingsSrc = readFileSync(join(SRC_ROOT, 'world2d/worldSocialModals.ts'), 'utf8');
    expect(settingsSrc).toContain('data-settings-rename');
    expect(worldSrc).toContain('openRenameInWorldModal');
    expect(worldSrc).toContain('planNameChange');
    expect(NAME_WRITE.test(worldSrc)).toBe(false);
    expect(NAME_WRITE.test(settingsSrc)).toBe(false);
  });
});
