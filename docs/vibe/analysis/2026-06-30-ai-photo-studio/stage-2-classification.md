# Stage 2 — Project Type Classification

## 分类结果

### 主类型: **Web Frontend**

**分类依据**（来自 Stage 1 证据）：

| 特征 | 证据 |
|------|------|
| HTML5 多页面应用 | 6 个独立 HTML 页面，`<!DOCTYPE html>` |
| CSS Custom Properties Design Token 系统 | `colors_and_type.css:1-127` — 完整的 `:root` 变量系统 |
| Tailwind CSS | 所有页面 `@tailwindcss/browser@4.3.1` |
| 无后端框架 | 无 Express/FastAPI/Django 路由文件 |
| 无构建步骤 | 无 `vite.config` / `webpack.config` |
| 无前端框架 | 无 React/Vue/Svelte 组件文件 |

### 次类型: 无

纯前端静态项目，无 Backend/SaaS/App/Mini Program 特征。

### 项目子类型: **Static MPA (Multi-Page Application)**

非 SPA，无 client-side routing。页面间通过 `<a href>` 原生链接跳转。

## 已加载 Adaptations

### 类型适配（主类型 1 个）

| 适配文件 | 路径 | 状态 |
|---------|------|------|
| `web.md` | `prompts/adaptations/web.md` | ✅ 已加载 |
| `architecture.md` | `prompts/scope-adaptations/architecture.md` | ✅ 已加载 |
| `business-flow.md` | `prompts/scope-adaptations/business-flow.md` | ✅ 已加载 |
| `data-layer.md` | `prompts/scope-adaptations/data-layer.md` | ✅ 已加载 |

### 设计 skill 知识库（Web Frontend → 3 个）

| 设计 skill | 路径 | 状态 | 用途 |
|-----------|------|------|------|
| `frontend-ui-engineering` | `.trae/skills/frontend-ui-engineering/SKILL.md` | ✅ 已加载 | WCAG 2.1 AA、Component colocate、State coverage、Avoid AI Aesthetic |
| `frontend-design` | `.trae/skills/frontend-design/` (通过 SKILL 知识引用) | ✅ 待 Stage 3 引用 | 美学指南、Anti-Patterns 表 |
| `frontend-dev` | `.trae/skills/frontend-dev/` (通过 SKILL 知识引用) | ✅ 待 Stage 3 引用 | Design Rules、Forbidden Patterns、Anti-Slop、motion-recipes |

### 设计 skill 关键检查清单（维度 8 预加载）

从 `frontend-ui-engineering` SKILL.md 提取的 Stage 3 维度 8 分析要点：

1. **Design Token 一致性**: 是否有硬编码颜色/字体/间距（应全部使用 CSS 变量）
2. **Avoid AI Aesthetic**: 是否存在 AI 味模式（purple/indigo 渐变、excessive gradients、rounded-2xl）
3. **WCAG 2.1 AA**: keyboard nav / ARIA / focus / empty+error states / color contrast
4. **Component State Coverage**: loading / empty / error 三态覆盖
5. **Component Colocate**: 组件相关样式是否就近放置
6. **Composition over Configuration**: 组件是否使用组合模式
7. **Data/Presentation Separation**: 数据获取和展示是否分离

## 当前设计系统 vs 目标设计系统对比

| 维度 | 当前系统（自建） | 目标系统（极简） |
|------|----------------|----------------|
| **配色哲学** | 暖色调暗黑（terracotta #d97757 强调） | 纯灰度锌色系（无彩色强调） |
| **背景色** | `#141413`（近黑暖调） | `#18181b`（Zinc-900 冷调） |
| **文字色** | `#faf9f5`（暖白） | `#fafafa`（纯白） |
| **强调色** | `#d97757`（terracotta橙红） | 无彩色强调，用灰度层级 |
| **字体** | Outfit（几何无衬线） | Geist（新几何无衬线） + DM Serif Display |
| **等宽字体** | JetBrains Mono | Geist Mono |
| **圆角基准** | 8px（radius-md） | 12px（radius） |
| **阴影风格** | 中重（0.3-0.5 opacity） | 极轻（0.03-0.14 opacity） |
| **组件库** | 自建（shell/components/a11y） | 6 类标准组件 + Dashboard UI Kit |
| **图标** | 内联 SVG + Lucide | 41 个标准 SVG 图标 |

**改造影响评估**: 这是一个**全面的设计系统迁移**，涉及全部 CSS 变量值替换、字体更换、圆角/阴影调整、组件样式重写。

---

## 质量评分: 100/100
- 应加载适配: 4（主类型 web + scope architecture/business-flow/data-layer）
- 已加载适配: 4
- 加载率: (4/4) × 100 = 100%
