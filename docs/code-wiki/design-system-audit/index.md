# 设计系统完善提升方案

> 基于 2026-07-01 vibe-analysis 8 维审计结果
> 基准参照: Linear / Vercel / Raycast 级极简设计系统

---

## 总览评分

| 维度 | 评分 | 关键差距 |
|------|------|---------|
| Token 覆盖完整度 | 3.5/5 | 缺 Z-index / 断点 Token |
| 语义化 Token 层 | 1.5/5 | 几乎没有语义抽象 |
| 组件 Token 覆盖 | 2.5/5 | 缺 disabled/loading/size 变体 |
| 响应式系统 | 2.0/5 | 17 处 @media 散落 HTML |
| 动效系统 | 3.5/5 | Token 值冲突需修复 |
| 状态覆盖 | 2.5/5 | 缺 disabled/error/loading |
| 可访问性 | 3.5/5 | reduced-motion 重复 |
| CSS 架构纪律 | 2.0/5 | 68 处 !important、260 个内联 style |
| **总分** | **2.69/5.0** | |

---

## Phase 1: P0 — 立即执行

### 1.1 建立 Z-index Token 系统

**文件**: `colors_and_type.css` `:root` 块

```css
--z-base: 0;
--z-dropdown: 10;
--z-sticky: 100;
--z-overlay: 1000;
--z-modal: 1000;
--z-toast: 1100;
--z-skip: 9999;
```

替换散落在各文件中的 9 个硬编码 z-index 值 (-1, 1, 2, 5, 10, 100, 200, 1000, 9999)。

### 1.2 建立断点 Token 系统

```css
--bp-sm: 640px;
--bp-md: 768px;
--bp-lg: 1024px;
--bp-xl: 1280px;
```

### 1.3 修复 Token 冲突

| 文件 | 变量 | 当前值 | 应统一为 |
|------|------|--------|---------|
| `a11y.css:14` | `--transition-fast` | `100ms ease` | `150ms ease` (与 colors_and_type.css 一致) |
| `a11y.css:9-16` | `--focus-ring-*` | 独立结构 | 统一到 colors_and_type.css |

### 1.4 消除 reduced-motion 重复

删除 `a11y.css:174-181` 的重复规则，仅保留 `colors_and_type.css:702-708`。

### 1.5 补充按钮 disabled 状态

**文件**: `css/components.css`

```css
.btn-primary-accent:disabled,
.btn-secondary:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  pointer-events: none;
}
```

---

## Phase 2: P1 — 短期

### 2.1 建立语义 Token 层

```css
/* 背景 */
--bg-card: var(--bg-secondary);
--bg-modal: var(--bg-secondary);
--bg-popover: var(--bg-elevated);
--bg-hover: var(--bg-tertiary);

/* 文字 */
--text-label: var(--text-tertiary);
--text-caption: var(--text-secondary);

/* 边框 */
--border-input: var(--border-default);
--border-focus: var(--brand-accent);
```

### 2.2 按钮变体

新增 ghost/danger + sm/lg 尺寸变体。

### 2.3 全局表单样式

新增 `.form-input` / `.form-select` / `.form-textarea` + focus/error/disabled 状态。

### 2.4 拆分 colors_and_type.css

- Token + 基础 → `colors_and_type.css`
- Lightbox / Skeleton / Toast → `css/patterns.css`
- Animation @keyframes → `css/animations.css`

### 2.5 集中 HTML 内联样式

将 6 个页面中的 18 个 `<style>` 块迁移到外部 CSS。

### 2.6 消除 HTML !important

重构 54 处 `!important`，通过提升 specificity 或重构选择器消除。

---

## Phase 3: P2 — 中期

### 3.1 Modal 对话框组件
### 3.2 Tooltip / Popover
### 3.3 容器查询评估
### 3.4 高对比度模式 `prefers-contrast: more`
### 3.5 CSS 架构文档

---

## 30 秒摘要

当前设计系统评分 2.69/5.0，Token 基础设施和动效系统已有不错基础，但**语义 Token 层几乎空白**、**样式散落在 68 处 !important + 260 个内联 style + 18 个页面 `<style>` 块**、**组件缺 disabled/loading 状态**是最紧迫的 3 个问题。建议 Phase 1 先建立 Z-index 和断点 Token + 修复冲突 + 补按钮 disabled，Phase 2 集中样式 + 建语义层 + 补组件变体。
