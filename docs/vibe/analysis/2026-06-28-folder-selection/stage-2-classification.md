# Stage 2: Classification — 项目分类和适配加载

> **Run ID:** 2026-06-28-folder-selection
> **产出:** 功能类型 + 适配确认
> **关联:** [Stage 1](stage-1-macro.md)

---

## 1. 功能类型判定

### 1.1 分析对象

**文件夹选择功能**是一个**Web前端文件上传模块**，具有以下特征：

| 特征 | 证据 | 类型 |
|------|------|------|
| 文件系统API | showDirectoryPicker | ✅ Web API |
| 浏览器文件处理 | File/Blob/URL.createObjectURL | ✅ Web标准 |
| 拖拽上传 | dataTransfer/webkitGetAsEntry | ✅ HTML5 DnD |
| Canvas预览 | getImageDimensions | ✅ Canvas API |

### 1.2 功能分类

**主类型: Web Frontend (Web文件上传)**
- 特征: File System Access API + 拖拽上传
- 技术: File API, Blob URL, Canvas

**次类型: Desktop-class Web App (桌面级Web应用)**
- 特征: 原生文件夹访问能力
- 技术: showDirectoryPicker (Chrome特有)

---

## 2. 功能边界

### 2.1 核心功能范围

```
┌─────────────────────────────────────────────────────────────┐
│                  文件夹选择功能边界                            │
├─────────────────────────────────────────────────────────────┤
│  ✅ 包含                                              │
│  - 文件夹选择 (双API)                                     │
│  - 拖拽上传                                              │
│  - 文件过滤 (图片格式)                                     │
│  - 预览生成 (Blob URL)                                    │
│  - 缩略图展示 (前6张)                                     │
│  - Lightbox大图预览                                       │
│  - 内存管理 (URL回收)                                      │
│  - "更换文件夹"重新选择                                    │
│                                                             │
│  ❌ 不包含                                              │
│  - 文件重命名/删除                                         │
│  - 子文件夹选择                                            │
│  - 云端上传                                               │
│  - 图片编辑                                               │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 与其他模块的关系

| 关系 | 模块 | 说明 |
|------|------|------|
| 输出到 | WorkflowEngine | 启动批量处理 |
| 使用 | FileManager | 核心文件处理 |
| 使用 | Lightbox | 大图预览 |
| 使用 | StateManager | 状态持久化 |

---

## 3. 适配确认

### 3.1 Web适配

根据Web类型，确认以下适配点：

| 适配点 | 状态 | 说明 |
|--------|------|------|
| File System Access API | ✅ | 现代浏览器支持 |
| webkitdirectory | ✅ | Safari/Firefox降级 |
| 拖拽上传 | ✅ | HTML5标准 |
| Blob URL管理 | ✅ | 内存管理机制 |

### 3.2 浏览器兼容性

| 浏览器 | 支持API | 降级方案 |
|--------|---------|---------|
| Chrome 86+ | showDirectoryPicker | - |
| Edge 86+ | showDirectoryPicker | - |
| Safari | - | webkitdirectory |
| Firefox | - | webkitdirectory |

---

## 4. Stage 2 评分

**评分:** (4/4) × 100 = 100%

| 检查项 | 状态 |
|--------|------|
| 功能类型判定正确 | ✅ Web文件上传 |
| 特征文件验证 | ✅ file-manager.js |
| 适配确认 | ✅ Web API |
| 浏览器兼容性识别 | ✅ 双API+降级 |

**下一步:** 进入 Stage 3 Deep Analysis
