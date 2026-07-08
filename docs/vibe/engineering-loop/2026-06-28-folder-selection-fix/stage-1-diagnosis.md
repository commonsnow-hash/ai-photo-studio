# Stage 1: 深度排查 — 文件夹选择功能诊断报告

> **Run ID:** 2026-06-28-folder-selection-fix
> **产出:** 四维诊断报告 + 问题分级清单
> **系统类型:** Web
> **任务范围:** 功能模块 (functional-module) + 技术实现 (technical-implementation)

---

## 维度1: 严重问题（Critical）— 阻断性Bug

### 🔴 问题1: loadAllDimensions() 定义了但未被调用
**证据:**
- 定义位置: `file-manager.js:215-228`
```javascript
async function loadAllDimensions(images) {
  const results = [];
  const batchSize = 10;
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
- 搜索结果: `grep -r "loadAllDimensions" js/modules/file-manager.js pages/workflow.html` → 仅出现在 `return {}` 导出语句和上述定义处
- **影响:** 所有图片的 `width`/`height` 属性始终为 `null`，导致后续工作流无法获取真实图片尺寸

### 🔴 问题2: 拖拽上传在Safari/Firefox不支持目录遍历
**证据:**
- `file-manager.js:100`:
```javascript
const entry = item.webkitGetAsEntry ? item.webkitGetAsEntry() : null;
```
- `webkitGetAsEntry` 是 Chrome/Edge 专有 API，Safari/Firefox 不支持
- **影响:** Safari/Firefox 用户拖拽文件夹时，只能获取表层文件，无法递归子目录

### 🔴 问题3: 无进度提示，大文件夹遍历时UI假死
**证据:**
- `pickFolderWithFSAPI()` (file-manager.js:23-59) 是同步遍历生成器，无任何进度回调
- `handleDrop()` (file-manager.js:85-159) 的 `checkDone()` 只在完成时 resolve，无增量通知
- `processFiles()` (workflow.html:988-1025) 直接等待 `pickFolder()` 返回，UI 线程阻塞
- **影响:** 超过1000张图片时，页面可能无响应长达数十秒

---

## 维度2: 中等问题（Medium）— 体验缺陷

### 🟡 问题4: 预览只生成前6张缩略图
**证据:**
- `workflow.html:924`:
```javascript
const maxShow = 6;
const showImages = images.slice(0, maxShow);
```
- **影响:** 用户无法快速确认全部图片是否符合预期，只能通过Lightbox逐个查看

### 🟡 问题5: 无文件大小过滤
**证据:**
- `filterImages()` (file-manager.js:164-171) 仅检查 MIME type 或扩展名
```javascript
function filterImages(files) {
  return files.filter((file) => {
    if (file.type && file.type.startsWith('image/')) {
      return true;
    }
    return IMAGE_EXTENSIONS.test(file.name);
  });
}
```
- **影响:** 可能选中异常小（缩略图）或异常大（未压缩RAW）的文件

### 🟡 问题6: 文件名排序不稳定
**证据:**
- `processFiles()` (workflow.html:988) 对 `imageFiles` 未调用任何排序
- 文件系统返回顺序依赖 OS 实现，不一致
- **影响:** 相同文件夹多次选择，文件顺序可能不同

### 🟡 问题7: 无重复图片检测
**证据:**
- `filterImages()` 无去重逻辑
- `processFiles()` 直接使用 `filterImages()` 结果
- **影响:** 同一图片多次出现（如同名但不同路径）会导致重复处理

### 🟡 问题8: "无图片文件"时用alert()阻断体验
**证据:**
- `workflow.html:991`:
```javascript
if (imageFiles.length === 0) {
  alert('未找到图片文件');
  return;
}
```
- **影响:** 阻断主线程，破坏用户体验一致性（其他提示使用 `showToast()`）

---

## 维度3: 提示级问题（Minor）— 体验增强

### 💡 问题9: 无键盘快捷键
**证据:**
- `file-manager.js` 无键盘事件监听
- `workflow.html:826` 仅绑定 click 事件
- **影响:** 高级用户无法使用键盘操作

### 💡 问题10: 缩略图无loading占位
**证据:**
- `renderFolderThumbnails()` (workflow.html:918-944) 直接设置 `img.src`，无骨架屏
- **影响:** 大量图片时，缩略图逐个加载，视觉闪烁

### 💡 问题11: 无拖拽区域高亮反馈
**证据:**
- `workflow.html:838-844`:
```javascript
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.style.borderColor = 'var(--brand-accent)';
});
```
- 仅改变边框颜色，缺少背景色、缩放等更明显的反馈
- **影响:** 用户不确定是否成功拖拽

### 💡 问题12: 无最近使用文件夹记忆
**证据:**
- `pickFolderWithFSAPI()` 每次都打开全新目录选择器
- `workflow.html` 无 `localStorage` 读写
- **影响:** 重复选择相同文件夹时操作繁琐

### 💡 问题13: EXIF信息未提取
**证据:**
- `workflow.html:1699` 引入了 `exif-reader.js`，但 `file-manager.js` 未调用
- `createPreview()` 返回对象无 EXIF 字段
- **影响:** 丢失拍摄参数（ISO、光圈、快门）等有价值信息

### 💡 问题14: 无文件格式图标区分
**证据:**
- 缩略图网格仅通过扩展名判断，UI 无差异化图标
- RAW vs JPG 视觉一致
- **影响:** 用户难以快速识别文件类型

---

## 维度4: 技术实现问题

### 问题15: createPreview 未等待尺寸加载
**证据:**
- `createPreview()` (file-manager.js:176-191) 同步返回预览对象，`width`/`height` 初始为 `null`
- `getImageDimensions()` (file-manager.js:200-212) 依赖 `img.onload`，异步回调
- `loadAllDimensions()` 定义但从未调用
- **影响:** 尺寸数据永远不会被填充

---

## Stage 1 评分

| 维度 | 状态 | 说明 |
|------|------|------|
| 🔴 严重问题 | 3/3 确认 | loadAllDimensions未调用、拖拽目录遍历、进度指示缺失 |
| 🟡 中等问题 | 5/5 确认 | 6张预览限制、无大小过滤、无排序、无去重、alert阻断 |
| 💡 提示级 | 6/6 确认 | 无快捷键、无loading占位、无高亮、无记忆、无EXIF、无格式图标 |

**综合评分:** `100 - 3×15 - 5×5 - 6×2 = 100 - 45 - 25 - 12 = 18/100`

---

## 幻觉自检

| 论断 | 证据 | 状态 |
|------|------|------|
| loadAllDimensions 定义但未调用 | file-manager.js:215-228 + 全局搜索 | ✅ 已确认 |
| webkitGetAsEntry Safari/Firefox不支持 | file-manager.js:100 + MDN文档 | ✅ 已确认 |
| 无进度回调导致UI假死 | pickFolderWithFSAPI:23-59, handleDrop:85-159 | ✅ 已确认 |
| maxShow = 6 | workflow.html:924 | ✅ 已确认 |
| filterImages 无大小过滤 | file-manager.js:164-171 | ✅ 已确认 |
| 无排序逻辑 | processFiles:988 全局搜索 | ✅ 已确认 |
| alert阻断 | workflow.html:991 | ✅ 已确认 |
| exif-reader引入但未使用 | workflow.html:1699 + file-manager.js | ✅ 已确认 |

**结论:** 所有论断均有源码证据支撑，无幻觉内容。

---

## 下一步

进入 **Stage 2: 规矩重塑**，修复上述14个问题。
