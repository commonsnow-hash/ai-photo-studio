# 03 — 数据流分析

## 数据来源：全模拟数据

⚠️ 项目中**无真实 API 调用**，所有数据为页面内硬编码的 mock data。每个页面独立管理自己的数据，无跨页面数据共享机制。

---

## 核心数据模型

### Project（项目实体）

```javascript
// 存储位置: localStorage (project-manager.js)
{
  id: string,               // UUID
  name: string,             // 项目名称
  client: string,           // 客户名
  type: 'wedding' | 'portrait' | 'event' | 'commercial' | 'other',
  status: 'active' | 'completed' | 'archived' | 'trashed',
  coverGradient: string,    // CSS 渐变（封面占位）
  createdAt: number,        // timestamp
  updatedAt: number,        // timestamp
  pinned: boolean,          // 是否置顶
  tags: string[],           // 标签
  stats: {
    total: number,          // 总照片数
    culled: number,         // 已选片数
    retouched: number,     // 已精修数
    exported: number        // 已导出数
  },
  settings: {
    selectRatio: number,    // 选片比例 (0-100)
    retouchPreset: string  // 精修预设
  },
  workflowProgress: number  // 工作流进度 (0-100)
}
```

### 页面级状态模型

每个页面使用**全局对象模式**的简单状态管理：

```javascript
const StateManager = {
  selectedIds: new Set(),    // 选中的项目/照片
  currentPreset: string,    // 当前预设
  selectRatio: number,      // 选片比例
  isProcessing: boolean,    // 是否正在处理
  // ... 页面特有状态
};
```

---

## 数据持久化

| 数据 | 存储位置 | 持久性 | 跨页面可见 |
|------|---------|--------|-----------|
| Project 列表 | localStorage | ✅ 持久 | ✅（仅 projects.html 读写） |
| Gallery Images | 内存 (let) | ❌ 页面刷新丢失 | ❌ |
| Arena Pairs | 内存 (let) | ❌ | ❌ |
| Retouch State | 内存 (let) | ❌ | ❌ |
| Color Grade State | 内存 (let) | ❌ | ❌ |
| Workflow State | 内存 (let) | ❌ | ❌ |

⚠️ **关键发现**: 除 projects.html 外的所有页面数据仅存内存，刷新即丢失。且这些页面虽然通过 URL params 接收 `projectId`，但**不读取 localStorage 中的项目数据**，仅渲染自己的 mock data。

---

## 页面数据流

### projects.html 数据流

```
用户操作
  ├── 创建项目 → createProject() → 写入 localStorage → renderProjects()
  ├── 编辑项目 → updateProject() → 更新 localStorage → renderProjects()
  ├── 删除项目 → deleteProject() → 软删除 localStorage → renderProjects()
  ├── 打开项目 → openProject(id) → window.location = 'culling.html?projectId=xxx'
  └── 切换项目 → updateProjectContext() → 更新 Header 显示

localStorage ←→ project-manager.js (CRUD + import/export + subscribe)
```

### culling.html 数据流

```
页面加载
  └── DOMContentLoaded → StateManager.init() → 模拟加载 → 渲染画廊

用户操作
  ├── 点选缩略图 → toggleSelection(id) → StateManager.selectedIds → 更新 UI
  ├── 选预设 → selectPreset(preset) → StateManager.currentPreset → 更新 UI
  ├── 调比例 → setRatio(value) → StateManager.selectRatio → 更新 UI
  ├── 开始选片 → startCulling() → 7 阶段模拟动画 → 完成后 showToast
  ├── 自动选取 → autoSelect() → 按 ratio 选取 → 更新 StateManager
  └── 跳转去重 → goToArena() → window.location = 'arena.html'
```

### arena.html 数据流

```
页面加载
  └── DOMContentLoaded → initArena() → 生成对比对 → 渲染

用户操作
  ├── Keep → voteKeep() → 标记保留 → 下一对
  ├── Discard → voteDiscard() → 标记淘汰 → 下一对
  ├── Undecidable → voteUndecidable() → 标记待定 → 下一对
  ├── 撤销 → undoVote() → 回退上一投票
  ├── 自动决策 → autoDecide() → AI 模拟决策
  └── 键盘快捷键 → 左/右/空格/1/2/3 → 对应投票操作
```

### retouching / colorgrading 数据流

```
页面加载
  └── 模拟加载 → 渲染照片网格 + 控制面板

用户操作
  ├── 选择照片 → toggleSelection() → StateManager → 更新 UI
  ├── 调参数 → 滑块/开关 → StateManager → 实时预览
  ├── 开始处理 → startBatch*() → 进度条模拟 → 完成 showToast
  ├── Before/After → 对比滑块 IIFE → clip-path 拖拽
  └── 跳转下一页 → window.location = 'xxx.html'
```

### workflow.html 数据流

```
页面加载
  └── 选择文件夹 → initWorkflowEngine() → 渲染阶段列表

工作流引擎
  ├── 阶段进度 → renderStage(stage) → 更新进度条
  ├── 自动推进 → setTimeout → 模拟每个阶段处理
  └── 完成 → 渲染结果画廊 → showToast
```

---

## 请求生命周期

由于是纯静态项目，无 HTTP 请求生命周期。页面加载序列：

```
用户输入 URL → 浏览器请求 HTML
  → 返回 HTML 文件
  → 浏览器解析 <head>
    → 加载 colors_and_type.css (本地)
    → 加载 shell.css / components.css / a11y.css (本地)
    → 加载 @tailwindcss/browser@4.3.1 (CDN, ~500ms)
    → 加载 lucide@1.8.0 (CDN, ~200ms)
    → 加载 Google Fonts/Outfit (CDN, ~300ms)
  → 浏览器解析 <body>
    → 渲染 DOM
    → 执行 inline <script>
      → DOMContentLoaded 回调
      → StateManager.init()
      → lucide.createIcons()
      → initSkeletonScreen()
      → simulateDataLoad() (2-3s mock delay)
      → initEventListeners()
      → 渲染页面内容（替换骨架屏）
```

---

## 状态转换

### Project Status 状态机

```
         ┌──────────┐
    ┌───→│  active   │←───┐
    │    └────┬─────┘    │
    │         │ complete   │ restore
    │    ┌────▼─────┐    │
    │    │ completed │────┘
    │    └────┬─────┘
    │         │ archive
    │    ┌────▼─────┐
    │    │ archived  │
    │    └────┬─────┘
    │         │ trash
    │    ┌────▼──────┐
    └────│  trashed  │──→ purge (永久删除)
         └───────────┘
```

### 选片流程状态

```
[等待开始] → [AI 分析中] → [评分排序] → [自动选取] → [完成]
    │              │              │             │           │
    ▼              ▼              ▼             ▼           ▼
  idle       processing     sorting      selecting    done
  (7 阶段)    (2-3s/阶段)   (0.5s)       (0.5s)     showToast
```
