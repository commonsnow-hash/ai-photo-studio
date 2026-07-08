# 2026-06-28-photographer-system-analysis

---

## Stage 0: Preparation

**分析目标：** 摄影师使用系统-项目管理的所有操作、功能实现、业务流程

**分析范围：**
- 项目管理 (ProjectManager + projects-page)
- 状态管理 (StateManager)
- 业务流程 (Culling, Arena, Retouching, ColorGrading, Workflow)
- 数据流转与持久化

**Run ID:** 2026-06-28-photographer-system-analysis

---

## Stage 1: Macro Understanding

### 系统定位

AI Photo Studio 是一个面向**专业摄影师**的智能修图工作站 Demo，**纯前端 + 无后端**架构。

### 6 大功能模块

| 模块 | 入口 | 核心能力 |
|------|------|---------|
| 项目管理 | `pages/projects.html` | 项目 CRUD、回收站、5 种类型 |
| 智能选片 | `pages/culling.html` | 7 阶段 AI 管线 + 3 预设 |
| Arena 对决 | `pages/arena.html` | 组对决 + 7 种决策 + Undo/Redo |
| 照片精修 | `pages/retouching.html` | 11 步精修 + 对比视图 |
| AI 调色 | `pages/colorgrading.html` | 5 种算法 + 6 种预设 + LUT 导出 |
| 批量工作流 | `pages/workflow.html` | P0-P6 一键 7 阶段自动处理 |

### 两条工作流主线

```
【手动流】项目 → 选片 → 去重 → 精修 → 调色     （每步独立可调）
【自动流】项目 → 批量工作流（一键 P0→P6 7 阶段） （全自动）
```

---

## Stage 2: Classification

**项目类型：** 纯前端静态多页 Web 应用（Demo）

**关键特征文件：**
- `js/state-manager.js` - 全局状态管理
- `js/mock-data.js` - 模拟数据层
- `js/modules/project-manager.js` - 项目管理模块
- `js/pages/projects-page.js` - 项目页面逻辑

---

## Stage 3: Deep Analysis

### 3.1 项目管理模块 (ProjectManager)

**核心职责：** 项目 CRUD、归档、置顶、批量操作、工作流进度追踪

**关键文件：**
- [js/modules/project-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js) (738 行)
- [js/pages/projects-page.js](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js) (498 行)

#### 3.1.1 项目状态机

```
  新建 ──→ active ──→ completed
              │           │
              │           ↓
              └─────→ archived
                          │
                  active/archived
                          ↓
                      trashed ──→ 恢复 → active / 永久删除
```

**4 种状态常量 (project-manager.js:15-20):**
```js
const PROJECT_STATUS = {
  ACTIVE: 'active',       // 进行中
  COMPLETED: 'completed',  // 已完成
  ARCHIVED: 'archived',    // 已归档
  TRASHED: 'trashed'      // 回收站
};
```

#### 3.1.2 项目类型 (5 种)

```js
const PROJECT_TYPES = {
  WEDDING: 'wedding',     // 婚礼跟拍
  PORTRAIT: 'portrait',   // 人像写真
  EVENT: 'event',         // 活动记录
  COMMERCIAL: 'commercial',
  OTHER: 'other'
};
```

#### 3.1.3 项目数据结构 (project-manager.js:176-196)

```js
{
  id: 'proj-xxx',           // 唯一 ID
  name: '项目名称',
  client: '客户名称',
  type: 'wedding|portrait|event|commercial|other',
  description: '',
  createdAt: timestamp,
  updatedAt: timestamp,
  status: 'active|completed|archived|trashed',
  pinned: false,
  photoCount: 0,
  keepers: 0,
  coverImage: '',
  settings: {               // 项目预设配置
    cullingPreset: 'wedding',
    retouchParams: {},
    colorPreset: 'cinematic'
  },
  tags: [],
  workflowProgress: {       // 6 阶段进度追踪
    import: 0,
    culling: 0,
    arena: 0,
    retouch: 0,
    color: 0,
    delivery: 0
  }
}
```

#### 3.1.4 ProjectManager 完整 API

**CRUD 操作:**
| 方法 | 签名 | 说明 |
|------|------|------|
| createProject | `(data) → project` | 创建项目 |
| getProject | `(id) → project\|null` | 获取单个项目 |
| updateProject | `(id, updates) → project\|null` | 更新项目 |
| deleteProject | `(id) → boolean` | 软删除（移入回收站） |
| purgeProject | `(id) → boolean` | 永久删除 |
| restoreProject | `(id) → project\|null` | 从回收站恢复 |
| getAllProjects | `(filter?, options?) → project[]` | 获取所有项目 |
| getTrashedProjects | `() → project[]` | 获取回收站项目 |

**状态管理:**
| 方法 | 签名 | 说明 |
|------|------|------|
| setCurrentProject | `(id) → boolean` | 设置当前项目 |
| getCurrentProject | `() → project\|null` | 获取当前项目 |
| archiveProject | `(id) → project\|null` | 归档项目 |
| unarchiveProject | `(id) → project\|null` | 取消归档 |
| togglePinned | `(id) → boolean\|null` | 切换置顶 |

**工作流:**
| 方法 | 签名 | 说明 |
|------|------|------|
| updateWorkflowProgress | `(id, stage, value) → progress\|null` | 更新阶段进度 |
| getWorkflowProgress | `(id) → progress\|null` | 获取阶段进度 |

**批量操作:**
| 方法 | 签名 | 说明 |
|------|------|------|
| batchDelete | `(ids[]) → count` | 批量软删除 |
| batchArchive | `(ids[]) → count` | 批量归档 |
| batchUpdateTags | `(ids[], tags[], options?) → count` | 批量更新标签 |

**导入导出:**
| 方法 | 签名 | 说明 |
|------|------|------|
| exportProject | `(id) → json\|null` | 导出单个项目 |
| exportAllProjects | `() → json[]` | 导出所有项目 |
| importProject | `(json, options?) → imported[]` | 导入项目 |
| duplicateProject | `(id) → newProject\|null` | 复制项目 |

**搜索:**
| 方法 | 签名 | 说明 |
|------|------|------|
| searchProjects | `(query) → project[]` | 按名称/客户/标签搜索 |

---

### 3.2 状态管理层 (StateManager)

**核心职责：** 全局状态管理、跨页数据同步、持久化

**关键文件：**
- [js/state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js) (645 行)

#### 3.2.1 State 数据结构

```js
state = {
  culling: {
    engineState: 'IDLE',
    currentPhase: null,
    selectedPreset: 'wedding',
    selectRatio: 0.3,
    images: [],
    selectedCount: 0,
    stats: { total, selected, rejected, selectRatio }
  },
  arena: {
    groups: [],
    currentGroupIndex: 0,
    currentPairIndex: 0,
    winners: [],
    losers: [],
    undoStack: [],
    redoStack: [],
    totalGroups: 12,
    progress: 0
  },
  retouch: {
    currentImageId: null,
    params: { smoothStrength, whitenStrength, ... },
    steps: { blemish, smooth, whiten, enhance, wb, splitTone },
    compareMode: 'side-by-side'
  },
  color: {
    algorithm: 'auto',
    sourceImageId: null,
    referenceImageId: null,
    params: { strength, skinProtect, ... },
    showRoi: false,
    auditLog: []
  },
  workflow: {
    engineState: 'IDLE',
    config: { enableCulling, enableArena, ... },
    stages: { scan, cull, arena, decode, retouch, color, render, lut },
    stats: { total, success, failed, skipped },
    results: [],
    failures: [],
    currentImageIndex: 0
  },
  workflowImages: { culling: [], arena: [], retouch: [], color: [] },
  ui: { currentPage: 'culling', toasts: [] }
}
```

#### 3.2.2 跨页数据传递机制

```
sessionStorage: ai-studio_selectedImages
sessionStorage: ai-studio_winners
sessionStorage: ai-studio_retouchedImages
sessionStorage: ai-studio_colorGradedImages

localStorage: ai-studio-demo-state-v2 (StateManager)
localStorage: ai-studio-projects-v1 (ProjectManager)
localStorage: ai-studio-current-project-v1 (当前项目)
```

---

### 3.3 业务模块详解

#### 3.3.1 智能选片 (Culling Engine)

**7 阶段管线:**
```
decode → prescreen → face → depthQuality → dedup → aesthetic → rank
```

**3 预设权重:**
| 预设 | Quality | Face | Uniqueness | Aesthetic |
|------|---------|------|------------|-----------|
| wedding | 0.25 | 0.35 | 0.15 | 0.25 |
| portrait | 0.30 | 0.40 | 0.10 | 0.20 |
| event | ... | ... | ... | ... |

#### 3.3.2 Arena 对决

**7 种决策:**
- `left` / `right` - 保留一边
- `both_keep` / `both_drop` - 都保留/都不保留
- `kick_left` / `kick_right` - 去某一边
- `skip` - 跳过

**Undo/Redo 栈:** 102 行，227 行

#### 3.3.3 照片精修 (11 步)

| Step | Name | 可关 |
|------|------|------|
| 1 | import | ✅ |
| 2 | blemish | ☐ |
| 3 | skin_smooth | ☐ |
| 4 | whitening | ☐ |
| 5 | face_enhance | ☐ |
| 6 | codeformer | ☐ |
| 7 | white_balance | ☐ |
| 8 | exposure | ☐ |
| 9 | color_correct | ☐ |
| 10 | sharpness | ☐ |
| 11 | split_tone | ☐ |

#### 3.3.4 AI 调色

**5 种算法:** auto, reinhard, histogram3d, ot1d, mkl

**6 种预设:** warm_portrait, cool_film, vintage, cinematic,日系清新, bw_classic

#### 3.3.5 批量工作流 (P0-P6)

| 阶段 | 权重 | 调用的业务引擎 |
|------|------|---------------|
| P0 scan | 5% | FileManager |
| P1 cull | 15% | CullingEngine |
| P2 arena | 12% | ArenaManager |
| P3 decode | 8% | (mock) |
| P4 retouch | 25% | RetouchEngine |
| P5 color | 20% | ColorEngine |
| P6 render | 15% | canvas.toDataURL() |

**状态机:**
```
IDLE ──start()──→ RUNNING ──pause()──→ PAUSED
   │                     │
   │                  resume()
   │                     │
   ├──finish()──→ COMPLETED
   ├──error()──→ ERROR
   └──cancel()──→ CANCELLED
```

---

### 3.4 数据流全景

```
                    ┌──────────────┐
                    │  Projects    │
                    │  (项目中心)   │
                    └──────┬───────┘
                           │ setCurrentProject
                           ▼
   ┌────────────┐  ┌────────────┐  ┌────────────┐
   │  手动 1    │  │  手动 2    │  │  自动      │
   │  Culling   │  │  Arena     │  │  Workflow  │
   │  (7 阶段)  │  │ (7 决策)   │  │ (7 阶段)   │
   └─────┬──────┘  └─────┬──────┘  └─────┬──────┘
         │               │               │
         │ selected ────→│ winners       │
         │               │               │ results
         │               ▼               │
         │         ┌────────────┐        │
         └────────▶│ Retouching │        │
                   │ (11 步)    │        │
                   └─────┬──────┘        │
                         │ retouched     │
                         ▼               │
                   ┌────────────┐        │
                   │  Color     │◀───────┘
                   │ (5 算法)   │  retouched
                   └─────┬──────┘
                         │ final
                         ▼
                   ┌────────────┐
                   │  终稿       │
                   │ + LUT      │
                   │ + 水印      │
                   │ + 客户选片   │
                   └────────────┘
```

---

### 3.5 项目管理操作映射

| 用户操作 | 调用的 ProjectManager 方法 | 触发的持久化 |
|---------|---------------------------|-------------|
| 新建项目 | createProject() | localStorage ai-studio-projects-v1 |
| 编辑项目 | updateProject() | localStorage ai-studio-projects-v1 |
| 删除项目 | deleteProject() | status → TRASHED |
| 归档项目 | archiveProject() | status → ARCHIVED |
| 恢复项目 | unarchiveProject() | status → ACTIVE |
| 永久删除 | purgeProject() | splice from array |
| 打开项目 | setCurrentProject() | localStorage ai-studio-current-project-v1 |
| 切换置顶 | togglePinned() | localStorage |
| 复制项目 | duplicateProject() | unshift to array |
| 搜索项目 | searchProjects() | 无（内存操作） |
| 批量删除 | batchDelete() | localStorage |
| 批量归档 | batchArchive() | localStorage |
| 更新进度 | updateWorkflowProgress() | localStorage |

---

## Stage 4: Output Generation

### 关键发现

1. **项目管理完整:** 5 种项目类型 × 4 种状态 × 完整 CRUD + 归档 + 回收站
2. **工作流进度追踪:** 每个项目记录 6 阶段进度
3. **双状态系统共存:** ProjectManager (localStorage) + StateManager (sessionStorage) - 已通过 workflowImages 统一
4. **跨页数据传递:** 依赖 sessionStorage，关 tab 数据丢失
5. **无断点续传:** Workflow 中断后需重头来

### 改进建议

| 问题 | 严重性 | 建议 |
|------|--------|------|
| StateManager 和 ImageDataUtils 数据同步 | Medium | 统一数据层 |
| 无断点续传 | Medium | localStorage 保存进度 |
| ErrorHandler 未集成 | Medium | 接入现有错误处理 |
| 无持久化备份 | Low | 导出/导入功能完善 |
