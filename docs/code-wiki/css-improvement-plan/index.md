# CSS 架构改进方案

> 基于 2026-06-30 vibe-analysis 深度分析结果
> 项目: AI Photo Studio — Minimalist Zinc Dark 主题

---

## 问题总览

| 方向 | 严重度 | 影响范围 | 修改量 |
|------|--------|---------|--------|
| 按钮样式散落 | P1 | 7 个文件 / 16 处独立定义 | 中 |
| 旧色值残留 | P1 | 8 个文件 / 22 处硬编码 | 中 |
| 视觉层次精炼 | P2 | 全局 | 低 |
| Tab 激活态重复 | P2 | 2 个 CSS 文件 | 低 |

---

## 方案 A: 按钮样式统一收敛

### 目标
将所有主按钮(brand-accent 背景)收敛到 `components.css` 的 `.btn-primary-accent` 类，消除重复定义。

### 步骤

**A1. 新增 badge 类到 components.css**

在 `css/components.css` 末尾新增：

```css
/* ===== Status Badges ===== */
.badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 9999px;
  font-size: 10px;
  font-weight: var(--font-weight-medium);
  backdrop-filter: blur(8px);
}
.badge-active {
  background: rgba(255, 255, 255, 0.90);
  color: var(--brand-dark);
}
.badge-completed {
  background: rgba(74, 222, 128, 0.90);
  color: #fff;
}
.badge-archived {
  background: rgba(138, 137, 133, 0.9);
  color: #fff;
}
.badge-trashed {
  background: rgba(220, 38, 38, 0.90);
  color: #fff;
}
.badge-liked {
  background: var(--color-danger);
  color: #fff;
}
.badge-review {
  background: var(--state-warning);
  color: #fff;
}

/* ===== Type Badges ===== */
.type-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: var(--text-xs);
  font-weight: var(--font-weight-medium);
  backdrop-filter: blur(8px);
}
.type-badge-wedding {
  background: rgba(255, 255, 255, 0.85);
  color: var(--brand-dark);
}
.type-badge-portrait {
  background: rgba(161, 161, 170, 0.85);
  color: var(--brand-dark);
}
.type-badge-event {
  background: rgba(74, 222, 128, 0.85);
  color: #fff;
}
.type-badge-commercial {
  background: rgba(155, 106, 204, 0.85);
  color: #fff;
}
.type-badge-other {
  background: rgba(138, 137, 133, 0.85);
  color: var(--brand-dark);
}
```

**A2. 删除 shell.css 中的 .status-* 和 .cover-* 定义**

删除 `css/shell.css` 第 234-272 行的 `.status-*` 和 `.cover-*` 定义。这些统一由 components.css 提供。

**A3. 删除 projects.html 中的内联 .status-* 和 .type-* 定义**

删除 `pages/projects.html` 第 733-882 行的 `.status-*` 和 `.type-*` 内联定义。

**A4. HTML 类名迁移**

将 HTML 中的旧类名替换为新的 badge 类：
- `status-active` → `badge badge-active`
- `status-completed` → `badge badge-completed`
- `type-wedding` → `type-badge type-badge-wedding`
- 等等...

涉及文件：projects.html, culling.html, 以及所有使用这些类的 JS 文件。

**A5. JS 内联按钮统一**

将 JS 动态生成的按钮改为使用 `.btn-primary-accent` 类而非内联 style：
- `culling-enhance.js:85` — `#applyFilterBtn` 去掉 `style="background:...;color:..."` 加 `class="btn-primary-accent"`
- `workflow-enhance.js:248` — `#cgExportBtn` 同上

### 影响评估
- **修改文件**: 10+ 个
- **风险**: 中 — 需要全页面回归测试
- **建议**: 按页面逐一迁移，每迁移一个页面就验证

---

## 方案 B: 旧色值清理

### 步骤

**B1. colors_and_type.css:562 — Tab 激活态**

```css
/* Before */
.shell-tab.active {
  background: rgba(217, 119, 87, 0.06);
}

/* After */
.shell-tab.active {
  background: rgba(212, 212, 216, 0.06);
}
```

> 注: 此规则与 shell.css:304 重复，建议直接删除此条而不是替换。

**B2. workflow-enhance.js — 5 处 rgba(217,119,87,0.1)**

第 35, 60, 118, 132, 171 行，全部替换：

```js
// Before
background: rgba(217, 119, 87, 0.1)

// After
background: rgba(212, 212, 216, 0.1)
```

**B3. page-logic.js:760-765 — 扫描进度条**

```js
// Before
gradient.addColorStop(0, 'rgba(217, 119, 87, 0.15)');
gradient.addColorStop(1, 'rgba(217, 119, 87, 0.05)');
ctx.strokeStyle = 'rgba(217, 119, 87, 0.6)';

// After
gradient.addColorStop(0, 'rgba(212, 212, 216, 0.15)');
gradient.addColorStop(1, 'rgba(212, 212, 216, 0.05)');
ctx.strokeStyle = 'rgba(212, 212, 216, 0.6)';
```

**B4. image-processor.js:161,164 — 同上**

```js
ctx.fillStyle = 'rgba(212, 212, 216, 0.1)';
ctx.strokeStyle = 'rgba(212, 212, 216, 0.6)';
```

**B5. mock-data.js:132**

```js
// Before
color: 'rgba(217, 119, 87, 0.15)'

// After
color: 'rgba(212, 212, 216, 0.15)'
```

**B6. client-gallery.js — 6 处 #e57373**

全部替换为 `var(--color-danger)` 或硬编码 `#dc2626`：

| 行号 | Before | After |
|------|--------|-------|
| 145 | `color: #e57373` | `color: #dc2626` |
| 197 | `color: #e57373` | `color: #dc2626` |
| 320 | `background: #e57373` | `background: #dc2626` |
| 334 | `background: #e57373` | `background: #dc2626` |
| 456 | `background: #e57373; border-color: #e57373` | `background: #dc2626; border-color: #dc2626` |

> 注: color-engine.js:50 和 retouch-engine.js:216 的 `#d97757` 是**业务功能色**（暖色滤镜/修图预设），不是 UI 色值，**应保留**。

**B7. a11y.css:147,163 — color: white**

```css
/* Before */
.error-state-action { color: white; }
.skip-link { color: white; }

/* After */
.error-state-action { color: var(--brand-dark); }
.skip-link { color: var(--brand-dark); }
```

### 影响评估
- **修改文件**: 7 个
- **风险**: 低 — 纯色值替换
- **建议**: 可一次性完成

---

## 方案 C: 视觉层次精炼

### C1. 删除重复的 Tab 激活态定义

删除 `colors_and_type.css:561-563`：

```css
/* 删除这段 */
.shell-tab.active {
  background: rgba(217, 119, 87, 0.06);
}
```

保留 `shell.css:304-308` 的定义（更新后的 zinc 版本）。

### C2. 边框精简建议（可选，需视觉验证）

在极简 zinc dark 主题中，减少低优先级边框：

```css
/* 在 colors_and_type.css 或 shell.css 中添加 */
.card {
  border: none; /* 去掉卡片边框，依赖背景色差区分 */
}
```

> 注意: 此项需要截图对比验证，建议在 vibe-designing-loop 中执行。

### C3. 间距统一建议（可选）

当前 Tailwind 类和 CSS 变量混用，建议：
- 页面级布局间距统一使用 Tailwind 类
- 组件级间距统一使用 CSS 变量
- 不强制一次改完，新代码遵循此约定即可

### 影响评估
- **C1 修改文件**: 1 个 (colors_and_type.css)
- **C2/C3**: 建议在后续 vibe-designing-loop 中执行

---

## 推荐执行顺序

```
Step 1: 方案 B (旧色值清理) — 风险最低，立即可做
  ↓
Step 2: 方案 A (按钮样式统一) — 核心改进，需要逐页验证
  ↓
Step 3: 方案 C1 (删除 Tab 重复) — 收尾清理
  ↓
Step 4: 方案 C2/C3 (视觉层次) — 可选，建议 vibe-designing-loop
```

**预计总工作量**: 方案 B 约 30 分钟，方案 A 约 1-2 小时，方案 C 约 15 分钟。

---

## 30 秒摘要

极简 zinc dark 改造后存在三类遗留问题：(1) 按钮/badge 样式散落在 7 个文件共 16 处独立定义，维护成本高且已导致对比度 bug 三次反复修复；(2) terracotta 旧色值残留 22 处分布在 8 个文件中，与极简主题不协调；(3) 边框密度过高和 Tab 激活态重复定义。建议先清理旧色值（低风险），再统一按钮到公共 CSS（中风险），最后精炼视觉层次。
