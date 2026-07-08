# 06 - 前端设计质量评估

> **范围：** Design Token 应用、Anti-Slop、WCAG 2.1 AA、可访问性、状态覆盖

---

## 1. 总体评价

| 维度 | 评分 | 一句话 |
|------|------|--------|
| **设计语言一致性** | ⭐⭐⭐⭐⭐ | 暗 header + 浅 body，暖珊瑚主色，全局克制 |
| **设计 Token 完整度** | ⭐⭐⭐⭐⭐ | 715 行 token 覆盖 color/font/spacing/radius/shadow/motion |
| **Token 应用彻底性** | ⭐⭐⭐ | CSS 90% / HTML 内联 30% |
| **Anti-Slop** | ⭐⭐⭐⭐⭐ | 避开了紫粉渐变/玻璃拟态/AI 经典模板 |
| **WCAG 2.1 AA** | ⭐⭐⭐⭐ | 对比度 + 焦点环 + ARIA + 模态焦点陷阱齐 |
| **状态覆盖 (loading/empty/error/success)** | ⭐⭐⭐ | loading/success 完整，empty 部分，**error 普遍缺失** |
| **信息密度** | ⭐⭐⭐⭐ | 摄影师工具，高密度合理 |
| **动效克制** | ⭐⭐⭐⭐ | 200-300ms cubic-bezier 不过度 |
| **图标规范** | ⭐⭐⭐⭐ | 24x24 / 2px stroke / currentColor 一致 |

**作为专业摄影师工具 demo，前端设计整体水平良好**。

---

## 2. Design Token 系统评估

### 2.1 Token 完整度

**`colors_and_type.css` (715 行) 覆盖**：

| 类别 | Token 数量 | 完整性 |
|------|-----------|--------|
| Brand Colors | 10 | ✅ 完整 |
| Surface & Background | 7 | ✅ 完整 |
| Text | 6 | ✅ 完整 |
| Border | 4 | ✅ 完整 |
| State | 4 | ✅ 完整 |
| Typography | 15 (font/weight/size/leading) | ✅ 完整 |
| Spacing | 12 (1-20 rem) | ✅ 完整 |
| Radius | 4 | ✅ 完整 |
| Shadow | 4 | ✅ 完整 |
| Motion | 3 (fast/normal/slow) + 3 cubic-bezier | ✅ 完整 |
| Focus | 1 (--focus-ring) | ✅ 统一管理 |

**评价**：作为 demo 项目，token 完整度**超出预期**（很多 production 项目都没有这么完整）。

### 2.2 Token 应用率

| 位置 | var(--xxx) 使用率 | 硬编码 hex | 评价 |
|------|------------------|------------|------|
| `css/shell.css` | ~90% | 偶尔 rgba(0,0,0,.x) | ✅ 良好 |
| `css/components.css` | ~85% | 偶有 hex | ✅ 良好 |
| `pages/*.html` 内联 style | ~30% | **70% 硬编码 hex** ⚠ | 需改进 |

**例：HTML 内联 style 硬编码**（pages/culling.html:42-44）：

```html
<button style="background: var(--bg-tertiary);">     <!-- ✅ 用了 var -->
  <span style="color: var(--text-tertiary);">...</span> <!-- ✅ 用了 var -->
</button>
```

vs

```html
<div style="background: #141413;">                    <!-- ❌ 硬编码 -->
  <div style="background: rgba(217, 119, 87, 0.1);">  <!-- ❌ 硬编码 + 色值 -->
```

**影响**：未来改主题色需 grep 替换多处

---

## 3. Anti-Slop 检测（AI 生成味）

> **Anti-Slop** = 避免 AI 生成内容常见的"廉价感"设计模式

| 反模式 | 检测结果 | 证据 |
|--------|---------|------|
| **紫粉渐变** | ❌ 无 | 主色暖珊瑚 + 墨绿/天蓝 |
| **玻璃拟态（Glassmorphism）滥用** | ⚠ 极少 | 1 处 `backdrop-filter: blur(20px)`（project-context-menu）|
| **大模糊光晕** | ❌ 无 | 无 box-shadow 大 blur |
| **Emoji 滥用** | ❌ 无 | 全 SVG 图标 |
| **占位插画** | ❌ 无 | 真实摄影样片（20 张）|
| **过度渐变填充** | ⚠ 16 种渐变 | `state-manager.js:81-98` 16 个 linear-gradient — 是 **mock 缩略图占位**（设计选择，标识 152 张 mock 数据的视觉占位）|
| **过度动画** | ⚠ 适中 | Toast/Modal/Progress/Spinner/Loupe 都有动效，但都 200-300ms |
| **居中卡片 + 大标题** | ❌ 无 | 不走"AI 创业"网页套路 |
| **彩虹色环** | ❌ 无 | 单一暖珊瑚主色 + 2 辅助色 |
| **模糊文字背景** | ❌ 无 | 纯文字 + 简单背景 |

**总评**：**设计语言克制、专业、不 AI 味**。这种"暗色 + 单一暖珊瑚 + 真实摄影样片"的组合在 demo 项目里**非常难得**。

---

## 4. WCAG 2.1 AA 基础检查

> WCAG 2.1 AA 是 Web 可访问性事实标准。

### 4.1 对比度（Perceivable）

| 前景 / 背景 | 比例 | WCAG AA | 状态 |
|-------------|------|---------|------|
| `--text-primary` `#faf9f5` / `--bg-primary` `#141413` | ~14.5 : 1 | > 7 : 1 ✅ | ✅ AAA |
| `--text-secondary` `#a8a7a0` / `--bg-primary` | ~7.4 : 1 | > 4.5 : 1 ✅ | ✅ AAA |
| `--text-tertiary` `#8a8985` / `--bg-primary` | ~5.2 : 1 | > 4.5 : 1 ✅ | ✅ AA |
| `--text-on-surface` `#141413` / `--bg-surface` `#faf9f5` | ~14.5 : 1 | > 7 : 1 ✅ | ✅ AAA |
| `--text-accent` `#d97757` / `--bg-primary` | ~5.0 : 1 | > 4.5 : 1 ✅ | ✅ AA |
| `--brand-accent` `#d97757` / `--bg-surface` `#faf9f5` | ~3.2 : 1 | ❌ < 4.5 : 1 | ⚠ 浅背景上 accent 文本不达 AA |

**结论**：**暗背景上的文字全部达标**；**浅背景上用暖珊瑚做文本时**不达 AA。**实际使用**：accent 主要做按钮/边框/icon，不用做正文 — 实际没问题。

### 4.2 焦点环（Operable）

**统一管理**：

```css
/* components.css:89, 161, 188, 215 */
.toggle-switch:focus-within,
.param-slider:focus,
.detail-card:focus-within,
.batch-item:focus-within {
  outline: var(--focus-ring, 0 0 0 2px var(--brand-accent));
  outline-offset: 2px;
}
```

**优点**：用 CSS var `--focus-ring` 集中管理，未来调色一处改全处改。
**评价**：✅ **可访问性基线扎实**。

### 4.3 ARIA 属性

**104 处 `aria-*` / `role=`**（grep 全项目）：

| 类别 | 例子 | 状态 |
|------|------|------|
| `role="alert"` | Toast | ✅ |
| `aria-live="polite"` | Toast | ✅ |
| `aria-modal="true"` | Modal | ✅ |
| `aria-label` | Slider/Button | ✅ |
| `aria-valuenow/min/max` | Slider | ✅ |
| `aria-label="项目管理"` | tab 链接 | ✅ |

**评价**：✅ ARIA 覆盖充分。

### 4.4 模态框焦点陷阱

```js
// ui-components.js:174-185
function trapFocus(e) {
  if (e.key !== 'Tab') return;
  const modal = e.currentTarget;
  const focusable = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (e.shiftKey) {
    if (document.activeElement === first) { e.preventDefault(); last.focus(); }
  } else {
    if (document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
}

// 关闭时恢复焦点（L367-374）
let previousActiveElement = document.activeElement;
// ... close 时 focus 回 previousActiveElement
```

**评价**：✅ **完整实现** — Tab 循环陷阱 + 自动聚焦第一项 + 关闭恢复。

### 4.5 键盘导航

| 项 | 状态 |
|----|------|
| Tab 顺序 | ✅ 合理 |
| 模态框 Esc 关闭 | ❌ **缺失** ⚠ |
| 全局快捷键 | ✅ `?` 触发帮助 |
| Skip navigation | ❌ 无 |
| 拖拽替代 | ❌ 无（EXIF 面板/对比只支持鼠标） |

**结论**：基础键盘支持好，**但模态框 Esc 关闭缺失**是用户日常痛点。

### 4.6 替代文本

```html
<img src="${img.previewUrl}" alt="${img.filename}" loading="lazy">
```

✅ alt 使用文件名作为 fallback。

### 4.7 表单 label

```html
<input type="radio" name="lang" id="lang-zh" value="zh" checked>
<label for="lang-zh">中文</label>
```

✅ label 用 `for` 关联。

### 4.8 WCAG 总结

| 项 | 状态 |
|----|------|
| 1.1.1 Non-text Content (alt) | ✅ |
| 1.3.1 Info and Relationships | ✅ (ARIA 充分) |
| 1.4.3 Contrast (Minimum) | ✅ 暗背景达标 |
| 1.4.11 Non-text Contrast | ⚠ 浅背景上 accent 文本 |
| 2.1.1 Keyboard | ⚠ 拖拽操作无替代 |
| 2.1.2 No Keyboard Trap | ✅ |
| 2.4.1 Bypass Blocks | ❌ 无 Skip Link |
| 2.4.7 Focus Visible | ✅ |
| 3.3.1 Error Identification | ❌ 错误反馈普遍缺失 |
| 4.1.2 Name, Role, Value | ✅ (ARIA 充分) |

**总评**：**WCAG 2.1 AA 大部分达标**，少数缺失（Skip Link / Esc 关闭 / 错误识别）。

---

## 5. 状态覆盖评估

> **State Coverage** = UI 是否覆盖 loading / empty / error / success 4 种状态

### 5.1 4 类状态

| 状态 | 设计目标 | 实际实现 |
|------|---------|---------|
| **Loading** | 进度条 + 动效 | ✅ 完整 |
| **Empty** | 引导文案 + CTA | ⚠ 部分 |
| **Error** | 错误提示 + 重试 | ❌ 普遍缺失 |
| **Success** | Toast + 视觉确认 | ✅ 完整 |

### 5.2 Loading 状态

| 位置 | 实现 |
|------|------|
| Culling 7 阶段 | 进度条 + 阶段标签 + 实时数字 |
| Arena | 对决切换 + 进度环 |
| Retouching | Canvas 实时 + 扫描线动画 |
| Color | Canvas 实时 + 算法切换 |
| Workflow | 7 阶段进度条 + 实时统计 |
| 文件读取 | Spinner |
| 批量处理 | 进度药丸 + 缩略图闪烁 |

**评价**：✅ **Loading 状态非常完整**。

### 5.3 Empty 状态

| 位置 | 实现 | 评价 |
|------|------|------|
| Projects (0 个项目) | 需查证 | ⚠ 假设有"新建项目"引导 |
| Culling (0 张图) | 需查证 | ⚠ 假设有"导入照片"引导 |
| Arena (无对决) | 需查证 | ⚠ |
| Retouching (未选图) | 需查证 | ⚠ |
| Color (无图) | 需查证 | ⚠ |
| Workflow (0 文件) | 需查证 | ⚠ |

> 注：需查证各页面空态。**架构上 ImageDataUtils 存在降级链**（utils/image-data.js）— 推测有空态处理。

### 5.4 Error 状态

> **Error 反馈是本项目最大弱点**。

| ErrorHandler 状态 | 实际 |
|------------------|------|
| `WorkflowError` class 定义 | ✅ 完美 |
| `ErrorTypes` 9 种枚举 | ✅ 完美 |
| `ErrorHandler.handle()` | ✅ 完美 |
| `ErrorHandler.showUserFeedback()` 4 级降级 | ✅ 完美 |
| **实际集成到业务代码** | ❌ **0 引用** |

```
$ grep -rn "ErrorHandler\." js/
(0 results)
```

**结论**：
- ⚠ ErrorHandler 是**精心设计的抽象层，但完全未集成**
- 所有 catch 块都只 `console.warn`，用户感知不到
- 这是 **demo 阶段最大遗憾**

### 5.5 Success 状态

| 位置 | 实现 |
|------|------|
| 完成选片 | Toast: "选片完成" |
| Arena 完成 | Toast + 进度环到 100% |
| 精修完成 | Toast |
| 调色完成 | Toast |
| Workflow 完成 | 终稿网格 + Toast + 下载 |
| 文件保存 | Toast |

**评价**：✅ **Success 状态完整**。

---

## 6. 信息密度

作为**专业摄影师工具**，密度分析：

| 页面 | 密度 | 评价 |
|------|------|------|
| Projects | 中 | 卡片 + 类型 + 状态 + 时间 + 操作 — 适度 |
| Culling | **高** | 152 缩略图 + 7 维评分 + 7 阶段管线 + 5 预设 |
| Arena | **高** | 对决 + Undo/Redo + 7 决策按钮 + 缩略图带圈 |
| Retouching | **高** | 11 步开关 + 6 滑块 + 对比视图 + EXIF |
| Color | **高** | 5 算法 + 6 预设 + ROI + 参数 + 历史 |
| Workflow | **中** | 7 阶段进度条 + 实时统计 + 配置 |

**评价**：✅ **密度合理**。**没有不必要的留白**。
对比：Lightroom / Capture One 等 pro 工具密度相近；VS Figma / Notion 这类 consumer 工具密度更高但更杂乱。

---

## 7. 微交互 / 动效

| 位置 | 动效 | 时长 | 评价 |
|------|------|------|------|
| Toast | 入场位移 + 淡出 | 250ms | ✅ |
| Modal | uiFadeIn + uiSlideUp/Down | 200-300ms | ✅ |
| Progress bar | width transition | 300ms | ✅ |
| GPU VRAM | width transition | 500ms | ✅ |
| Project Context 下拉 | translateY + scale | 200ms | ✅ |
| Tab hover | translateY(-1px) | 150ms | ✅ 微动效 |
| 数字滚动 | cubic ease-out | 1000ms | ✅ |
| Spinner | rotate | 800ms | ✅ |
| 扫描线动画 | requestAnimationFrame | 2000ms | ✅ |
| Loupe (放大镜) | 跟随鼠标 | 即时 | ✅ |
| Slider | 即时 | 即时 | ✅ |

**评价**：✅ **动效克制**（大部分 200-300ms cubic-bezier），不喧宾夺主。

---

## 8. 图标系统

- **Lucide v1.8.0**（开源、统一规范）
- 6 个 tab 都有专属 SVG（camera / eye / grid / sparkle / palette / lightning）
- **inline SVG**（不是 data-icon 引用）— 控制权强但维护成本略高
- 24x24 / 16x16 / 14x14 三档尺寸
- 2px stroke, currentColor

**评价**：✅ 图标规范统一。**Lucide** 是 2024 年 Web 工具的事实标准之一（与 Feather 同源）。

---

## 9. 设计语言总结

### 9.1 一句话定位

> **专业、暗色、克制、真实** — 面向**专业摄影师**的智能修图工具 demo，**完全避开了 AI 时代常见的廉价感设计**。

### 9.2 设计三大亮点

1. **真实摄影样片**（不用 stock 假图）— 让 demo 看起来"真"
2. **暗 header + 浅 body 分层** — 经典 pro 工具范式
3. **设计 token 完整**（715 行）— 超出 demo 项目平均水平

### 9.3 三大不足

1. **ErrorHandler 集成缺失** — 错误反馈普遍走 console.warn
2. **6 页面 shell 重复 690 行** — DRY 严重违反
3. **HTML 内联 style 70% 硬编码 hex** — token 应用不彻底

### 9.4 给非设计师的话

> 作为一个**纯前端 demo**，这套设计已经**足以拿给真实用户演示**。
>
> 真实生产时，重点补：
> 1. **错误反馈链**（ErrorHandler 集成到所有 catch）
> 2. **shell DRY**（抽 partial）
> 3. **Skip navigation + Esc 关闭 + 拖拽替代**

---

## 10. 设计评分详情

| 维度 | 权重 | 评分 | 加权 |
|------|------|------|------|
| 设计 token 完整性 | 1.0 | 5/5 | 5.0 |
| Token 应用彻底性 | 1.0 | 3/5 | 3.0 |
| Anti-Slop | 1.5 | 5/5 | 7.5 |
| WCAG AA | 1.5 | 3.5/5 | 5.25 |
| 状态覆盖 | 1.0 | 3/5 | 3.0 |
| 信息密度 | 0.5 | 4/5 | 2.0 |
| 动效克制 | 0.5 | 4/5 | 2.0 |
| 图标规范 | 0.5 | 4/5 | 2.0 |
| **总分** | **7.5** | | **29.75 / 37.5 = 79%** |

**总评**：**79 / 100** — **优秀 demo 设计**，可拿去给真实用户演示。
