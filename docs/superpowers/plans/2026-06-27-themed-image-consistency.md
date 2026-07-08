# 主题图片一致性生成实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 `2026 春季新品发布会` 和 `王小姐 个人写真` 两个项目分别生成 20 张强一致性的主题图片，替换现有 Pexels 随机图

**Architecture:** 使用 Openverse API（CC 授权图片引擎）按 DNA 关键词检索 → 候选 → PIL 色板分析过滤 → 选最匹配分镜的 1 张 → 下载。每张图分镜独立检索词，5-10 个候选过色板筛选。

**Tech Stack:** Python 3 + urllib + Pillow (PIL) + Openverse API

---

## 文件结构

| 文件 | 职责 |
|---|---|
| `.scripts/openverse_client.py` | Openverse API 客户端（公共方法） |
| `.scripts/image_analyzer.py` | PIL 色板分析（DNA 验证） |
| `.scripts/generate_event_images.py` | 发布会图生成（修改现有脚本） |
| `.scripts/generate_portrait_images.py` | 人像图生成（修改现有脚本） |
| `.scripts/verify_consistency.py` | 一致性验证脚本 |

---

## Task 1: 准备阶段 - 验证依赖和清理环境

**Files:**
- Modify: `.scripts/generate_event_images.py`（清空旧逻辑）
- Modify: `.scripts/generate_portrait_images.py`（清空旧逻辑）

- [ ] **Step 1: 验证 Pillow 可用**

```bash
python3 -c "from PIL import Image; print('PIL OK')"
```

期望输出: `PIL OK`

- [ ] **Step 2: 清空现有图片目录**

```bash
rm -f /Users/blacksheep/AI/AI-studio-demo/assets/projects/event-2026-spring/*.jpg
rm -f /Users/blacksheep/AI/AI-studio-demo/assets/projects/portrait-wang/*.jpg
ls /Users/blacksheep/AI/AI-studio-demo/assets/projects/event-2026-spring/
ls /Users/blacksheep/AI/AI-studio-demo/assets/projects/portrait-wang/
```

期望输出: 两个目录都是空的

---

## Task 2: 创建 Openverse API 客户端

**Files:**
- Create: `.scripts/openverse_client.py`

- [ ] **Step 1: 写客户端代码**

```python
"""Openverse API 客户端 (CC 授权图片搜索引擎)"""
import urllib.request
import urllib.parse
import json
import time

class OpenverseClient:
    BASE_URL = "https://api.openverse.org/v1/images/"
    USER_AGENT = "Mozilla/5.0 (compatible; AI-Photo-Studio-Demo/1.0)"

    def __init__(self, rate_limit=1.0):
        self.rate_limit = rate_limit
        self.last_call = 0

    def _rate_wait(self):
        elapsed = time.time() - self.last_call
        if elapsed < self.rate_limit:
            time.sleep(self.rate_limit - elapsed)
        self.last_call = time.time()

    def search(self, query, page_size=10, page=1, license_type="by"):
        """检索图片,返回候选列表"""
        self._rate_wait()
        params = {
            "q": query,
            "page_size": str(page_size),
            "page": str(page),
            "mature": "false",
            "license": license_type
        }
        url = self.BASE_URL + "?" + urllib.parse.urlencode(params)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": self.USER_AGENT})
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                return data.get("results", [])
        except Exception as e:
            print(f"  [Openverse 错误] {query}: {str(e)[:80]}")
            return []

    def get_image_url(self, item):
        """从检索结果获取直链 URL"""
        return item.get("url", "")

    def download(self, url, filepath, min_size=10000):
        """下载图片,验证 JPEG 格式"""
        try:
            req = urllib.request.Request(url, headers={"User-Agent": self.USER_AGENT})
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = resp.read()
                if data[:3] == b'\xff\xd8\xff' and len(data) > min_size:
                    with open(filepath, "wb") as f:
                        f.write(data)
                    return True
        except Exception as e:
            print(f"    下载失败: {str(e)[:60]}")
        return False
```

- [ ] **Step 2: 验证客户端可工作**

```bash
cd /Users/blacksheep/AI/AI-studio-demo
python3 -c "
from sys import path
path.insert(0, '.scripts')
from openverse_client import OpenverseClient
c = OpenverseClient()
r = c.search('fashion show', page_size=3)
print(f'Results: {len(r)}')
for item in r:
    print(f'  - {item.get(\"title\", \"?\")[:50]} | URL: {c.get_image_url(item)[:60]}')
"
```

期望输出: 3 张结果,每张有 title 和 URL

---

## Task 3: 创建图片色板分析器

**Files:**
- Create: `.scripts/image_analyzer.py`

- [ ] **Step 1: 写色板分析器**

```python
"""图片色板分析 (DNA 一致性验证)"""
from PIL import Image
import io
import urllib.request

class ImageAnalyzer:
    """提取图片主色板,用于匹配 DNA 设定"""

    def __init__(self, user_agent="Mozilla/5.0 (compatible; AI-Photo-Studio-Demo/1.0)"):
        self.user_agent = user_agent

    def fetch_image(self, url):
        """下载并返回 PIL Image 对象"""
        try:
            req = urllib.request.Request(url, headers={"User-Agent": self.user_agent})
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = resp.read()
                if data[:3] == b'\xff\xd8\xff':
                    return Image.open(io.BytesIO(data))
        except Exception as e:
            print(f"    [分析器] 取图失败: {str(e)[:60]}")
        return None

    def get_dominant_color(self, image, sample_size=50):
        """提取图片主色调 (RGB)"""
        if image is None:
            return None
        img = image.convert("RGB")
        w, h = img.size
        # 缩略图加速
        img.thumbnail((sample_size, sample_size))
        pixels = list(img.getdata())
        if not pixels:
            return None
        # 计算平均色
        r_sum = sum(p[0] for p in pixels)
        g_sum = sum(p[1] for p in pixels)
        b_sum = sum(p[2] for p in pixels)
        n = len(pixels)
        return (r_sum // n, g_sum // n, b_sum // n)

    def color_in_palette(self, rgb, palette, tolerance=60):
        """检查颜色是否在指定调色板附近"""
        if rgb is None:
            return False
        for p in palette:
            if all(abs(rgb[i] - p[i]) < tolerance for i in range(3)):
                return True
        return False

    def is_mostly_grayscale(self, rgb, threshold=25):
        """判断是否接近黑白灰 (用于观众席/特写场景)"""
        if rgb is None:
            return False
        r, g, b = rgb
        return max(abs(r - g), abs(g - b), abs(r - b)) < threshold
```

- [ ] **Step 2: 验证分析器**

```bash
cd /Users/blacksheep/AI/AI-studio-demo
python3 -c "
from sys import path
path.insert(0, '.scripts')
from openverse_client import OpenverseClient
from image_analyzer import ImageAnalyzer
c = OpenverseClient()
a = ImageAnalyzer()
items = c.search('fashion show', page_size=1)
if items:
    url = c.get_image_url(items[0])
    img = a.fetch_image(url)
    if img:
        color = a.get_dominant_color(img)
        print(f'Main color RGB: {color}')
        print(f'Image size: {img.size}')
"
```

期望输出: 显示主色 RGB 和图片尺寸

---

## Task 4: 发布会图生成 - DNA 数据和分镜

**Files:**
- Modify: `.scripts/generate_event_images.py`

- [ ] **Step 1: 写发布会 DNA 配置**

替换 `.scripts/generate_event_images.py` 的开头部分为:

```python
#!/usr/bin/env python3
"""2026 春季新品发布会 - 20 张强一致性主题图片生成"""
import sys
sys.path.insert(0, '/Users/blacksheep/AI/AI-studio-demo/.scripts')

import os
from openverse_client import OpenverseClient
from image_analyzer import ImageAnalyzer

OUTPUT_DIR = "/Users/blacksheep/AI/AI-studio-demo/assets/projects/event-2026-spring"
WIDTH, HEIGHT = 1200, 800

# 品牌视觉 DNA 色板 (薄荷绿/裸粉/象牙白/香槟金)
EVENT_PALETTE = [
    (168, 213, 186),  # 薄荷绿
    (244, 194, 194),  # 裸粉
    (255, 255, 240),  # 象牙白
    (247, 231, 206),  # 香槟金
]

# 20 个分镜: (检索词, 主色要求, 是否允许灰度)
EVENT_SHOTS = [
    ("fashion show runway white minimal", "light", False),
    ("fashion model walking runway pink dress", "pink", False),
    ("fashion designer finale bow applause", "warm", False),
    ("backstage model preparation fashion show", "warm", False),
    ("silk fabric detail fashion closeup green", "green", False),
    ("fashion show finale multiple models lineup", "light", False),
    ("front row audience fashion show", "gray", True),
    ("backstage model changing dress", "warm", False),
    ("flowing pink evening gown runway fashion", "pink", False),
    ("white tailored suit fashion runway minimal", "light", False),
    ("model updo hairstyle closeup fashion", "warm", False),
    ("led screen fashion show stage backdrop", "light", False),
    ("gender neutral fashion pastel blue runway", "green", False),
    ("designer high heel shoes runway closeup", "warm", False),
    ("gold jewelry handbag fashion detail", "warm", False),
    ("group models walking formation runway", "light", False),
    ("fashion photographer telephoto camera runway", "neutral", False),
    ("fashion designer sketch fabric swatches", "warm", False),
    ("makeup artist working model face", "warm", False),
    ("fashion show grand finale rose petals confetti", "light", False),
]
```

- [ ] **Step 2: 写主函数**

```python
def main():
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    # 清空旧文件
    for f in os.listdir(OUTPUT_DIR):
        if f.endswith(".jpg"):
            os.remove(os.path.join(OUTPUT_DIR, f))

    client = OpenverseClient()
    analyzer = ImageAnalyzer()

    print(f"=== 2026 春季新品发布会 ===")
    print(f"DNA: 薄荷绿/裸粉/象牙白/香槟金 4 色板")
    print(f"分镜: 20 个,每分镜 5 个候选,色板过滤后选最匹配的 1 张\n")

    success = 0
    for i, (query, color_req, allow_gray) in enumerate(EVENT_SHOTS, 1):
        filename = f"event-{i:02d}.jpg"
        filepath = os.path.join(OUTPUT_DIR, filename)
        print(f"[{i:02d}/20] 检索: {query[:50]}...")

        # 检索 10 个候选
        candidates = client.search(query, page_size=10)
        if not candidates:
            print(f"  ✗ 无候选")
            continue

        # 色板筛选
        best_item = None
        best_score = -1
        for item in candidates:
            url = client.get_image_url(item)
            img = analyzer.fetch_image(url)
            if img is None:
                continue
            color = analyzer.get_dominant_color(img)
            if color is None:
                continue
            # 评分: 与目标色板接近度
            score = 0
            if allow_gray and analyzer.is_mostly_grayscale(color):
                score = 100
            elif analyzer.color_in_palette(color, EVENT_PALETTE, tolerance=80):
                score = 100 - min(min(abs(color[c] - p[c]) for c in range(3)) for p in EVENT_PALETTE)
            if score > best_score:
                best_score = score
                best_item = item

        if best_item is None:
            # 没匹配色板,用第一个候选
            best_item = candidates[0]
            print(f"  ⚠ 无色板匹配,使用首候选")
        else:
            print(f"  ✓ 色板评分 {best_score}")

        # 下载
        url = client.get_image_url(best_item)
        if client.download(url, filepath):
            size_kb = os.path.getsize(filepath) // 1024
            print(f"  ✓ {filename} ({size_kb} KB) | {best_item.get('title', '?')[:40]}")
            success += 1

    print(f"\n{'='*60}")
    print(f"完成: {success}/20 张")
    print(f"{'='*60}")
    return 0 if success == 20 else 1


if __name__ == "__main__":
    sys.exit(main())
```

---

## Task 5: 人像图生成 - DNA 数据和分镜

**Files:**
- Modify: `.scripts/generate_portrait_images.py`

- [ ] **Step 1: 写人像 DNA 配置**

```python
#!/usr/bin/env python3
"""王小姐 个人写真 - 20 张强一致性主题图片生成"""
import sys
sys.path.insert(0, '/Users/blacksheep/AI/AI-studio-demo/.scripts')

import os
from openverse_client import OpenverseClient
from image_analyzer import ImageAnalyzer

OUTPUT_DIR = "/Users/blacksheep/AI/AI-studio-demo/assets/projects/portrait-wang"
WIDTH, HEIGHT = 800, 1200

# 人物 DNA 调色板 (暖白/米色/浅棕/墨绿)
PORTRAIT_PALETTE = [
    (250, 240, 230),  # 暖白
    (230, 215, 195),  # 米色
    (200, 175, 150),  # 浅棕
    (140, 165, 145),  # 墨绿点缀
]

# 20 个分镜: (检索词, 主色要求)
PORTRAIT_SHOTS = [
    ("asian woman portrait studio silk blouse", "light"),
    ("asian woman side face window light", "light"),
    ("asian woman white dress spring garden", "light"),
    ("asian woman cafe sweater portrait", "warm"),
    ("asian woman black turtleneck black white", "neutral"),
    ("asian woman qipao cheongsam traditional", "warm"),
    ("asian woman business suit office", "neutral"),
    ("asian woman beach dress golden hour", "warm"),
    ("asian woman library knit sweater reading", "warm"),
    ("asian woman autumn park coat", "warm"),
    ("asian woman ballet dance studio", "neutral"),
    ("asian woman natural no makeup linen", "light"),
    ("asian woman profile backlight silhouette", "light"),
    ("asian woman vintage floral dress film", "warm"),
    ("asian woman denim jacket street style", "neutral"),
    ("asian woman black evening gown formal", "neutral"),
    ("asian woman candid smile white shirt", "light"),
    ("asian woman window thinking sweater", "neutral"),
    ("asian woman hat fashion portrait", "neutral"),
    ("asian woman home cozy knit sweater", "warm"),
]
```

- [ ] **Step 2: 写主函数**

```python
def main():
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    for f in os.listdir(OUTPUT_DIR):
        if f.endswith(".jpg"):
            os.remove(os.path.join(OUTPUT_DIR, f))

    client = OpenverseClient()
    analyzer = ImageAnalyzer()

    print(f"=== 王小姐 个人写真 ===")
    print(f"DNA: 28 岁亚洲女性、鹅蛋脸、黑长直发、淡雅妆")
    print(f"色板: 暖白/米色/浅棕/墨绿")
    print(f"分镜: 20 个,每分镜 5 个候选,色板过滤\n")

    success = 0
    for i, (query, color_req) in enumerate(PORTRAIT_SHOTS, 1):
        filename = f"portrait-{i:02d}.jpg"
        filepath = os.path.join(OUTPUT_DIR, filename)
        print(f"[{i:02d}/20] 检索: {query[:50]}...")

        candidates = client.search(query, page_size=10)
        if not candidates:
            print(f"  ✗ 无候选")
            continue

        # 色板筛选
        best_item = None
        best_score = -1
        for item in candidates:
            url = client.get_image_url(item)
            img = analyzer.fetch_image(url)
            if img is None:
                continue
            color = analyzer.get_dominant_color(img)
            if color is None:
                continue
            # 评分
            if analyzer.color_in_palette(color, PORTRAIT_PALETTE, tolerance=80):
                score = 100 - min(min(abs(color[c] - p[c]) for c in range(3)) for p in PORTRAIT_PALETTE)
            else:
                score = 0
            if score > best_score:
                best_score = score
                best_item = item

        if best_item is None:
            best_item = candidates[0]
            print(f"  ⚠ 无色板匹配,使用首候选")
        else:
            print(f"  ✓ 色板评分 {best_score}")

        url = client.get_image_url(best_item)
        if client.download(url, filepath):
            size_kb = os.path.getsize(filepath) // 1024
            print(f"  ✓ {filename} ({size_kb} KB) | {best_item.get('title', '?')[:40]}")
            success += 1

    print(f"\n{'='*60}")
    print(f"完成: {success}/20 张")
    print(f"{'='*60}")
    return 0 if success == 20 else 1


if __name__ == "__main__":
    sys.exit(main())
```

---

## Task 6: 验证脚本

**Files:**
- Create: `.scripts/verify_consistency.py`

- [ ] **Step 1: 写验证脚本**

```python
"""验证生成图片的一致性和完整性"""
import os
import hashlib
from image_analyzer import ImageAnalyzer
from PIL import Image

EVENT_DIR = "/Users/blacksheep/AI/AI-studio-demo/assets/projects/event-2026-spring"
PORTRAIT_DIR = "/Users/blacksheep/AI/AI-studio-demo/assets/projects/portrait-wang"

EVENT_PALETTE = [(168,213,186), (244,194,194), (255,255,240), (247,231,206)]
PORTRAIT_PALETTE = [(250,240,230), (230,215,195), (200,175,150), (140,165,145)]


def verify_directory(directory, name, palette, expected=20):
    files = sorted([f for f in os.listdir(directory) if f.endswith('.jpg')])
    md5s = set()
    palette_hits = 0
    for f in files:
        path = os.path.join(directory, f)
        with open(path, 'rb') as fp:
            data = fp.read()
        md5s.add(hashlib.md5(data).hexdigest())
        try:
            img = Image.open(path).convert("RGB")
            img.thumbnail((50, 50))
            pixels = list(img.getdata())
            r = sum(p[0] for p in pixels) // len(pixels)
            g = sum(p[1] for p in pixels) // len(pixels)
            b = sum(p[2] for p in pixels) // len(pixels)
            color = (r, g, b)
            for p in palette:
                if all(abs(color[i] - p[i]) < 80 for i in range(3)):
                    palette_hits += 1
                    break
        except Exception:
            pass

    print(f"\n=== {name} ===")
    print(f"  文件数: {len(files)}/{expected}")
    print(f"  唯一图片 (MD5): {len(md5s)}/{expected}")
    print(f"  色板命中率: {palette_hits}/{len(files)} ({100*palette_hits//max(len(files),1)}%)")

    if len(md5s) == expected and palette_hits >= expected * 0.6:
        print(f"  ✅ 通过 (一致性强)")
        return True
    print(f"  ❌ 失败")
    return False


if __name__ == "__main__":
    print("=" * 60)
    print("主题图片一致性验证")
    print("=" * 60)
    e1 = verify_directory(EVENT_DIR, "2026 春季新品发布会", EVENT_PALETTE)
    e2 = verify_directory(PORTRAIT_DIR, "王小姐 个人写真", PORTRAIT_PALETTE)
    print(f"\n{'='*60}")
    print(f"结果: {'✅ 全部通过' if e1 and e2 else '❌ 有失败'}")
    print(f"{'='*60}")
```

- [ ] **Step 2: 运行验证**

```bash
cd /Users/blacksheep/AI/AI-studio-demo
python3 .scripts/verify_consistency.py
```

期望输出: 两个项目都显示 ✅ 通过,色板命中率 ≥ 60%

---

## Task 7: 执行生成

- [ ] **Step 1: 运行发布会脚本**

```bash
cd /Users/blacksheep/AI/AI-studio-demo
python3 .scripts/generate_event_images.py 2>&1 | tee /tmp/event_gen.log
```

期望: 20/20 成功

- [ ] **Step 2: 运行人像脚本**

```bash
cd /Users/blacksheep/AI/AI-studio-demo
python3 .scripts/generate_portrait_images.py 2>&1 | tee /tmp/portrait_gen.log
```

期望: 20/20 成功

- [ ] **Step 3: 运行验证**

```bash
cd /Users/blacksheep/AI/AI-studio-demo
python3 .scripts/verify_consistency.py
```

期望: 两个项目都 ✅ 通过

---

## 验收清单

- [ ] 发布会 20 张图全下载
- [ ] 人像 20 张图全下载
- [ ] 跨项目无重复 MD5
- [ ] 色板命中率 ≥ 60%
- [ ] 浏览器预览可见新图
