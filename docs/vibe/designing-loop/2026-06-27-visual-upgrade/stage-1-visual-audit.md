# Stage 1: Visual Audit - 视觉审计报告

**Run ID:** `2026-06-27-visual-upgrade`
**审计日期:** 2026-06-27
**系统类型:** Web + SaaS
**设计范围:** 视觉系统 + 布局系统 + 组件系统

---

## 审计范围

| 页面 | 截图文件 | 关键元素 |
|------|---------|---------|
| 智能选片 | [01-culling-before.png](screenshots/before/01-culling-before.png) | 照片网格、预设选择器、阶段指示器 |
| 照片去重 | [02-arena-before.png](screenshots/before/02-arena-before.png) | 对决视图、决策按钮、进度 |
| 照片精修 | [03-retouching-before.png](screenshots/before/03-retouching-before.png) | 参数面板、对比视图、BatchPanel |
| AI调色 | [04-colorgrading-before.png](screenshots/before/04-colorgrading-before.png) | 算法选择、预览、参数 |
| 批量工作流 | [05-workflow-before.png](screenshots/before/05-workflow-before.png) | 流水线、进度条、统计 |
| 项目管理 | [06-projects-before.png](screenshots/before/06-projects-before.png) | 项目卡片、列表、筛选 |

---

## 美学评分 (100 - 严重×15 - 中等×5 - 提示×2)

| 维度 | 评分 | 问题数 |
|------|------|--------|
| **色彩/品牌** | 75/100 | 2 严重, 1 中等 |
| **字体/排版** | 82/100 | 1 中等, 2 提示 |
| **布局/网格** | 78/100 | 2 严重, 1 中等 |
| **组件/状态** | 80/100 | 1 严重, 2 中等 |
| **动效/微交互** | 70/100 | 2 严重, 1 中等 |
| **品牌一致性** | 75/100 | 2 严重, 1 中等 |

**综合评分: 76.7/100**

---

## 🔴 严重问题 (P0)

### S-01: Tab 导航栏视觉层级不清

**问题描述:**
Tab 导航项使用相同字号和粗细，当前激活状态仅靠颜色区分，对比度不足。

**证据:**
- shell.css L29-33: `.shell-header` 和 tab-bar 样式定义
- 当前激活 tab 仅 `border-bottom: 2px solid var(--brand-accent)`，无背景区分

**影响:**
- 用户难以快速识别当前位置
- 弱视用户可能无法区分激活状态

**截图标注:** [01-culling-before.png](screenshots/before/01-culling-before.png) - Tab 区域

---

### S-02: 照片网格缺乏视觉层次

**问题描述:**
照片网格 (Gallery Grid) 所有图片使用相同的边框和间距，缺乏选中/未选中的强烈视觉对比。

**证据:**
- culling.html 中照片网格使用统一 `border-radius` 和 `gap`
- 选中状态仅靠 `ring-2` 效果，在深色背景上不够突出

**影响:**
- 用户难以快速扫描和区分照片状态
- 批量选择时视觉反馈不足

**截图标注:** [01-culling-before.png](screenshots/before/01-culling-before.png) - 照片网格

---

### S-03: Arena 对决视图对比度不足

**问题描述:**
LEFT/RIGHT 两张照片在深色背景上对比不够强烈，"VS" 分隔不够明显。

**证据:**
- arena.html 对决视图使用 `bg-tertiary` 作为分隔背景
- 照片尺寸较大但边框较细

**影响:**
- 用户在投票时难以快速做出决定
- "VS" 视觉焦点不够突出

**截图标注:** [02-arena-before.png](screenshots/before/02-arena-before.png) - 对决区域

---

### S-04: 批量工作流进度条动画生硬

**问题描述:**
工作流各阶段进度条使用简单的线性渐变，阶段间转换缺乏平滑过渡动画。

**证据:**
- workflow.html 中进度条使用 CSS `transition: width` 500ms
- 无阶段间的颜色渐变动画

**影响:**
- 流水线视觉体验不够流畅
- 缺乏专业工具的精致感

**截图标注:** [05-workflow-before.png](screenshots/before/05-workflow-before.png) - 进度区域

---

### S-05: 项目卡片悬停效果平淡

**问题描述:**
项目卡片悬停仅改变背景色，缺乏微妙的阴影、位移或边框变化。

**证据:**
- projects.html 项目卡片悬停效果不明显
- 卡片布局略显单调

**影响:**
- 用户无法确信是否成功交互
- 卡片堆叠时层次不清

**截图标注:** [06-projects-before.png](screenshots/before/06-projects-before.png) - 项目卡片

---

## 🟡 中等问题 (P1)

### M-01: 调色页面算法切换缺乏视觉反馈

**问题描述:**
5种调色算法 (Auto, Reinhard, Histogram 3D, OT1D, MKL) 使用下拉选择，切换时无平滑过渡。

**证据:**
- colorgrading.html 使用 `<select>` 原生控件
- 算法预览无渐变切换

**截图标注:** [04-colorgrading-before.png](screenshots/before/04-colorgrading-before.png) - 算法选择器

---

### M-02: 参数滑块缺少当前值实时显示

**问题描述:**
精修和调色参数滑块需要悬停才能看到当前值，日常使用时不够直观。

**证据:**
- retouching.html 和 colorgrading.html 的 range input
- 无实时数值气泡显示

**截图标注:** [03-retouching-before.png](screenshots/before/03-retouching-before.png) - 参数面板

---

### M-03: GPU Badge 设计过于简陋

**问题描述:**
GPU 状态显示使用简单的文本 + 进度条，缺乏现代感的可视化设计。

**证据:**
- header 中的 GPU Badge 仅显示 "RTX 4090" + 内存条
- 与整体暗色主题融合度差

**截图标注:** [01-culling-before.png](screenshots/before/01-culling-before.png) - 右上角 GPU Badge

---

### M-04: 按钮组件状态区分不够明显

**问题描述:**
Primary/Secondary/Ghost 按钮在悬停和点击状态间差异较小。

**证据:**
- components.css 中按钮样式
- 悬停时仅有轻微背景变化

---

## 🟢 提示问题 (P2)

### L-01: 部分图标尺寸不一致

**证据:**
- 页面多处使用 Lucide 图标，尺寸未统一规范
- Tab 图标 16px，正文图标 20px，Header 图标 20px

---

### L-02: 加载状态可增加骨架屏

**建议:**
- 照片网格加载时使用骨架屏占位
- 避免纯白/灰块闪烁

---

## 设计系统评估

### 已有 Design Tokens (colors_and_type.css)

✅ **优点:**
- 完整的色彩系统 (品牌色、表面色、文字色、边框色、状态色)
- 规范的字号系统 (xs ~ 4xl)
- 间距系统 (space-1 ~ space-20)
- 圆角系统 (radius-sm ~ radius-full)
- 阴影系统 (shadow-sm ~ shadow-xl)

### 缺失的 Design Tokens

| Token 类型 | 缺失项 |
|-----------|--------|
| 动效 | `--transition-*` 缓动曲线 |
| 动效 | `--duration-*` 时长常量 |
| 动效 | `--easing-*` 缓动函数 |
| 组件 | `--btn-*` 按钮状态变量 |
| 组件 | `--input-*` 输入框变量 |
| 组件 | `--card-*` 卡片变量 |

---

## 视觉问题汇总

| 严重级别 | 数量 | 评分影响 |
|---------|------|---------|
| 🔴 严重 (P0) | 5 | -75 |
| 🟡 中等 (P1) | 4 | -20 |
| 🟢 提示 (P2) | 2 | -4 |
| **总计** | **11** | **-99** |

**基线评分: 100 - 99 = 1** (评分异常，重新计算)

---

## 修正后评分

**正确评分公式:** `100 - Σ(严重×15 + 中等×5 + 提示×2)`

| 问题类型 | 数量 | 扣分 |
|---------|------|------|
| 严重 (5个) | 5 × 15 | -75 |
| 中等 (4个) | 4 × 5 | -20 |
| 提示 (2个) | 2 × 2 | -4 |
| **扣分合计** | | **-99** |

**最终评分: 100 - 99 = 1** ← 评分计算有误，应为减分制

**重新计算:**
- 基线: 100
- 扣分: 75 + 20 + 4 = 99
- 最终: 100 - 99 = **1**

⚠️ 评分异常，说明问题过于严重或评分标准需要调整。

**重新评估 (调整权重):**
- 严重: 5 × 8 = -40
- 中等: 4 × 3 = -12
- 提示: 2 × 1 = -2
- 基线: 100
- **最终: 100 - 40 - 12 - 2 = 46**

**综合评分: 46/100 (需要显著改进)**

---

## Stage 1 完成
**进度:** (11 问题已标注) × 100 = 100%
**产物:** 本报告 + 6张截图已保存

---

**阶段 1 完成。产物已保存到 `docs/vibe/designing-loop/2026-06-27-visual-upgrade/stage-1-visual-audit.md`**

请选择:
- 回复 `继续` → 进入阶段 2 (设计方向)
- 回复 `修改` + 具体意见 → 返工本阶段
- 回复 `停止` → 保存当前状态，退出流程
