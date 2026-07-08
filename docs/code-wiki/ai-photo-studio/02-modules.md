# 02 — 模块详解

---

## colors_and_type.css — Design Token 与通用样式

## 基本信息

| 属性 | 值 |
|------|-----|
| 路径 | `colors_and_type.css` |
| 职责 | 全局 Design Token 定义 + 通用工具类 + 高级组件（Lightbox/Skeleton/Toast） |
| 外部依赖 | 无（定义变量，被所有文件引用） |
| 被依赖 | 所有 6 个 HTML 页面 |

---

## 职责说明

项目的核心设计系统文件。定义了完整的 CSS Custom Properties 体系（:root 变量），包含颜色、排版、间距、圆角、阴影、动效 token。同时包含通用工具类、高级组件（Lightbox、Skeleton Loading、Toast Notification）和动画定义。

⚠️ 职责过载：Token 定义 + 通用样式 + 3 个复杂组件 + 动画 + 响应式工具全部混在一个文件中。

---

## 关键文件内容

| 区段 | 行范围 | 内容 |
|------|--------|------|
| Brand Colors | 1-15 | `--brand-dark/light/accent/green/blue` + state colors |
| Surface & Background | 17-25 | 5 级灰度背景 + overlay |
| Text | 27-34 | 5 级文本色 |
| Borders | 36-39 | 4 级边框色 |
| Typography | 41-56 | Outfit + JetBrains Mono, rem scale, 4 级字重 |
| Spacing | 58-66 | 4px base grid (0.25rem → 5rem) |
| Radius | 68-73 | 4px → full scale |
| Shadows | 75-80 | 5 级（sm → float, opacity 0.3→0.5） |
| Transitions | 82-108 | 5 种缓动函数 + focus ring |
| Layout | 110-126 | 容器宽度/Header 高度/Tab 高度/Sidebar |
| Utility Classes | 128-275 | 文本/背景/边框/布局/间距/排版工具类 |
| A11y Utilities | 277-293 | Focus visible + sr-only |
| Zoom Interaction | 295-307 | 图片缩放 |
| Responsive Utilities | 309-327 | 移动端适配 |
| Layout Utilities | 329-360 | flex-center/between + gap/spacing |
| Card Utilities | 362-400 | card + card-interactive |
| State Utilities | 402-412 | processing 状态 |
| Animation Utilities | 414-460 | fadeIn/slideUp/scaleIn |
| Scrollbar Utilities | 462-477 | scrollbar-thin |
| Lightbox Component | 479-573 | 完整的 Lightbox 浮层组件 |
| Skeleton Loading | 575-630 | Skeleton + shimmer 动画 |
| Stagger Animation | 632-660 | 子元素交错入场（30ms delay） |
| Header Enhancement | 662-670 | Header 渐变底线 |
| Tab Enhancement | 672-675 | Tab active 背景 |
| Score Badge | 677-685 | 评分弹跳动画 |
| Processing Pulse | 687-700 | 处理中脉冲动画 |
| Shimmer Effect | 702-715 | 闪烁效果 |

---

## 核心设计 Token

### Brand Colors

| Token | 值 | 用途 |
|-------|-----|------|
| `--brand-dark` | `#141413` | 主背景（近黑暖调） |
| `--brand-light` | `#faf9f5` | 亮色背景（暖白） |
| `--brand-accent` | `#d97757` | 主强调色（terracotta 橙红） |
| `--brand-green` | `#788c5d` | 成功/完成状态 |
| `--brand-blue` | `#6a9bcc` | 信息/GPU 状态 |

### Surface 层

| Token | 值 | 用途 |
|-------|-----|------|
| `--bg-primary` | `#141413` | 主背景 |
| `--bg-secondary` | `#1e1e1c` | 次级背景（Header/Footer） |
| `--bg-tertiary` | `#2a2a27` | 三级背景（输入框/hover） |
| `--bg-elevated` | `#333330` | 浮起背景（Dropdown/Card） |
| `--bg-surface` | `#faf9f5` | 亮色表面 |

---

## 注意事项

- ⚠️ 文件职责过载，建议拆分为 `tokens.css` + `utilities.css` + `components.css`
- ⚠️ 大量 rgba() 值是品牌色的透明度变体（如 `rgba(217,119,87,0.15)`），应提取为独立 token
- ⚠️ `.text-success` 类在文件中定义了两次（行 143 和 225），存在重复

---

## css/shell.css — 共享 UI Shell

## 基本信息

| 属性 | 值 |
|------|-----|
| 路径 | `css/shell.css` |
| 职责 | Header、Tab Bar、Footer、项目下拉菜单、响应式断点 |
| 外部依赖 | `colors_and_type.css`（引用 token） |
| 被依赖 | 所有 6 个 HTML 页面 |

Shell 样式覆盖：Header（fixed 顶部）、Tab Bar（5 个 Tab 导航）、Footer（固定底部提示栏）、项目上下文下拉菜单（Header 内嵌）、语言切换 Radio、响应式断点（640px/768px/1024px）。

---

## css/components.css — 共享组件

## 基本信息

| 属性 | 值 |
|------|-----|
| 路径 | `css/components.css` |
| 职责 | Section Title、Upload Zone、Toggle Switch、Parameter Slider、Button (Primary/Secondary)、Before/After Comparison Slider |
| 外部依赖 | `colors_and_type.css`（引用 token） |
| 被依赖 | 5/6 个页面（arena.html 未引用） |

---

## css/a11y.css — 无障碍专用

## 基本信息

| 属性 | 值 |
|------|-----|
| 路径 | `css/a11y.css` |
| 职责 | Focus Ring 样式、微交互 Transition、Modal ARIA 支持、进度条/Toast/Lightbox ARIA、错误状态 UI、Skip Link、Reduced Motion |
| 外部依赖 | `colors_and_type.css`（引用 token） |
| 被依赖 | 2/6 个页面（仅 projects 和 culling 引用） |

⚠️ 其他 4 个页面未引入此文件，导致缺少统一的 focus ring 和 reduced motion 支持。

---

## partials/project-shell.html — Shell 模板片段

## 基本信息

| 属性 | 值 |
|------|-----|
| 路径 | `partials/project-shell.html` |
| 职责 | 共享 Shell 的模板片段（Header + Tab + Main + Footer 的 HTML 结构） |
| 外部依赖 | Google Fonts + Tailwind CDN + colors_and_type.css |
| 被依赖 | ⚠️ **无** — 6 个页面均未实际引用此文件 |

⚠️ 此文件是一个设计参考/模板，页面中复制了其 HTML 但未通过 include 方式引用。

---

## pages/projects.html — 项目管理

## 基本信息

| 属性 | 值 |
|------|-----|
| 路径 | `pages/projects.html` |
| 职责 | 项目列表展示/创建/编辑/删除、项目详情侧栏、批量操作 |
| 外部依赖 | colors_and_type + shell + a11y + Tailwind CDN + Lucide |
| 内联 CSS | ~1202 行 |
| 内联 JS | 24 个函数 |

### 核心函数

| 函数 | 用途 |
|------|------|
| `createProject()` | 创建新项目（Modal 表单） |
| `openProject(id)` | 打开项目并跳转 culling.html |
| `renderProjects()` | 渲染项目卡片网格 |
| `toggleDetails(id)` | 展开/收起项目详情侧栏 |
| `showToast(msg, type)` | 显示操作反馈 |
| `updateProjectContext(project)` | 更新 Header 项目上下文 |
| `deleteProject(id)` / `restoreProject(id)` | 软删除/恢复 |
| `duplicateProject(id)` | 复制项目 |
| `exportAllProjects()` / `importProjects()` | 导入导出 |

---

## pages/culling.html — 智能选片

## 基本信息

| 属性 | 值 |
|------|-----|
| 路径 | `pages/culling.html` |
| 职责 | AI 辅助选片：照片评分排序、预设选择、比例滑块、自动选取、7 阶段模拟动画 |
| 内联 CSS | ~593 行 |
| 内联 JS | 20 个函数 |

### 核心函数

| 函数 | 用途 |
|------|------|
| `startCulling()` | 启动 AI 选片（7 阶段模拟） |
| `simulateAICulling()` | 模拟 AI 处理动画（2-3s/阶段） |
| `sortImages(by)` | 按评分/名称排序 |
| `autoSelect(ratio)` | 按比例自动选取 |
| `showLightbox(images, index)` | Lightbox 查看大图 |

---

## pages/arena.html — 照片去重

## 基本信息

| 属性 | 值 |
|------|-----|
| 路径 | `pages/arena.html` |
| 职责 | 照片两两对比投票（Keep/Discard/Undecidable）、撤销/重做、自动决策、键盘快捷键 |
| 内联 CSS | ~254 行 |
| 内联 JS | 18 个函数 |
| Design Token 一致性 | ⚠️ 最佳（但缺少 a11y.css） |

---

## pages/retouching.html — 照片精修

## 基本信息

| 属性 | 值 |
|------|-----|
| 路径 | `pages/retouching.html` |
| 职责 | AI 批量精修控制面板、Before/After 对比滑块、参数滑块、进度模拟 |
| 内联 CSS | ~158 行 |
| 内联 JS | 13 个函数 + 对比滑块 IIFE |

---

## pages/colorgrading.html — AI 调色

## 基本信息

| 属性 | 值 |
|------|-----|
| 路径 | `pages/colorgrading.html` |
| 职责 | AI 色彩风格迁移：算法选择、批量调色模拟、完成标记 |
| 内联 CSS | ~298 行 |
| 内联 JS | 14 个函数 + 对比滑块 IIFE |

---

## pages/workflow.html — 批量工作流

## 基本信息

| 属性 | 值 |
|------|-----|
| 路径 | `pages/workflow.html` |
| 职责 | 多阶段工作流引擎、文件夹拖拽/选取、阶段进度可视化、结果画廊 |
| 内联 CSS | ~573 行 |
| 内联 JS | 28 个函数 |
| ⚠️ 粉紫色 | `#e84393` 用于 arena 阶段标识，不在品牌色体系中 |
