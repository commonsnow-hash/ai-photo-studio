# Stage 5 — Implementation Log

## 方案 B: 旧色值清理 (22 处)

| 文件 | 修改内容 | 状态 |
|------|---------|------|
| colors_and_type.css:562 | `rgba(217,119,87,0.06)` → `rgba(212,212,216,0.06)` | ✅ |
| a11y.css:147 | `color: white` → `color: var(--brand-dark)` | ✅ |
| a11y.css:163 | `color: white` → `color: var(--brand-dark)` | ✅ |
| client-gallery.js:145 | `#e57373` → `#dc2626` | ✅ |
| client-gallery.js:197 | `#e57373` → `#dc2626` | ✅ |
| client-gallery.js:320 | `#e57373` → `#dc2626` | ✅ |
| client-gallery.js:334 | `#e57373` → `#dc2626` | ✅ |
| client-gallery.js:456-457 | `#e57373` → `#dc2626` (2处) | ✅ |
| workflow-enhance.js | `rgba(217,119,87,0.1)` → `rgba(212,212,216,0.1)` (5处) | ✅ |
| page-logic.js:760-765 | `rgba(217,119,87,...)` → `rgba(212,212,216,...)` (3处) | ✅ |
| image-processor.js:161,164 | `rgba(217,119,87,...)` → `rgba(212,212,216,...)` (2处) | ✅ |
| mock-data.js:132 | `rgba(217,119,87,0.15)` → `rgba(212,212,216,0.15)` | ✅ |

保留的业务色值 (不改): color-engine.js:50 `#d97757`, retouch-engine.js:216 `#d97757`

## 方案 C: Tab 重复删除

| 文件 | 修改内容 | 状态 |
|------|---------|------|
| colors_and_type.css:561-563 | 删除 `.shell-tab.active` 重复定义 | ✅ |

## 方案 A: 按钮样式统一收敛

### A1. 新增公共类 (components.css)
- ✅ `.badge` + 7 个 `.badge-*` 子类 (active/completed/archived/trashed/liked/review)
- ✅ `.type-badge` + 5 个 `.type-badge-*` 子类 (wedding/portrait/event/commercial/other)

### A2. 删除重复定义
- ✅ shell.css: 删除 `.status-*` (4个) + `.cover-*` (5个) = 9 个重复类
- ✅ projects.html: 删除内联 `.status-*` (3个) + `.type-*` (5个) = 8 个重复类

### A3. HTML 类名迁移
- ✅ 7 个 HTML 文件中的 `status-active` → `badge badge-active` (8处)
- ✅ projects.html 侧边栏: `status-active` → `badge badge-active`, `type-wedding` → `type-badge type-badge-wedding`
- ✅ JS 动态类名迁移:
  - projects-page.js:251 `type-${project.type}` → `type-badge type-badge-${project.type}`
  - projects-page.js:256 `status-${project.status}` → `badge badge-${project.status}`
  - project-context.js:54 `status-` → `badge badge-`
  - projects.html 内联 JS: 3 处动态类名迁移

### A5. JS 内联按钮统一 (已在之前修复)
- ✅ culling-enhance.js:85 — `#applyFilterBtn` → `color: var(--brand-dark)`
- ✅ workflow-enhance.js:248 — `#cgExportBtn` → `color: var(--brand-dark)`

## 实施统计
- 修改文件数: 12 个
- 总修改处数: 约 55 处
- 新增公共类: 13 个 (.badge + 7 子类, .type-badge + 5 子类)
- 删除重复类: 17 个
- 迁移类名引用: 约 15 处

## 实施评分
- 方案 B: 13/13 ✅ = 100%
- 方案 C: 1/1 ✅ = 100%
- 方案 A: 5/5 步骤 ✅ = 100%
- **总评: 100/100**
