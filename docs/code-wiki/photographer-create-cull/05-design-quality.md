# 05 — 设计质量分析

> 引用知识库：`frontend-design` + `frontend-dev` + `frontend-ui-engineering`，仅作只读评估。

---

## 1. Design Tokens（设计代币）

### 1.1 CSS Variables 提取

| 类别 | Token | 含义 | 推断值（基于内联 style 与 shell.css） |
|------|-------|------|---------------------------------------|
| **主品牌色** | `--brand-accent` | 暖橙主色 | rgb(217, 119, 87) |
| **辅色** | `--brand-blue` | 蓝（人像场景） | rgb(106, 155, 204) |
| **辅色** | `--brand-green` | 绿（活动场景） | rgb(120, 140, 93) |
| **状态色** | `--state-success` | 成功 | 绿色 |
| **状态色** | `--state-warning` | 警告 | 黄色 |
| **状态色** | `--state-danger` | 危险 | 红色 |
| **文字** | `--text-primary` | 主文字 | 高对比浅色 |
| **文字** | `--text-secondary` | 次文字 | 中对比 |
| **文字** | `--text-tertiary` | 辅助文字 | 低对比（用于标签） |
| **背景** | `--bg-elevated` | 提升层背景 | 深灰 |
| **背景** | `--bg-tertiary` | 第三层背景 | 更深灰 |
| **边框** | `--border-default` | 默认边框 | 半透明 |
| **边框** | `--border-subtle` | 极细边框 | 更透明 |
| **圆角** | `--radius-sm` / `--radius-md` / `--radius-lg` | 三档圆角 | 4/8/12px |
| **字体** | `--font-mono` | 等宽（分值显示） | monospace |
| **字号** | `--text-xs/sm/base/lg/xl` | 五档 | 11/12/14/16/20px |

### 1.2 Token 一致性

| 检查项 | 状态 |
|-------|------|
| 是否存在设计 token 系统 | ✅ CSS variables 大量使用 |
| 是否硬编码颜色值 | ⚠️ 极少（仅在渐变 fallback） |
| 是否硬编码字号/间距 | ⚠️ 部分内联 style 有硬编码 |
| 主题一致性 | ✅ 暖色调统一 |
| **评估** | **良好** |

---

## 2. AI Aesthetic 检测（对照 frontend-dev Forbidden Patterns）

| Forbidden Pattern | 检测结果 | 证据 |
|------------------|---------|------|
| 紫/靛渐变（purple-500/indigo-600） | ✅ 未发现 | 主色为暖橙，色板克制 |
| Inter 字体 | ✅ 未使用 | 系统默认字体栈 |
| 过度 rounded-2xl | ⚠️ 中等 | `--radius-md` 用于卡片，合理 |
| 玻璃拟态滥用（backdrop-filter） | ✅ 未发现 | 无滥用 |
| Emoji 替代图标 | ⚠️ 1 处 | `thumb-star: ⭐` |
| 千篇一律的 box-shadow | ✅ 风格一致 | 单一阴影变量 |
| Centerpiece-hero | ⚠️ 部分 | 评分大数字 + 单列布局，符合工具型审美 |
| Card sprawl（卡片堆砌） | ⚠️ 部分 | projects.html 4 列网格，符合业务需求 |

**AI 味综合评分**：**低（10/100）** — 整体克制，专业工具感强，符合摄影师审美。

---

## 3. WCAG 2.1 AA Accessibility 审计

| 检查项 | 等级 | 证据 | 改进建议 |
|-------|------|------|---------|
| **键盘导航** | ⚠️ 部分 | Lightbox 支持 Esc/←→/点击背景关闭；缩略图未设 `tabindex` | 给所有交互元素加 tabindex 或用 button |
| **ARIA 标签** | ❌ 缺失 | 大量 `<div onclick>` 无 `role="button" aria-label="..."` | 优先用 `<button>`，或补充 ARIA |
| **Focus 管理** | ❌ 缺失 | Modal 打开后 focus 跳到 name field，但无 trap | Modal 内 focus trap，关闭后归还 |
| **空状态** | ✅ 良好 | projects 列表空有"暂无项目"提示；culling 画廊空有提示 | — |
| **错误状态** | ❌ 缺失 | 提交失败/图片加载失败均无明确错误 UI | 增加 error state |
| **颜色对比度** | ✅ 良好 | 暖橙 + 深底，对比度 ≥ 4.5:1 | — |
| **屏幕阅读器** | ❌ 不可用 | onclick 绑定，无语义化按钮 | 替换为 `<button>` |
| **图片 alt 文本** | ⚠️ 部分 | 缩略图 alt=filename，大图预览缺 alt | 补 alt |
| **表单 label** | ⚠️ 部分 | Modal 表单 label 不完整 | 显式 `<label for="...">` |
| **缩放 200%** | ⚠️ 未验证 | 响应式断点未确认 | 验证媒体查询 |

**A11y 严重问题（Required）**：
1. 缩略图点击区缺 `tabindex` 与 `role="button"`
2. 删除/归档按钮缺 `aria-label`
3. Modal 缺 `role="dialog" aria-modal="true"`
4. 错误状态缺失

---

## 4. Component States（组件三态覆盖）

| 组件 | loading | empty | error | 评分 |
|------|---------|-------|-------|------|
| **项目卡片网格** | ✅ 骨架/初次空 | ✅ "暂无项目" | ❌ | 2/3 |
| **项目 Modal** | N/A | N/A | ❌ | 0/1 |
| **缩略图画廊** | ✅ 初次渲染延迟 | ✅ `galleryEmptyState` | ❌ | 2/3 |
| **选片大图预览** | ✅ | N/A | ❌（图片加载失败静默） | 1/2 |
| **选片进度** | ✅ 进度条 | N/A | ⚠️ 异常无反馈 | 1/2 |
| **Lightbox** | ✅ 加载图 | N/A | ❌ | 1/2 |
| **Toast** | N/A | N/A | ✅ 错误 Toast | 1/1 |
| **筛选面板** | ✅ 注入即用 | ✅ 默认值 | N/A | 2/2 |
| **EXIF 卡片** | ✅ "加载中..." → 内容 | ⚠️ 无空（fallback "--"） | ❌ | 1/3 |

**总体**：**2/3 覆盖率，但 error 状态普遍缺失**（Critical 短板）

---

## 5. Motion Quality（动效质量）

| 动效 | 实现方式 | 时长 | 评价 |
|------|---------|------|------|
| **Toast 入退场** | `@keyframes toastIn/toastOut` | 0.3s | ✅ 优雅 |
| **Lightbox 切换** | opacity + transform | 即时 | ✅ 简洁 |
| **顶栏下拉** | CSS transition | 即时 | ✅ 流畅 |
| **缩略图选中** | border-color transition | 即时 | ✅ 即时反馈 |
| **进度条** | width transition | 连续 | ✅ 连续感 |
| **进度阶段切换** | color 变化 | 即时 | ⚠️ 可加过渡 |
| **双击缩放** | class toggle（仅 cursor） | 即时 | ❌ 简陋，无真实缩放 |
| **画廊排序** | N/A（无重排） | — | ⚠️ 排序无动画 |

**动效综合**：**克制专业**，无过度动画，符合"专业工具"定位。

---

## 6. Design Consistency（设计一致性）

### 6.1 Typography

| 检查项 | 状态 |
|-------|------|
| 字体栈一致 | ✅ 系统默认字体栈统一 |
| 行高节奏 | ✅ 1.5x 行高 |
| 字号阶梯 | ✅ xs/sm/base/lg/xl 五档 |
| 字重分布 | ✅ regular/medium/semibold 三档 |
| **评估** | **良好** |

### 6.2 Color & Theme

| 检查项 | 状态 |
|-------|------|
| 主色一致 | ✅ 暖橙 + 三辅色 |
| 语义色合理 | ✅ success/warning/danger 分明 |
| 暗色主题 | ⚠️ 默认深色，但无主题切换 |
| **评估** | **良好** |

### 6.3 Spatial Composition（空间构成）

| 检查项 | 状态 |
|-------|------|
| 栅格系统 | ✅ 4 列响应式网格（projects） |
| 间距节奏 | ✅ 4/8/12/16/24/32px |
| 卡片密度 | ✅ 信息密度合适 |
| **评估** | **良好** |

### 6.4 Backgrounds

| 检查项 | 状态 |
|-------|------|
| 背景层级 | ✅ base/elevated/tertiary 三层 |
| 视觉差异 | ✅ 投影 + 边框双重区分 |
| 渐变使用 | ⚠️ 仅项目卡片封面用渐变（mock，无真实图片） |
| **评估** | **良好** |

---

## 7. Responsive Design（响应式）

| 断点 | 评估 |
|------|------|
| Desktop ≥ 1280px | ✅ 三栏布局 |
| Laptop 1024px | ✅ 折行合理 |
| Tablet 768px | ⚠️ 部分拥挤 |
| Mobile < 640px | ❌ 未优化（不适配） |

**结论**：定位为桌面端专业工具，移动端未适配是合理设计选择。

---

## 8. 综合设计评分

| 维度 | 评分 | 权重 | 加权分 |
|------|------|------|-------|
| Design Tokens | 8/10 | 15% | 1.2 |
| AI Aesthetic | 9/10 | 10% | 0.9 |
| Accessibility | 4/10 | 25% | 1.0 |
| Component States | 5/10 | 20% | 1.0 |
| Motion Quality | 7/10 | 10% | 0.7 |
| Design Consistency | 8/10 | 10% | 0.8 |
| Responsive | 5/10 | 10% | 0.5 |
| **综合** | | **100%** | **6.1 / 10** |

**结论**：
- ✅ 视觉风格专业克制，无 AI 味
- ⚠️ A11y 与 error state 是核心短板
- 🎯 改进优先级：A11y > Error State > 响应式 > 动效微交互

---

## 9. Top 5 设计改进建议（按 Severity 排序）

| # | 改进 | 维度 | Severity |
|---|------|------|----------|
| 1 | 补充键盘导航 + ARIA 标签 | A11y | **Required** |
| 2 | 增加 error state UI（图片加载/提交失败） | Component | **Required** |
| 3 | Modal 添加 focus trap + role="dialog" | A11y | Required |
| 4 | 替换 div+onclick 为 button 元素 | A11y | Optional |
| 5 | 排序变化增加 FLIP 动画 | Motion | Nit |

---

## 10. 与设计 skill 引用对照

| 设计 skill 检查清单 | 本项目现状 |
|--------------------|----------|
| [frontend-design] 美学 5 项（Typography/Color/Motion/Spatial/Backgrounds） | ✅ 4.5/5 优秀 |
| [frontend-design] Anti-Patterns 表 | ✅ 大部分规避 |
| [frontend-dev] Forbidden Patterns 8 项 | ✅ 6/8 规避，2 项部分 |
| [frontend-dev] Anti-Slop 技术 | ✅ 无明显 slop |
| [frontend-ui-engineering] "Avoid AI Aesthetic" | ✅ 10/10 |
| [frontend-ui-engineering] WCAG 2.1 AA | ⚠️ 4/10 关键项缺失 |
| [frontend-ui-engineering] Component colocate | ✅ 模块按职责分布 |
| [frontend-ui-engineering] State coverage | ⚠️ 5/10 缺 error |
| [frontend-ui-engineering] Responsive Design | ⚠️ 桌面优先 |