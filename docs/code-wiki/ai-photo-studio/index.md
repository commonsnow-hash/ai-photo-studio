# AI Photo Studio — Code Wiki

> 30 秒速览：面向专业摄影师的本地 AI 摄影后期处理工作台，提供智能选片、照片去重、精修、调色、批量工作流一体化工具
> 技术栈：HTML5 + CSS Custom Properties + Tailwind CSS v4.3.1 (browser) + Lucide Icons 1.8.0 + Playwright E2E
> 项目类型：Web Frontend (Static MPA)
> 代码行数：~11,862 行（HTML + CSS）
> 运行命令：`npm run serve`（启动静态服务器端口 8000）

---

## 目录

- [01 — 架构设计](01-architecture.md)
- [02 — 模块详解](02-modules.md)
- [03 — 数据流分析](03-data-flow.md)
- [05 — 设计质量与设计系统](05-design-quality.md)
- [术语表](glossary.md)
- [架构决策日志](decision-log.md)

---

## 项目概览

### 背景与目标

为摄影师提供一站式 AI 辅助后期工具：智能选片（AI 辅助筛选最佳照片）、照片去重（相似照片对比淘汰）、精修（AI 批量精修）、调色（AI 色彩风格迁移）、批量工作流（多任务流水线编排）。强调全程本地处理（不上传云端），依托本地 GPU（如 NVIDIA RTX 4090）算力。

### 技术栈

| 层 | 技术 |
|----|------|
| 标记 | HTML5 |
| 样式 | CSS Custom Properties (Design Tokens) + Tailwind CSS v4.3.1 (browser runtime) |
| 图标 | Lucide Icons 1.8.0 + 内联 SVG |
| 字体 | Outfit (Google Fonts, wght 400/500/600/700) + JetBrains Mono |
| 状态管理 | 页面级全局对象 (StateManager) + localStorage (项目数据) |
| 测试 | Playwright ^1.42.0 + axe-core ^4.8.0 |
| 部署 | 纯静态，`python3 -m http.server 8000` |

### 目录结构

```
ai-photo-studio/
├── index.html                      # 入口重定向 → projects.html
├── ai-photo-studio.design         # .design 项目元数据（画布配置）
├── colors_and_type.css             # 全局 Design Tokens + 通用样式 (715 行)
├── css/
│   ├── shell.css                   # 共享 UI Shell: Header/Tab Bar/Footer (398 行)
│   ├── components.css              # 共享组件: Button/Toggle/Slider/Comparison (347 行)
│   └── a11y.css                    # 无障碍: Focus Ring/Micro-interaction/Reduced Motion (181 行)
├── partials/
│   └── project-shell.html         # Shell 模板片段 (169 行, 未被页面引用)
├── pages/
│   ├── projects.html               # 项目管理 (2564 行)
│   ├── culling.html                # 智能选片 (1907 行)
│   ├── arena.html                  # 照片去重 (1284 行)
│   ├── retouching.html             # 照片精修 (1002 行)
│   ├── colorgrading.html           # AI 调色 (1203 行)
│   └── workflow.html               # 批量工作流 (2064 行)
├── assets/                         # 静态资源（图片）
├── tests/
│   ├── e2e/
│   │   ├── a11y.spec.js           # 无障碍 E2E (10 cases)
│   │   └── business-closed-loop.spec.js  # 业务闭环 E2E (9 cases)
│   └── project-manager.test.js    # 项目管理单元测试 (30+ cases)
├── package.json                    # Playwright 配置
├── playwright.config.js            # Playwright 运行配置
└── docs/
    └── code-wiki/                  # 本 Code Wiki
```

---

## 架构总览

```
┌─────────────────────────────────────────────────────────┐
│                        浏览器                            │
│                                                         │
│  ┌──────────┐  ┌───────────┐  ┌───────────┐           │
│  │Google    │  │  CDN 依赖  │  │localStorage│           │
│  │Fonts     │  │ Tailwind4 │  │ 项目持久化  │           │
│  │(Outfit)  │  │ Lucide    │  │           │           │
│  └────┬─────┘  └─────┬─────┘  └─────┬─────┘           │
│       │              │              │                   │
│  ┌────▼──────────────▼──────────────▼──────┐            │
│  │      AI Photo Studio (Static MPA)       │            │
│  │                                          │            │
│  │  ┌─────────┐  Design Tokens (CSS Vars)   │            │
│  │  │ Shell   │◄──────────────────────┐     │            │
│  │  │ (共享)  │                        │     │            │
│  │  └────┬────┘                        │     │            │
│  │       │                              │     │            │
│  │  ┌────▼────┐ ┌──────┐ ┌──────────┐  │     │            │
│  │  │projects │→│culling│→│  arena   │  │     │            │
│  │  └────────┘ └──┬───┘ └────┬─────┘  │     │            │
│  │                  │          │         │     │            │
│  │              ┌───▼──┐  ┌───▼────┐  │     │            │
│  │              │retouch│→│colorgrad│→│workflow│           │
│  │              │ing   │  │ing      │  │     │            │
│  │              └──────┘ └─────────┘  │     │            │
│  │                                  │     │            │
│  │  6 个独立 HTML 页面              │     │            │
│  │  (含内联 CSS + JS)               │     │            │
│  └──────────────────────────────────┘            │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

纯前端静态 MPA，无后端服务，无构建步骤。页面间通过 `<a href>` 原生跳转。项目数据通过 localStorage 持久化。

---

## 快速导航

| 想了解什么 | 去哪里看 |
|-----------|---------|
| 整体架构 | `01-architecture.md` |
| 模块职责 | `02-modules.md` |
| 数据流 | `03-data-flow.md` |
| 设计质量 + 极简改造评估 | `05-design-quality.md` |
| 运行项目 | 见下方 |

---

## 如何运行

```bash
# 开发（启动静态服务器）
npm run serve
# 或
python3 -m http.server 8000

# E2E 测试（全部）
npm test

# 无障碍测试
npm run test:a11y

# 业务闭环测试
npm run test:business

# 有头模式测试
npm run test:headed
```

---

## 文档维护

> 此 Code Wiki 由 `vibe-analysis` 基于代码分析自动生成。
> 最后生成时间：2026-06-30
> Run ID: 2026-06-30-ai-photo-studio
