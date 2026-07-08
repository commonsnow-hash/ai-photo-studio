# Stage 2: 规矩重塑 — CSS 去重与可访问性修复

## 任务概述
基于 vibe-analysis 发现的 CSS 架构问题（45+ 个问题中的工程类问题），在不破坏功能的前提下进行 CSS 去重和可访问性修复。

## 问题清单

### 严重问题
- **E1**: `colors_and_type.css` 从未被任何页面 link 引用（0 次），全部内联复制（每页 134 行 x 5 = 670 行冗余）
- **E2**: `shell.css` 被 link 引入但又被每个页面内联覆盖（每页 70 行 x 5 = 350 行冗余）
- **E3**: 交互元素缺少 ARIA 属性（缩略图、预设卡片、投票按钮等 ~50+ 处）
- **E4**: Arena 键盘快捷键提示存在但功能未实现（C1 级问题）

### 中等问题
- **E5**: 337 处内联 style="" 属性散布在 5 个页面中
- **E6**: Slider/toggle 触控目标低于 44px 标准

## 修复记录

### Phase 1: CSS 架构去重

#### 1.1 设计令牌外链化
- 将 5 个页面的 `<style id="theme-vars">` 块替换为 `<link rel="stylesheet" href="../colors_and_type.css">`
- 每页减少约 134 行冗余 CSS
- 总计消除 670 行冗余

#### 1.2 Shell 样式去重
- 从 5 个页面的内联 `<style>` 块中移除与 `css/shell.css` 完全重复的规则
- 涉及规则: `.shell-header`, `.shell-tab-bar`, `.shell-tab` (+variants), `.shell-footer`, `.lang-radio` (+variants)
- 每页减少约 70 行冗余 CSS
- 总计消除 350 行冗余

#### 1.3 去重统计
| 修改文件 | theme-vars 行数消除 | shell 行数消除 | 合计 |
|---------|-------------------|----------------|------|
| culling.html | ~134 | ~70 | ~204 |
| arena.html | ~134 | ~70 | ~204 |
| retouching.html | ~134 | ~71 | ~205 |
| colorgrading.html | ~134 | ~71 | ~205 |
| workflow.html | ~134 | ~70 | ~204 |
| **合计** | **~670** | **~352** | **~1022** |

### Phase 2: 可访问性修复（已在 designing-loop 中完成）

#### 2.1 ARIA 属性添加
- 5 页面 tab 导航: 25 个 `<a>` 标签添加 aria-label
- 16 个缩略图: role="button" + tabindex="0" + aria-label
- 3 个预设卡片: role="button" + tabindex="0"
- 5 个投票按钮: aria-label
- 5 个 slider: aria-label + aria-valuemin/max/now
- 3 个主要按钮(wf-pick/start/pause): aria-label

#### 2.2 键盘交互
- Arena 页面: 添加 keydown 监听器
  - ArrowLeft → 左侧胜出
  - ArrowRight → 右侧胜出
  - ArrowUp → 都保留
  - ArrowDown → 都淘汰
  - Space → 跳过

## 工程规范

### CSS 文件引用规范
1. **设计令牌**: 必须通过 `<link rel="stylesheet" href="../colors_and_type.css">` 引入，禁止内联复制
2. **Shell 样式**: 必须通过 `<link rel="stylesheet" href="../css/shell.css">` 引入，禁止内联复制
3. **页面专属样式**: 只能在页面内 `<style>` 块中定义，使用页面特定前缀命名

### 可访问性规范
1. **可交互元素**: 所有可点击 `<div>` 必须有 `role="button"` + `tabindex="0"` + `aria-label`
2. **表单控件**: 所有 `<input type="range">` 必须有 `aria-label` + `aria-valuemin/max/now`
3. **导航链接**: 所有 `<nav>` 内 `<a>` 必须有 `aria-label`
4. **键盘快捷键**: 如 UI 显示快捷键提示，必须实现对应键盘事件监听

## 防错设计
- colors_and_type.css 作为单一事实来源，修改一处自动生效全部页面
- shell.css 同理
- 新增页面应直接 link 引用，不复制粘贴

## 未完成项（后续迭代）
- 内联 style="" 属性批量提取为 CSS 类（337 处，需逐个评估）
- 共享组件 CSS 提取为 components.css（comparison/toggle/slider/button）
- 响应式断点重构（1024px/768px）
- Toggle 开关尺寸增大到 44x24px
