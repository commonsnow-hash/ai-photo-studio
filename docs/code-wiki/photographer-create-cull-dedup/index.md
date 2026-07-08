# 摄影师建立项目 → 智能选片 → 照片去重 — Code Wiki

> **30 秒速览**：本文档分析摄影师使用 AI Photo Studio 系统时，从「建立项目」→「智能选片」→「照片去重（Arena 对决）」三个环节的完整前端操作、功能实现与业务流程闭环。
>
> **照片去重双重身份**：
> 1. **Culling 7 阶段管线中的"去重分组"阶段**（算法模拟）
> 2. **Arena 对决页面**（用户显式操作 7 种决策 + 撤销/重做 + 自动决策）
>
> **核心模块**：[ArenaManager](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js) + [Arena 页面](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html)

---

## 📑 目录

- [01 — 架构设计](01-architecture.md) — 完整三段闭环的分层架构
- [02 — 业务流程闭环](02-business-flow.md) — 三阶段状态机与数据传递
- [03 — 前端操作剧本](03-frontend-operations.md) — **25 步 Arena 核心剧本** + 功能映射
- [04 — 模块详解](04-modules.md) — 13 个核心模块的 API
- [05 — 设计质量分析](05-design-quality.md) — Arena 页面设计美学评估
- [架构决策日志](decision-log.md) — ADR 与照片去重双重身份
- [术语表](glossary.md) — 业务/技术术语

---

## 🎯 项目概览

### 业务背景

AI Photo Studio 是一个面向摄影师的 AI 影像工作流原型。本 Wiki 聚焦**前三个环节**：

```
建立项目 → 智能选片 → 照片去重 → 照片精修 → AI 调色 → 批量交付
   ✅         ✅         ✅ (本任务)
```

### 照片去重的关键设计

| 特性 | 描述 |
|------|------|
| **7 种决策** | 保留左/右、都保留/都不保留、去左/去右、跳过 |
| **撤销/重做** | 完整的状态栈机制 |
| **自动决策** | 基于评分差距的 4 分支决策树 |
| **键盘优先** | ←→↑↓ 全键盘可达，Ctrl+Z 撤销 |
| **分组机制** | 默认 4 张/组，随机打乱 |
| **侧栏反馈** | 已入选实时列表 + 数字计数 |

### 关键模块入口

| 模块 | 文件 |
|------|------|
| Arena 对决引擎 | [arena-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js) |
| Arena 页面 | [arena.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html) |
| Culling 引擎（含 dedup 阶段） | [culling-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js) |
| 状态层 | [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js) |
| 项目管理 | [project-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js) |

---

## 🏗️ 架构总览

### 三段闭环

```
摄影师建立项目 (projects.html)
    ↓ setCurrentProject → localStorage
智能选片 (culling.html)
    ↓ CullingEngine.run() 7 阶段管线（含 dedup 算法阶段）
    ↓ sessionStorage.workflow.culling.images
照片去重 (arena.html)
    ↓ ArenaManager.createGroups + vote + undo + autoDecide
    ↓ sessionStorage.workflow.arena.images / retouchImages
照片精修 (retouching.html)
```

### 模块依赖图

```
                       ┌─────────────────────┐
                       │  pages/projects.html│
                       └──────────┬──────────┘
                                  ▼
                       ┌─────────────────────┐
                       │  ProjectManager     │
                       └──────────┬──────────┘
                                  ▼
                       ┌─────────────────────┐
                       │  pages/culling.html │
                       └──────────┬──────────┘
                                  ▼
                       ┌─────────────────────┐
                       │  CullingEngine      │
                       │  (含 dedup 阶段)    │
                       └──────────┬──────────┘
                                  ▼
                       ┌─────────────────────┐
                       │  pages/arena.html   │ ← 本任务核心
                       │  ArenaManager       │
                       │  createGroups/vote  │
                       │  undo/autoDecide    │
                       └──────────┬──────────┘
                                  ▼
                       ┌─────────────────────┐
                       │  retouching.html    │
                       └─────────────────────┘
```

---

## 🚀 快速导航

| 想了解什么 | 去哪里看 |
|-----------|---------|
| **整体架构** | [01-architecture.md](01-architecture.md) |
| **业务流程闭环** | [02-business-flow.md](02-business-flow.md) |
| **Arena 操作剧本** | [03-frontend-operations.md](03-frontend-operations.md) |
| **模块 API** | [04-modules.md](04-modules.md) |
| **设计质量** | [05-design-quality.md](05-design-quality.md) |
| **架构决策** | [decision-log.md](decision-log.md) |
| **术语对照** | [glossary.md](glossary.md) |

---

## 🏃 如何运行

```bash
# 1. 启动静态服务器
cd /Users/blacksheep/AI/AI-studio-demo
python3 -m http.server 8000

# 2. 访问完整闭环
http://localhost:8000/
→ 点击"项目管理"卡片
→ 创建/选择项目 → 进入 culling.html
→ 完成选片 → 进入 arena.html (照片去重)
→ Arena 对决 → 完成 → 进入 retouching.html
```

### 关键测试路径

1. 打开 `projects.html` → 看到 3 个示例项目
2. 点击任一项目 → 跳转到 `culling.html`
3. 完成选片 → 进入 `arena.html`（照片去重）
4. 在 Arena 页面：浏览左右图 → 用 ←→↑↓ 投票 → 试 Ctrl+Z 撤销 → 点"自动决策"
5. 完成所有组 → Toast → "进入照片精修"按钮 → 跳转到 retouching.html

---

## 📅 文档维护

> 本 Code Wiki 由 `vibe-analysis` 基于代码分析自动生成。
> 生成时间：2026-06-28
> Run-ID：`2026-06-28-photographer-create-cull-dedup`
> 分析深度：deep
> 分析视角：business-flow（主）+ architecture（辅）
> 前置分析：[2026-06-28-photographer-create-cull](file:///Users/blacksheep/AI/AI-studio-demo/docs/code-wiki/photographer-create-cull/)