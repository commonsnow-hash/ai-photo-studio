# Stage 2: 设计方向确立

**Run ID:** 2026-06-28-watermark-position-compact  
**日期:** 2026-06-28  
**基于:** Stage 1 视觉审计报告

---

## 1. 设计目标

减少水印位置选择器占用的垂直空间，同时保持位置选择的直观性和易用性。

**量化目标:** 减少位置选择区域高度约 50%

---

## 2. 选定方案

**综合方案: 紧凑网格 + 并排布局**

结合用户提供的方向1和方向3：
1. 将 3×3 网格改为 **2×5 横排**（仅需2行按钮）
2. 将位置选择器与字号/不透明度控制**并排布局**

### 方案优势

| 评估项 | 得分 | 说明 |
|--------|------|------|
| 空间节省 | ⭐⭐⭐⭐ | 从3行压缩到2行，高度减少33% |
| 直观性 | ⭐⭐⭐⭐ | 保留网格形式，位置一目了然 |
| 点击体验 | ⭐⭐⭐⭐ | 按钮更大（不再是正方形），更易点击 |
| 代码改动 | ⭐⭐⭐⭐ | 仅调整 grid 布局和排列方式 |

---

## 3. 布局改造对比

### 当前布局 (修改前)

```
┌─────────────────────────────────────────────────────────┐
│ 水印文字输入框                                          │
│ ┌─────────┐ ┌─────────┐                                │
│ │ 字号    │ │ 不透明度 │                                │  ← 独立两行
│ └─────────┘ └─────────┘                                │
│                                                         │
│ 位置                                                    │
│ ┌───┬───┬───┐                                         │  ← 3×3 网格占3行
│ │左上│中上│右上│                                         │
│ ├───┼───┼───┤                                         │
│ │左中│中心│右中│                                         │
│ ├───┼───┼───┤                                         │
│ │左下│中下│右下│                                         │
│ └───┴───┴───┘                                         │
└─────────────────────────────────────────────────────────┘
```

### 目标布局 (修改后)

```
┌─────────────────────────────────────────────────────────┐
│ 水印文字输入框                                          │
│ ┌─────────┐ ┌─────────┐ ┌─────────────────────────────┐│
│ │ 字号    │ │ 不透明度 │ │ 位置                        ││  ← 3项并排一行
│ │ [===]   │ │ [===]   │ │ [TL][TC][TR][ML][C][MR]... ││  ← 2×5横排
│ └─────────┘ └─────────┘ └─────────────────────────────┘│
└─────────────────────────────────────────────────────────┘
```

---

## 4. 详细设计 Token

### 位置选择器样式

| Token | 当前值 | 新值 |
|-------|--------|------|
| grid-columns | `repeat(3, 1fr)` | `repeat(5, 1fr)` |
| grid-rows | 3行 (implicit) | 2行 (implicit) |
| button-width | `aspect-ratio: 1` | `auto` (基于内容) |
| button-height | `aspect-ratio: 1` | `28px` (固定高度) |
| button-font-size | `10px` | `11px` |
| gap | `4px` | `3px` |

### 布局容器样式

| Token | 当前值 | 新值 |
|-------|--------|------|
| layout | 独立一行 | `display: flex; align-items: center; gap: 12px;` |
| position-section | `margin-top: 8px` | `flex: 1` (占据剩余空间) |

---

## 5. 实施清单

### 修改项 1: 重构布局结构 (lines 40-50)

将字号和不透明度控制在同一行，添加位置选择器：

```javascript
// 原代码 (lines 40-49)
<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px;">
  <div>
    <label class="text-xs" style="color: var(--text-tertiary);">字号</label>
    <input type="range" ...>
  </div>
  <div>
    <label class="text-xs" style="color: var(--text-tertiary);">不透明度</label>
    <input type="range" ...>
  </div>
</div>
<div style="margin-top: 8px;">
  <label ...>位置</label>
  <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px;" ...>
    ...
  </div>
</div>

// 改为
<div style="display: flex; align-items: center; gap: 12px; margin-bottom: 8px;">
  <!-- 字号控制 -->
  <div style="flex: 0 0 100px;">
    <label class="text-xs" style="color: var(--text-tertiary);">字号</label>
    <input type="range" ...>
  </div>
  <!-- 不透明度控制 -->
  <div style="flex: 0 0 100px;">
    <label class="text-xs" style="color: var(--text-tertiary);">不透明度</label>
    <input type="range" ...>
  </div>
  <!-- 位置选择器 -->
  <div style="flex: 1;">
    <label class="text-xs" style="color: var(--text-tertiary); display: block; margin-bottom: 4px;">位置</label>
    <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 3px;">
      <!-- 2×5 排列的位置按钮 -->
    </div>
  </div>
</div>
```

### 修改项 2: 调整位置按钮样式

```javascript
// 原按钮样式
style="aspect-ratio: 1; border-radius: 4px; border: 1px solid var(--border-subtle); background: var(--bg-tertiary); cursor: pointer; font-size: 10px; color: var(--text-tertiary);"

// 新按钮样式
style="height: 28px; border-radius: 4px; border: 1px solid var(--border-subtle); background: var(--bg-tertiary); cursor: pointer; font-size: 11px; color: var(--text-tertiary);"
```

### 修改项 3: 调整位置按钮排列顺序

3×3 网格顺序:
```
左上 中上 右上
左中 中心 右中
左下 中下 右下
```

2×5 网格顺序（需要重新排序）:
```
左上 中上 右上 左中 中心
右中 左下 中下 右下 (空)
```

---

## 6. 风险评估

| 风险 | 等级 | 缓解措施 |
|------|------|----------|
| 5列在小屏幕上可能溢出 | 低 | 添加 `overflow-x: auto` 包装 |
| 位置选择不够直观 | 低 | 保持网格形式，标签保留 |

---

## 7. 下一步

进入 **Stage 3: 设计实施**，修改 `workflow-enhance.js` 中的水印UI代码。

---

**阶段 2 完成。产物已保存到 `docs/vibe/designing-loop/2026-06-28-watermark-position-compact/stage-2-design-direction.md`**
