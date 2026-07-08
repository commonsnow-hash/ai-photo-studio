# 09 - Folder Selection (文件夹选择)

> **关联分析:** [vibe-analysis run-id 2026-06-28-folder-selection](file:///Users/blacksheep/AI/AI-studio-demo/docs/vibe/analysis/2026-06-28-folder-selection/)
> **核心模块:** [file-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/file-manager.js)
> **入口页面:** [workflow.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/workflow.html)

---

## 🚀 30 秒快速了解

**文件夹选择**是批量工作流的入口功能，摄影师通过此功能选择包含待处理照片的文件夹，系统自动解析并生成预览。

**核心特点:**
- 双API自动适配（File System Access API + webkitdirectory）
- 支持拖拽上传
- 7种RAW格式 + 6种标准格式
- Blob URL内存管理
- 前6张缩略图预览 + Lightbox大图

---

## 1. 技术架构

### 1.1 双API分发

```
┌────────────────────────────────────────────────────────────────┐
│                    文件夹选择 API 分发                           │
├────────────────────────────────────────────────────────────────┤
│                                                                 │
│   FileManager.pickFolder()                                      │
│          │                                                      │
│          ▼                                                      │
│   ┌─────────────────────────────────────────┐                  │
│   │ 'showDirectoryPicker' in window ?       │                  │
│   └─────────────────┬───────────────────────┘                  │
│                     │                                            │
│          ┌──────────┴──────────┐                               │
│          ▼                     ▼                               │
│       YES                     NO                               │
│          │                     │                               │
│          ▼                     ▼                               │
│   ┌─────────────┐       ┌─────────────┐                      │
│   │ showDirect- │       │ webkit-     │                      │
│   │ oryPicker() │       │ directory   │                      │
│   │ (现代浏览器) │       │ (降级方案)  │                      │
│   └──────┬──────┘       └──────┬──────┘                      │
│          │                      │                              │
│          │ recursive             │ single-level               │
│          │ directory             │ file selection             │
│          │ traversal             │                            │
│          └──────────┬───────────┘                            │
│                     ▼                                          │
│              files: File[]                                     │
└────────────────────────────────────────────────────────────────┘
```

### 1.2 浏览器兼容性

| 浏览器 | 支持API | 遍历方式 |
|--------|--------|---------|
| Chrome 86+ | ✅ showDirectoryPicker | 递归 |
| Edge 86+ | ✅ showDirectoryPicker | 递归 |
| Safari | ❌ | webkitdirectory (单层) |
| Firefox | ❌ | webkitdirectory (单层) |

---

## 2. 核心API

### 2.1 FileManager 模块 (IIFE)

```javascript
window.FileManager = {
  // 文件夹选择入口
  pickFolder(),           // → Promise<File[]>

  // 拖拽上传入口
  handleDrop(dataTransfer), // → Promise<File[]>

  // 文件过滤
  filterImages(files),      // → File[]

  // 预览生成
  createPreview(file, index),  // → ImageData
  createPreviews(files),       // → ImageData[]

  // 尺寸加载
  loadAllDimensions(images), // → Promise<ImageData[]>
  getImageDimensions(file),  // → Promise<{width, height}>

  // 内存管理
  revokePreview(url),        // → void
  clearAllPreviews(),       // → void

  // 工具函数
  formatFileSize(bytes),    // → string
  isRawFile(filename),      // → boolean
  isImageFile(filename),    // → boolean
  getFileType(filename),    // → string
  revokePreview(url),       // → void
  clearAllPreviews()        // → void
};
```

### 2.2 文件过滤正则

```javascript
// file-manager.js:8
const IMAGE_EXTENSIONS = /\.(jpg|jpeg|png|gif|bmp|webp|raw|nef|cr2|cr3|arw|dng|rw2|orf)$/i;
```

---

## 3. 支持的文件格式

### 3.1 标准格式

| 格式 | 扩展名 | MIME类型 |
|------|--------|----------|
| JPEG | jpg, jpeg | image/jpeg |
| PNG | png | image/png |
| GIF | gif | image/gif |
| WebP | webp | image/webp |
| BMP | bmp | image/bmp |

### 3.2 RAW格式

| 格式 | 扩展名 | 相机品牌 |
|------|--------|---------|
| RAW | raw | 通用 |
| NEF | nef | Nikon |
| CR2 | cr2 | Canon (旧) |
| CR3 | cr3 | Canon (新) |
| ARW | arw | Sony |
| DNG | dng | Adobe/Leica |
| RW2 | rw2 | Panasonic |
| ORF | orf | Olympus |

---

## 4. 业务流程

### 4.1 主流程

```
用户点击/拖拽
       │
       ▼
┌─────────────────────────────────────┐
│      FileManager.pickFolder()       │
│      / handleDrop(dataTransfer)      │
└─────────────────┬───────────────────┘
                  │
                  ▼
┌─────────────────────────────────────┐
│         双API分发逻辑                │
│  showDirectoryPicker / webkitdirectory│
└─────────────────┬───────────────────┘
                  │
                  ▼
┌─────────────────────────────────────┐
│      FileManager.filterImages()      │
│      过滤非图片文件                   │
└─────────────────┬───────────────────┘
                  │
                  ▼
┌─────────────────────────────────────┐
│     FileManager.createPreviews()     │
│      生成Blob预览URL                 │
└─────────────────┬───────────────────┘
                  │
                  ▼
┌─────────────────────────────────────┐
│     processFiles() + renderFolder   │
│      更新UI + 显示缩略图             │
└─────────────────┬───────────────────┘
                  │
                  ▼
┌─────────────────────────────────────┐
│     WorkflowEngine.start()           │
│      进入P0-P6批量处理              │
└─────────────────────────────────────┘
```

### 4.2 拖拽上传流程

```
用户拖拽文件夹到DropZone
       │
       ▼
dataTransfer.items[i].webkitGetAsEntry()
       │
       ▼
entry.isFile ? entry.file() : entry.createReader().readEntries()
       │
       ▼
递归遍历目录 → files[]
       │
       ▼
后续流程同上
```

---

## 5. 数据结构

### 5.1 ImageData 返回结构

```javascript
{
  id: 'img-1719456000000-0',      // 唯一ID
  filename: 'DSC_0001.jpg',       // 文件名
  file: File {...},                // 原始File对象
  previewUrl: 'blob:http://...',   // Blob预览URL
  size: 2456789,                   // 文件大小(bytes)
  type: 'image/jpeg',              // MIME类型
  width: null,                    // 宽度(异步加载)
  height: null,                   // 高度(异步加载)
  path: 'photos/DSC_0001.jpg'     // 相对路径
}
```

### 5.2 内部状态

```javascript
// file-manager.js:9
const previewUrls = new Set();  // 追踪所有Blob URL

// workflow.html
let selectedFiles = [];          // 用户选择的文件
let folderPreviewImages = [];    // 预览图片数据
```

---

## 6. 内存管理

### 6.1 Blob URL生命周期

```
URL.createObjectURL(file)
       │
       │ 创建Blob URL
       │ blob:http://localhost:8080/xxx
       │
       ▼
浏览器内存中保存Blob对象引用
       │
       │ 直到调用 revokeObjectURL
       │ 或页面关闭
       ▼
URL.revokeObjectURL(url)
       │
       │ 释放内存
       ▼
Blob对象被垃圾回收
```

### 6.2 内存追踪机制

```javascript
// file-manager.js:9
const previewUrls = new Set();  // 全局追踪集合

// 创建时添加
function createPreview(file, index = 0) {
  const url = URL.createObjectURL(file);
  previewUrls.add(url);  // 追踪
  return { previewUrl: url, ... };
}

// 释放单个
function revokePreview(url) {
  if (url && previewUrls.has(url)) {
    URL.revokeObjectURL(url);
    previewUrls.delete(url);
  }
}

// 释放全部
function clearAllPreviews() {
  previewUrls.forEach((url) => URL.revokeObjectURL(url));
  previewUrls.clear();
}
```

### 6.3 释放时机

| 时机 | 操作 | 位置 |
|------|------|------|
| 重新选择文件夹 | clearAllPreviews() | workflow.html:996 |
| 页面卸载 | (浏览器自动回收) | - |

---

## 7. UI交互

### 7.1 初始状态

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│              ┌─────────────────────┐                        │
│              │     📁 文件夹图标    │                        │
│              └─────────────────────┘                        │
│                                                             │
│                  选择照片文件夹                              │
│             点击选择 或 拖拽文件夹到此处                       │
│                                                             │
│     支持格式: JPG, PNG, WEBP, RAW (NEF/CR3/ARW/DNG)         │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 7.2 选择后状态

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│  📁 所选文件                              [更换]           │
│  20 张照片 · 245MB                                          │
│                                                             │
│  ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐               │
│  │img1│ │img2│ │img3│ │img4│ │img5│ │img6│ +14          │
│  └────┘ └────┘ └────┘ └────┘ └────┘ └────┘               │
│                                                             │
│                            [开始处理]                        │
└─────────────────────────────────────────────────────────────┘
```

### 7.3 Lightbox大图预览

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │                                                     │   │
│  │                    大图预览                          │   │
│  │                                                     │   │
│  │         [◀]      IMG_1234.jpg      [▶]            │   │
│  │                  3 / 20                             │   │
│  │                                                     │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 8. 异常处理

### 8.1 错误类型

| 错误类型 | 原因 | 处理 |
|---------|------|------|
| AbortError | 用户取消选择器 | 返回空数组[] |
| NotAllowedError | 权限不足 | reject Error |
| TypeError | 无图片文件 | alert提示用户 |

### 8.2 AbortError处理

```javascript
// file-manager.js:53-58
} catch (err) {
  if (err.name === 'AbortError') {
    return []; // 用户取消，返回空数组
  }
  throw err;
}
```

---

## 9. 性能优化

### 9.1 批量尺寸加载

```javascript
// file-manager.js:215-228
async function loadAllDimensions(images) {
  const batchSize = 10;  // 每批10张，避免阻塞

  for (let i = 0; i < images.length; i += batchSize) {
    const batch = images.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map((img) => getImageDimensions(img))
    );
    results.push(...batchResults);
  }

  return results;
}
```

### 9.2 懒加载缩略图

```html
<!-- workflow.html:931 -->
<img src="${img.previewUrl}" loading="lazy" alt="${img.filename}">
```

---

## 10. 关键代码位置

| 功能 | 文件:行号 |
|------|----------|
| 双API分发 | file-manager.js:14-21 |
| FS API实现 | file-manager.js:23-59 |
| 降级方案 | file-manager.js:61-80 |
| 拖拽处理 | file-manager.js:85-159 |
| 递归遍历 | file-manager.js:37-49 |
| 文件过滤 | file-manager.js:164-171 |
| 预览生成 | file-manager.js:176-195 |
| Blob追踪 | file-manager.js:9 |
| 内存释放 | file-manager.js:233-243 |
| pickFolder入口 | workflow.html:899-906 |
| processFiles | workflow.html:988-1045 |
| 缩略图渲染 | workflow.html:918-943 |

---

## 11. 总结

### 优势

1. **双API自动降级**: 无需浏览器适配代码
2. **递归目录遍历**: File System Access API支持子文件夹
3. **RAW格式支持**: 覆盖主流相机品牌
4. **完善的内存管理**: Set追踪 + 3个释放点
5. **批量预览**: Promise.all并行加载

### 局限性

| 限制 | 说明 | 解决方案 |
|------|------|---------|
| Safari/Firefox无递归 | webkitdirectory只支持单层 | 用户需手动选择每个文件夹 |
| 无云端支持 | 纯本地文件处理 | 未来可扩展 |

---

**关联文档:**
- [vibe-analysis 2026-06-28-folder-selection](file:///Users/blacksheep/AI/AI-studio-demo/docs/vibe/analysis/2026-06-28-folder-selection/)
- [06-batch-workflow.md](06-batch-workflow.md) - 批量工作流
- [02-business-flows.md](02-business-flows.md) - 业务闭环
