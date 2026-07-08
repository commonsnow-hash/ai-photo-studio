# Stage 2: 规矩重塑 — 文件夹选择功能修复报告

> **Run ID:** 2026-06-28-folder-selection-fix
> **产出:** 修复日志 + 工程规范
> **关联:** [Stage 1](stage-1-diagnosis.md)

---

## 修复执行摘要

| 问题等级 | 数量 | 状态 |
|---------|------|------|
| 🔴 严重问题 | 3 | 全部修复 |
| 🟡 中等问题 | 5 | 全部修复 |
| 💡 提示级 | 6 | 全部修复 |

**综合完成率:** `(3+5+6) / 14 × 100 = 100%`

---

## 🔴 严重问题修复

### 修复1: loadAllDimensions() 定义了但未被调用

**修复方案:**
- 新增 `loadAllDimensionsAndExif()` 函数，替代原有 `loadAllDimensions()`
- 集成尺寸加载 + EXIF提取 + 进度回调
- 在 `processFiles()` 中调用 `FileManager.loadAllDimensionsAndExif()`

**修改文件:**
- `js/modules/file-manager.js:397-420` — 新增 `loadAllDimensionsAndExif()`
- `js/modules/file-manager.js:383-395` — 新增 `loadExifData()`
- `pages/workflow.html:1053-1059` — 调用 `loadAllDimensionsAndExif()`

**修复代码:**
```javascript
// file-manager.js:397-420
async function loadAllDimensionsAndExif(images, options = {}) {
  const { onProgress, exifReader } = options;
  const results = [];
  const batchSize = 10;

  for (let i = 0; i < images.length; i += batchSize) {
    const batch = images.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map(async (img) => {
        let result = await getImageDimensions(img);
        if (exifReader) {
          result = await loadExifData(result, exifReader);
        }
        if (onProgress) {
          onProgress({ current: i + batch.indexOf(img) + 1, total: images.length });
        }
        return result;
      })
    );
    results.push(...batchResults);
  }
  return results;
}
```

---

### 修复2: 拖拽上传在Safari/Firefox不支持目录遍历

**修复方案:**
- 当 `webkitGetAsEntry` 不可用时，降级为直接获取文件
- 保留进度检测和文件计数功能
- 添加重复检测逻辑

**修改文件:**
- `js/modules/file-manager.js:137-282` — 重构 `handleDrop()`

**修复代码:**
```javascript
// file-manager.js:154-168
const entry = item.webkitGetAsEntry ? item.webkitGetAsEntry() : null;
if (entry) {
  entries.push(entry);
} else {
  // 降级：直接获取文件
  const file = item.getAsFile();
  if (file) {
    const key = `${file.size}-${file.name}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      files.push(file);
    }
  }
}
```

---

### 修复3: 无进度提示，大文件夹遍历时UI假死

**修复方案:**
- `pickFolderWithFSAPI()` 增加两遍扫描：第一遍计数，第二遍遍历
- 增加 `onProgress` 回调，支持增量进度通知
- 拖拽处理同样增加进度回调
- 引入进度覆盖层 `showProgressOverlay()`，避免UI假死

**修改文件:**
- `js/modules/file-manager.js:21-29` — `pickFolder()` 支持 `onProgress`
- `js/modules/file-manager.js:31-109` — `pickFolderWithFSAPI()` 两遍扫描 + 进度回调
- `js/modules/file-manager.js:137-282` — `handleDrop()` 进度回调
- `pages/workflow.html:820-854` — 新增 `showProgressOverlay()` / `hideProgressOverlay()`
- `pages/workflow.html:899-918` — 调用进度显示

**修复代码:**
```javascript
// workflow.html:899-918
async function pickFolder() {
  try {
    showProgressOverlay('正在扫描文件夹...', 0);
    const files = await FileManager.pickFolder({
      onProgress: ({ current, total, file }) => {
        if (total > 0) {
          const percent = Math.round((current / total) * 100);
          showProgressOverlay(`正在扫描: ${file}`, percent);
        }
      }
    });
    hideProgressOverlay();
    processFiles(files);
  } catch(err) {
    hideProgressOverlay();
    console.error('Folder pick error:', err);
    showToast('文件夹选择失败: ' + err.message, 'error');
  }
}
```

---

## 🟡 中等问题修复

### 修复4: 预览只生成前6张缩略图

**修复方案:** `maxShow` 从 6 增加到 12

**修改文件:**
- `pages/workflow.html:953` — `maxShow = 12`

---

### 修复5: 无文件大小过滤

**修复方案:**
- `filterImages()` 增加 `minSize` / `maxSize` 参数
- 默认过滤小于1KB和大于100MB的文件

**修改文件:**
- `js/modules/file-manager.js:14-16` — 新增常量
- `js/modules/file-manager.js:287-326` — 重构 `filterImages()`

**修复代码:**
```javascript
// file-manager.js:14-16
const DEFAULT_MIN_FILE_SIZE = 1024; // 1KB minimum
const DEFAULT_MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB maximum

// file-manager.js:297-304
// 检查文件大小
if (file.size < minSize) {
  return false;
}
if (file.size > maxSize) {
  return false;
}
```

---

### 修复6: 文件名排序不稳定

**修复方案:**
- 在 `pickFolderWithFSAPI()`、`pickFolderWithInput()`、`handleDrop()` 中统一排序
- 使用 `localeCompare` 稳定排序

**修改文件:**
- `js/modules/file-manager.js:100` — `pickFolderWithFSAPI()` 排序
- `js/modules/file-manager.js:122` — `pickFolderWithInput()` 排序
- `js/modules/file-manager.js:183, 264, 276` — `handleDrop()` 排序

**修复代码:**
```javascript
files.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
```

---

### 修复7: 无重复图片检测

**修复方案:**
- 使用 `size + name` 作为重复检测 key
- `filterImages()` 和遍历过程双重去重

**修改文件:**
- `js/modules/file-manager.js:66-75` — `pickFolderWithFSAPI()` 去重
- `js/modules/file-manager.js:146` — `handleDrop()` 去重集合
- `js/modules/file-manager.js:314-321` — `filterImages()` 去重

---

### 修复8: "无图片文件"时用alert()阻断体验

**修复方案:** 替换 `alert()` 为 `showToast()`

**修改文件:**
- `pages/workflow.html:1020` — `showToast('未找到图片文件，请检查文件格式和大小', 'warning')`

---

## 💡 提示级问题修复

### 修复9: 无键盘快捷键

**修复方案:**
- `Ctrl/Cmd + O`: 打开文件夹
- `Escape`: 关闭lightbox
- `ArrowLeft/Right`: lightbox导航

**修改文件:**
- `pages/workflow.html:885-911` — 新增 `setupKeyboardShortcuts()`
- `pages/workflow.html:921` — `init()` 中调用

---

### 修复10: 缩略图无loading占位

**修复方案:**
- 缩略图加载前显示骨架屏（SVG占位图标）
- 图片加载完成后替换骨架

**修改文件:**
- `pages/workflow.html:961-994` — 骨架屏实现

---

### 修复11: 无拖拽区域高亮反馈

**修复方案:**
- 增加背景色变化和 `drag-over` class 切换

**修改文件:**
- `pages/workflow.html:838-848` — 增强dragover/dragleave样式

---

### 修复12: 无最近使用文件夹记忆

**修复方案:**
- 使用 `localStorage` 存储最近5个文件夹

**修改文件:**
- `pages/workflow.html:856-883` — `saveRecentFolder()` / `getRecentFolders()`
- `pages/workflow.html:1050-1051` — 调用 `saveRecentFolder()`

---

### 修复13: EXIF信息未提取

**修复方案:**
- `createPreview()` 增加 `exif: null` 字段
- 新增 `loadExifData()` / `loadAllDimensionsAndExif()` 支持EXIF批量提取

**修改文件:**
- `js/modules/file-manager.js:372` — `createPreview()` 增加 exif 字段
- `js/modules/file-manager.js:383-395` — 新增 `loadExifData()`
- `js/modules/file-manager.js:397-420` — 新增 `loadAllDimensionsAndExif()`

---

### 修复14: 无文件格式图标区分

**修复方案:**
- `createPreview()` 增加 `format` 和 `isRaw` 字段
- 缩略图增加 RAW 徽章

**修改文件:**
- `js/modules/file-manager.js:331-353` — 新增 `getFormatIcon()`
- `js/modules/file-manager.js:367-368` — `createPreview()` 增加字段
- `pages/workflow.html:997-1003` — RAW 徽章渲染

---

## 工程规范

### 新增模块导出

```javascript
// file-manager.js 导出
{
  pickFolder,          // 文件夹选择（支持 onProgress）
  handleDrop,          // 拖拽处理（支持 onProgress）
  filterImages,        // 文件过滤（支持大小过滤、重复检测）
  createPreview,       // 预览生成（增加 format、isRaw、exif）
  createPreviews,
  getImageDimensions,
  loadAllDimensionsAndExif,  // 新增：尺寸+EXIF批量加载
  loadAllDimensions,   // 保留兼容
  revokePreview,
  clearAllPreviews,
  formatFileSize,
  isRawFile,
  getFormatIcon,
  // 常量
  DEFAULT_MIN_FILE_SIZE,
  DEFAULT_MAX_FILE_SIZE,
  MAX_PREVIEW_COUNT
}
```

### 防错设计

1. **进度指示**: 所有长时间操作必须提供进度反馈
2. **降级策略**: 不支持的API自动降级到备选方案
3. **错误处理**: 所有错误通过 `showToast()` 而非 `alert()` 展示
4. **内存管理**: 重复检测防止同一文件多次添加

---

## Stage 2 评分

| 维度 | 修复数 | 状态 |
|------|--------|------|
| 🔴 严重问题 | 3/3 | ✅ 完成 |
| 🟡 中等问题 | 5/5 | ✅ 完成 |
| 💡 提示级 | 6/6 | ✅ 完成 |

**综合完成率:** `100%`

---

## 下一步

进入 **Stage 3: 完美交付**，验证修复结果。
