#!/usr/bin/env node
/**
 * Nén hàng loạt mọi file `.glb` gốc (từ TRELLIS.2 / Blender) trong `tools/blender/inbox/`
 * sang `public/models/` bằng Draco khóa UV 16-bit (không làm rạn/chấm trắng đường UV xatlas).
 *
 * Cách dùng:
 *   1. Thả các file `.glb` tải từ TRELLIS.2 vào `tools/blender/inbox/` (ví dụ `skin-hanfu.glb`, `xe-hoi.glb`).
 *   2. Chạy: `node tools/compress-glb-batch.mjs`
 *   3. File nén nhẹ sẵn sàng ở `public/models/<tên>.glb` — chỉ cần điền `glbPath` hoặc `skinGlbPath` trong `catalog3d.ts`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const inboxDir = path.join(root, 'tools', 'blender', 'inbox');
const outDir = path.join(root, 'public', 'models');

fs.mkdirSync(inboxDir, { recursive: true });
fs.mkdirSync(outDir, { recursive: true });

const files = fs.readdirSync(inboxDir).filter((f) => f.toLowerCase().endsWith('.glb'));
if (files.length === 0) {
  console.log(`Chưa có file .glb nào trong ${inboxDir}`);
  console.log('Thả file .glb từ TRELLIS.2 vào đó rồi chạy lại: node tools/compress-glb-batch.mjs');
  process.exit(0);
}

const isWin = process.platform === 'win32';
const npxBin = isWin ? 'npx.cmd' : 'npx';

for (const file of files) {
  const src = path.join(inboxDir, file);
  const dst = path.join(outDir, file);
  const rawBytes = fs.statSync(src).size;
  console.log(`Đang nén ${file} (${(rawBytes / 1024 / 1024).toFixed(2)} MB)...`);
  execFileSync(
    npxBin,
    [
      '@gltf-transform/cli',
      'draco',
      src,
      dst,
      '--method',
      'edgebreaker',
      '--quantize-position',
      '14',
      '--quantize-normal',
      '10',
      '--quantize-texcoord',
      '16',
    ],
    { stdio: 'inherit' },
  );
  const outBytes = fs.statSync(dst).size;
  const pct = Math.round((1 - outBytes / Math.max(1, rawBytes)) * 100);
  console.log(`-> Xong: public/models/${file} (${(outBytes / 1024 / 1024).toFixed(2)} MB, giảm ${pct}%)`);
}
