# Stage 3: 深度分析 - 业务流程与闭环

## 维度1: 业务流程分析

### 1.1 智能选片 (Culling) 业务流程

**输入:**
- 本地图片文件夹 (FileManager.pickFolder)
- 拖拽上传 (FileManager.handleDrop)
- Mock 数据 (StateManager.generateMockImages)
- 预设选择: 婚礼跟拍 / 人像写真 / 活动记录

**处理 - 7阶段管线:**
```
P0 扫描解码 → P1 初筛过滤 → P2 人脸检测 → P3 画质评分
→ P4 去重分组 → P5 美学评分 → P6 综合排名
```

| 阶段 | 模块 | 核心功能 | 输出 |
|------|------|---------|------|
| 扫描解码 | CullingEngine | RAW解码、元数据提取 | 图片基础信息 |
| 初筛过滤 | CullingEngine | 曝光、模糊、构图初筛 | 淘汰不合格照片 |
| 人脸检测 | CullingEngine | 人脸数量、表情、清晰度 | 人脸评分 |
| 画质评分 | CullingEngine | 锐度、噪点、动态范围 | 画质评分 |
| 去重分组 | CullingEngine | 感知哈希、相似组聚类 | 去重结果 |
| 美学评分 | CullingEngine | 构图、色彩、光影 | 美学评分 |
| 综合排名 | CullingEngine | 加权计算、最终排序 | 自动选片结果 |

**输出:**
- 选中的图片列表 (StateManager.getSelectedImages)
- 每张图片的多维度评分数据
- 选片统计 (总数/选中/淘汰/选中率)

**关键文件:**
- [culling-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js) - 选片引擎核心
- [culling.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/culling.html) - 选片页面

---

### 1.2 照片去重 (Arena) 业务流程

**输入:**
- 从选片页跳转传入的选中图片 (ImageDataUtils.saveToStorage)
- 或直接从 StateManager.getSelectedImages 获取
- 分组大小: 每组4张图片

**处理 - 组内对决淘汰:**
```
创建分组 → 两两对决 → 7种决策 → 晋级下一轮 → 组内胜出
→ 下一组 → ... → 最终胜出列表
```

**7种决策类型:**
| 决策 | 含义 | 结果 |
|------|------|------|
| LEFT | 左侧胜出 | 左进右出 |
| RIGHT | 右侧胜出 | 右进左出 |
| BOTH_KEEP | 都保留 | 双双晋级 |
| BOTH_DROP | 都淘汰 | 双双淘汰 |
| KICK_LEFT | 踢掉左 | 左出右留 |
| KICK_RIGHT | 踢掉右 | 右出左留 |
| SKIP | 跳过 | 不做决策 |

**核心机制:**
- Undo/Redo 栈 (ArenaManager.undo/redo)
- 自动决策 (ArenaManager.autoDecide) - 基于分数差阈值
- 进度追踪: 已完成组数 / 总组数
- 胜出/失败列表维护

**输出:**
- 胜出图片列表 (ArenaManager.getWinners)
- 淘汰图片列表 (ArenaManager.getLosers)
- 对决统计数据

**关键文件:**
- [arena-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js) - Arena管理器
- [arena.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html) - 去重页面

---

### 1.3 照片精修 (Retouching) 业务流程

**输入:**
- 单张图片 (点击缩略图切换)
- 或批量处理模式 (BatchPanel)
- 从去重页跳转传入的胜出图片

**处理 - 11步精修管线:**
```
导入原图 → 去瑕疵 → 磨皮 → 美白 → 人脸增强 → CodeFormer
→ 白平衡 → 曝光调整 → 色彩校正 → 锐化 → 分离色调
```

| 步骤 | 参数控制 | 默认开启 |
|------|---------|---------|
| 导入原图 | - | ✅ |
| 去瑕疵 | blemishSensitivity | ✅ |
| 磨皮 | smoothStrength | ✅ |
| 美白 | whitenStrength | ✅ |
| 人脸增强 | enhanceSharpness | ✅ |
| CodeFormer | codeformerFidelity | ✅ |
| 白平衡 | wbTemperature, wbTint | ❌ |
| 曝光调整 | exposure, contrast | ❌ |
| 色彩校正 | saturation | ❌ |
| 锐化 | sharpness | ✅ |
| 分离色调 | splitToneStrength | ❌ |

**核心机制:**
- Canvas CSS Filter 实现效果模拟
- 步骤可独立开关
- 参数实时调节
- 前后对比 (side-by-side / 滑块对比)

**输出:**
- 精修后图片 (DataURL)
- 精修参数配置
- 各步骤中间结果

**关键文件:**
- [retouch-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/retouch-engine.js) - 精修引擎
- [retouching.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/retouching.html) - 精修页面

---

### 1.4 AI调色 (Color Grading) 业务流程

**输入:**
- 源图片 (单张或批量)
- 参考图片 / 参考预设
- 调色算法选择
- 参数调节

**处理 - 5种调色算法:**
| 算法 | 描述 | 特点 |
|------|------|------|
| Auto | 自动模式 | 智能分析场景 |
| Reinhard | 经典颜色转移 | 全局色调映射 |
| Histogram 3D | 3D直方图匹配 | 精准色彩转移 |
| OT1D | 一维最优传输 | 保持自然肤色 |
| MKL | 多变量核学习 | 电影级调色 |

**核心参数:**
- 强度 (strength)
- 肤色保护 (skinProtect)
- 中性色保护 (neutralProtect)
- 局部一致性 (localConsistency)
- 保留高光/阴影 (preserveHighlights/preserveShadows)
- 晶格大小 (latticeSize)

**辅助功能:**
- ROI蒙版显示 (肤色/中性色保护区域可视化)
- 参考预设: 暖调人像/冷调胶片/复古棕调/电影青橙/日系清新/黑白经典
- 审计日志: 记录所有参数变更
- LUT生成导出 (.cube 文件)

**输出:**
- 调色后图片
- LUT 文件
- 调色审计日志

**关键文件:**
- [color-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/color-engine.js) - 调色引擎
- [colorgrading.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/colorgrading.html) - 调色页面

---

### 1.5 批量工作流 (Workflow) 业务流程

**输入:**
- 本地文件夹选择 (File System Access API)
- 工作流配置: 启用哪些阶段
- 选片比例、预设选择

**处理 - 7阶段流水线:**
```
P0 扫描解码 → P1 智能选片 → P2 Arena对决 → P3 高清解码
→ P4 照片精修 → P5 AI调色 → P6 渲染输出
```

| 阶段 | 权重 | 可开关 | 核心处理 |
|------|------|--------|---------|
| P0 扫描解码 | 5% | ❌ | 扫描文件夹、RAW解码 |
| P1 智能选片 | 15% | ❌ | AI自动选片过滤 |
| P2 Arena对决 | 12% | ✅ | 相似组对决筛选 |
| P3 高清解码 | 8% | ❌ | 全分辨率RAW解码 |
| P4 照片精修 | 25% | ✅ | 11步AI精修管线 |
| P5 AI调色 | 20% | ✅ | 颜色转移、风格匹配 |
| P6 渲染输出 | 15% | ❌ | 格式转换、导出 |

**核心机制:**
- 引擎状态: IDLE/RUNNING/PAUSED/COMPLETED/ERROR/CANCELLED
- 暂停/继续/取消控制
- 实时进度追踪 (按阶段权重计算)
- 失败图片单独记录
- 结果画廊展示

**输出:**
- 全部处理完成的图片
- 成功/失败/跳过统计
- 失败原因列表
- 处理耗时

**关键文件:**
- [workflow-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js) - 工作流引擎
- [workflow.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/workflow.html) - 工作流页面

---

## 维度2: 数据流分析

### 2.1 跨页面数据传递机制

**三层数据传递架构:**
```
┌─────────────────────────────────────────┐
│  Layer 3: StateManager (全局状态)       │
│  - localStorage 持久化                   │
│  - 单页内状态管理                        │
│  - 订阅/通知机制                         │
└─────────────┬───────────────────────────┘
              │
┌─────────────▼───────────────────────────┐
│  Layer 2: DataBridge (数据桥梁)         │
│  - sessionStorage + localStorage        │
│  - 统一前缀 ai-studio_                   │
│  - 导航时数据保留/清理                   │
└─────────────┬───────────────────────────┘
              │
┌─────────────▼───────────────────────────┐
│  Layer 1: ImageDataUtils (图片数据)     │
│  - 统一图片数据格式                      │
│  - 序列化/反序列化                       │
│  - Blob URL 生成与管理                   │
└─────────────────────────────────────────┘
```

### 2.2 手动流程数据流转 (闭环路径)

```
智能选片页面
  │
  │  选中图片 → StateManager.culling.images
  │  点击"进入照片去重"
  ▼
ImageDataUtils.saveToStorage('workflow.arena.images', images)
sessionStorage.setItem('workflow.currentStep', 'arena')
sessionStorage.setItem('workflow.completedSteps', '["culling"]')
  │
  ▼
照片去重页面
  │
  │  从 sessionStorage 读取图片
  │  ArenaManager.createGroups(images)
  │  投票对决 → winners[]
  │  点击"进入照片精修"
  ▼
DataBridge.setWinners(winners)
  │
  ▼
照片精修页面
  │
  │  DataBridge.getWinners() 获取图片
  │  BatchPanel 批量精修
  │  点击"进入AI调色"
  ▼
DataBridge.setRetouchedImages(retouchedImages)
  │
  ▼
AI调色页面
  │
  │  DataBridge.getRetouchedImages() 获取图片
  │  BatchPanel 批量调色
  │  完成 → 最终输出
  ▼
流程结束 (闭环完成)
```

### 2.3 工作流自动流程数据流

```
用户选择文件夹
  │
  ▼
FileManager.pickFolder() → File[]
  │
  ▼
WorkflowEngine.start(files)
  │
  ├─ P0 扫描解码 → images.all[]
  ├─ P1 智能选片 → images.selected[]
  ├─ P2 Arena对决 → images.winners[]
  ├─ P3 高清解码 → images.decoded[]
  ├─ P4 照片精修 → images.retouched[]
  ├─ P5 AI调色   → images.colorGraded[]
  └─ P6 渲染输出 → images.final[]
  │
  ▼
onComplete({ stats, images, failures })
```

### 2.4 图片路径传递策略

**重要设计决策:**
- ❌ 不使用 Blob URL 跨页传递 (会过期失效)
- ✅ 使用相对路径 + 每页重新 fetch 加载
- ✅ 样例图片路径: `../assets/samples/photo-XX.png`

**参考:** [image-data.js L50-L67](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js#L50-L67)

---

## 维度3: 状态管理分析

### 3.1 StateManager 状态结构

```
StateManager.state
├── culling
│   ├── engineState: IDLE
│   ├── currentPhase: null
│   ├── selectedPreset: wedding
│   ├── selectRatio: 0.3
│   ├── images: Image[]
│   ├── selectedCount: number
│   └── stats: { total, selected, rejected, selectRatio }
├── arena
│   ├── groups: Group[]
│   ├── currentGroupIndex: number
│   ├── winners: Image[]
│   ├── losers: Image[]
│   ├── undoStack: []
│   ├── redoStack: []
│   └── progress: number
├── retouch
│   ├── currentImageId: string
│   ├── params: { ... }
│   ├── steps: { ... }
│   └── compareMode: side-by-side
├── color
│   ├── algorithm: auto
│   ├── sourceImageId: string
│   ├── referenceImageId: string
│   ├── params: { ... }
│   ├── showRoi: false
│   └── auditLog: []
├── workflow
│   ├── engineState: IDLE
│   ├── config: { ... }
│   ├── stages: { ... }
│   ├── stats: { total, success, failed, skipped }
│   ├── results: []
│   ├── failures: []
│   └── currentImageIndex: 0
└── ui
    ├── currentPage: culling
    └── toasts: []
```

### 3.2 持久化策略

**localStorage 持久化内容:**
- 选片: 选中预设、选片比例、图片选中/星标状态
- 精修: 参数配置、步骤开关
- 调色: 算法选择、参数配置
- 工作流: 阶段配置

**不持久化内容:**
- 图片原始数据/Blob URL
- Arena 对决状态
- 工作流运行时状态
- UI 临时状态 (toast等)

**持久化键:** `ai-studio-demo-state-v2`

**参考:** [state-manager.js L311-L348](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L311-L348)

### 3.3 订阅通知机制

```javascript
StateManager.subscribe(path, callback)
// path 支持:
// - '*' 监听所有变化
// - 'culling.images' 监听特定路径
// - 'retouch.params' 嵌套路径
```

---

## 维度4: 模块依赖分析

### 4.1 模块依赖图

```
┌─────────────────────────────────────────────────────┐
│                    页面层 (Pages)                     │
│  culling.html  arena.html  retouching.html           │
│  colorgrading.html  workflow.html                    │
└────────────┬───────────────────┬────────────────────┘
             │                   │
             ▼                   ▼
┌─────────────────────┐  ┌─────────────────────┐
│   page-logic.js     │  │  batch-panel.js     │
│  (页面交互逻辑)      │  │  (批量处理组件)     │
└───────┬─────────────┘  └─────────┬───────────┘
        │                          │
        ▼                          ▼
┌─────────────────────────────────────────────────────┐
│                  业务引擎层 (Engines)                 │
│  CullingEngine  ArenaManager  RetouchEngine         │
│  ColorEngine   WorkflowEngine   FileManager         │
└────────────┬───────────────────┬────────────────────┘
             │                   │
             ▼                   ▼
┌─────────────────────┐  ┌─────────────────────┐
│  StateManager       │  │  ImageProcessor     │
│  (全局状态)          │  │  (Canvas处理)       │
└───────┬─────────────┘  └─────────────────────┘
        │
        ▼
┌─────────────────────┐  ┌─────────────────────┐
│  DataBridge         │  │  ImageDataUtils     │
│  (数据桥梁)          │  │  (图片数据工具)     │
└─────────────────────┘  └─────────────────────┘
```

### 4.2 核心模块依赖关系

| 模块 | 依赖 | 被依赖 |
|------|------|--------|
| StateManager | - | page-logic, 所有引擎 |
| DataBridge | - | page-logic, 各页面 |
| ImageDataUtils | - | page-logic, culling, arena |
| FileManager | - | workflow, culling |
| CullingEngine | - | page-logic, workflow |
| ArenaManager | - | page-logic, workflow |
| RetouchEngine | - | page-logic, workflow |
| ColorEngine | - | page-logic, workflow |
| WorkflowEngine | FileManager | page-logic |
| ImageProcessor | - | page-logic, retouch, color |
| BatchPanel | - | culling, arena, retouch, color |

---

## 维度5: 闭环路径分析

### 5.1 手动工作流闭环 (用户逐步操作)

```
┌─────────────┐
│  智能选片    │  输入: 文件夹/拖拽/Mock
│  (20张)      │
└──────┬──────┘
       │  选出 N 张 (如6张)
       │  点击"进入照片去重"
       ▼
┌─────────────┐
│  照片去重    │  分组对决投票
│  (6张→3组)  │
└──────┬──────┘
       │  胜出 M 张 (如3张)
       │  点击"进入照片精修"
       ▼
┌─────────────┐
│  照片精修    │  批量精修处理
│  (3张)       │
└──────┬──────┘
       │  精修完成
       │  点击"进入AI调色"
       ▼
┌─────────────┐
│  AI调色      │  批量调色处理
│  (3张)       │
└──────┬──────┘
       │  调色完成
       ▼
  【闭环完成】
    最终成品
```

### 5.2 一键工作流闭环 (自动化)

```
┌─────────────┐
│ 选择文件夹   │
└──────┬──────┘
       │
       ▼
┌─────────────────────────────────────────┐
│         批量工作流 (全自动)              │
│  P0 扫描 → P1 选片 → P2 去重            │
│  → P3 解码 → P4 精修 → P5 调色          │
│  → P6 渲染输出                          │
└───────────────┬─────────────────────────┘
                │
                ▼
          【闭环完成】
         最终成品 + 失败列表
```

### 5.3 闭环关键节点

| 节点 | 触发条件 | 数据传递方式 |
|------|---------|-------------|
| 选片→去重 | 选中≥2张 + 点击按钮 | ImageDataUtils.saveToStorage |
| 去重→精修 | 所有组完成 + 点击按钮 | DataBridge.setWinners |
| 精修→调色 | 批量完成 + 点击按钮 | DataBridge.setRetouchedImages |
| 调色→结束 | 批量完成 | - |

### 5.4 闭环验证点

✅ **入口多样性:**
- 手动逐页操作 (5个页面自由跳转)
- 一键自动化 (工作流页面)
- Mock 数据快速体验

✅ **数据完整性:**
- 图片元数据 (尺寸、大小、格式)
- 评分数据 (质量、人脸、美学、独特性)
- 处理参数 (精修参数、调色参数)
- 处理状态 (待处理/处理中/完成/失败)

✅ **状态可追溯:**
- 选片结果持久化 (localStorage)
- 调色审计日志
- 工作流失败记录

---

## 维度6: UI 组件分析

### 6.1 可复用组件

| 组件 | 文件 | 使用页面 | 功能 |
|------|------|---------|------|
| BatchPanel | batch-panel.js | 选片/去重/精修/调色 | 批量处理面板 |
| StepIndicator | step-indicator.js | 工作流 | 步骤指示器 |
| ProjectShell | project-shell.html | 所有页面 | 头部/导航/底部 |

### 6.2 BatchPanel 组件结构

```
BatchPanel
├── Header: 标题 + 数量
├── Progress: 进度条 + 当前文件 + 百分比
├── ThumbGrid: 4列缩略图网格 (带状态指示)
│   └── ThumbItem: 图片 + 状态角标 (待处理/处理中/完成/错误)
└── ActionButton: 开始/处理中/下一步
```

**状态流转:**
```
idle → processing → done
          ↓
        error
```

**参考:** [batch-panel.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/batch-panel.js)

### 6.3 项目外壳 (Project Shell)

**共享区域:**
- 顶部 Header: Logo + 设备信息 + 语言切换
- Tab 导航栏: 5个功能页签
- 底部 Footer: 隐私声明 + 技术参数

**参考:** [project-shell.html](file:///Users/blacksheep/AI/AI-studio-demo/partials/project-shell.html)

---

## 维度7: 设计质量分析

### 7.1 设计系统一致性

✅ **品牌设计令牌 (Design Tokens):**
- 颜色系统: 品牌色/表面色/文本色/边框色/状态色
- 字体系统: Outfit 字体 + 字号阶梯
- 间距系统: 4px base (1-20)
- 圆角系统: sm/md/lg/xl/full
- 阴影系统: sm/md/lg/xl/float
- 动效系统: fast 过渡

**参考:** [colors_and_type.css](file:///Users/blacksheep/AI/AI-studio-demo/colors_and_type.css)

### 7.2 界面设计模式

| 页面 | 布局模式 | 特点 |
|------|---------|------|
| 智能选片 | 三栏布局 | 左控制面板 + 中图库网格 + 右详情表 |
| 照片去重 | 对比视图 | 居中双图对比 + 下方投票按钮 |
| 照片精修 | 工具面板 | 左参数面板 + 右对比预览 |
| AI调色 | 工具面板 | 左参数面板 + 中对比 + 右参考/日志 |
| 批量工作流 | 批处理面板 | 顶部操作栏 + 进度列表 + 结果画廊 |

### 7.3 用户体验亮点

✅ **渐进式披露:**
- 工作流7阶段进度可视化
- 精修11步管线分步展示
- 批量处理实时进度反馈

✅ **容错设计:**
- Arena Undo/Redo
- 工作流暂停/继续/取消
- 失败图片单独记录

✅ **操作闭环:**
- 每页都有"下一步"引导按钮
- 数据自动传递到下一页
- 批量处理完成后可进入下一阶段

---

## 分析总结

### 业务闭环完整性评估

| 维度 | 评分 | 说明 |
|------|------|------|
| 流程完整性 | ⭐⭐⭐⭐⭐ | 5大功能模块，覆盖选片→去重→精修→调色全流程 |
| 数据连贯性 | ⭐⭐⭐⭐ | 三层数据传递机制，图片路径策略合理 |
| 用户引导性 | ⭐⭐⭐⭐ | 每页有下一步按钮，流程清晰 |
| 自动化程度 | ⭐⭐⭐⭐ | 一键工作流支持7阶段全自动 |
| 结果可追溯 | ⭐⭐⭐⭐ | 审计日志、失败记录、参数持久化 |
| 组件复用性 | ⭐⭐⭐ | BatchPanel跨4页复用，外壳共享 |

### 核心架构优势

1. **模块化设计:** 各引擎独立封装，职责清晰
2. **三层数据传递:** StateManager + DataBridge + ImageDataUtils
3. **双模式闭环:** 手动逐步 + 一键自动化
4. **状态持久化:** 关键配置本地存储，刷新不丢失
5. **组件复用:** BatchPanel 等可复用组件提升一致性
