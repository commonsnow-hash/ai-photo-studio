# Stage 1: 宏观认知 — 系统与摄影师工作的对应关系

## 项目概览

**项目名称:** AI Photo Studio - 智能修图工作站
**项目类型:** 前端 Web 应用 + 专业摄影师工具
**技术栈:** 原生 HTML/CSS/JavaScript + Tailwind CSS (CDN) + Lucide Icons
**目标用户:** 独立摄影师 / 摄影工作室 / 需要批量处理照片的从业者
**设计风格:** 暗色主题 + 暖珊瑚色品牌色 (#d97757) + 信息密集型专业工具界面

## 文件结构（已验证）

```
AI-studio-demo/
├── index.html                      # 入口页 (重定向到 projects.html)
├── pages/
│   ├── projects.html               # 项目管理（系统入口）
│   ├── culling.html                # 智能选片
│   ├── arena.html                  # 照片去重 (Arena)
│   ├── retouching.html             # 照片精修
│   ├── colorgrading.html           # AI 调色
│   └── workflow.html               # 批量工作流
├── partials/
│   └── project-shell.html          # 项目外壳 (导航栏)
├── js/
│   ├── state-manager.js            # 全局状态 (localStorage 持久化)
│   ├── data-bridge.js              # 跨页数据传递 (sessionStorage + localStorage)
│   ├── page-logic.js               # 页面交互逻辑
│   ├── image-processor.js          # Canvas 图像处理
│   ├── mock-data.js                # Mock 数据
│   ├── constants.js                # 常量定义
│   ├── error-handler.js            # 错误处理
│   ├── ui-components.js            # UI 组件
│   ├── components/
│   │   ├── batch-panel.js          # 批量处理面板
│   │   ├── project-context.js      # 项目上下文下拉
│   │   └── step-indicator.js       # 步骤指示器
│   ├── pages/
│   │   └── projects-page.js        # 项目管理页面逻辑
│   ├── enhance/
│   │   ├── culling-enhance.js      # 选片增强
│   │   ├── colorgrade-enhance.js   # 调色增强
│   │   └── workflow-enhance.js     # 工作流增强
│   ├── modules/                    # 核心业务引擎
│   │   ├── culling-engine.js       # 选片引擎 (7阶段)
│   │   ├── arena-manager.js        # Arena 管理器 (7种决策)
│   │   ├── retouch-engine.js       # 精修引擎 (11步管线)
│   │   ├── color-engine.js         # 调色引擎 (5种算法)
│   │   ├── workflow-engine.js      # 工作流引擎 (7阶段)
│   │   ├── file-manager.js         # 文件管理
│   │   ├── project-manager.js      # 项目管理 (CRUD + 状态)
│   │   ├── client-gallery.js       # 客户选片 HTML 生成
│   │   ├── watermark-tool.js       # 水印工具 (文字 + 图片 + 平铺)
│   │   ├── reference-presets.js    # 调色参考预设
│   │   ├── compare-view.js         # 前后对比视图
│   │   ├── filter-sort.js          # 图片过滤排序
│   │   ├── shortcut-manager.js     # 快捷键
│   │   └── exif-reader.js          # EXIF 元数据读取
│   └── utils/
│       ├── image-data.js           # 图片数据序列化 (跨页传递核心)
│       └── project-images.js       # 项目图片管理
├── assets/
│   ├── projects/                   # 2 个示例项目库 (40 张图)
│   │   ├── event-2026-spring/      # 20 张活动照片
│   │   └── portrait-wang/          # 20 张人像照片
│   └── samples/                    # 20 张通用样例图
├── css/
│   ├── shell.css                   # 外壳样式
│   └── components.css              # 组件样式
├── colors_and_type.css             # 设计令牌 (Design Tokens)
└── docs/
    └── code-wiki/                  # 既有 Code Wiki (11 份)
```

参考: [index.html L1-L25](file:///Users/blacksheep/AI/AI-studio-demo/index.html#L1-L25) 验证入口
参考: [projects-page.js L37-L97](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L37-L97) 验证预置 3 个示例项目

## 核心引擎清单

| 模块 | 文件 | 行数 | 核心职责 |
|------|------|------|---------|
| **StateManager** | [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js) | 357+ | 5 大状态分区 (culling/arena/retouch/color/workflow) + 持久化 + 订阅 |
| **ProjectManager** | [project-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js) | 670+ | 项目 CRUD、状态流转、置顶、回收站 |
| **CullingEngine** | [culling-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js) | 7 阶段 | 评分 + 自动选片 + 预设权重 |
| **ArenaManager** | [arena-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js) | 7 决策 | 分组对决 + Undo/Redo |
| **RetouchEngine** | [retouch-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/retouch-engine.js) | 11 步 | 参数管理 + Canvas 效果 |
| **ColorEngine** | [color-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/color-engine.js) | 5 算法 | CSS filter + ROI + LUT |
| **WorkflowEngine** | [workflow-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js) | 7 阶段 | 6 状态机 + 批量处理 |
| **FileManager** | [file-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/file-manager.js) | 80+ | FS API + 降级 Input |
| **DataBridge** | [data-bridge.js](file:///Users/blacksheep/AI/AI-studio-demo/js/data-bridge.js) | 240+ | 跨页数据 + 统一前缀 `ai-studio_` |
| **ClientGallery** | [client-gallery.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/client-gallery.js) | 100+ | 生成单文件客户选片 HTML |
| **WatermarkTool** | [watermark-tool.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/watermark-tool.js) | 80+ | 文字 + 图片 + 9 宫格 + 平铺 |

## 摄影师的业务流程与系统模块的映射

```
┌──────────────────────────────────────────────────────────────────────┐
│                    摄影师的一天工作流 (Persona Journey)                 │
└──────────────────────────────────────────────────────────────────────┘

   真实世界操作                  AI Photo Studio 系统对应
   ─────────────                 ──────────────────────────

   ┌─────────────┐
   │ 1.打开电脑   │  →  index.html → 自动跳转
   └──────┬──────┘
          ▼
   ┌─────────────────┐         ┌─────────────────────────┐
   │ 2.进入项目管理   │  →  pages/projects.html           │
   │   - 选择项目     │     ProjectManager                │
   │   - 创建新项目   │     js/modules/project-manager.js │
   └──────┬──────────┘     └─────────────────────────┘
          ▼
   ┌─────────────────┐         ┌─────────────────────────┐
   │ 3.导入/扫描照片  │  →  pages/culling.html             │
   │   (RAW文件夹)   │     FileManager.pickFolder()       │
   │                 │     js/modules/file-manager.js      │
   └──────┬──────────┘     └─────────────────────────┘
          ▼
   ┌─────────────────┐         ┌─────────────────────────┐
   │ 4.AI 智能选片    │  →  CullingEngine (7 阶段)        │
   │   - 选预设       │     js/modules/culling-engine.js  │
   │   - 调比例       │     StateManager.culling.*        │
   │   - 微调选择      │     colors_and_type.css            │
   └──────┬──────────┘     └─────────────────────────┘
          ▼
   ┌─────────────────┐         ┌─────────────────────────┐
   │ 5.相似照片对决   │  →  pages/arena.html               │
   │   - 4 张分组     │     ArenaManager.createGroups()   │
   │   - 投票淘汰     │     js/modules/arena-manager.js   │
   │   - Undo 后悔    │     ArenaManager.undo()/redo()    │
   └──────┬──────────┘     └─────────────────────────┘
          ▼
   ┌─────────────────┐         ┌─────────────────────────┐
   │ 6.照片精修       │  →  pages/retouching.html          │
   │   - 11 步管线    │     RetouchEngine                  │
   │   - 参数微调      │     js/modules/retouch-engine.js  │
   │   - 批量精修      │     BatchPanel                    │
   └──────┬──────────┘     └─────────────────────────┘
          ▼
   ┌─────────────────┐         ┌─────────────────────────┐
   │ 7.AI 调色       │  →  pages/colorgrading.html        │
   │   - 选算法       │     ColorEngine                    │
   │   - 选预设       │     js/modules/color-engine.js    │
   │   - 调参数       │     LUT 导出                       │
   └──────┬──────────┘     └─────────────────────────┘
          ▼
   ┌─────────────────┐         ┌─────────────────────────┐
   │ 8.加水印         │  →  WatermarkTool                  │
   │   - 文字/Logo   │     js/modules/watermark-tool.js   │
   └──────┬──────────┘     └─────────────────────────┘
          ▼
   ┌─────────────────┐         ┌─────────────────────────┐
   │ 9.客户选片       │  →  ClientGallery.exportHTML()     │
   │   (或自动模式)   │     js/modules/client-gallery.js   │
   └──────┬──────────┘     └─────────────────────────┘
          ▼
   ┌─────────────────┐         ┌─────────────────────────┐
   │ 10.归档项目      │  →  ProjectManager.archive()       │
   │   - 标记完成     │     localStorage 持久化            │
   └─────────────────┘     └─────────────────────────┘

   备选路径: 一键工作流
   ─────────────────────
   pages/workflow.html → WorkflowEngine (P0-P6 自动化)
```

## 核心架构优势（基于代码观察）

1. **模块化引擎层**: 每个功能模块都是独立 IIFE，职责单一（[culling-engine.js L6](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js#L6)）
2. **三层数据传递**: StateManager (持久化) + DataBridge (跨页) + ImageDataUtils (图片)
3. **双模式闭环**: 手动逐步（每页独立） + 一键自动化（workflow）
4. **状态可追溯**: localStorage 持久化关键配置，sessionStorage 保留会话数据
5. **降级兼容**: FileManager 同时支持 FS API 和 webkitdirectory（[file-manager.js L14-L21](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/file-manager.js#L14-L21)）

## 跨页数据传递架构

```
┌─────────────────────────────────────────────────────────────┐
│              Layer 3: StateManager (持久化层)                │
│   key: 'ai-studio-demo-state-v2'                            │
│   storage: localStorage                                     │
│   持久化: 选片状态/精修参数/调色参数/工作流配置            │
│   参考: state-manager.js L7                                 │
└────────────────────────┬────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────┐
│              Layer 2: DataBridge (跨页桥梁)                  │
│   prefix: 'ai-studio_'                                      │
│   storage: sessionStorage + localStorage (按 persist 选项) │
│   方法: set/get/remove/navigate                             │
│   便捷方法: setSelectedImages/setWinners/setRetouchedImages │
│   参考: data-bridge.js L6-L240                              │
└────────────────────────┬────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────┐
│              Layer 1: ImageDataUtils (图片数据)             │
│   统一图片格式: { id, filename, src, score, metadata }      │
│   序列化: batchToTransfer (转 JSON)                         │
│   反序列化: batchFromTransfer (含 fetch+Blob URL)           │
│   关键决策: 不传 Blob URL (过期失效), 用相对路径+每页 fetch │
│   参考: image-data.js L6-L160                              │
└─────────────────────────────────────────────────────────────┘
```

## 状态机视图

### WorkflowEngine 状态机
```
   IDLE ──start()──▶ RUNNING ──pause()──▶ PAUSED
                       │                    │
                       │                    └──resume()──┐
                       │                                  │
                       ├──error──▶ ERROR                  │
                       │                                  │
                       ├──complete──▶ COMPLETED            │
                       │                                  │
                       └──cancel──▶ CANCELLED ◀──────────┘
```
参考: [workflow-engine.js L18-L25](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js#L18-L25)

### ArenaManager 决策状态机
```
   对决准备 → 选择决策(7种之一) → 更新 winners/losers
              │
              ├──undoStack.push() ──→ 支持 Undo
              │
              └──redoStack.clear()  ──→ Undo 后可 Redo
```
参考: [arena-manager.js L8-L97](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L8-L97)

## 已加载的源文件验证

✅ 已读取并验证的源代码：
- [index.html](file:///Users/blacksheep/AI/AI-studio-demo/index.html) — 入口
- [state-manager.js L1-L348](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L1-L348) — 状态/预设/持久化
- [data-bridge.js L1-L240](file:///Users/blacksheep/AI/AI-studio-demo/js/data-bridge.js#L1-L240) — 跨页
- [image-data.js L1-L160](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js#L1-L160) — 图片序列化
- [culling-engine.js L1-L120](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js#L1-L120) — 选片引擎
- [arena-manager.js L1-L100](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L1-L100) — Arena
- [retouch-engine.js L1-L80](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/retouch-engine.js#L1-L80) — 精修
- [color-engine.js L1-L80](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/color-engine.js#L1-L80) — 调色
- [workflow-engine.js L1-L100](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js#L1-L100) — 工作流
- [file-manager.js L1-L80](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/file-manager.js#L1-L80) — 文件
- [project-manager.js L1-L100](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js#L1-L100) — 项目
- [client-gallery.js L1-L100](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/client-gallery.js#L1-L100) — 客户选片
- [watermark-tool.js L1-L80](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/watermark-tool.js#L1-L80) — 水印
- [projects-page.js L1-L100](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L1-L100) — 项目页