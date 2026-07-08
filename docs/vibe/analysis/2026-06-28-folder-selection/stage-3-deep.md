# Stage 3: Deep Analysis — 深度分析

> **Run ID:** 2026-06-28-folder-selection
> **产出:** 核心模块深度解析
> **关联:** [Stage 2](stage-2-classification.md)

---

## 维度1: 架构与模块边界

### 1.1 FileManager 模块架构

```
┌─────────────────────────────────────────────────────────────┐
│              FileManager (IIFE模块)                           │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐  │
│  │              对外API (window.FileManager)              │  │
│  ├─────────────────────────────────────────────────────┤  │
│  │  pickFolder()          - 文件夹选择入口               │  │
│  │  handleDrop()          - 拖拽处理入口                │  │
│  │  filterImages()        - 文件过滤                    │  │
│  │  createPreview()       - 单图预览生成                 │  │
│  │  createPreviews()      - 批量预览生成                 │  │
│  │  getImageDimensions()   - 获取图片尺寸                 │  │
│  │  loadAllDimensions()   - 批量加载尺寸                 │  │
│  │  revokePreview()        - 释放单个预览URL             │  │
│  │  clearAllPreviews()    - 清空所有预览URL             │  │
│  │  formatFileSize()       - 格式化文件大小               │  │
│  │  isRawFile()            - 判断是否RAW格式             │  │
│  └─────────────────────────────────────────────────────┘  │
│                            │                               │
│  ┌─────────────────────────▼───────────────────────────┐  │
│  │                    内部实现                            │  │
│  ├───────────────────────────────────────────────────────┤  │
│  │  pickFolderWithFSAPI()    - File System Access API   │  │
│  │  pickFolderWithInput()    - webkitdirectory降级      │  │
│  │  getFilesRecursively()   - 递归遍历生成器            │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
│  内部状态:                                                  │
│  - previewUrls: Set<string>   (内存中的Blob URL集合)      │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 关键代码路径

| 功能 | 文件位置 | 核心逻辑 |
|------|---------|---------|
| 文件夹选择入口 | file-manager.js:14-21 | 双API分发 |
| FS API选择 | file-manager.js:23-59 | showDirectoryPicker |
| 降级选择 | file-manager.js:61-80 | webkitdirectory input |
| 拖拽处理 | file-manager.js:85-159 | webkitGetAsEntry |
| 文件过滤 | file-manager.js:164-171 | 正则+类型检测 |
| 预览生成 | file-manager.js:176-195 | URL.createObjectURL |

---

## 维度2: 业务流程与决策点

### 2.1 双API分发逻辑

```javascript
// file-manager.js:14-21
function pickFolder() {
  // 优先使用 File System Access API (Chrome/Edge)
  if ('showDirectoryPicker' in window) {
    return pickFolderWithFSAPI();
  }
  // 降级方案：使用 webkitdirectory input
  return pickFolderWithInput();
}
```

### 2.2 File System Access API 流程

```javascript
// file-manager.js:23-59
async function pickFolderWithFSAPI() {
  // 1. 打开目录选择器
  const dirHandle = await window.showDirectoryPicker();

  // 2. 创建递归遍历生成器
  async function* getFilesRecursively(dirHandle, path = '') {
    for await (const entry of dirHandle.values()) {
      if (entry.kind === 'file') {
        // 获取文件并添加到数组
        const file = await entry.getFile();
        files.push(file);
        yield file;
      } else if (entry.kind === 'directory') {
        // 递归处理子目录
        yield* getFilesRecursively(subDir, path + entry.name + '/');
      }
    }
  }

  // 3. 遍历收集所有图片文件
  for await (const _ of getFilesRecursively(dirHandle)) { }
  return files;
}
```

### 2.3 拖拽处理流程

```javascript
// file-manager.js:85-159
function handleDrop(dataTransfer) {
  // 1. 获取webkitGetAsEntry (支持目录遍历)
  const entry = item.webkitGetAsEntry();

  // 2. 递归遍历目录
  function traverseDirectory(entry) {
    if (entry.isFile) {
      entry.file((file) => files.push(file));
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      reader.readEntries((results) => {
        results.forEach((e) => traverseDirectory(e));
      });
    }
  }
}
```

---

## 维度3: 数据结构

### 3.1 预览图片数据结构

```javascript
// file-manager.js:176-191
function createPreview(file, index = 0) {
  const url = URL.createObjectURL(file);
  previewUrls.add(url);  // 内存追踪

  return {
    id: `img-${Date.now()}-${index}`,
    filename: file.name,           // 文件名
    file: file,                    // 原始File对象
    previewUrl: url,               // Blob预览URL
    size: file.size,               // 文件大小
    type: file.type || getFileType(file.name),  // MIME类型
    width: null,                   // 宽度(稍后加载)
    height: null,                  // 高度(稍后加载)
    path: file.webkitRelativePath || file.name  // 相对路径
  };
}
```

### 3.2 支持的图片类型映射

```javascript
// file-manager.js:248-267
const imageTypes = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  bmp: 'image/bmp',
  webp: 'image/webp',
  raw: 'image/raw',
  nef: 'image/raw',   // Nikon RAW
  cr2: 'image/raw',    // Canon RAW
  cr3: 'image/raw',    // Canon RAW (新版)
  arw: 'image/raw',    // Sony RAW
  dng: 'image/raw',    // Adobe DNG
  rw2: 'image/raw',    // Panasonic RAW
  orf: 'image/raw'      // Olympus RAW
};
```

---

## 维度4: 内存管理

### 4.1 Blob URL追踪

```javascript
// file-manager.js:9
const previewUrls = new Set();  // 全局追踪

// file-manager.js:176-178
function createPreview(file, index = 0) {
  const url = URL.createObjectURL(file);
  previewUrls.add(url);  // 添加到追踪集合
  return { previewUrl: url, ... };
}
```

### 4.2 内存释放机制

```javascript
// file-manager.js:233-238
function revokePreview(url) {
  if (url && previewUrls.has(url)) {
    URL.revokeObjectURL(url);  // 释放Blob URL
    previewUrls.delete(url);
  }
}

// file-manager.js:240-243
function clearAllPreviews() {
  previewUrls.forEach((url) => URL.revokeObjectURL(url));
  previewUrls.clear();  // 清空追踪集合
}
```

### 4.3 内存管理时机

| 时机 | 操作 | 代码位置 |
|------|------|---------|
| 重新选择文件夹 | clearAllPreviews() | workflow.html:996 |
| 页面卸载 | (浏览器自动回收) | - |
| 组件销毁 | revokePreview() | 需要时调用 |

---

## 维度5: UI交互

### 5.1 Workflow页面入口

```javascript
// workflow.html:826
$('#wfPickFolderBtn').addEventListener('click', pickFolder);

// workflow.html:836
dropZone.addEventListener('click', pickFolder);

// workflow.html:899-906
async function pickFolder() {
  const files = await FileManager.pickFolder();
  processFiles(files);
}
```

### 5.2 文件处理主函数

```javascript
// workflow.html:988-1045
function processFiles(files) {
  // 1. 过滤图片
  const imageFiles = FileManager.filterImages(files);

  // 2. 清空旧预览
  clearFolderThumbnails();
  FileManager.clearAllPreviews();

  // 3. 保存文件引用
  selectedFiles = imageFiles;

  // 4. 提取文件夹名
  let folderName = imageFiles[0].webkitRelativePath?.split('/')[0] || '所选文件';

  // 5. 计算总大小
  const totalSize = imageFiles.reduce((sum, f) => sum + f.size, 0);

  // 6. 更新UI
  $('#wfFileCount').textContent = imageFiles.length;
  $('#wfTotalSize').textContent = formatBytes(totalSize);
  $('#wfFolderName').textContent = folderName;

  // 7. 生成预览
  const previews = FileManager.createPreviews(imageFiles);
  folderPreviewImages = previews;
  renderFolderThumbnails(previews);

  // 8. 启用开始按钮
  $('#wfStartBtn').disabled = false;
}
```

### 5.3 缩略图渲染

```javascript
// workflow.html:918-943
function renderFolderThumbnails(images) {
  const maxShow = 6;  // 最多显示6张
  const showImages = images.slice(0, maxShow);

  showImages.forEach((img, index) => {
    const thumb = document.createElement('div');
    thumb.innerHTML = `<img src="${img.previewUrl}" alt="${img.filename}" loading="lazy">`;
    thumb.addEventListener('click', () => openFolderLightbox(index));
    grid.appendChild(thumb);
  });

  if (images.length > maxShow) {
    const moreBtn = document.createElement('div');
    moreBtn.textContent = `+${images.length - maxShow}`;
    moreBtn.addEventListener('click', () => openFolderLightbox(maxShow));
    grid.appendChild(moreBtn);
  }
}
```

---

## 维度6: 异常处理

### 6.1 错误类型

| 错误类型 | 处理方式 | 代码位置 |
|---------|---------|---------|
| 用户取消选择 | 返回空数组[] | file-manager.js:54-56 |
| 文件夹选择失败 | reject Error | file-manager.js:74-76 |
| 无图片文件 | alert提示 | workflow.html:990-993 |
| 拖拽失败 | reject Error | file-manager.js:88-89 |
| 内存不足 | 浏览器处理 | - |

### 6.2 AbortError处理

```javascript
// file-manager.js:53-58
} catch (err) {
  if (err.name === 'AbortError') {
    return []; // 用户取消
  }
  throw err;
}
```

---

## 维度7: 性能考虑

### 7.1 批量尺寸加载

```javascript
// file-manager.js:215-228
async function loadAllDimensions(images) {
  const results = [];
  const batchSize = 10;  // 每批10张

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

### 7.2 懒加载

```html
<!-- workflow.html:931 -->
<img src="${img.previewUrl}" alt="${img.filename}" loading="lazy">
```

---

## 8. Stage 3 评分

**评分:** (7/7) × 100 = 100%

| 维度 | 状态 | 深度 |
|------|------|------|
| 1. 架构与模块边界 | ✅ | Deep |
| 2. 业务流程与决策点 | ✅ | Deep |
| 3. 数据结构 | ✅ | Deep |
| 4. 内存管理 | ✅ | Deep |
| 5. UI交互 | ✅ | Deep |
| 6. 异常处理 | ✅ | Medium |
| 7. 性能考虑 | ✅ | Medium |

**幻觉自检:** 所有分析论断均有源码引用支撑 ✅

**下一步:** 进入 Stage 4 Output Generation
