# 摄影师建立项目 → 智能选片 — Code Wiki

> **30 秒速览**：本文档分析摄影师使用 AI Photo Studio 系统时，从「建立项目」到「智能选片」两个环节的完整前端操作、功能实现与业务流程闭环。
>
> **技术栈**：纯原生 HTML + CSS + JavaScript（IIFE + window 挂载，无构建步骤）
>
> **项目类型**：Web Frontend（Vanilla 多页面 Demo + SaaS-like 工作流）
>
> **代码覆盖**：`pages/projects.html` + `pages/culling.html` + 11 个核心 JS 模块
>
> **运行方式**：任意静态服务器即可（`python3 -m http.server 8000`）

---

## 📑 目录

- [01 — 架构设计](01-architecture.md) — 分层架构、模块通信、状态层设计
- [02 — 业务流程闭环](02-business-flow.md) — 建立项目 + 智能选片的状态机与转换表
- [03 — 前端操作剧本](03-frontend-operations.md) — 摄影师每一步的 UI 操作与功能实现映射
- [04 — 模块详解](04-modules.md) — 11 个核心模块的职责与 API
- [05 — 设计质量分析](05-design-quality.md) — 设计 token、A11y、AI 味、组件三态
- [架构决策日志](decision-log.md) — 已识别与推断的架构决策
- [术语表](glossary.md) — 业务术语与技术术语

---

## 🎯 项目概览

### 业务背景与目标

AI Photo Studio 是一个**面向摄影师的 AI 影像工作流原型**，帮助摄影师在拍摄完成后高效完成「**选片 → 对决 → 精修 → 调色 → 批量交付**」的流水线作业。本 Code Wiki 聚焦业务闭环的前两个环节：

1. **建立项目**：摄影师为一次拍摄任务建立项目（绑定客户、类型、标签），作为后续所有工作流的载体
2. **智能选片**：通过 AI 评分（7 阶段管线模拟）+ 手动点选 + 批量操作，从数百张照片中快速圈定可交付的精选集

### 核心业务实体

| 实体 | 标识 | 数量级 | 生命周期 |
|------|------|-------|---------|
| **Project**（项目） | `proj_xxx` | 摄影师级别（几十到几百） | 长期（archived/completed） |
| **Image**（图片） | `DSC_xxxx` 或 `photo-XX` | 项目级别（数十到数百） | 跟随项目 |
| **CullingState**（选片状态） | sessionStorage | 一次会话 | 短会话 |

### 关键技术决策

| 决策 | 理由 | 权衡 |
|------|------|------|
| 纯原生 JS，零依赖 | 演示 / 教学场景零安装 | 大量手写工具函数，扩展性受限 |
| IIFE + window 挂载 | 跨页面共享模块简单 | 无 tree-shaking，体积偏大 |
| 双状态层（StudioState + StateManager） | 历史包袱 + 渐进迁移 | 已知技术债，部分同步问题 |
| localStorage + sessionStorage 分工 | 项目级持久 + 会话级传输 | 切换项目时清理逻辑需小心 |
| 新旧逻辑并存 + `shouldSkip*Init()` 防御 | 不破坏旧测试用例 | 代码冗余度上升 |

---

## 🏗️ 架构总览

### 系统上下文

```
┌────────────────────────────────────────────────────────────────┐
│                    摄影师（用户）                                │
└────────────────────────────┬───────────────────────────────────┘
                             │ 浏览器交互
                             ▼
┌────────────────────────────────────────────────────────────────┐
│                  AI Photo Studio (前端)                        │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  7 个 HTML 页面（共享 shell.css / 全局 JS 模块）          │  │
│  └──────────────────────────────────────────────────────────┘  │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐            │
│  │ projects    │  │ culling     │  │ arena/retouch│           │
│  │ .html       │  │ .html       │  │ /color/wf   │            │
│  │ (本任务 A)  │  │ (本任务 B)  │  │ (后续任务)   │            │
│  └─────────────┘  └─────────────┘  └─────────────┘            │
└────────────────────────────────────────────────────────────────┘
                             │ 读写
                             ▼
┌────────────────────────────────────────────────────────────────┐
│           浏览器原生存储                                         │
│  localStorage: projects, currentProjectId, workflow             │
│  sessionStorage: workflow.{stage}.images                        │
└────────────────────────────────────────────────────────────────┘
```

### 模块依赖图（聚焦本任务）

```
                     ┌─────────────────────┐
                     │  pages/projects.html │
                     └──────────┬──────────┘
                                │ DOMContentLoaded
                                ▼
            ┌───────────────────────────────────┐
            │  js/pages/projects-page.js        │
            │  (UI 渲染: 卡片/Modal/搜索/筛选)    │
            └────────────────┬──────────────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
     ┌─────────────────┐ ┌─────────┐ ┌──────────────────┐
     │ ProjectManager  │ │ UI      │ │ ProjectContext   │
     │ (CRUD + 状态机) │ │ (Toast) │ │ (顶栏下拉)       │
     └────────┬────────┘ └─────────┘ └──────────────────┘
              │ localStorage
              ▼
     ┌────────────────────────┐
     │  aip_studio_projects  │
     └────────────────────────┘
              │
              │ openProject → window.location = culling.html
              ▼
                     ┌─────────────────────┐
                     │  pages/culling.html │
                     └──────────┬──────────┘
                                │ 双脚本并行
                                ▼
       ┌──────────────────────────────────────────────────────┐
       │  内联 startCulling (新版优先)  +  page-logic.js 后备  │
       │  + culling-enhance.js (EXIF/筛选/对比增强)             │
       └────────────────────┬─────────────────────────────────┘
                            │
              ┌─────────────┼─────────────┬──────────────┐
              ▼             ▼             ▼              ▼
     ┌──────────────┐ ┌──────────┐ ┌─────────┐ ┌──────────────┐
     │ CullingEngine│ │ StateMgr │ │ Filter  │ │ ProjectImages│
     │ (7阶段管线) │ │          │ │ /Exif   │ │ /ImageData   │
     └──────────────┘ └──────────┘ └─────────┘ └──────────────┘
```

---

## 🚀 快速导航

| 想了解什么 | 去哪里看 |
|-----------|---------|
| **整体架构** | [01-architecture.md](01-architecture.md) |
| **业务流程闭环**（核心） | [02-business-flow.md](02-business-flow.md) |
| **前端操作剧本**（核心） | [03-frontend-operations.md](03-frontend-operations.md) |
| **模块职责与 API** | [04-modules.md](04-modules.md) |
| **设计质量 / WCAG / AI 味** | [05-design-quality.md](05-design-quality.md) |
| **架构决策与 ADR** | [decision-log.md](decision-log.md) |
| **术语对照表** | [glossary.md](glossary.md) |

---

## 🏃 如何运行

```bash
# 1. 进入项目根目录
cd /Users/blacksheep/AI/AI-studio-demo

# 2. 启动任意静态服务器（任选其一）
python3 -m http.server 8000
# 或
npx serve .

# 3. 浏览器访问
# 首页：http://localhost:8000/
# 项目列表：http://localhost:8000/pages/projects.html
# 智能选片：http://localhost:8000/pages/culling.html
```

> ⚠️ **首次访问会自动种入 3 个示例项目**（[ProjectManager.initSampleData()](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js)），无需手动创建即可体验完整流程。

### 关键测试路径

1. 打开 `projects.html` → 看到 3 个示例项目卡片
2. 点击任一项目 → 跳转到 `culling.html`（顶栏项目下拉高亮）
3. 在 culling 页面：浏览缩略图 → 切换预设 → 调整比例 → 点选若干张 → "开始选片"
4. 观察 7 阶段进度条 → 完成 Toast → 点击 step-indicator 进入 Arena

---

## 📅 文档维护

> 本 Code Wiki 由 `vibe-analysis` 基于代码分析自动生成。
> 生成时间：2026-06-28
> Run-ID：`2026-06-28-photographer-create-cull`
> 分析深度：deep
> 分析视角：business-flow（主）+ architecture（辅）