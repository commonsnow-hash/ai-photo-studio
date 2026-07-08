# 04 - UI Shell 与前端设计系统

> **范围：** 6 页面共用 Shell、Header、Tab Bar、主题系统、设计 Token

---

## 1. 6 页面 Shell 结构

每个 `pages/*.html` 头部 ~95 行完全相同的代码（**未抽取到 partial**）：

```html
<!DOCTYPE html>
<html lang="zh-CN" class="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>智能选片 - AI Photo Studio</title>
  <link rel="stylesheet" href="../colors_and_type.css">
  <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.3.1/dist/index.global.js"></script>
  <script src="https://unpkg.com/lucide@1.8.0/dist/umd/lucide.min.js"></script>
  <style type="text/tailwindcss">
    @theme inline {
      --color-primary: var(--bg-primary);
      --color-secondary: var(--bg-secondary);
    }
    @layer base {
      body { background: var(--bg-surface); color: var(--bg-foreground); }
      td, th { @apply break-words; word-break: break-all; word-break: auto-phrase; }
      th { @apply whitespace-nowrap; }
    }
  </style>
  <link rel="stylesheet" href="../css/shell.css">
  <link rel="stylesheet" href="../css/components.css">  <!-- 部分页面 -->
</head>

<body>
  <!-- ===== HEADER (fixed top bar) ===== -->
  <header class="shell-header fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6">
    <!-- Left: App title -->
    <div class="flex items-center gap-3">
      <div class="flex items-center gap-2">
        <svg class="w-5 h-5 text-brand-accent" ...>📷</svg>
        <span class="text-base font-semibold tracking-tight text-primary-font">AI Photo Studio</span>
      </div>
      <span class="text-xs font-normal text-tertiary-font">智能修图工作站</span>
      <div id="projectContext" class="hidden project-context-dropdown">
        <!-- 项目下拉（JS 填充） -->
      </div>
    </div>
    <!-- Center: Device info badge (硬编码 GPU: RTX 4090) -->
    <div class="hidden md:flex items-center">
      <div class="gpu-badge ...">
        <span>GPU: RTX 4090</span>
        <div class="gpu-vram-bar">...</div>
        <span>8.2/24</span>
      </div>
    </div>
    <!-- Right: Language toggle (中/EN，无 JS) -->
    <div class="lang-radio flex items-center gap-1">
      <input type="radio" name="lang" id="lang-zh" value="zh" checked>
      <label for="lang-zh">中文</label>
      <input type="radio" name="lang" id="lang-en" value="en">
      <label for="lang-en">EN</label>
    </div>
  </header>

  <!-- ===== TAB NAVIGATION BAR ===== -->
  <nav class="shell-tab-bar fixed top-[56px] left-0 right-0 z-40 flex items-center px-6">
    <a href="projects.html" class="shell-tab" data-tab-key="projects">📁 项目</a>
    <a href="culling.html" class="shell-tab active" data-tab-key="culling">👁 智能选片</a>
    <a href="arena.html" class="shell-tab" data-tab-key="arena">▦ 照片去重</a>
    <a href="retouching.html" class="shell-tab" data-tab-key="retouching">✨ 照片精修</a>
    <a href="colorgrading.html" class="shell-tab" data-tab-key="colorgrading">🎨 AI 调色</a>
    <a href="workflow.html" class="shell-tab" data-tab-key="workflow">⚡ 批量工作流</a>
  </nav>

  <main>
    <!-- 每页专属内容 -->
  </main>
</body>
```

### 1.1 重复度量化

| 元素 | 行数 | 重复页面数 | 总重复 |
|------|------|----------|--------|
| `<head>` 块 | ~22 | 6 | 132 |
| `<header>` | ~67 | 6 | 402 |
| `<nav>` tab bar | ~26 | 6 | 156 |
| **小计** | | | **~690 行** |

> ⚠ **DRY 严重违反**：690 行纯复制。`partials/project-shell.html` 存在但**未运行引入**。

### 1.2 Active Tab 命名

各页面给"当前 tab"加 `.active` 类，并保留 `data-dom-id="tab-xxx"` 字段（设计稿边线映射）：

| 页面 | 当前 active tab | data-dom-id |
|------|---------------|-------------|
| projects.html | projects | (无) |
| culling.html | culling | `tab-culling` |
| arena.html | arena | (无) |
| retouching.html | retouching | (无) |
| colorgrading.html | colorgrading | (无) |
| workflow.html | workflow | (无) |

> ⚠ **命名不一致**：`tab-culling` (有后缀)、`tab-culling-back-2` / `tab-culling-back-3` / `tab-culling-back-4`（设计稿反向边线 ID）— 散落 HTML 但**0 JS 引用**

---

## 2. 设计系统（Design Tokens）

**位置**：`colors_and_type.css` (715 行)

### 2.1 Brand Colors

| Token | Hex | 用途 |
|-------|-----|------|
| `--brand-dark` | `#141413` | 主背景 / Header |
| `--brand-light` | `#faf9f5` | 主文字 / 浅背景 |
| `--brand-accent` | `#d97757` | **主操作色**（暖珊瑚） |
| `--brand-accent-light` | `#e08565` | accent hover |
| `--brand-green` | `#788c5d` | 成功 / event 预设 |
| `--brand-green-light` | `#879a6e` | green hover |
| `--brand-blue` | `#6a9bcc` | 辅助 / portrait 预设 |
| `--color-danger` | `#c0392b` | 错误 / 删除 |
| `--color-danger-light` | `#d04535` | danger hover |
| `--color-warning` | `#d4a147` | 警告 |

### 2.2 Surface & Background

| Token | Hex | 用途 |
|-------|-----|------|
| `--bg-primary` | `#141413` | 顶层背景（Header / footer） |
| `--bg-secondary` | `#1e1e1c` | 卡片 / 模态 |
| `--bg-tertiary` | `#2a2a27` | 浮层 / 激活态 |
| `--bg-elevated` | `#333330` | 高亮层 |
| `--bg-surface` | `#faf9f5` | **页面 body 背景**（浅色！） |
| `--bg-surface-secondary` | `#f0efe9` | 浅色次级 |
| `--bg-overlay` | `rgba(20, 20, 19, 0.85)` | 模态遮罩 |

> 💡 **设计模式**：**暗 Header + 浅 body 分层**，对比鲜明但统一 token。

### 2.3 Text

| Token | Hex | 用途 |
|-------|-----|------|
| `--text-primary` | `#faf9f5` | 主文字（暗 bg 上） |
| `--text-secondary` | `#a8a7a0` | 次文字 |
| `--text-tertiary` | `#8a8985` | 辅助文字 |
| `--text-on-surface` | `#141413` | 浅 bg 上主文字 |
| `--text-on-surface-secondary` | `#4a4a46` | 浅 bg 上次文字 |
| `--text-accent` | `#d97757` | 强调文字 |

### 2.4 Borders

| Token | Hex | 用途 |
|-------|-----|------|
| `--border-default` | `#333330` | 默认边框 |
| `--border-subtle` | `#2a2a27` | 弱化边框 |
| `--border-strong` | `#4a4a46` | 加粗边框 |
| `--border-accent` | `#d97757` | accent 边框 |

### 2.5 State Colors

| Token | Hex | 用途 |
|-------|-----|------|
| `--state-success` | `#788c5d` | 成功（与 brand-green 同） |
| `--state-warning` | `#d4a147` | 警告（与 color-warning 同） |
| `--state-error` | `#c0392b` | 错误（与 color-danger 同） |
| `--state-info` | `#6a9bcc` | 信息（与 brand-blue 同） |

### 2.6 Typography

```css
--font-primary: 'Outfit', system-ui, -apple-system, sans-serif;
--font-mono: 'JetBrains Mono', 'Fira Code', monospace;

--text-xs: 0.75rem;     /* 12px */
--text-sm: 0.875rem;    /* 14px */
--text-base: 1rem;      /* 16px */
--text-lg: 1.125rem;    /* 18px */
--text-xl: 1.25rem;     /* 20px */
--text-2xl: 1.5rem;     /* 24px */
--text-3xl: 1.875rem;   /* 30px */
--text-4xl: 2.25rem;    /* 36px */

--leading-tight: 1.25;
--leading-normal: 1.5;
--leading-relaxed: 1.625;

--font-weight-normal: 400;
--font-weight-medium: 500;
--font-weight-semibold: 600;
--font-weight-bold: 700;
```

### 2.7 Spacing

```
--space-1: 0.25rem  (4px)
--space-2: 0.5rem   (8px)
--space-3: 0.75rem  (12px)
--space-4: 1rem     (16px)
--space-5: 1.25rem  (20px)
--space-6: 1.5rem   (24px)
--space-8: 2rem     (32px)
--space-10: 2.5rem  (40px)
--space-12: 3rem    (48px)
--space-16: 4rem    (64px)
--space-20: 5rem    (80px)
```

### 2.8 Radius / Shadow / Motion

```css
--radius-sm: 4px;
--radius-md: 8px;
--radius-lg: 12px;
--radius-pill: 9999px;

--shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.05);
--shadow-md: 0 4px 6px rgba(0, 0, 0, 0.1);
--shadow-lg: 0 10px 15px rgba(0, 0, 0, 0.1);
--shadow-xl: 0 20px 25px rgba(0, 0, 0, 0.15);

--transition-fast: 150ms cubic-bezier(0.4, 0, 0.2, 1);
--transition-normal: 250ms cubic-bezier(0.4, 0, 0.2, 1);
--transition-slow: 400ms cubic-bezier(0.4, 0, 0.2, 1);

--focus-ring: 0 0 0 2px var(--brand-accent);
```

---

## 3. shell.css（公共布局样式，393 行）

### 3.1 关键样式块

| 行号 | 类别 | 内容 |
|------|------|------|
| 1-10 | 注释 | 头部说明 |
| 12-25 | 工具 | `.no-scrollbar` 隐藏滚动条 |
| 27-35 | 工具 | `[data-icon]` SVG mask |
| 38-110 | Header | `.shell-header` / `.project-context-*` |
| 112-180 | Tab Bar | `.shell-tab-bar` / `.shell-tab` / `.active` |
| 180-260 | 主区域 | 主布局 / 容器 |
| 260-320 | Footer | 底部布局 |
| 320-393 | 工具类 | 自定义滚动条 / 暗色适配 |

### 3.2 Tab Bar Active 样式

```css
.shell-tab {
  position: relative;
  padding: 14px 18px;
  font-size: var(--text-sm);
  color: var(--text-secondary);
  border-bottom: 2px solid transparent;
  transition: all var(--transition-fast);
}

.shell-tab:hover {
  color: var(--text-primary);
  background: var(--bg-tertiary);
}

.shell-tab.active {
  color: var(--brand-accent);
  border-bottom-color: var(--brand-accent);
}
```

**视觉**：底部 2px 暖珊瑚下划线 = 选中态

### 3.3 Project Context 下拉菜单

```css
.shell-header .project-context-menu {
  position: absolute;
  top: 100%;
  left: 0;
  margin-top: 8px;
  width: 288px;
  border-radius: 12px;
  background: var(--bg-secondary);
  border: 1px solid var(--border-default);
  box-shadow: var(--shadow-xl);
  /* 玻璃拟态：backdrop-filter: blur(20px) */
  opacity: 0;
  visibility: hidden;
  transform: translateY(-8px) scale(0.97);
  transform-origin: top left;
  transition: all 200ms cubic-bezier(0.4, 0, 0.2, 1);
}

.shell-header .project-context-menu.open {
  opacity: 1;
  visibility: visible;
  transform: translateY(0) scale(1);
}
```

---

## 4. components.css（公共组件样式，347 行）

### 4.1 关键组件

| 组件 | 行号 | 用途 |
|------|------|------|
| `.section-title` | 7-15 | 小节标题（uppercase + letter-spacing） |
| `.upload-zone` | 17-32 | 拖拽上传区（dashed border） |
| `.toggle-row` / `.toggle-switch` / `.toggle-track` / `.toggle-knob` | 34-91 | 开关 |
| `.slider-row` / `.slider-header` / `.slider-name` / `.slider-value` | 93-120 | 滑块标签 |
| `.param-slider` | 122-170 | 滑块本体（带 focus ring） |
| `.detail-card` | 172-200 | 详情卡片（精修/调色参数面板） |
| `.batch-list` / `.batch-item` | 202-260 | 批量列表 |
| `.progress-pill` | 262-310 | 进度药丸 |
| `.info-pill` | 312-347 | 信息药丸 |

### 4.2 Focus Ring 统一

```css
.toggle-switch:focus-within,
.param-slider:focus,
.detail-card:focus-within,
.batch-item:focus-within {
  outline: var(--focus-ring, 0 0 0 2px var(--brand-accent));
  outline-offset: 2px;
}
```

**优点**：用 CSS var `--focus-ring` 统一管理，未来调色一处改全处改。

---

## 5. Tailwind 4.3.1 配置

### 5.1 CDN 方式

```html
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.3.1/dist/index.global.js"></script>
```

**说明**：
- `browser@4.x` 是 Tailwind 4 的**浏览器版**（无构建步骤）
- **实时编译**：每次刷新页面，浏览器重新扫描 class 字符串生成 CSS
- **不适合生产**（生产应构建成 .css 文件）

### 5.2 inline 配置

```html
<style type="text/tailwindcss">
  @theme inline {
    --color-primary: var(--bg-primary);
    --color-secondary: var(--bg-secondary);
  }
  @layer base {
    body { background: var(--bg-surface); color: var(--bg-foreground); }
    td, th { @apply break-words; word-break: break-all; word-break: auto-phrase; }
    th { @apply whitespace-nowrap; }
  }
</style>
```

**作用**：
- 把 `colors_and_type.css` 的 token 桥接到 Tailwind v4 的 `@theme`
- 让 Tailwind utility class 能用 `bg-primary` / `text-secondary` 等

### 5.3 实际使用 utility 例子（culling.html:41-66）

```html
<header class="shell-header fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6">
  <div class="flex items-center gap-3">
    <div class="flex items-center gap-2">
      <svg class="w-5 h-5 text-brand-accent" ...>📷</svg>
      <span class="text-base font-semibold tracking-tight text-primary-font">AI Photo Studio</span>
    </div>
```

**混合策略**：
- `shell-header`（自定义 class）+ `flex` `items-center`（Tailwind utility）+ `text-primary-font`（自定义 token）
- 比纯 CSS 灵活，比纯 Tailwind 克制

---

## 6. 图标系统

**Lucide v1.8.0 via CDN**（unpkg）

### 6.1 6 个 tab 图标（inline SVG）

| Tab | 图标（简化） |
|-----|------|
| 项目 | `<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>` 文件夹 |
| 智能选片 | `<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>` 眼睛 |
| 照片去重 | `<rect x="3" y="3" width="7" height="7" rx="1"/>` 4 宫格 |
| 照片精修 | `<path d="M12 3l1.912 5.813a2 2 0 001.275 1.275L21 12l-5.813 1.912a2 2 0 00-1.275 1.275L12 21l-1.912-5.813a2 2 0 00-1.275-1.275L3 12l5.813-1.912a2 2 0 001.275 1.275L12 3z"/>` 闪光 |
| AI 调色 | `<circle .../>...` 调色板 |
| 批量工作流 | `<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>` 闪电 |

### 6.2 其他图标

- **Toast 图标**（ui-components.js:15-20）：success/warning/error/info 各一
- **项目下拉**（pages HTML）：文件夹、管理
- **GPU badge**（pages HTML）：GPU 芯片

**统一规范**：24x24 viewBox，stroke 2px，currentColor（颜色由 CSS 控制）

---

## 7. Header 三件套

### 7.1 Project Context（下拉项目切换器）

**位置**：Header 左侧，标题之后
**组件**：`js/components/project-context.js` (5,081 B)

```html
<div id="projectContext" class="hidden project-context-dropdown">
  <button id="projectContextBtn" class="project-context-trigger">
    <div class="project-context-name-badge">
      <span class="project-context-name">当前项目</span>
      <span id="projectContextStatus" class="project-context-status status-active">进行中</span>
    </div>
    <svg>▼</svg>
  </button>
  <div id="projectContextMenu" class="project-context-menu">
    <div class="project-context-menu-header">
      <span>最近项目</span>
    </div>
    <div id="recentProjectsList" class="project-context-menu-list">
      <!-- JS 填充 -->
    </div>
    <div class="project-context-menu-footer">
      <button id="manageAllProjectsBtn">
        <svg>📁</svg> 管理所有项目
      </button>
    </div>
  </div>
</div>
```

**行为**：
- 默认 hidden，JS 初始化后显示
- 显示当前项目名 + 状态徽章
- 点击展开下拉：最近项目列表 + "管理所有项目"入口
- 监听 `storage` event 实时同步

### 7.2 GPU Badge（设备信息）

```html
<div class="gpu-badge flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium">
  <svg class="w-3.5 h-3.5 text-brand-green">GPU</svg>
  <span>GPU: RTX 4090</span>
  <div class="gpu-vram-bar" style="width: 48px; height: 4px;">
    <div class="gpu-vram-fill" style="width: 34%;"></div>
  </div>
  <span style="color: var(--text-tertiary); font-family: var(--font-mono); font-size: 10px;">8.2/24</span>
</div>
```

**现实**：
- ⚠ **完全硬编码**：`RTX 4090`、`34%`、`8.2/24` 都是字符串
- ⚠ **无 JS 引用**：`gpu-vram-fill` / `gpu-vram-bar` 0 个 grep 命中
- 设计意图：暗示"专业 GPU 加速"，但**实际上是纯装饰**

### 7.3 Language Toggle（中/EN）

```html
<div class="lang-radio flex items-center gap-1">
  <input type="radio" name="lang" id="lang-zh" value="zh" checked>
  <label for="lang-zh">中文</label>
  <input type="radio" name="lang" id="lang-en" value="en">
  <label for="lang-en">EN</label>
</div>
```

**现实**：
- ⚠ **无 JS 监听**：`lang-zh` / `lang-en` 0 个 grep 命中（除 HTML 自身）
- ⚠ **无 i18n 切换**：项目全程中文，无翻译表
- 设计意图：暗示"国际化能力"，但**目前是 placeholder**

---

## 8. 资源

### 8.1 字体

```css
--font-primary: 'Outfit', system-ui, -apple-system, sans-serif;
--font-mono: 'JetBrains Mono', 'Fira Code', monospace;
```

Outfit 是 Google Fonts 的 modern sans-serif（2021 上线），**与暖珊瑚色配合现代感强**。

### 8.2 真实摄影样片

`assets/samples/photo-01.png` ~ `photo-20.png`（20 张）

| 文件 | 大小 | 评估 |
|------|------|------|
| photo-01.png | 2.8 MB | 4000×6000 高清 |
| photo-10.png | 6.6 MB | 最大 |
| 平均 | 3 MB | — |

**价值**：用真实摄影作品（不用 stock 假图），让 demo 看起来"真"。

### 8.3 Hero 图片

- `assets/hero-studio-dark.jpg` (200KB) 工作室暗色主视觉
- `assets/portrait-sample.jpg` (193KB) 人像样片
- `assets/wedding-scene.jpg` (267KB) 婚礼场景

> 设计稿 `ai-photo-studio.design` 引用了这 3 张图（`devMetadata.imageSrc`）

---

## 9. Shell 评价

| 维度 | 评分 | 评语 |
|------|------|------|
| **设计 token 完整性** | ⭐⭐⭐⭐⭐ | 715 行 token，覆盖 color/font/spacing/radius/shadow/motion |
| **Token 应用彻底性** | ⭐⭐⭐ | shell.css 90% / components.css 85% / HTML 内联 30% |
| **DRY** | ⭐ | 6 页面 shell 重复 690 行 |
| **tab 一致性** | ⭐⭐⭐ | active 样式一致，但 data-dom-id 命名混乱 |
| **空占位** | ⭐⭐ | GPU badge 和 lang radio 是纯装饰 |
| **主题清晰** | ⭐⭐⭐⭐⭐ | 暗 header + 浅 body 分层非常专业 |
| **动效克制** | ⭐⭐⭐⭐ | 200-300ms cubic-bezier 不过度 |
| **图标规范** | ⭐⭐⭐⭐ | 24x24 / 2px stroke / currentColor 一致 |

---

## 10. 改进建议（Shell 层）

| 优先级 | 改进 | 工作量 | 收益 |
|--------|------|--------|------|
| 🔴 P0 | 抽 shell 到 `partials/shell.html` + JS include | 中 | 删 690 行重复 |
| 🔴 P0 | GPU badge 接入 `navigator.gpu` 或显示"本地模式" | 小 | 真实化 |
| 🟡 P1 | lang radio 接 i18next 或至少 console.log 切换 | 小 | 完整性 |
| 🟡 P1 | 删 `data-dom-id` 残留 | 极小 | 清洁度 |
| 🟢 P2 | HTML 内联 hex 改为 `var(--xxx)` | 中 | token 一致性 |
| 🟢 P2 | 加暗/亮主题切换（基于 prefers-color-scheme） | 中 | 现代化 |
