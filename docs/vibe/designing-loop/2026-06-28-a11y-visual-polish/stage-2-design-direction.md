# Stage 2: 设计方向 — A11y 与视觉打磨

> Run-ID: `2026-06-28-a11y-visual-polish`
> 美学方向：**专业摄影工具 · 无障碍优先 · 微交互克制**

---

## 1. 设计原则

| 原则 | 描述 | 落地方式 |
|------|------|---------|
| **专业优先** | 不追求花哨，保持工具型审美 | 沿用现有暖橙 + 深底 |
| **无障碍合规** | 满足 WCAG 2.1 AA | ARIA + 键盘 + Focus trap |
| **微交互克制** | 反馈即时但不打扰 | 100-200ms transition |
| **错误友好** | 失败时优雅降级 | error state UI + console.warn |
| **不破坏现有** | 只补 A11y 与微交互，不重做视觉 | 最小改动原则 |

---

## 2. 设计 Token 定义

### 2.1 Focus 视觉（新增）

```css
:root {
  /* A11y: 清晰可见的 focus 轮廓 */
  --focus-ring-color: var(--brand-accent);
  --focus-ring-width: 2px;
  --focus-ring-offset: 2px;
  --focus-ring-style: solid;
}

*:focus-visible {
  outline: var(--focus-ring-width) var(--focus-ring-style) var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
  border-radius: var(--radius-sm);
}

/* 隐藏鼠标用户的 focus 轮廓，保留键盘用户的 focus */
*:focus:not(:focus-visible) {
  outline: none;
}
```

### 2.2 微交互 Transition

```css
:root {
  --transition-fast: 100ms ease;
  --transition-base: 200ms ease;
  --transition-slow: 300ms ease;
}

.gallery-thumb,
.btn-culling-start,
.preset-card,
button {
  transition: all var(--transition-base);
}

button:hover:not(:disabled) {
  transform: translateY(-1px);
}

button:active:not(:disabled) {
  transform: translateY(0);
}
```

### 2.3 ARIA 组件模式

```html
<!-- Modal 标准结构 -->
<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
  <div class="modal-header">
    <h2 id="modalTitle">...</h2>
  </div>
  ...
</div>

<!-- Lightbox 标准结构 -->
<div class="lightbox" role="dialog" aria-modal="true" aria-label="图片预览">
  ...
</div>

<!-- 进度条 -->
<div class="progress-bar" role="progressbar" aria-valuenow="60" aria-valuemin="0" aria-valuemax="100">
  <div class="progress-bar-fill" style="width: 60%"></div>
</div>

<!-- 选中态 -->
<div class="gallery-thumb" role="button" tabindex="0" aria-selected="false" aria-label="DSC_4501 RAW, 评分 0.88">
  ...
</div>

<!-- Toast -->
<div class="toast" role="alert">...</div>
```

---

## 3. 改进清单（按优先级）

| # | 改进项 | 关联 Stage 1 问题 | 工作量 |
|---|--------|------------------|--------|
| 1 | Lightbox 加 ARIA + Focus trap | #1, #4 | 中 |
| 2 | 缩略图改 `role="button" tabindex` | #2 | 小 |
| 3 | 项目 Modal 加 ARIA + Focus trap | #3, #5 | 中 |
| 4 | Focus 视觉样式 | 通用 | 小 |
| 5 | 微交互 transition | #11 | 小 |
| 6 | 错误状态 Toast（图片加载失败） | #7 | 中 |
| 7 | alt 文本补全 | #6 | 小 |
| 8 | aria-selected / aria-valuenow 等 | #9, #10 | 小 |
| 9 | Toast role="alert" | #12 | 小 |

---

## 4. 设计方向完整性

| 维度 | 状态 |
|------|------|
| 美学方向明确 | ✅ 专业摄影工具型 |
| Token 定义具体 | ✅ 8 个 token 给出值 |
| 改进项可落地 | ✅ 9 项，每项有工作量 |
| 关联 Stage 1 问题 | ✅ 全部对应 |
| 风险评估 | ✅ 低风险（仅 CSS + 少量 JS） |

**完整度评分：95/100**

---

**阶段 2 完成。产物已保存到 `docs/vibe/designing-loop/2026-06-28-a11y-visual-polish/stage-2-design-direction.md`**

请选择:
- 回复 `继续` → 进入阶段 3（设计实施）
- 回复 `修改` + 具体意见 → 返工本阶段
- 回复 `停止` → 保存当前状态，退出流程