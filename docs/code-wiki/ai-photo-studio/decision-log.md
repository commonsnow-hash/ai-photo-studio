# 架构决策日志

从代码推断的架构设计决策记录（ADR）。

---

## ADR-001: 选择 Static MPA 而非 SPA

- **状态**: Accepted
- **日期**: 2026-06-30（推断）
- **上下文**: 项目需要 5+ 个功能页面（选片/去重/精修/调色/工作流），且作为 .design 项目用于设计展示/原型
- **决策**: 使用独立 HTML 文件的多页面应用（MPA），页面间通过 `<a href>` 原生跳转
- **替代方案**:
  - React/Vue SPA（需要构建工具，增加复杂度）
  - 单 HTML 文件 + JS 路由（文件过大，难以维护）
- **后果**:
  - ✅ 无构建步骤，开发简单
  - ✅ 适合 .design 项目展示
  - ⚠️ 页面间状态丢失（每次跳转重新加载）
  - ⚠️ Shell 代码重复 6 次

**代码证据**: `ai-photo-studio.design` — 6 个独立 page 定义，每个有独立 `htmlSrc`；`index.html:8` — 使用 `meta http-equiv="refresh"` 跳转

---

## ADR-002: 使用 CDN 运行时 Tailwind 而非构建时编译

- **状态**: Accepted
- **日期**: 2026-06-30（推断）
- **上下文**: 需要 Tailwind 的原子化样式能力，但项目无构建工具
- **决策**: 使用 `@tailwindcss/browser@4.3.1` 通过 CDN 运行时加载 Tailwind
- **替代方案**:
  - 构建时编译（需要 Vite/Webpack，增加复杂度）
  - 纯手写 CSS（放弃原子化样式优势）
  - Tailwind Play CDN (`cdn.tailwindcss.com`) — 官方不推荐生产使用
- **后果**:
  - ✅ 零配置使用 Tailwind
  - ⚠️ 首次加载约 500ms-1s CDN 延迟
  - ⚠️ 离线不可用
  - ⚠️ 双重引入（`@tailwindcss/browser` + `cdn.tailwindcss.com`）可能导致不一致

**代码证据**: `culling.html:8` — `@tailwindcss/browser@4.3.1`；`partials/project-shell.html:9` — `cdn.tailwindcss.com`

---

## ADR-003: 自建 Design Token 系统而非引用设计库

- **状态**: Accepted
- **日期**: 2026-06-30（推断）
- **上下文**: 需要统一的视觉规范，且项目已有明确的品牌色（terracotta 暖色调）
- **决策**: 在 `colors_and_type.css` 中自建完整的 CSS Custom Properties Design Token 系统（715 行）
- **替代方案**:
  - 使用 `dl_builtin_minimalist` 极简设计系统（已有但未引用）
  - 引入 Tailwind 的 theme 配置
- **后果**:
  - ✅ 完全定制化的品牌视觉
  - ✅ Token 覆盖全面（颜色/字体/间距/圆角/阴影/动效）
  - ⚠️ Token 文件职责过载（Token + 工具类 + 组件混在一起）
  - ⚠️ 大量 rgba() 硬编码未提取为透明度 Token

**代码证据**: `colors_and_type.css:1-127` — 完整的 `:root` 变量定义

---

## ADR-004: 页面内联一切（CSS + JS）

- **状态**: Accepted（技术债务）
- **日期**: 2026-06-30（推断）
- **上下文**: 项目作为 .design 原型，每个页面需要独立可运行
- **决策**: 每个页面包含完整的内联 `<style>` 和 `<script>`，共享样式提取到外部 CSS 文件
- **替代方案**:
  - 组件化（React/Vue/Web Components）
  - Server-side includes / 模板引擎
  - 构建工具打包
- **后果**:
  - ✅ 每个页面独立可运行，方便展示
  - ⚠️ Shell 代码重复 6 次（修改 Header 需改 6 个文件）
  - ⚠️ 共享交互逻辑（Lightbox/Toast/Skeleton）在每页面独立实现
  - ⚠️ 单文件过大（projects.html 2564 行）

**代码证据**: 每个页面都包含完整的 Header HTML + Tab Bar HTML + Footer HTML + 页面特有 CSS + 页面特有 JS

---

## ADR-005: localStorage 作为唯一数据持久化

- **状态**: Accepted
- **日期**: 2026-06-30（推断）
- **上下文**: 需要持久化项目数据，但无后端服务
- **决策**: 使用 `localStorage` 存储项目数据（project-manager.js 模块）
- **替代方案**:
  - IndexedDB（更强大但更复杂）
  - URL params（无持久化）
  - in-memory only（刷新丢失）
- **后果**:
  - ✅ 简单易用，API 直观
  - ✅ 支持导入导出（JSON 格式）
  - ⚠️ 5MB 大小限制
  - ⚠️ 仅 projects.html 读写 localStorage，其他页面不读取

**代码证据**: `project-manager.test.js:493-504` — localStorage 持久化测试

---

## ADR-006: 项目上下文下拉菜单仅 projects 页面显示

- **状态**: Accepted
- **日期**: 2026-06-30（推断）
- **上下文**: Header 中有项目切换下拉，但只在从 projects 页进入子页面时显示
- **决策**: 项目上下文下拉默认 `hidden`，仅 projects 页面通过 URL params 传递项目 ID 给子页面
- **替代方案**:
  - 所有页面都显示项目切换
  - 全局 header 状态管理
- **后果**:
  - ✅ 子页面 UI 更简洁
  - ⚠️ 子页面无法切换项目（需返回 projects 页面）

**代码证据**: `culling.html:41` — `id="projectContext" class="hidden"`

---

## ADR-007: 无障碍 CSS 选择性引入

- **状态**: 技术债务
- **日期**: 2026-06-30（推断）
- **上下文**: 项目有独立的无障碍样式文件 `css/a11y.css`，但仅部分页面引入
- **决策**:（当前状态）projects.html 和 culling.html 引入 a11y.css，其他 4 个页面未引入
- **替代方案**:
  - 所有页面统一引入（推荐）
  - 合并到 colors_and_type.css 中
- **后果**:
  - ⚠️ 4 个页面缺少 focus ring 和 reduced motion 支持
  - ⚠️ 无障碍测试仅覆盖 2 个页面

**代码证据**: `stage-1-macro.md:118-127` — CSS 引用矩阵显示 arena/retouching/colorgrading/workflow 缺少 a11y.css
