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

    def get_title(self, item):
        return item.get("title", "")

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
