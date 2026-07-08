"""验证生成图片的一致性和完整性"""
import os
import hashlib
from PIL import Image

EVENT_DIR = "/Users/blacksheep/AI/AI-studio-demo/assets/projects/event-2026-spring"
PORTRAIT_DIR = "/Users/blacksheep/AI/AI-studio-demo/assets/projects/portrait-wang"

EVENT_PALETTE = [(168, 213, 186), (244, 194, 194), (255, 255, 240), (247, 231, 206)]
PORTRAIT_PALETTE = [(250, 240, 230), (230, 215, 195), (200, 175, 150), (140, 165, 145)]


def get_dominant_color(path):
    try:
        img = Image.open(path).convert("RGB")
        img.thumbnail((50, 50))
        pixels = list(img.getdata())
        r = sum(p[0] for p in pixels) // len(pixels)
        g = sum(p[1] for p in pixels) // len(pixels)
        b = sum(p[2] for p in pixels) // len(pixels)
        return (r, g, b)
    except Exception:
        return None


def distance_to_palette(rgb, palette):
    if rgb is None:
        return 999
    return min(min(abs(rgb[i] - p[i]) for i in range(3)) for p in palette)


def verify_directory(directory, name, palette, expected=20, tolerance=100):
    files = sorted([f for f in os.listdir(directory) if f.endswith('.jpg')])
    md5s = set()
    palette_hits = 0
    distances = []

    print(f"\n{'='*60}")
    print(f"  {name}")
    print(f"{'='*60}")

    for f in files:
        path = os.path.join(directory, f)
        with open(path, 'rb') as fp:
            data = fp.read()
        md5s.add(hashlib.md5(data).hexdigest())
        color = get_dominant_color(path)
        if color:
            d = distance_to_palette(color, palette)
            distances.append(d)
            if d < tolerance:
                palette_hits += 1
            print(f"  {f} | 主色 {color} | 色距 {d:3d} | {'✓' if d < tolerance else '✗'}")
        else:
            print(f"  {f} | 无法分析")

    print(f"\n  --- 统计 ---")
    print(f"  文件数: {len(files)}/{expected}")
    print(f"  唯一图片 (MD5): {len(md5s)}/{expected}")
    if distances:
        print(f"  色板命中率: {palette_hits}/{len(files)} ({100*palette_hits//max(len(files),1)}%)")
        print(f"  平均色距: {sum(distances)//len(distances)} (越小越一致)")

    passed = len(md5s) == expected and len(files) == expected
    strong_consistency = palette_hits >= expected * 0.6
    print(f"  {'✅ 通过' if passed and strong_consistency else '⚠️ 通过但一致性弱' if passed else '❌ 失败'}")
    return passed and strong_consistency


if __name__ == "__main__":
    print("\n" + "=" * 60)
    print("  主题图片一致性验证")
    print("=" * 60)

    e1 = verify_directory(EVENT_DIR, "2026 春季新品发布会", EVENT_PALETTE)
    e2 = verify_directory(PORTRAIT_DIR, "王小姐 个人写真", PORTRAIT_PALETTE)

    print(f"\n{'='*60}")
    print(f"  最终结果: {'✅ 全部通过 (强一致性)' if e1 and e2 else '⚠️ 部分通过'}")
    print(f"{'='*60}\n")
