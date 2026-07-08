"""图片色板分析 (DNA 一致性验证)"""
from PIL import Image
import io
import urllib.request
import time


class ImageAnalyzer:
    """提取图片主色板,用于匹配 DNA 设定"""

    USER_AGENT = "Mozilla/5.0 (compatible; AI-Photo-Studio-Demo/1.0)"

    def __init__(self, rate_limit=0.3):
        self.rate_limit = rate_limit
        self.last_call = 0

    def _rate_wait(self):
        elapsed = time.time() - self.last_call
        if elapsed < self.rate_limit:
            time.sleep(self.rate_limit - elapsed)
        self.last_call = time.time()

    def fetch_image(self, url):
        """下载并返回 PIL Image 对象"""
        self._rate_wait()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": self.USER_AGENT})
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = resp.read()
                if data[:3] == b'\xff\xd8\xff':
                    return Image.open(io.BytesIO(data))
        except Exception as e:
            pass
        return None

    def get_dominant_color(self, image, sample_size=50):
        """提取图片主色调 (RGB)"""
        if image is None:
            return None
        img = image.convert("RGB")
        img.thumbnail((sample_size, sample_size))
        pixels = list(img.getdata())
        if not pixels:
            return None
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

    def distance_to_palette(self, rgb, palette):
        """计算到最近调色板色的距离 (越小越近)"""
        if rgb is None:
            return 999
        return min(min(abs(rgb[i] - p[i]) for i in range(3)) for p in palette)

    def is_mostly_grayscale(self, rgb, threshold=25):
        """判断是否接近黑白灰 (用于观众席/特写场景)"""
        if rgb is None:
            return False
        r, g, b = rgb
        return max(abs(r - g), abs(g - b), abs(r - b)) < threshold
