# AI Photo Studio - Code Wiki

> **项目：** AI Photo Studio 智能修图工作站
> **类型：** 纯前端静态多页 Web 应用（Demo）
> **分析日期：** 2026-06-28
> **分析深度：** Deep（7+1 维度 + Batch Workflow专项）
> **Wiki 版本：** v4（新增 Folder Selection 专题 + Waterfall 布局）

---

## 🚀 30 秒快速了解

**AI Photo Studio** 是一个面向**专业摄影师**的智能修图工作站 Demo，**纯前端 + 无后端**。提供从选片到最终交付的完整业务闭环：

### 6 大功能模块

| 模块 | 入口 | 核心能力 |
|------|------|---------|
| [项目管理](02-business-flows.md#step-1-projects) | `pages/projects.html` | 项目 CRUD、回收站、5 种类型 |
| [智能选片](02-business-flows.md#step-2-culling) | `pages/culling.html` | 7 阶段 AI 管线 + 3 预设 |
| [照片去重](02-business-flows.md#step-3-arena) | `pages/arena.html` | Arena 对决 + 7 种决策 + Undo/Redo |
| [照片精修](02-business-flows.md#step-4-retouching) | `pages/retouching.html` | 11 步精修 + 对比视图 |
| [AI 调色](02-business-flows.md#step-5-color-grading) | `pages/colorgrading.html` | 5 种算法 + 6 种预设 + LUT 导出 |
| [批量工作流](02-business-flows.md#7-阶段自动流水线) | `pages/workflow.html` | P0-P6 一键 7 阶段自动处理 |

### 两条工作流主线

```
【手动流】项目 → 选片 → 去重 → 精修 → 调色     （每步独立可调）
【自动流】项目 → 批量工作流（一键 P0→P6 7 阶段） （全自动）
```

### 技术栈（极简）

- **前端框架：** 原生 HTML + 原生 JavaScript（IIFE 模块）
- **样式：** 原生 CSS + Tailwind 4.3.1（CDN）
- **图标：** Lucide 1.8.0
- **状态：** localStorage + sessionStorage（无后端）
- **图像：** Canvas API + CSS Filter
- **构建：** **无**（直接 `index.html` 打开或 http-server）

### Quick Start

```bash
cd /Users/blacksheep/AI/AI-studio-demo
python3 -m http.server 8080
# 浏览器打开 http://localhost:8080
# → 自动 0 秒跳转到 /pages/projects.html
```

---

## 📂 文档导航

| 文档 | 主题 | 备注 |
|------|------|------|
| [01-系统架构](01-architecture.md) | 架构图、模块依赖、加载顺序、技术栈 | |
| [02-业务闭环](02-business-flows.md) | 5 步手动 + 7 阶段自动 + 横向增强 | |
| [03-状态与数据](03-state-and-data.md) | StateManager、DataBridge、持久化、跨页同步 | |
| [04-UI Shell](04-ui-shell.md) | 6 页面共用 shell、Header、Tab Bar、主题 | |
| [05-模块详解](05-modules-deepdive.md) | 14 业务引擎 + 3 组件 + 3 增强模块 | |
| [06-Batch Workflow](06-batch-workflow.md) | **NEW** 批量工作流P0-P6、可配置开关、进度追踪 | |
| [07-前端设计](06-frontend-design.md) | 设计系统、Anti-Slop、WCAG、可访问性 | |
| [08-质量与风险](07-quality-and-risks.md) | 错误处理、安全、性能、改进建议 | |
| [09-Folder Selection](09-folder-selection.md) | **NEW** 文件夹选择、双API、内存管理、Lightbox | |
| [10-决策日志](08-decision-log.md) | 关键 ADR（架构决策记录） | |

---

## 🏗️ 整体架构（一图流）

```
┌─────────────────────────────────────────────────────────────────────┐
│                          浏览器（纯静态）                            │
├─────────────────────────────────────────────────────────────────────┤
│  6 个 HTML 页面  ───── 共享 Shell（Header + Tab Bar + Footer）         │
│  index.html  ──── 0秒跳转 ────  pages/projects.html（项目中心）         │
│                                                                      │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐                    │
│  │ projects   │  │ culling    │  │ arena      │                    │
│  │ (2562L)    │  │ (1836L)    │  │ (1232L)    │  ...6 页面          │
│  └────────────┘  └────────────┘  └────────────┘                    │
├─────────────────────────────────────────────────────────────────────┤
│  JS 运行时（30 个 IIFE 模块 + window.* 全局）                          │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐           │
│  │顶层 8 文件│  │14 业务引擎│  │ 3 组件    │  │ 3 增强    │           │
│  │state-    │  │workflow-  │  │BatchPanel │  │culling-  │           │
│  │manager   │  │engine     │  │ProjectCtx │  │enhance   │           │
│  │data-     │  │compare-   │  │StepIndic. │  │color-    │           │
│  │bridge    │  │view       │  │           │  │enhance   │           │
│  │mock-data │  │client-    │  │           │  │workflow- │           │
│  │image-    │  │gallery    │  │           │  │enhance   │           │
│  │processor │  │shortcut-  │  │           │  │          │           │
│  │ui-comp.  │  │manager    │  │           │  │          │           │
│  │error-    │  │watermark  │  │           │  │          │           │
│  │handler   │  │exif-reader│  │           │  │          │           │
│  │constants │  │project-   │  │           │  │          │           │
│  └──────────┘  │manager    │  └──────────┘  └──────────┘           │
│                 │culling-   │                                     │
│                 │engine     │                                     │
│                 │retouch-   │                                     │
│                 │engine     │                                     │
│                 │color-     │                                     │
│                 │engine     │                                     │
│                 │filter-sort│                                     │
│                 │reference- │                                     │
│                 │presets    │                                     │
│                 └──────────┘                                      │
├─────────────────────────────────────────────────────────────────────┤
│  浏览器原生存储                                                      │
│  localStorage: ai-studio-* (6 个 key)                              │
│  sessionStorage: ai-studio_* (5 个 key)                            │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 🎨 设计语言（看一眼）

- **主色：** 暖珊瑚 `#d97757`（accent）
- **暗背景：** `#141413`
- **浅背景：** `#faf9f5`（页面 body）
- **辅助色：** 墨绿 `#788c5d` / 天蓝 `#6a9bcc`
- **字体：** Outfit（主）+ JetBrains Mono（数字）
- **风格：** 暗 header + 浅 body 分层；高信息密度；真实摄影样片（不用 stock 假图）
- **动效：** 200-300ms cubic-bezier 克制
- **图标：** Lucide SVG（无 emoji）

---

## 📊 关键数字

| 项 | 数量 |
|----|------|
| HTML 页面 | 6 + 1 入口 |
| JS 模块 | 30（IIFE 模式） |
| JS 源码 | ~5,000 行 / ~300 KB |
| CSS | 715 行 token + 393 shell + 347 components |
| Mock 样片 | 20 张（3 MB × 20 = 60 MB）|
| Mock 数据 | 152 张图 ID + 12 个 Arena 组 |
| 业务引擎 | 14 个 modules/ |
| UI 组件 | 3 个 components/ |
| 页面增强 | 3 个 enhance/ |
| 业务流 | 5 步手动 + 7 阶段自动 |
| 决策数（Arena）| 7 种 |
| 精修步数 | 11 步 |
| 调色算法 | 5 种 |
| 调色预设 | 6 种 |
| 快捷键方案 | 3 套 |
| 历史分析 run | 14 个（已迭代） |

---

## 🏆 评价（demo 阶段）

| 维度 | 评分 | 评语 |
|------|------|------|
| 功能闭环 | ⭐⭐⭐⭐⭐ | 5 步手动 + 7 阶段自动，闭环完整 |
| 前端设计 | ⭐⭐⭐⭐ | 暗色克制，真实样片，密度合理 |
| 状态管理 | ⭐⭐⭐ | StateManager 设计好，StudioState 残留 |
| 错误处理 | ⭐⭐ | ErrorHandler 设计完美但 0 引用 |
| 代码质量 | ⭐⭐ | 无测试无文档无 CI，shell 复制 570 行 |
| 性能 | ⭐⭐⭐ | lazy+cache+debounce，无虚拟滚动 |
| 安全 | ⭐⭐⭐ | XSS 中等风险，无 CSP |

**作为 Demo**：**功能 + 设计都够用了**，可拿去给真实用户演示。
**作为上线产品**：**必填项**：测试 / CI / ErrorHandler 集成 / shell DRY / XSS 防护 / CSP。
