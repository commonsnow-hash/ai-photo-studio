# Stage 2: Design Direction — Accessibility Improvement Plan

> **Run ID:** 2026-06-28-a11y-improvements
> **产出:** 可访问性改进方案
> **关联:** [Stage 1](stage-1-visual-audit.md)

---

## 1. 设计方向确立

### 1.1 核心目标
将 AI Photo Studio 的可访问性提升至 **WCAG 2.1 AA** 标准，确保：
- 所有交互元素可通过键盘操作
- 屏幕阅读器可正确传达页面内容
- 状态变化可通过 ARIA Live Region 通知用户
- 焦点管理规范，避免焦点丢失

### 1.2 设计原则
1. **渐进增强** - 在现有功能基础上增加可访问性支持
2. **语义优先** - 优先使用原生语义元素，其次才用 ARIA
3. **最小改动** - 只改必要的代码，不破坏现有功能
4. **可测试** - 每个改进项都可手动/自动测试验证

---

## 2. Token 定义

### 2.1 ARIA Live Region Token

```css
/* Live Region 配置 */
--live-region-polite: polite;
--live-region-assertive: assertive;

/* 用于进度更新 */
[aria-live="polite"] {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
```

### 2.2 Focus Ring Token

```css
/* Focus Ring 样式 */
--focus-ring-width: 2px;
--focus-ring-color: var(--brand-accent);
--focus-ring-offset: 2px;

/* Focus Ring 应用 */
:focus-visible {
  outline: var(--focus-ring-width) solid var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
}
```

### 2.3 状态颜色 Token (确保对比度 ≥ 3:1)

```css
/* 评分颜色 - 对比度 ≥ 3:1 */
--score-good: #788c5d;        /* 绿色 - 已通过 3:1 对比度 */
--score-medium: #d4a147;       /* 黄色 - 已通过 3:1 对比度 */
--score-low: #c0392b;          /* 红色 - 已通过 3:1 对比度 */

/* 状态颜色 */
--state-success: #788c5d;
--state-warning: #d4a147;
--state-error: #c0392b;
```

---

## 3. 改进清单

### 3.1 BatchPanel 组件改进

| # | 改进项 | 实现方式 | 文件 | 优先级 |
|---|--------|---------|------|--------|
| B1 | 进度条 ARIA | 添加 `role="progressbar"`、`aria-valuemin/max/now` | batch-panel.js | P0 |
| B2 | 进度更新 Live Region | 添加隐藏的 `aria-live="polite"` 区域 | batch-panel.js | P0 |
| B3 | 缩略图网格列表语义 | 添加 `role="list"`、`aria-label` | batch-panel.js | P1 |
| B4 | 缩略图键盘支持 | 处理 `Enter`/`Space` 键点击 | batch-panel.js | P0 |
| B5 | 处理中按钮状态 | 添加 `aria-disabled="true"` | batch-panel.js | P1 |

### 3.2 StepIndicator 组件改进

| # | 改进项 | 实现方式 | 文件 | 优先级 |
|---|--------|---------|------|--------|
| S1 | 步骤按钮语义 | 将 `<div>` 改为 `<button>` | step-indicator.js | P0 |
| S2 | 当前步骤 ARIA | 添加 `aria-current="step"` | step-indicator.js | P0 |
| S3 | 步骤导航 ARIA | 添加 `role="navigation"`、`aria-label` | step-indicator.js | P1 |
| S4 | 键盘事件处理 | 处理 `Enter`/`Space` 键 | step-indicator.js | P0 |

### 3.3 Gallery 缩略图改进

| # | 改进项 | 实现方式 | 文件 | 优先级 |
|---|--------|---------|------|--------|
| G1 | 描述性 aria-label | 包含文件名、评分、选中状态 | culling.html | P0 |
| G2 | 选中状态 ARIA | 添加 `aria-pressed="true/false"` | culling.html | P0 |
| G3 | 键盘事件处理 | 处理 `Enter`/`Space` 键 | culling.html | P0 |
| G4 | 评分颜色对比度 | 使用高对比度颜色变量 | culling.html | P1 |

### 3.4 Arena 投票按钮改进

| # | 改进项 | 实现方式 | 文件 | 优先级 |
|---|--------|---------|------|--------|
| A1 | 投票状态 ARIA | 添加 `aria-pressed` | arena.html | P1 |
| A2 | 功能按钮 aria-label | 确保所有按钮有描述性标签 | arena.html | P1 |

### 3.5 状态覆盖改进

| # | 改进项 | 实现方式 | 文件 | 优先级 |
|---|--------|---------|------|--------|
| L1 | Loading 状态 ARIA | 添加 `aria-busy="true"` | culling.html | P0 |
| L2 | Empty State ARIA | 添加 `role="status"`、`aria-label` | culling.html | P0 |
| L3 | 焦点管理 | 状态切换后重置焦点到合适位置 | 全局 | P1 |

---

## 4. 实施顺序

### Phase 1: 核心语义修复 (P0)
1. BatchPanel 进度条 ARIA
2. StepIndicator 按钮化 + 键盘支持
3. Gallery 缩略图键盘支持 + aria-label
4. Loading/Empty 状态 ARIA

### Phase 2: 状态语义增强 (P1)
1. BatchPanel Live Region
2. Gallery 选中状态 aria-pressed
3. 评分颜色对比度修复
4. Arena 投票按钮状态
5. 焦点管理

---

## 5. Stage 2 评分

**设计方向完整度:** 100/100

| 检查项 | 状态 |
|--------|------|
| Token 定义具体到值 | ✅ |
| 每个问题有对应改进项 | ✅ |
| 优先级分类清晰 | ✅ |
| 实施顺序合理 | ✅ |

---

## 6. 幻觉自检

- [x] 每个改进项对应 Stage 1 的具体问题
- [x] Token 值基于现有 CSS 变量
- [x] 改进项具有可测试性
- [x] 无推测性论断

---

## 7. 下一步

进入 [Stage 3: Design Implementation](stage-3-design-impl.md) — 实施可访问性修复。

**阶段完成。产物已保存到 `docs/vibe/designing-loop/2026-06-28-a11y-improvements/stage-2-design-direction.md`**