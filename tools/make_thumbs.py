#!/usr/bin/env python3
"""Sinh thumbnail cho Yubao (đợt tối ưu hiệu năng):
- public/scenes/thumbs/<slug>.webp : bản 256px (rộng) từ public/scenes/*.webp
- public/layers/thumbs/<name>.webp : bản 208x208 từ public/layers/*.webp (giữ alpha)
- public/bao/bao-base-thumb.webp   : bản 208x208 từ public/bao/bao-base.webp (thẻ Tiệm)
Chất lượng ~78. File gốc không đổi.
"""
from PIL import Image
import os, sys

ROOT = os.path.join(os.path.dirname(__file__), '..', 'public')

def save_thumb(src, dst, size):
    im = Image.open(src)
    im.thumbnail(size, Image.LANCZOS)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    im.save(dst, 'WEBP', quality=78, method=6)
    return os.path.getsize(src), os.path.getsize(dst)

def main():
    total_src = total_dst = 0
    # Scenes: 256px wide
    scenes = os.path.join(ROOT, 'scenes')
    n = 0
    for f in sorted(os.listdir(scenes)):
        if f.endswith('.webp'):
            s, d = save_thumb(os.path.join(scenes, f),
                              os.path.join(scenes, 'thumbs', f), (256, 256))
            total_src += s; total_dst += d; n += 1
    print(f'scenes: {n} files, {total_src/1024:.0f} KB -> {total_dst/1024:.0f} KB')
    # Layers: 208x208
    total_src = total_dst = 0
    layers = os.path.join(ROOT, 'layers')
    n = 0
    for f in sorted(os.listdir(layers)):
        if f.endswith('.webp'):
            s, d = save_thumb(os.path.join(layers, f),
                              os.path.join(layers, 'thumbs', f), (208, 208))
            total_src += s; total_dst += d; n += 1
    print(f'layers: {n} files, {total_src/1024:.0f} KB -> {total_dst/1024:.0f} KB')
    # bao-base thumb
    s, d = save_thumb(os.path.join(ROOT, 'bao', 'bao-base.webp'),
                      os.path.join(ROOT, 'bao', 'bao-base-thumb.webp'), (208, 208))
    print(f'bao-base: {s/1024:.1f} KB -> {d/1024:.1f} KB')

if __name__ == '__main__':
    main()
