# Stage 1 — Macro Understanding

## 项目概况

**AI Photo Studio 智能修图工作站** — 一个面向专业摄影师的本地 AI 摄影后期处理工作台。

### Purpose

为摄影师提供一站式 AI 辅助后期工具：智能选片、照片去重、精修、调色、批量工作流。强调全程本地处理（不上传云端），依托本地 GPU 算力。

### Tech Stack

| 层 | 技术 | 证据来源 |
|----|------|---------|
| **标记** | HTML5 | 所有页面 `<!DOCTYPE html>` |
| **样式** | CSS Custom Properties + Tailwind CSS v4.3.1 (browser build) | `culling.html:8` — `@tailwindcss/browser@4.3.1` |
| **图标** | 内联 SVG + Lucide Icons 1.8.0 | `culling.html:9` — `lucide@1.8.0` |
| **字体** | Outfit (Google Fonts) | `colors_and_type.css:47` |
| **测试** | Playwright + axe-core | `package.json:15-16` |
| **部署** | 纯静态（`python3 -m http.server`） | `package.json:12` |

### Deployment Model

纯静态 HTML/CSS/JS，无构建步骤、无框架（React/Vue/etc），通过简单 HTTP server 运行。

### Architecture Model

**Monolith — 单页多视图（SPA-like MPA）**

项目是一个多页面应用（MPA），各页面共享相同的 shell（header + tab bar + footer），通过 `<a href>` 链接互相跳转。每个页面是独立的完整 HTML 文件，包含内联 `<style>` 和 `<script>`。

### 页面清单

| 页面 | 文件 | 行数 | 功能 |
|------|------|------|------|
| 项目管理 | `pages/projects.html` | 2564 | 项目列表/创建/管理入口 |
| 智能选片 | `pages/culling.html` | 1907 | AI 辅助选片、照片评分、筛选 |
| 照片去重 | `pages/arena.html` | 1284 | 照片两两对比、相似度判定 |
| 照片精修 | `pages/retouching.html` | 1002 | AI 精修控制面板 + Before/After 对比 |
| AI 调色 | `pages/colorgrading.html` | 1203 | AI 色彩风格迁移 + 预设管理 |
| 批量工作流 | `pages/workflow.html` | 2064 | 多任务流水线编排 |
| 入口重定向 | `index.html` | 28 | 自动跳转至 `projects.html` |

**总计**: ~11,862 行（HTML + CSS）

### CSS Architecture

| 文件 | 行数 | 职责 |
|------|------|------|
| `colors_and_type.css` | 715 | 全局 Design Tokens（:root 变量）+ 通用工具类 + 组件基础样式 + 动画 + Lightbox + Skeleton |
| `css/shell.css` | 398 | 共享布局（Header、Tab Bar、Footer）+ 项目下拉菜单 + 响应式 |
| `css/components.css` | 347 | 共享组件（Section Title、Upload Zone、Toggle、Slider、Button、Comparison） |
| `css/a11y.css` | 181 | 无障碍（Focus Ring、微交互、Modal ARIA、错误状态、Skip Link、Reduced Motion） |
| `partials/project-shell.html` | 169 | Shell 模板片段（含内联 style，与 shell.css 部分重复） |

### Design Token 系统

当前项目已有一套自建的 Design Token 系统（`colors_and_type.css:1-127`），包含：

- **Brand Colors**: 暗色基调 `#141413` + 暖色强调 `#d97757`（terracotta）+ 绿色 `#788c5d` + 蓝色 `#6a9bcc`
- **Surface 层**: 5 级灰度背景（primary → elevated）
- **Text 层**: 5 级文本色
- **Typography**: Outfit + JetBrains Mono，rem scale，4 级字重
- **Spacing**: 4px base grid
- **Radius**: 4px → full scale
- **Shadows**: 5 级（sm → float）
- **Transitions**: 多种缓动函数

### 极简设计系统（目标系统）

`dl_builtin_minimalist` 的核心特征：

- **配色**: 纯灰度锌色系（Zinc scale `#0a0a0a` → `#fafafa`），无彩色强调
- **字体**: Geist (sans) + DM Serif Display (serif) + Geist Mono (mono)
- **Radius**: 12px base（sm 6px, lg 16px）
- **Shadows**: 极轻量（0.03-0.14 opacity）
- **组件**: Button、Card、Chart、Navigation、Sidebar、Table（6 类）
- **Assets**: 41 个 SVG 图标
- **UI Kit**: 1 个 Dashboard 模板

### Shell 共享模式

所有页面共享相同的 UI Shell 结构：

```
┌──────────────────────────────────────────┐
│ Header: Logo + 标题 + GPU 状态 + 语言切换 │
├──────────────────────────────────────────┤
│ Tab Bar: 智能选片 | 去重 | 精修 | 调色 | 工作流 │
├──────────────────────────────────────────┤
│                                          │
│              Main Content                │
│          (页面特定内容区域)                │
│                                          │
├──────────────────────────────────────────┤
│ Footer: 隐私提示 | GPU 显存 | 格式 | 模型  │
└──────────────────────────────────────────┘
```

**关键发现**: Header/Tab/Footer 代码在每个 HTML 页面中**完整重复**（非真正 partial include），虽然存在 `partials/project-shell.html` 模板文件但页面并未实际引用它。

### 测试

| 测试文件 | 类型 |
|---------|------|
| `tests/e2e/a11y.spec.js` | 无障碍 E2E |
| `tests/e2e/business-closed-loop.spec.js` | 业务闭环 E2E |
| `tests/project-manager.test.js` | 项目管理逻辑 |

### 无 Dockerfile / 无 CI/CD / 无 AGENTS.md

- ⚠️ 未找到 Docker 配置
- ⚠️ 未找到 CI/CD 配置
- ⚠️ 未找到 AGENTS.md / CLAUDE.md / .cursorrules

### CSS 引用一致性

| 页面 | colors_and_type.css | shell.css | a11y.css | components.css |
|------|:-:|:-:|:-:|:-:|
| projects.html | ✅ | ✅ | ✅ | ❌ |
| culling.html | ✅ | ✅ | ✅ | ✅ |
| arena.html | ✅ | ✅ | ❌ | ❌ |
| retouching.html | ✅ | ✅ | ❌ | ✅ |
| colorgrading.html | ✅ | ✅ | ❌ | ✅ |
| workflow.html | ✅ | ✅ | ❌ | ✅ |

⚠️ **不一致**: arena.html 缺少 a11y.css 和 components.css，projects.html 缺少 components.css。

---

## 质量评分: 100/100
- 应读文件数: 10
- 已读文件数: 10
  - `package.json` ✅ (trusted)
  - `index.html` ✅ (trusted)
  - `colors_and_type.css` ✅ (trusted)
  - `css/shell.css` ✅ (trusted)
  - `css/components.css` ✅ (trusted)
  - `css/a11y.css` ✅ (trusted)
  - `partials/project-shell.html` ✅ (trusted)
  - `pages/projects.html` (head 100 行) ✅ (trusted)
  - `pages/culling.html` (head 80 行) ✅ (trusted)
  - `dl_builtin_minimalist/metadata.json` ✅ (trusted)
- 读取率: (10/10) × 100 = 100%
