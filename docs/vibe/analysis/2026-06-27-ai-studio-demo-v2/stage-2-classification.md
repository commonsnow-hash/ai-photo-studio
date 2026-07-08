# Stage 2 — Classification & Skill Loading

**Run-ID:** `2026-06-27-ai-studio-demo-v2`
**Date:** 2026-06-27 21:55 (Asia/Shanghai)

---

## 1. 分类依据（特征文件验证）

| 检测项 | 发现 | 证据 |
|--------|------|------|
| `package.json` | ❌ 不存在 | `ls /Users/blacksheep/AI/AI-studio-demo` 无 |
| `tsconfig.json` | ❌ 不存在 | 同上 |
| 构建脚本 / bundler | ❌ 不存在 | 无 webpack/vite/rollup 配置 |
| `index.html` | ✅ 存在 | `index.html:1-27`（0 秒跳转） |
| 多页架构 | ✅ 6 个 `pages/*.html` | 各自含独立 `<script>` 段 |
| 服务端代码 | ❌ 不存在 | 无 `server.js` / `app.py` / `Dockerfile` |
| API endpoint | ❌ 不存在 | 无后端 fetch 调用（除 `error-handler.js:174` 注释里的示例） |
| Database | ❌ 不存在 | 无 SQLite / MySQL / Postgres |
| Tailwind CSS via CDN | ✅ 存在 | `pages/*.html:8` `tailwindcss/browser@4.3.1` |
| Lucide 图标 | ✅ 存在 | `pages/*.html:9` `unpkg.com/lucide@1.8.0` |
| 状态管理自研 | ✅ 存在 | `js/state-manager.js` (704L) |
| localStorage 持久化 | ✅ 存在 | `state-manager.js:311-348` `persist()` |
| sessionStorage 跨页 | ✅ 存在 | `js/data-bridge.js` (243L) |
| 模拟数据 (mock) | ✅ 152 张 + Arena 分组 | `js/mock-data.js:62-99,104-118` |
| 设计系统 token | ✅ 715 行 | `colors_and_type.css` |
| 暗色 + 暖珊瑚主题 | ✅ 存在 | `#141413` + `#d97757` |
| Web 设计稿源 | ✅ 5 页 + 3 图 | `ai-photo-studio.design` |
| Demo 性质（无后端 / 无 build） | ✅ 明确 | 用户原话 + zip 文件名 `ai-photo-studio-demo.zip` |

## 2. 项目类型判定

### 主类型：**Web Frontend**（纯前端静态多页应用）

> **强证据**：
> - `index.html` + 6 个 `pages/*.html`，**无后端**
> - `error-handler.js:174` 中 `fetch('/api/analytics', ...)` **被注释掉** — 证明从未有真后端
> - 状态全部走 `localStorage` / `sessionStorage`
> - 所有数据来自 `mock-data.js`（152 张 mock 图片）

### 次类型：**设计稿驱动的纯前端原型**（Demo）

> 证据：
> - `ai-photo-studio.design` — 5 页面 + 3 配图的设计源（含 `devMetadata.htmlSrc` 字段反向指向 pages/）
> - `partials/project-shell.html` — 抽 partial 的早期尝试（169 行）但未运行引入
> - 多个 `data-dom-id="tab-culling-back-2"` 等设计稿边线 ID 散落 HTML — 早期迁移未清理
> - `orchestration-summary.json` / `generation-tree.json` — 自动生成痕迹
> - `ai-photo-studio-demo.zip` — 演示包（非发布产物）

### 形态分类：**Dashboard 工具型 SPA-like MPA**

虽然有 6 个独立 HTML 文件，但所有页面共享同一 shell（Header / Tab Bar），本质是"多 tab 单页应用被拆成多文件"，可以视作**逻辑上的 SPA**。

## 3. 排除其他类型

| 类型 | 排除理由 |
|------|---------|
| ❌ SaaS | 无后端 / 无 auth / 无 API / 无多租户 / 无数据库（用户的 ParkLink 才是 SaaS） |
| ❌ Mobile App | 无原生壳 / 无 React Native / 无 Capacitor，纯 Web |
| ❌ Backend | 无服务端代码 |
| ❌ Desktop | 无 Electron / Tauri，纯 Web |
| ❌ 含着色器/3D | 无 WebGL / GLSL / three.js |
| ❌ CLI / Library | 不是 npm 库，无 package.json |

## 4. 触发的设计 skill 知识库

按 SKILL.md 的"设计 skill 知识库加载表"：

| 项目类型 | 应加载 | 本次使用 |
|---------|--------|---------|
| **Web Frontend** | `frontend-design` + `frontend-dev` + `frontend-ui-engineering` | ✅ 全部作为知识库引用 |

### 4.1 关键设计概念清单（来自 skill 借鉴）

| 概念 | 来源 | 在本项目应用 |
|------|------|------------|
| **Design Tokens** | `frontend-ui-engineering` | ✅ `colors_and_type.css` 715 行完整 token |
| **Anti-Slop** | `frontend-design` | 需查证（是否过度依赖 gradient / glow / glass） |
| **WCAG 2.1 AA** | `frontend-ui-engineering` | 需查证（对比度 / focus ring / 键盘导航） |
| **Component colocate** | `frontend-ui-engineering` | ❌ 违反：6 页面 shell 复制 570 行 |
| **State coverage (loading/empty/error)** | `frontend-ui-engineering` | 需查证 5 个核心交互页面是否覆盖 |
| **Bento Paradigm** | `frontend-design` | 需评估主面板布局是否过于密集 |
| **Design System 完整性** | `frontend-ui-engineering` | ✅ 有 token，但 shell 重复说明 token 应用不彻底 |
| **Information density** | `frontend-design` | 需评估（摄影师工具，密度该高还是低） |
| **AI Aesthetic 检测** | `frontend-design` | 需查证（是否有"AI 味"重的渐变/插画） |
| **Accessibility baseline** | `frontend-ui-engineering` | 需查证（aria-label 用了，focus ring 待查） |

## 5. Stage 3 触发的分析维度

按 SKILL.md "agent-skills 集成"：

| Stage 3 维度 | 触发的 skill | 必查项 |
|-------------|------------|-------|
| **D1 功能流程** | `vibe-analysis` 自带 | 5 步业务闭环 + 7 阶段工作流 |
| **D2 架构** | `fullstack-dev` | module 依赖图、加载顺序、IIFE 模式 |
| **D3 数据 / 状态** | `state-manager` 专项 | StateManager / DataBridge / localStorage / 重复数据 |
| **D4 集成** | `observability-and-instrumentation` | error-handler 9 种 ErrorType、UI feedback 降级链 |
| **D5 安全** | `security-and-hardening` | XSS (innerHTML 用法)、localStorage 数据保护、CORS |
| **D6 性能** | `performance-optimization` | 152 张图同时渲染、Canvas 重复绘制、debounce |
| **D7 质量** | `code-review-and-quality` | 5 轴 review、命名一致性、dead code |
| **D8 设计质量** ⭐ | `frontend-design` + `frontend-ui-engineering` | Token 应用、Anti-Slop、WCAG、状态覆盖 |

## 6. 反幻觉准备

- ❌ 不假设 "一定有真后端" — 实际**确认无后端**
- ❌ 不假设 "一定有 build pipeline" — 实际**确认无 build**
- ❌ 不假设 "一定有测试" — 实际**确认无 test/**
- ❌ 不假设 "StudioState 还在用" — Stage 3 需 grep 实际使用点
- ❌ 不假设 "lang radio 切换生效" — Stage 3 需 grep i18n 切换代码

## 7. 评分

| 项 | 状态 |
|----|------|
| 项目类型判定 | ✅ Web Frontend (主) + Demo 原型 (次) |
| 特征文件验证 | ✅ 9 个特征文件逐一确认 |
| 设计 skill 知识库加载 | ✅ frontend-design + frontend-ui-engineering + frontend-dev |
| Stage 3 维度准备 | ✅ 7+1 维度全部就绪 |
| 反幻觉 checklist | ✅ 5 个不假设已记录 |

**Stage 2 评分 = (5/5) × 100 = 100**
