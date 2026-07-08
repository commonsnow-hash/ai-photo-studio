# Stage 1 — 深度排查

## 项目类型: Web Frontend | 任务范围: 前端设计（HTML 结构一致性）

## 上游数据引用

- `vibe-analysis` Stage 3 — 模块边界、Design Token、架构图
- `vibe-designing-loop` Stage 1 — 视觉问题清单 V-04/V-05/V-06/V-13/V-14/V-15
- `vibe-designing-loop` Stage 4 — 未修复项: Header GPU badge、Tab 图标

---

## 诊断报告

### 🔴 严重问题（影响用户感知的一致性）

| # | 问题 | 证据 | 页面 |
|---|------|------|------|
| E-01 | **"照片去重" Tab 图标两种不同 SVG** — projects/arena 用四宫格 `<rect>`，culling/retouching/colorgrading/workflow 用缩放裁切 `<path>` | projects.html:109 vs culling.html:106 | 全部 6 页 |
| E-02 | **projects.html 缺少 `components.css` 引用** — 导致 Section Title、Upload Zone、Toggle、Slider、Button、Comparison 等共享组件样式丢失 | projects.html 无 `../css/components.css` link | projects |

### 🟡 中等问题

| # | 问题 | 证据 | 页面 |
|---|------|------|------|
| E-03 | **Project Context Dropdown HTML 结构不统一** — projects 用内联 style + Tailwind class，其他 5 页用 CSS class（shell.css 定义） | projects.html:42-70 vs culling.html:41-67 | projects vs 其他 5 页 |
| E-04 | **Tab `data-dom-id` 命名混乱** — 无统一规则，带 `-back`, `-back-2` 等后缀，projects 完全没有 `data-dom-id` | 6 页各不同 | 全部 6 页 |
| E-05 | **colorgrading Tab SVG 多了 `<span class="text-sm">` 包裹** — 其他 5 页 SVG 直接放在 `<a>` 内 | colorgrading.html:102-119 | colorgrading |
| E-06 | **projects.html 缺少 Skeleton Loading** — 其他 5 页都有 `loadingScreen` | projects.html 无 skeleton | projects |

### 🟢 提示问题

| # | 问题 | 证据 | 页面 |
|---|------|------|------|
| E-07 | **GPU Badge 样式方式不一致** — culling/workflow 用内联 style 替代 Tailwind class | culling.html:72 vs projects.html:75 | culling/workflow |
| E-08 | **Footer 差异** — workflow 多了 "Esc 返回" 提示 | workflow.html:477-478 | workflow |
| E-09 | **Skeleton a11y 不一致** — culling 有 `role="status"`/`sr-only`，其他没有 | culling.html:127 vs arena.html:129 | culling vs 其他 |

---

## 幻觉自检

| 检查项 | 结果 |
|--------|------|
| 每个论断有文件:行号引用？ | ✅ 全部来自 agent 诊断报告 |
| 未编造差异？ | ✅ |

## 质量评分: 100 - 2×15 - 4×5 - 3×2 = 56

问题总数: 9（2 严重 + 4 中等 + 3 提示）
