# 05 — 设计质量与设计系统

## 概述

AI Photo Studio 有一套自建的 Design Token 系统，包含完整的颜色、排版、间距、圆角、阴影和动效定义。当前设计采用**暖色调暗黑主题**（terracotta 强调色），整体视觉效果专业且具有品牌识别度。

---

## Design Tokens 文档

### 完整 Token 清单

**参考**: `colors_and_type.css:1-127`

#### Brand Colors

| Token | Hex | 用途 |
|-------|-----|------|
| `--brand-dark` | `#141413` | 主背景（近黑暖调） |
| `--brand-light` | `#faf9f5` | 亮色表面（暖白） |
| `--brand-accent` | `#d97757` | 主强调色（terracotta 橙红） |
| `--brand-accent-light` | `#e08565` | 强调色亮变体 |
| `--brand-green` | `#788c5d` | 成功/完成状态 |
| `--brand-green-light` | `#879a6e` | 绿色亮变体 |
| `--brand-blue` | `#6a9bcc` | 信息/GPU 状态 |
| `--color-danger` | `#c0392b` | 错误/危险状态 |
| `--color-warning` | `#d4a147` | 警告状态 |

#### Surface 层（5 级灰度）

| Token | Hex | 亮度 |
|-------|-----|------|
| `--bg-primary` | `#141413` | 最深 |
| `--bg-secondary` | `#1e1e1c` | 次 |
| `--bg-tertiary` | `#2a2a27` | 中 |
| `--bg-elevated` | `#333330` | 浮起 |
| `--bg-surface` | `#faf9f5` | 亮色表面 |

#### Typography

| Token | 值 |
|-------|-----|
| `--font-primary` | `'Outfit', system-ui, sans-serif` |
| `--font-mono` | `'JetBrains Mono', monospace` |
| 文字尺寸 | 0.75rem → 2.25rem (8 级) |
| 字重 | 400 / 500 / 600 / 700 |
| 行高 | tight(1.25) / normal(1.5) / relaxed(1.625) |

#### Spacing

| Token | 值 |
|-------|-----|
| 基准 | 4px (0.25rem) |
| 范围 | 0.25rem → 5rem (13 级) |

#### Radius

| Token | 值 |
|-------|-----|
| `--radius-sm` | 4px |
| `--radius-md` | 8px |
| `--radius-lg` | 12px |
| `--radius-xl` | 16px |
| `--radius-full` | 9999px |

#### Shadows

| Token | opacity | 用途 |
|-------|---------|------|
| `--shadow-sm` | 0.3 | 微弱阴影 |
| `--shadow-md` | 0.35 | 中等阴影 |
| `--shadow-lg` | 0.4 | 大阴影 |
| `--shadow-xl` | 0.45 | 超大阴影 |
| `--shadow-float` | 0.5 | 浮层阴影 |

#### Transitions

| Token | 值 | 用途 |
|-------|-----|------|
| `--transition-fast` | 150ms ease | 微交互 |
| `--transition-normal` | 250ms ease | 标准过渡 |
| `--transition-slow` | 350ms ease | 页面过渡 |
| `--transition-bounce` | 300ms bounce | 弹性动画 |
| `--transition-spring` | 400ms spring | 弹簧动画 |

---

## AI Aesthetic 检测报告

对照 `frontend-dev` Forbidden Patterns 和 `frontend-ui-engineering` "Avoid AI Aesthetic" 表检测：

| 检查项 | 结果 | 详情 |
|--------|------|------|
| purple/indigo 渐变 | ⚠️ 轻微 | `workflow.html:1804` — `#e84393` 粉紫色用于 arena 阶段 |
| 过度渐变背景 | ✅ 通过 | 渐变主要用于封面占位符（合理用途） |
| rounded-2xl+ (16px+) | ✅ 通过 | 仅 projects.html 3 处，用于 Modal |
| Inter 系统字体 | ✅ 通过 | 使用 Outfit 字体 |
| 过度毛玻璃效果 | ⚠️ 边界 | projects.html 11 处 `backdrop-filter` |
| 过度 shadow | ✅ 通过 | shadow-lg/xl 使用适度 |
| generic card grid | ✅ 通过 | 布局有针对性 |
| 装饰性动效 | ✅ 通过 | 动效均有目的（入场/处理/反馈） |

**总评**: 项目**不存在明显 AI 味**，品牌识别度良好。

---

## Accessibility 审计报告（WCAG 2.1 AA）

### 测试覆盖

| 页面 | axe-core | 键盘导航 | ARIA 标签 | Focus Ring |
|------|---------|---------|----------|------------|
| projects.html | ✅ T-A01 | — | ✅ T-A09/A10 | ✅ T-A06 |
| culling.html | ✅ T-A02 | ✅ T-A03~05 | ✅ T-A07/A08 | ✅ T-A06 |
| arena.html | ❌ | ❌ | ❌ | ⚠️ 缺 a11y.css |
| retouching.html | ❌ | ❌ | ❌ | ⚠️ 缺 a11y.css |
| colorgrading.html | ❌ | ❌ | ❌ | ⚠️ 缺 a11y.css |
| workflow.html | ❌ | ❌ | ❌ | ⚠️ 缺 a11y.css |

### 色彩对比度

| 组合 | 对比度 | AA 大文本 | AA 小文本 |
|------|--------|----------|----------|
| `--text-primary` on `--bg-primary` | ~18:1 | ✅ | ✅ |
| `--text-secondary` on `--bg-primary` | ~6.5:1 | ✅ | ✅ |
| `--text-tertiary` on `--bg-primary` | ~4.8:1 | ✅ | ⚠️ 不通过 |
| `--state-error` on `--bg-primary` | ~4.5:1 | ✅ | ⚠️ 边界 |
| `--brand-accent` on `--bg-primary` | ~4.2:1 | ✅ | ⚠️ 不通过 |

⚠️ `--text-tertiary: #8a8985` 和 `--brand-accent: #d97757` 在暗色背景上对小文本（<18px）不满足 AA 4.5:1 要求。

### 无障碍基础设施

- ✅ `:focus-visible` 轮廓样式
- ✅ 鼠标/键盘 focus 区分（`:focus:not(:focus-visible) { outline: none }`）
- ✅ `.sr-only` 屏幕阅读器隐藏
- ✅ `prefers-reduced-motion` 媒体查询
- ✅ Skip Link（`css/a11y.css:154-167`）
- ❌ 4 个页面未引入 a11y.css

---

## Component State Coverage（三态覆盖矩阵）

| 页面 | Loading | Empty | Error |
|------|---------|-------|-------|
| projects.html | ✅ Skeleton + shimmer | ✅ 空列表提示 | ✅ .error-state |
| culling.html | ✅ Skeleton | ✅ 空画廊提示 | ❌ 缺失 |
| arena.html | ✅ Skeleton | ✅ 空对比提示 | ❌ 缺失 |
| retouching.html | ✅ Skeleton | ✅ 上传区域 | ❌ 缺失 |
| colorgrading.html | ✅ Skeleton | ✅ 上传区域 | ❌ 缺失 |
| workflow.html | ✅ Skeleton | ✅ 空工作流 | ❌ 缺失 |

---

## Design Consistency 评估

### 正面

- ✅ 统一 Design Token 体系（715 行 token 定义）
- ✅ 统一 Shell 结构（Header + Tab + Footer）
- ✅ 统一动效风格（fadeIn/slideUp/scaleIn）
- ✅ 统一 Skeleton 模式

### 需关注

- ⚠️ **CSS 引用不一致** — arena 缺 a11y.css + components.css
- ⚠️ **Header GPU badge 不一致** — projects 有进度条，其他页面用文字
- ⚠️ **Tab 图标不一致** — partials 用 emoji，部分页面用 Lucide SVG
- ⚠️ **内联样式量差异极大** — projects 80 个 vs arena 18 个

---

## Motion Quality 评估

### 动效清单

| 动效 | 时长 | 缓动 | 用途 | 评估 |
|------|------|------|------|------|
| fadeIn | 400ms | ease-out | 页面入场 | ✅ 适度 |
| slideUp | 400ms | ease-out | 内容上滑 | ✅ 适度 |
| scaleIn | 300ms | bounce | 弹性缩放 | ✅ 有目的 |
| staggerChildren | 30ms/child | ease-out | 交错入场 | ✅ 有节奏 |
| skeletonShimmer | 1.8s | linear | 骨架屏闪烁 | ✅ 标准 |
| processingPulse | 2s | ease-in-out | 处理中脉冲 | ✅ 有目的 |
| scorePop | 300ms | bounce | 评分弹跳 | ✅ 有反馈 |
| toastSlideIn | 300ms | bounce | Toast 弹入 | ✅ 有反馈 |

### Reduced Motion 支持

`colors_and_type.css:707-715` — 完整的 `prefers-reduced-motion` 媒体查询，禁用所有动画和过渡。✅

---

## 当前系统 → 极简系统改造评估

### 对比总览

| 维度 | 当前系统 | 极简系统 | 改造难度 |
|------|---------|---------|---------|
| 配色哲学 | 暖色 terracotta 强调 | 纯灰度锌色系 | **高** |
| 背景色 | `#141413`（暖） | `#18181b`（冷） | 低 |
| 强调色 | `#d97757` | 无彩色强调 | **高** |
| 字体 | Outfit | Geist + DM Serif Display | **中** |
| 圆角基准 | 8px | 12px | 低 |
| 阴影 | 0.3-0.5 opacity | 0.03-0.14 opacity | 低 |
| 组件 | 自建 4 类 | 标准 6 类 | **高** |
| 图标 | Lucide + 内联 SVG | 41 个标准 SVG | **中** |

### 高影响改造项

1. **颜色系统替换** — 87+ 处 rgba() 硬编码需替换为极简系统对应值
2. **去掉彩色强调** — 所有交互状态（按钮/进度条/选中/Tab active）需从 terracotta 改为灰度层级
3. **组件样式重写** — Button/Card/Navigation/Table 需对齐极简系统规范
4. **封面渐变替换** — 5 种彩色渐变 → 灰度/单色
5. **字体替换** — Google Fonts 引用 + CSS 变量 + 内联 font-family

### 低影响改造项

1. **圆角调整** — CSS 变量值修改（8px → 12px）
2. **阴影轻量化** — CSS 变量值修改
3. **去掉毛玻璃** — 删除 11 处 backdrop-filter（可选）

### 风险点

- ⚠️ 去掉彩色强调后，状态指示（成功/错误/警告/进行中）的视觉区分需重新设计
- ⚠️ 照片对比中的 divider（当前用 brand-accent）需替代方案
- ⚠️ GPU VRAM 进度条的颜色层级需用灰度表达健康/警告/危险
