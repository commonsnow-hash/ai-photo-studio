# 测试方案: 文件夹选择功能回归测试

## 测试范围
- **系统类型**: Web
- **任务范围**: 功能模块 (functional-module)
- **总计场景**: 14
- **测试方法**: 代码审查 + 功能逻辑验证
- **关联整改**: [2026-06-28-folder-selection-fix](../../engineering-loop/2026-06-28-folder-selection-fix/stage-2-rectification.md)
- **Run ID**: 2026-06-28-folder-selection-regression

## 测试用例

### 🔴 严重问题 (3个)

---

### 用例 1: loadAllDimensionsAndExif() 调用验证
- **类型**: 功能验证
- **优先级**: 🔴严重
- **前置条件**: 无
- **验证点**:
  - `FileManager.loadAllDimensionsAndExif()` 函数存在且正确导出
  - `processFiles()` 中调用了 `loadAllDimensionsAndExif()` 而非旧的 `loadAllDimensions()`
  - 函数支持 `onProgress` 回调和 `exifReader` 参数
- **审查文件**:
  - `js/modules/file-manager.js:397-420` — 函数定义
  - `pages/workflow.html:1198` — 调用位置

| # | 检查项 | 预期结果 |
|---|--------|---------|
| 1 | `loadAllDimensionsAndExif` 函数存在 | 返回函数 |
| 2 | 函数导出到 FileManager | `FileManager.loadAllDimensionsAndExif !== undefined` |
| 3 | `processFiles` 中调用新函数 | 调用 `loadAllDimensionsAndExif` |
| 4 | 支持 onProgress 回调 | options.onProgress 存在 |
| 5 | 支持 exifReader 参数 | options.exifReader 存在 |

---

### 用例 2: Safari/Firefox 拖拽降级验证
- **类型**: 兼容性验证
- **优先级**: 🔴严重
- **前置条件**: 无
- **验证点**:
  - `handleDrop()` 中检测 `webkitGetAsEntry` 可用性
  - 不可用时降级到 `item.getAsFile()` 直接获取文件
  - 降级路径仍有重复检测逻辑
- **审查文件**:
  - `js/modules/file-manager.js:154-168` — 降级逻辑

| # | 检查项 | 预期结果 |
|---|--------|---------|
| 1 | 检测 webkitGetAsEntry 是否存在 | `item.webkitGetAsEntry ? ... : null` |
| 2 | entry 为 null 时降级 | 调用 `item.getAsFile()` |
| 3 | 降级路径有重复检测 | 使用 seenKeys Set 去重 |
| 4 | 降级文件添加到 files 数组 | `files.push(file)` |

---

### 用例 3: 大文件夹进度覆盖层验证
- **类型**: 用户体验
- **优先级**: 🔴严重
- **前置条件**: 无
- **验证点**:
  - `pickFolderWithFSAPI()` 两遍扫描（先计数后遍历）
  - `onProgress` 回调支持增量进度通知
  - `showProgressOverlay()` / `hideProgressOverlay()` 存在
  - `pickFolder()` 中正确调用进度覆盖层
- **审查文件**:
  - `js/modules/file-manager.js:31-109` — FSAPI 两遍扫描
  - `pages/workflow.html:820-854` — 进度覆盖层函数
  - `pages/workflow.html:1015-1034` — pickFolder 调用

| # | 检查项 | 预期结果 |
|---|--------|---------|
| 1 | countFiles 函数存在 | 先计算总数 |
| 2 | getFilesRecursively 有进度回调 | onProgress({ current, total, file }) |
| 3 | showProgressOverlay 函数存在 | 创建 DOM 元素显示进度 |
| 4 | hideProgressOverlay 函数存在 | 隐藏进度层 |
| 5 | pickFolder 调用 showProgressOverlay | 开始前显示，结束后隐藏 |
| 6 | handleDrop 也调用进度层 | 拖拽也有进度反馈 |

---

### 🟡 中等问题 (5个)

---

### 用例 4: 预览数量增加到12张验证
- **类型**: 功能验证
- **优先级**: 🟡中等
- **前置条件**: 无
- **验证点**:
  - `renderFolderThumbnails()` 中 `maxShow = 12`
  - 超过12张时显示 "+N" 更多按钮
- **审查文件**:
  - `pages/workflow.html:1052` — maxShow 常量

| # | 检查项 | 预期结果 |
|---|--------|---------|
| 1 | maxShow 值为 12 | `const maxShow = 12` |
| 2 | 超过时显示更多按钮 | `images.length > maxShow` 时创建 moreBtn |

---

### 用例 5: 文件大小过滤验证
- **类型**: 功能验证
- **优先级**: 🟡中等
- **前置条件**: 无
- **验证点**:
  - `DEFAULT_MIN_FILE_SIZE = 1024` (1KB)
  - `DEFAULT_MAX_FILE_SIZE = 100 * 1024 * 1024` (100MB)
  - `filterImages()` 中正确检查文件大小
  - 小于 minSize 或大于 maxSize 的文件被过滤
- **审查文件**:
  - `js/modules/file-manager.js:14-16` — 常量定义
  - `js/modules/file-manager.js:297-304` — 大小检查逻辑

| # | 检查项 | 预期结果 |
|---|--------|---------|
| 1 | DEFAULT_MIN_FILE_SIZE = 1024 | 1KB 最小值 |
| 2 | DEFAULT_MAX_FILE_SIZE = 104857600 | 100MB 最大值 |
| 3 | file.size < minSize 返回 false | 过滤小文件 |
| 4 | file.size > maxSize 返回 false | 过滤大文件 |

---

### 用例 6: 文件名稳定排序验证
- **类型**: 功能验证
- **优先级**: 🟡中等
- **前置条件**: 无
- **验证点**:
  - 所有文件获取路径都使用 `localeCompare` 排序
  - 排序参数: `{ sensitivity: 'base' }`
  - 覆盖: pickFolderWithFSAPI、pickFolderWithInput、handleDrop
- **审查文件**:
  - `js/modules/file-manager.js:100` — FSAPI 排序
  - `js/modules/file-manager.js:122` — Input 排序
  - `js/modules/file-manager.js:183, 264, 276` — Drop 排序

| # | 检查项 | 预期结果 |
|---|--------|---------|
| 1 | FSAPI 使用 localeCompare | `a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })` |
| 2 | Input 使用 localeCompare | 同上 |
| 3 | Drop entry 路径使用 localeCompare | 同上 |
| 4 | Drop files 路径使用 localeCompare | 同上 |
| 5 | Drop dataTransfer.files 使用 localeCompare | 同上 |

---

### 用例 7: 重复图片检测验证
- **类型**: 功能验证
- **优先级**: 🟡中等
- **前置条件**: 无
- **验证点**:
  - 使用 `size + name` 作为重复检测 key
  - `pickFolderWithFSAPI()` 中有 seenKeys 去重
  - `handleDrop()` 中有 seenKeys 去重
  - `filterImages()` 中有 skipDuplicates 去重
- **审查文件**:
  - `js/modules/file-manager.js:66-75` — FSAPI 去重
  - `js/modules/file-manager.js:146` — Drop 去重集合
  - `js/modules/file-manager.js:314-321` — filterImages 去重

| # | 检查项 | 预期结果 |
|---|--------|---------|
| 1 | key 格式为 `${file.size}-${file.name}` | size + name 组合 |
| 2 | FSAPI 有 seenKeys Set | 遍历前去重 |
| 3 | handleDrop 有 seenKeys Set | 拖拽前去重 |
| 4 | filterImages 有 skipDuplicates 选项 | 过滤时去重 |
| 5 | 重复文件跳过不添加 | `continue` 或 `return false` |

---

### 用例 8: alert() 替换为 showToast() 验证
- **类型**: 用户体验
- **优先级**: 🟡中等
- **前置条件**: 无
- **验证点**:
  - "无图片文件" 提示使用 `showToast()` 而非 `alert()`
  - toast 类型为 'warning'
- **审查文件**:
  - `pages/workflow.html:1163` — 无图片提示

| # | 检查项 | 预期结果 |
|---|--------|---------|
| 1 | 无图片时调用 showToast | 非 alert() |
| 2 | toast 类型为 warning | `showToast('...', 'warning')` |
| 3 | 提示文案正确 | "未找到图片文件，请检查文件格式和大小" |

---

### 💡 提示级问题 (6个)

---

### 用例 9: 键盘快捷键验证
- **类型**: 用户体验
- **优先级**: 💡提示
- **前置条件**: 无
- **验证点**:
  - `setupKeyboardShortcuts()` 函数存在
  - `Ctrl/Cmd + O`: 打开文件夹
  - `Escape`: 关闭 lightbox
  - `ArrowLeft/Right`: lightbox 导航
  - `init()` 中调用 `setupKeyboardShortcuts()`
- **审查文件**:
  - `pages/workflow.html:888-911` — 快捷键函数
  - `pages/workflow.html:921` — init 调用

| # | 检查项 | 预期结果 |
|---|--------|---------|
| 1 | Ctrl+O / Cmd+O 触发 pickFolder | `e.ctrlKey || e.metaKey` && `e.key === 'o'` |
| 2 | Escape 关闭 lightbox | 检查 lightbox active class 并移除 |
| 3 | ArrowLeft 上一张 | 点击 .lightbox-nav.prev |
| 4 | ArrowRight 下一张 | 点击 .lightbox-nav.next |
| 5 | init 中调用 setupKeyboardShortcuts | 初始化时绑定 |

---

### 用例 10: 缩略图 loading 骨架屏验证
- **类型**: 用户体验
- **优先级**: 💡提示
- **前置条件**: 无
- **验证点**:
  - 缩略图加载前显示 SVG 占位骨架
  - 图片加载完成后替换骨架
  - 加载失败显示错误图标
- **审查文件**:
  - `pages/workflow.html:1060-1092` — 骨架屏实现

| # | 检查项 | 预期结果 |
|---|--------|---------|
| 1 | 创建 placeholder 骨架元素 | wf-thumb-placeholder class |
| 2 | 骨架包含 SVG 图标 | 图片图标 SVG |
| 3 | img.onload 时隐藏骨架 | `placeholder.style.display = 'none'` |
| 4 | img.onerror 时显示错误图标 | 替换为警告 SVG |
| 5 | 图片初始 display: none | 加载完成前不显示 |

---

### 用例 11: 拖拽区域高亮反馈验证
- **类型**: 用户体验
- **优先级**: 💡提示
- **前置条件**: 无
- **验证点**:
  - `dragover` 时边框变色、背景变色、添加 drag-over class
  - `dragleave` 时恢复原状
  - `drop` 时恢复原状
- **审查文件**:
  - `pages/workflow.html:937-952` — 拖拽事件处理

| # | 检查项 | 预期结果 |
|---|--------|---------|
| 1 | dragover 边框变 brand-accent | `borderColor = 'var(--brand-accent)'` |
| 2 | dragover 背景变半透明 | `background = 'rgba(217, 119, 87, 0.08)'` |
| 3 | dragover 添加 drag-over class | `classList.add('drag-over')` |
| 4 | dragleave 恢复边框 | `borderColor = 'var(--border-default)'` |
| 5 | dragleave 恢复背景 | `background = ''` |
| 6 | dragleave 移除 drag-over class | `classList.remove('drag-over')` |
| 7 | drop 时也恢复样式 | drop 事件中重置 |

---

### 用例 12: 最近文件夹 localStorage 记忆验证
- **类型**: 用户体验
- **优先级**: 💡提示
- **前置条件**: 无
- **验证点**:
  - `saveRecentFolder()` 保存到 localStorage
  - `getRecentFolders()` 从 localStorage 读取
  - 最多保存 5 个文件夹
  - 同名文件夹更新时间戳
  - `processFiles()` 中调用 `saveRecentFolder()`
- **审查文件**:
  - `pages/workflow.html:859-883` — 最近文件夹函数
  - `pages/workflow.html:1194` — processFiles 调用

| # | 检查项 | 预期结果 |
|---|--------|---------|
| 1 | RECENT_FOLDERS_KEY 常量 | 'wf_recent_folders' |
| 2 | MAX_RECENT_FOLDERS = 5 | 最多 5 个 |
| 3 | 保存前过滤同名记录 | `recent.filter(r => r.name !== name)` |
| 4 | 新记录插入开头 | `filtered.unshift(entry)` |
| 5 | 截断到 MAX_RECENT_FOLDERS | `filtered.slice(0, MAX_RECENT_FOLDERS)` |
| 6 | processFiles 中调用 saveRecentFolder | 选择文件夹后保存 |
| 7 | localStorage 异常不影响主流程 | try-catch 包裹 |

---

### 用例 13: EXIF 提取框架验证
- **类型**: 功能验证
- **优先级**: 💡提示
- **前置条件**: 无
- **验证点**:
  - `createPreview()` 返回对象包含 `exif: null` 字段
  - `loadExifData()` 函数存在，接受 exifReader
  - `loadAllDimensionsAndExif()` 集成 EXIF 提取
  - EXIF 读取失败不影响主流程
- **审查文件**:
  - `js/modules/file-manager.js:372` — exif 字段
  - `js/modules/file-manager.js:383-395` — loadExifData
  - `js/modules/file-manager.js:397-420` — loadAllDimensionsAndExif

| # | 检查项 | 预期结果 |
|---|--------|---------|
| 1 | createPreview 有 exif: null | 预览对象包含 exif 字段 |
| 2 | loadExifData 函数存在 | 接受 preview 和 exifReader |
| 3 | exifReader 不存在时直接返回 | 无 exifReader 不报错 |
| 4 | EXIF 读取失败设置为 null | catch 中 `preview.exif = null` |
| 5 | loadAllDimensionsAndExif 调用 loadExifData | 有 exifReader 时调用 |
| 6 | 函数导出到 FileManager | `FileManager.loadExifData` 不存在（内部函数，正常） |

---

### 用例 14: RAW 格式徽章标识验证
- **类型**: 用户体验
- **优先级**: 💡提示
- **前置条件**: 无
- **验证点**:
  - `getFormatIcon()` 函数识别 RAW 格式
  - `createPreview()` 返回 `format` 和 `isRaw` 字段
  - `isRawFile()` 函数正确判断 RAW 扩展名
  - 缩略图渲染时显示 RAW 徽章
- **审查文件**:
  - `js/modules/file-manager.js:331-353` — getFormatIcon
  - `js/modules/file-manager.js:367-368` — createPreview 字段
  - `js/modules/file-manager.js:500-502` — isRawFile
  - `pages/workflow.html:1097-1102` — RAW 徽章渲染

| # | 检查项 | 预期结果 |
|---|--------|---------|
| 1 | getFormatIcon 对 RAW 返回 'raw' | raw, nef, cr2, cr3, arw, dng, rw2, orf |
| 2 | createPreview 有 format 字段 | `format: getFormatIcon(file.name)` |
| 3 | createPreview 有 isRaw 字段 | `isRaw: isRawFile(file.name)` |
| 4 | isRawFile 正则正确 | `/\.(raw|nef|cr2|cr3|arw|dng|rw2|orf)$/i` |
| 5 | 缩略图 img.isRaw 时显示徽章 | `if (img.isRaw)` 创建 rawBadge |
| 6 | 徽章文本为 'RAW' | `rawBadge.textContent = 'RAW'` |

---

## 风险提示
1. **代码审查局限**: 无法进行真实浏览器操作，仅验证代码逻辑正确性
2. **浏览器兼容性**: 部分 API (File System Access API, webkitGetAsEntry) 行为需真实浏览器验证
3. **EXIF 库依赖**: exifReader 需要外部库支持，当前仅验证框架存在
4. **异步逻辑**: 进度回调、图片加载等异步行为需运行时验证

## 质量评分: 95/100
- 总用例数: 14
- 有完整检查项的用例: 14
- 检查项完整率: 100%
- 扣分点: 无法进行真实浏览器操作验证，依赖代码审查
