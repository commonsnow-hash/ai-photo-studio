# 系统规格说明书 (Spec)

## 1. 概述

### 1.1 系统名称
AI Photo Studio Demo - 对齐文档 v2.5 增强版

### 1.2 一句话描述
面向摄影师/修图师的本地 AI 修图工作站前端 Demo，模拟智能选片、Arena 对决、人像精修、AI 调色、批量工作流五大核心功能，使用 Canvas 实现真实图片处理效果。

### 1.3 建设模式
**增量建设**（棕场）
- 基于现有纯前端 Demo 架构增强
- 遵循现有技术栈和目录规范
- 最小侵入：新增功能放入现有模块或同级子模块
- 向后兼容：不修改现有路由和核心数据结构

### 1.4 系统类型
**Web** - 纯前端单页应用（多页面架构）

### 1.5 目标用户
- 产品演示人员
- UI/UX 设计师
- 前端开发人员
- 潜在客户（用于产品概念验证）

---

## 2. 架构设计

### 2.1 整体架构图

```
┌─────────────────────────────────────────────────────────────────────┐
│                        浏览器运行时                                   │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                      UI 层 (Pages)                           │    │
│  │  ┌──────────┐ ┌─────────┐ ┌──────────┐ ┌────────┐ ┌───────┐ │    │
│  │  │ 选片页面 │ │ Arena页 │ │ 修图页面 │ │ 调色页 │ │ 工作流 │ │    │
│  │  └────┬─────┘ └────┬────┘ └────┬─────┘ └───┬────┘ └───┬───┘ │    │
│  └───────┼──────────────┼───────────┼───────────┼──────────┼─────┘    │
│          │              │           │           │          │          │
│  ┌───────▼──────────────▼───────────▼───────────▼──────────▼─────┐   │
│  │                    业务逻辑层 (Logic)                           │   │
│  │  ┌──────────┐ ┌─────────┐ ┌──────────┐ ┌────────┐ ┌───────┐  │   │
│  │  │ 选片引擎 │ │ Arena管 │ │ 修图引擎 │ │ 调色引 │ │ 工作流 │  │   │
│  │  │          │ │  理器   │ │          │ │ 擎     │ │ 引擎  │  │   │
│  │  └────┬─────┘ └────┬────┘ └────┬─────┘ └───┬────┘ └───┬───┘  │   │
│  └───────┼──────────────┼───────────┼───────────┼──────────┼──────┘   │
│          │              │           │           │          │          │
│  ┌───────▼──────────────▼───────────▼───────────▼──────────▼──────┐  │
│  │                   核心能力层 (Core)                              │  │
│  │  ┌──────────────────┐  ┌─────────────────┐  ┌──────────────┐  │  │
│  │  │  ImageProcessor  │  │  StateManager   │  │  UI Components │  │
│  │  │  (Canvas处理)    │  │  (状态管理)     │  │  (通用组件)    │  │
│  │  └──────────────────┘  └─────────────────┘  └──────────────┘  │  │
│  └───────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │                    数据层 (Data)                               │  │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐   │  │
│  │  │  Mock Data   │  │ localStorage │  │  Session State   │   │  │
│  │  │  (模拟数据)  │  │  (持久化)    │  │  (会话状态)      │   │  │
│  │  └──────────────┘  └──────────────┘  └──────────────────┘   │  │
│  └───────────────────────────────────────────────────────────────┘  │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### 2.2 技术栈选型及理由

| 技术 | 选型 | 理由 | 备选 |
|------|------|------|------|
| 标记语言 | HTML5 | 现有架构，无需变更 | Pug/Jade |
| 样式 | CSS3 + CSS Variables | 现有设计 Token 体系，易于维护 | SCSS/Less |
| 脚本 | Vanilla JavaScript (ES6+) | 无框架依赖，轻量快速 | React/Vue |
| 图像处理 | Canvas 2D API | 前端原生支持，可实现滤镜、像素操作 | WebGL/CSS Filters |
| 状态管理 | 全局对象 + localStorage | 简单够用，无需复杂状态管理 | Zustand/Redux |
| 模块系统 | IIFE + 命名空间 | 现有架构，兼容性好 | ES Modules/CommonJS |

**选型论证：**
- 保持纯前端架构：Demo 定位为演示用途，无需后端
- Canvas 图像处理：比 CSS 滤镜更灵活，可模拟更复杂的修图效果
- 无框架依赖：加载快，部署简单，符合 Demo 定位

### 2.3 分层设计

**表现层 (UI Layer)**
- 5 个功能页面：选片、Arena、修图、调色、工作流
- 通用导航栏和页脚
- 响应式布局（桌面端优先）

**业务逻辑层 (Business Logic Layer)**
- 选片引擎：7阶段管线模拟、评分算法、预设管理
- Arena 管理器：分组、投票、自动决策、撤销栈
- 修图引擎：11步管线、Canvas 效果、参数管理
- 调色引擎：4种算法模拟、颜色转移、LUT 导出
- 工作流引擎：P0-P7 管线、批量处理、进度追踪

**核心能力层 (Core Layer)**
- ImageProcessor：Canvas 图像处理（磨皮、美白、调色、滤镜）
- StateManager：状态管理、localStorage 持久化、页面间同步
- UI Components：通用组件（Toast、进度条、模态框、滑块等）

**数据层 (Data Layer)**
- MockData：模拟数据生成器（图片、评分、分组）
- Storage：localStorage 封装
- Session：会话状态管理

### 2.4 目录结构设计

```
ai-studio-demo/
├── index.html                          # 入口（重定向到选片页）
├── colors_and_type.css                 # 设计 Token（已有）
│
├── pages/                              # 页面层
│   ├── culling.html                    # 选片页面
│   ├── arena.html                      # Arena 对决页面
│   ├── retouching.html                 # 人像修图页面
│   ├── colorgrading.html               # AI 调色页面
│   └── workflow.html                   # 批量工作流页面
│
├── js/                                 # 脚本层
│   ├── mock-data.js                    # 模拟数据层（增强）
│   ├── image-processor.js              # 图像处理引擎（增强）
│   ├── page-logic.js                   # 页面逻辑（重构为模块）
│   ├── state-manager.js                # 状态管理器（新增）
│   ├── ui-components.js                # 通用UI组件（新增）
│   └── modules/                        # 业务模块（新增）
│       ├── culling-engine.js           # 选片引擎
│       ├── arena-manager.js            # Arena管理器
│       ├── retouch-engine.js           # 修图引擎
│       ├── color-engine.js             # 调色引擎
│       └── workflow-engine.js          # 工作流引擎
│
├── css/                                # 样式层（可选，目前内联在HTML）
│   └── components/                     # 组件样式
│
├── assets/                             # 静态资源
│   └── samples/                        # 样例图片（12张）
│
└── docs/
    └── vibe/building-loop/             # Vibe 建设文档
```

---

## 3. 模块设计

### 3.1 模块 1：选片引擎模块 (Culling Engine)

**对应文档章节**：第6章

#### 模块职责
- 模拟 7 阶段选片管线
- 管理预设配置（婚礼/人像/活动）
- 计算综合评分和排名
- 管理图片选中/星标/拒绝状态
- 进度追踪和阶段展示

#### 核心组件/函数

| 函数/对象 | 职责 | 所在文件 |
|-----------|------|---------|
| `CullingEngine` | 选片引擎主对象 | `js/modules/culling-engine.js` |
| `CullingEngine.run()` | 执行完整选片流程 | 同上 |
| `CullingEngine.setPreset(presetId)` | 切换预设 | 同上 |
| `CullingEngine.toggleSelection(imageId)` | 切换选中状态 | 同上 |
| `CullingEngine.toggleStar(imageId)` | 切换星标 | 同上 |
| `CullingPresets` | 预设配置集合 | `js/mock-data.js` |
| `calculateCompositeScore(image, weights)` | 计算综合评分 | `js/modules/culling-engine.js` |
| `rankImages(images, config)` | 排名算法 | 同上 |

#### 数据流
```
用户操作 → CullingEngine → StudioState → localStorage
     ↑                                      ↓
     └──────────── UI 渲染 ←────────────────┘
```

#### 状态结构
```javascript
cullingState = {
  engineState: 'IDLE',           // IDLE/LOADING/RUNNING/PAUSED/COMPLETED/ERROR
  currentPhase: null,            // 当前阶段 (phase1-phase7)
  phaseProgress: {},             // 各阶段进度
  selectedPreset: 'wedding',     // 当前预设
  images: [],                    // 图片列表（带评分）
  selectedCount: 0,              // 选中数量
  stats: {                       // 统计数据
    total: 152,
    selected: 45,
    rejected: 87,
    selectRatio: 0.3
  }
}
```

### 3.2 模块 2：Arena 对决模块 (Arena Manager)

**对应文档章节**：第9章

#### 模块职责
- 管理分组比较流程
- 处理 7 种决策操作
- 实现自动决策算法
- 维护撤销/重做栈
- 追踪进度和结果

#### 核心组件/函数

| 函数/对象 | 职责 | 所在文件 |
|-----------|------|---------|
| `ArenaManager` | Arena 管理器主对象 | `js/modules/arena-manager.js` |
| `ArenaManager.initFromCulling(images)` | 从选片结果初始化 | 同上 |
| `ArenaManager.vote(decision)` | 执行投票决策 | 同上 |
| `ArenaManager.undo()` | 撤销上一步 | 同上 |
| `ArenaManager.redo()` | 重做 | 同上 |
| `ArenaManager.autoDecide(threshold)` | 自动决策 | 同上 |
| `ArenaState` | Arena 状态 | 同上 |
| `DecisionAction` | 决策类型枚举 | 同上 |

#### 数据流
```
选片结果 → ArenaManager.init() → 分组 → 投票 → 结果
     ↑                                      ↓
     └──────────── UI 渲染 ←────────────────┘
```

#### 状态结构
```javascript
arenaState = {
  groups: [],                     // 分组列表
  currentGroupIndex: 0,           // 当前组索引
  currentPairIndex: 0,            // 当前配对索引
  winners: [],                    // 已入选列表
  losers: [],                     // 已淘汰列表
  undoStack: [],                  // 撤销栈
  redoStack: [],                  // 重做栈
  totalGroups: 12,                // 总组数
  progress: 0                     // 进度 (0-1)
}
```

### 3.3 模块 3：人像修图模块 (Retouch Engine)

**对应文档章节**：第7章

#### 模块职责
- 模拟 11 步修图管线
- Canvas 实时图像处理
- 参数调节（滑块）
- 功能开关
- Before/After 对比
- 导出模拟

#### 核心组件/函数

| 函数/对象 | 职责 | 所在文件 |
|-----------|------|---------|
| `RetouchEngine` | 修图引擎主对象 | `js/modules/retouch-engine.js` |
| `RetouchEngine.setParams(params)` | 设置参数 | 同上 |
| `RetouchEngine.toggleStep(step, enabled)` | 开关步骤 | 同上 |
| `RetouchEngine.process(image)` | 执行完整修图 | 同上 |
| `RetouchEngine.getStepResult(step)` | 获取单步结果 | 同上 |
| `ImageProcessor.applyRetouch()` | Canvas 磨皮美白 | `js/image-processor.js` |
| `ImageProcessor.applySkinSmooth()` | 磨皮效果 | 同上 |
| `ImageProcessor.applyWhitening()` | 美白效果 | 同上 |
| `ImageProcessor.applyBlemishRemove()` | 瑕疵去除模拟 | 同上 |
| `ImageProcessor.applyFaceEnhance()` | 人脸增强 | 同上 |

#### 数据流
```
参数调节 → RetouchEngine → ImageProcessor → Canvas 渲染
     ↑                                         ↓
     └──────────── UI 实时更新 ←───────────────┘
```

#### 状态结构
```javascript
retouchState = {
  currentImage: null,             // 当前图片
  params: {                       // 参数
    smoothStrength: 0.5,
    whitenStrength: 0.2,
    blemishSensitivity: 0.5,
    enhanceSharpness: 0.4,
    codeformerFidelity: 0.7,
    wbTemperature: 0,
    wbTint: 0
  },
  steps: {                        // 步骤开关
    blemish: true,
    smooth: true,
    whiten: true,
    enhance: true,
    wb: true,
    splitTone: false
  },
  stepResults: {},                // 各步骤结果
  compareMode: 'side-by-side'     // 对比模式
}
```

### 3.4 模块 4：AI 调色模块 (Color Engine)

**对应文档章节**：第8章

#### 模块职责
- 4 种调色算法切换
- 参考图上传与选择
- 参数调节（强度、保护等）
- Canvas 颜色转移效果模拟
- ROI 可视化
- LUT 导出模拟

#### 核心组件/函数

| 函数/对象 | 职责 | 所在文件 |
|-----------|------|---------|
| `ColorEngine` | 调色引擎主对象 | `js/modules/color-engine.js` |
| `ColorEngine.setAlgorithm(algo)` | 切换算法 | 同上 |
| `ColorEngine.setReference(image)` | 设置参考图 | 同上 |
| `ColorEngine.setParams(params)` | 设置参数 | 同上 |
| `ColorEngine.process(source)` | 执行调色 | 同上 |
| `ImageProcessor.applyColorGrade()` | Canvas 调色效果 | `js/image-processor.js` |
| `ImageProcessor.applyReinhard()` | Reinhard 算法模拟 | 同上 |
| `ImageProcessor.applyHistogramMatch()` | 直方图匹配模拟 | 同上 |
| `ImageProcessor.exportLUT()` | 生成 LUT 预览 | 同上 |

#### 数据流
```
算法选择 + 参考图 + 参数 → ColorEngine → ImageProcessor → Canvas
     ↑                                                    ↓
     └────────────────── UI 实时更新 ←───────────────────┘
```

#### 状态结构
```javascript
colorState = {
  algorithm: 'auto',              // 算法: auto/reinhard/histogram3d/ot1d/mkl
  sourceImage: null,              // 源图
  referenceImage: null,           // 参考图
  params: {                       // 参数
    strength: 0.7,
    skinProtect: 0.6,
    neutralProtect: 0.4,
    localConsistency: 0.5,
    preserveHighlights: true,
    preserveShadows: true,
    latticeSize: 33
  },
  roi: {                          // ROI 蒙版
    skin: null,
    face: null,
    neutral: null
  },
  result: null,                   // 结果
  auditLog: []                    // 审计日志
}
```

### 3.5 模块 5：批量工作流模块 (Workflow Engine)

**对应文档章节**：第10章

#### 模块职责
- P0-P7 完整管线模拟
- 阶段开关配置
- 批量处理进度追踪
- 成功/失败统计
- 失败记录管理
- 结果画廊展示

#### 核心组件/函数

| 函数/对象 | 职责 | 所在文件 |
|-----------|------|---------|
| `WorkflowEngine` | 工作流引擎主对象 | `js/modules/workflow-engine.js` |
| `WorkflowEngine.setConfig(config)` | 设置配置 | 同上 |
| `WorkflowEngine.start(images)` | 开始批量处理 | 同上 |
| `WorkflowEngine.pause()` | 暂停 | 同上 |
| `WorkflowEngine.cancel()` | 取消 | 同上 |
| `WorkflowEngine.getStageResult(stage)` | 获取阶段结果 | 同上 |
| `WorkflowState` | 工作流状态 | 同上 |
| `StageResult` | 阶段结果 | 同上 |

#### 数据流
```
配置 + 图片列表 → WorkflowEngine → 逐阶段处理 → 结果
     ↑                                      ↓
     └─────────── 进度 + 画廊 UI ←───────────┘
```

#### 状态结构
```javascript
workflowState = {
  engineState: 'IDLE',            // IDLE/RUNNING/PAUSED/COMPLETED/CANCELLED/ERROR
  config: {                       // 配置
    enableCulling: false,
    enableArena: true,
    enableRetouch: true,
    enableColor: true,
    enableLut: true
  },
  stages: {                       // 阶段状态
    scan: { status: 'waiting', progress: 0, elapsed: 0 },
    cull: { status: 'waiting', progress: 0, elapsed: 0 },
    arena: { status: 'waiting', progress: 0, elapsed: 0 },
    decode: { status: 'waiting', progress: 0, elapsed: 0 },
    retouch: { status: 'waiting', progress: 0, elapsed: 0 },
    color: { status: 'waiting', progress: 0, elapsed: 0 },
    render: { status: 'waiting', progress: 0, elapsed: 0 },
    lut: { status: 'waiting', progress: 0, elapsed: 0 }
  },
  stats: {                        // 统计
    total: 0,
    success: 0,
    failed: 0,
    skipped: 0
  },
  results: [],                    // 结果列表
  failures: [],                   // 失败记录
  currentImageIndex: 0            // 当前处理索引
}
```

### 3.6 模块 6：状态管理模块 (State Manager)

**对应文档章节**：第5章

#### 模块职责
- 全局状态管理
- localStorage 持久化
- 页面间数据同步
- Undo/Redo 栈
- Session 状态

#### 核心组件/函数

| 函数/对象 | 职责 | 所在文件 |
|-----------|------|---------|
| `StateManager` | 状态管理器 | `js/state-manager.js` |
| `StateManager.get(key)` | 获取状态 | 同上 |
| `StateManager.set(key, value)` | 设置状态 | 同上 |
| `StateManager.subscribe(key, callback)` | 订阅变化 | 同上 |
| `StateManager.persist()` | 持久化到 localStorage | 同上 |
| `StateManager.restore()` | 从 localStorage 恢复 | 同上 |
| `StateManager.reset()` | 重置状态 | 同上 |
| `UndoStack` | 撤销栈 | 同上 |

#### 数据流
```
各模块 → StateManager → localStorage
  ↑          ↓
  └── 订阅通知 ──┘
```

### 3.7 模块 7：UI 组件系统 (UI Components)

**对应文档章节**：第11.3节

#### 模块职责
- 通用 UI 组件
- Toast 通知
- 进度条/进度环
- 模态框
- 自定义滑块
- 动效系统

#### 核心组件/函数

| 组件/函数 | 职责 | 所在文件 |
|-----------|------|---------|
| `UI.showToast(message, type)` | 显示 Toast | `js/ui-components.js` |
| `UI.ProgressBar` | 进度条组件 | 同上 |
| `UI.Modal` | 模态框组件 | 同上 |
| `UI.Slider` | 自定义滑块 | 同上 |
| `UI.Switch` | 开关组件 | 同上 |
| `UI.Spinner` | 加载动画 | 同上 |
| `UI.createAnimatedNumber()` | 数字滚动动画 | 同上 |

---

## 4. 数据模型

### 4.1 核心数据结构

#### PhotoRecord（图片记录）
```javascript
{
  id: string,                    // 唯一标识
  filename: string,              // 文件名
  path: string,                  // 路径
  sampleSrc: string,             // 样例图URL
  width: number,                 // 宽度
  height: number,                // 高度
  size: string,                  // 文件大小
  format: string,                // 格式 (RAW/JPG)
  
  // 评分
  score: number,                 // 综合评分 (0-1)
  qualityScore: number,          // 质量分
  faceScore: number,             // 人脸分
  uniqueness: number,            // 独特性分
  aestheticScore: number,        // 美学分
  
  // 状态
  selected: boolean,             // 是否选中
  starred: boolean,              // 是否星标
  rejected: boolean,             // 是否拒绝
  
  // 阶段结果
  phaseResults: {
    decode: { pass, detail },
    prescreen: { pass, detail },
    face: { pass, detail },
    depthQuality: { pass, detail },
    dedup: { pass, detail },
    aesthetic: { pass, detail },
    rank: { pass, detail }
  },
  
  // 元数据
  groupId: number,               // 相似组ID
  assetId: string,               // 资源哈希
  rank: number                   // 排名
}
```

#### CullingPreset（选片预设）
```javascript
{
  id: string,                    // 预设ID
  name: string,                  // 名称
  icon: string,                  // 图标
  description: string,           // 描述
  config: {                      // 配置覆盖
    blurThreshold: number,
    minFaceAreaRatio: number,
    earThreshold: number,
    useDLQuality: boolean,
    useAesthetic: boolean,
    hashThreshold: number,
    selectRatio: number,
    minKeep: number,
    starBoost: number
  },
  weights: {                     // 权重
    quality: number,
    face: number,
    uniqueness: number
  }
}
```

#### ArenaGroup（Arena 分组）
```javascript
{
  groupId: number,               // 组ID
  images: PhotoRecord[],         // 组内图片
  currentLeft: PhotoRecord,      // 当前左图
  currentRight: PhotoRecord,     // 当前右图
  winners: PhotoRecord[],        // 胜出列表
  losers: PhotoRecord[],         // 淘汰列表
  finished: boolean              // 是否已完成
}
```

#### DecisionAction（决策类型）
```javascript
{
  LEFT: 'left',                  // 选左
  RIGHT: 'right',                // 选右
  BOTH_KEEP: 'both_keep',        // 都保留
  BOTH_DROP: 'both_drop',        // 都淘汰
  KICK_LEFT: 'kick_left',        // 踢掉左
  KICK_RIGHT: 'kick_right',      // 踢掉右
  SKIP: 'skip'                   // 跳过
}
```

### 4.2 数据关系

```
CullingEngine
  ├── 拥有 → PhotoRecord[] (152张)
  ├── 拥有 → CullingPreset[] (3个预设)
  └── 计算 → score (每个图片)

ArenaManager
  ├── 接收 → PhotoRecord[] (来自选片)
  ├── 拥有 → ArenaGroup[] (12组)
  ├── 拥有 → UndoStack (操作历史)
  └── 产生 → winners + losers

RetouchEngine
  ├── 接收 → PhotoRecord (单张)
  ├── 拥有 → params (参数)
  └── 产生 → Canvas (处理结果)

ColorEngine
  ├── 接收 → sourceImage + referenceImage
  ├── 拥有 → algorithm + params
  └── 产生 → Canvas (调色结果)

WorkflowEngine
  ├── 接收 → PhotoRecord[] (批量)
  ├── 拥有 → stages (8个阶段)
  ├── 调用 → Culling/Arena/Retouch/Color
  └── 产生 → results + failures
```

### 4.3 状态管理方案

**全局状态对象**：`window.StudioState`
- 存储所有模块的状态
- 提供统一的访问接口
- 变更时通知订阅者

**持久化策略**：
- 自动保存：关键操作后 500ms 防抖写入 localStorage
- 恢复策略：页面加载时从 localStorage 恢复
- 存储键名：`ai-studio-demo-state`
- 存储内容：图片状态、Arena 进度、修图参数、调色参数

**页面间数据传递**：
- 选片 → Arena：通过 localStorage 存储选中的图片
- 选片/ Arena → 修图：通过 URL 参数或 localStorage
- 修图 → 调色：通过 localStorage 传递当前图片
- 任意页 → 工作流：通过 localStorage 传递图片列表

---

## 5. 路由设计

### 5.1 页面路径表

| 路径 | 页面 | 功能 | 状态依赖 |
|------|------|------|---------|
| `index.html` | 入口 | 重定向到选片 | 无 |
| `pages/culling.html` | 智能选片 | 7阶段选片、预设、评分 | 无（入口） |
| `pages/arena.html` | Arena 对决 | 分组比较、投票 | 选片结果 |
| `pages/retouching.html` | 人像精修 | 11步修图、Canvas效果 | 单张图片 |
| `pages/colorgrading.html` | AI 调色 | 4种算法、颜色转移 | 单张图片 |
| `pages/workflow.html` | 批量工作流 | P0-P7批量处理 | 图片列表 |

### 5.2 导航关系

```
选片页 (culling.html)
  ├── 顶部导航 → Arena / 修图 / 调色 / 工作流
  ├── "开始 Arena 对决" 按钮 → arena.html
  └── 点击图片 → 可跳转到修图页

Arena 页 (arena.html)
  ├── 顶部导航 → 选片 / 修图 / 调色 / 工作流
  ├── "返回选片" 按钮 → culling.html
  └── 完成后 → 可跳转到修图/工作流

修图页 (retouching.html)
  ├── 顶部导航 → 选片 / Arena / 调色 / 工作流
  └── "发送到调色" → colorgrading.html

调色页 (colorgrading.html)
  └── 顶部导航 → 选片 / Arena / 修图 / 工作流

工作流页 (workflow.html)
  └── 顶部导航 → 选片 / Arena / 修图 / 调色
```

### 5.3 状态传递

- **跨页数据**：通过 localStorage 传递（键名约定）
- **轻量数据**：通过 URL 参数传递（如图片 ID）
- **回退机制**：目标页检测不到数据时，展示空状态并引导返回

---

## 6. 错误与边界设计

### 6.1 错误处理策略

**图片加载失败**：
- 显示渐变占位图（已有）
- 记录错误但不中断流程
- Toast 提示（非阻塞）

**Canvas 处理失败**：
- 降级到 CSS 滤镜
- 显示警告提示
- 不影响其他功能

**localStorage 不可用**：
- 降级到内存存储
- 提示刷新后数据会丢失

**数据不一致**：
- 页面加载时校验数据完整性
- 损坏时重置为默认数据
- 静默恢复，不打扰用户

### 6.2 边界条件覆盖

| 边界场景 | 处理方式 |
|---------|---------|
| 0 张图片 | 显示空状态引导 |
| 1 张图片 | Arena 自动跳过，直接胜出 |
| 全部拒绝 | 显示提示，允许重置 |
| 全部选中 | 正常处理，不限制 |
| Undo 到起点 | 禁用 Undo 按钮 |
| Redo 到终点 | 禁用 Redo 按钮 |
| 快速连续操作 | 防抖 + 队列处理 |
| 页面刷新 | 从 localStorage 恢复 |

### 6.3 Loading/Empty/Error 状态

**Loading 状态**：
- 骨架屏（图片渐变占位）
- 进度条（阶段处理时）
- Spinner（加载中）

**Empty 状态**：
- 图标 + 文案 + 操作按钮
- 选片页："请导入图片"
- Arena页："请先完成选片"
- 工作流页："请配置并开始"

**Error 状态**：
- 错误图标 + 错误信息
- 重试按钮
- 不阻断其他功能

---

## 7. 可观测性设计

### 7.1 日志/埋点策略

**审计日志**（模拟文档中的 AuditSink）：
- 关键操作记录：选片决策、Arena 投票、参数变更
- 日志格式：`{ timestamp, module, action, data }`
- 存储：内存中最近 200 条（deque 模式）
- 展示：调色页的审计日志面板

**性能埋点**：
- 页面加载时间
- Canvas 处理耗时
- 状态持久化耗时

### 7.2 错误追踪

- 全局 error 事件监听
- Promise rejection 监听
- 控制台警告收集
- 错误统计展示（工作流页）

### 7.3 性能指标定义

| 指标 | 目标 | 测量方式 |
|------|------|---------|
| 首屏加载 | < 2s | performance API |
| 图片加载 | < 500ms | Image onload |
| Canvas 处理 | < 200ms | performance.now() |
| 状态持久化 | < 50ms | 写入耗时 |
| 页面切换 | < 300ms | 过渡动画 |
