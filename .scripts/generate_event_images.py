#!/usr/bin/env python3
"""
2026 春季新品发布会 - 20 张强一致性主题图片生成
DNA: 薄荷绿/裸粉/象牙白/香槟金 4 色板
策略: Openverse 检索 (3-4词短查询) + PIL 色板分析筛选
"""
import sys
sys.path.insert(0, '/Users/blacksheep/AI/AI-studio-demo/.scripts')

import os
from openverse_client import OpenverseClient
from image_analyzer import ImageAnalyzer

OUTPUT_DIR = "/Users/blacksheep/AI/AI-studio-demo/assets/projects/event-2026-spring"

EVENT_PALETTE = [
    (168, 213, 186),  # 薄荷绿
    (244, 194, 194),  # 裸粉
    (255, 255, 240),  # 象牙白
    (247, 231, 206),  # 香槟金
]

# 20 个分镜 (3-4 词短查询, 适配 Openverse API)
EVENT_SHOTS = [
    ("fashion show runway", False),
    ("model pink dress runway", False),
    ("fashion designer bow", False),
    ("backstage model preparation", False),
    ("silk fabric detail", False),
    ("fashion finale models", False),
    ("fashion show audience", True),
    ("model changing dress", False),
    ("evening gown runway", False),
    ("white suit fashion", False),
    ("hairstyle closeup beauty", False),
    ("led screen stage", False),
    ("pastel fashion runway", False),
    ("designer heels closeup", False),
    ("gold jewelry handbag", False),
    ("fashion group walking", False),
    ("fashion photographer camera", False),
    ("fashion sketch design", False),
    ("makeup artist model", False),
    ("fashion finale celebration", False),
]

PALETTE_TOLERANCE = 130


def main():
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    for f in os.listdir(OUTPUT_DIR):
        if f.endswith(".jpg"):
            os.remove(os.path.join(OUTPUT_DIR, f))

    client = OpenverseClient()
    analyzer = ImageAnalyzer()

    print("=" * 60)
    print("2026 春季新品发布会 - 强一致性主题图片生成")
    print("DNA: 薄荷绿/裸粉/象牙白/香槟金 4 色板")
    print(f"分镜: 20 个,容差 {PALETTE_TOLERANCE}")
    print("=" * 60)

    success = 0
    for i, (query, allow_gray) in enumerate(EVENT_SHOTS, 1):
        filename = f"event-{i:02d}.jpg"
        filepath = os.path.join(OUTPUT_DIR, filename)
        print(f"\n[{i:02d}/20] 检索: {query}")

        candidates = client.search(query, page_size=4)
        if not candidates:
            print(f"  ✗ 无候选")
            continue

        best_item = None
        best_score = -1
        best_color = None
        for item in candidates:
            url = client.get_image_url(item)
            img = analyzer.fetch_image(url)
            if img is None:
                continue
            color = analyzer.get_dominant_color(img)
            if color is None:
                continue

            if allow_gray and analyzer.is_mostly_grayscale(color):
                score = 1000
            else:
                distance = analyzer.distance_to_palette(color, EVENT_PALETTE)
                if distance < PALETTE_TOLERANCE:
                    score = 1000 - distance
                else:
                    score = -distance

            if score > best_score:
                best_score = score
                best_item = item
                best_color = color

        if best_item is None or best_score < 0:
            best_item = candidates[0]
            best_color = None
            print(f"  ⚠ 无色板匹配,使用首候选")
        else:
            print(f"  ✓ 色板评分 {best_score} | 主色 {best_color}")

        url = client.get_image_url(best_item)
        if client.download(url, filepath):
            size_kb = os.path.getsize(filepath) // 1024
            print(f"  ✓ {filename} ({size_kb} KB) | {client.get_title(best_item)[:40]}")
            success += 1
        else:
            print(f"  ✗ 下载失败")

    print("\n" + "=" * 60)
    print(f"完成: {success}/20 张")
    print("=" * 60)
    return 0 if success == 20 else 1


if __name__ == "__main__":
    sys.exit(main())
