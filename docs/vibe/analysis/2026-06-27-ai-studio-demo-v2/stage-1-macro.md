# Stage 1 — Macro Understanding

**Run-ID:** `2026-06-27-ai-studio-demo-v2`
**Date:** 2026-06-27 21:50 (Asia/Shanghai)

---

## 1. 项目身份确认

| 维度 | 值 | 证据 |
|------|----|------|
| 名称 | AI Photo Studio 智能修图工作站 | `index.html:6` 标题 + `ai-photo-studio.design:230` |
| 类型 | **纯前端静态多页 Web 应用（demo）** | 6 个 HTML 入口，0 个后端，0 个 build 脚本 |
| 技术栈 | 原生 HTML + 原生 JS (IIFE 模块) + Tailwind CDN + Lucide + Canvas API | `pages/*.html:7-9` |
| 状态 | demo（非上线） | 用户原话 + 项目根 `ai-photo-studio-demo.zip` + `docs/vibe/` 14 个 run 全部为设计迭代分析 |

## 2. 文件系统地图

```
AI-studio-demo/                            (14,020 行源码)
├── index.html                              27 行  → 跳转至 projects.html
├── pages/                                  6 个 HTML 入口
│   ├── projects.html                      2562 行  (项目中心)
│   ├── culling.html                       1836 行  (智能选片)
│   ├── workflow.html                      1527 行  (批量工作流)
│   ├── arena.html                         1232 行  (照片去重)
│   ├── colorgrading.html                  1201 行  (AI 调色)
│   └── retouching.html                    1000 行  (照片精修)
├── partials/
│   └── project-shell.html                 169 行   (设计稿头部快照，未运行引入)
├── css/
│   ├── shell.css                          393 行   (Header / Tab / Footer 公共样式)
│   └── components.css                     347 行   (Toggle / Slider / Upload 等公共组件)
├── colors_and_type.css                    715 行   (Design Tokens：颜色/字体/间距/阴影)
├── js/
│   ├── constants.js                       128 行   (统一常量，frozen)
│   ├── data-bridge.js                     243 行   (跨页 sessionStorage 通信)
│   ├── state-manager.js                   704 行   (全局状态：持久化/订阅/Mock/同步)
│   ├── mock-data.js                       292 行   (152 张 mock + Arena 分组 + 旧 StudioState)
│   ├── error-handler.js                   222 行   (WorkflowError + 9 种 ErrorType)
│   ├── image-processor.js                 212 行   (Canvas 精修/调色/缩略图/扫描动画)
│   ├── ui-components.js                   569 行   (Toast/Progress/Modal/Spinner/Slider)
│   ├── page-logic.js                     1383 行   (5 个页面 init + 增强功能 dispatcher)
│   ├── modules/                           14 个业务引擎
│   │   ├── workflow-engine.js            21,876 B  (P0-P6 七阶段流水线)
│   │   ├── compare-view.js               38,852 B  (多图对比：分割/叠加/4宫格/Survey)
│   │   ├── client-gallery.js             29,703 B  (客户选片单文件 HTML 导出)
│   │   ├── shortcut-manager.js           26,741 B  (3 套快捷键方案 + 帮助面板)
│   │   ├── project-manager.js            19,106 B  (项目 CRUD + 状态机 + 回收站)
│   │   ├── exif-reader.js                14,124 B  (轻量 JPEG EXIF 解析 + LRU 缓存)
│   │   ├── watermark-tool.js             10,387 B  (文字/图片水印 + 9 宫格 + 平铺)
│   │   ├── arena-manager.js               9,591 B  (Arena 7 决策 + Undo/Redo)
│   │   ├── retouch-engine.js              8,440 B  (11 步精修管线)
│   │   ├── color-engine.js                7,871 B  (4 种调色算法 + 6 种预设)
│   │   ├── file-manager.js                7,981 B  (FS Access API + webkitdirectory 降级)
│   │   ├── culling-engine.js              7,981 B  (7 阶段管线 + 3 预设)
│   │   ├── reference-presets.js           8,004 B  (内置/自定义风格预设)
│   │   └── filter-sort.js                 6,385 B  (多维筛选 + 排序 + 预设)
│   ├── components/                        3 个 UI 组件
│   │   ├── batch-panel.js                12,430 B
│   │   ├── project-context.js             5,081 B
│   │   └── step-indicator.js              4,634 B
│   ├── enhance/                           3 个页面增强
│   │   ├── culling-enhance.js            16,639 B  (筛选面板 / EXIF / 对比按钮 / 快捷键)
│   │   ├── colorgrade-enhance.js          5,983 B  (预设库 + 快捷键)
│   │   └── workflow-enhance.js           20,261 B  (水印 + 客户选片 + 快捷键)
│   ├── pages/
│   │   └── projects-page.js              19,028 B
│   └── utils/
│       ├── image-data.js                  4,273 B  (统一图片数据格式)
│       └── project-images.js              3,443 B  (按项目返回图片库 src 列表)
├── assets/
│   ├── hero-studio-dark.jpg               工作室主视觉
│   ├── portrait-sample.jpg                人像样片
│   ├── wedding-scene.jpg                  婚礼场景
│   ├── samples/                           20 张真实样片 (2.6-6.6 MB/张)
│   └── projects/                          2 个客户项目目录
│       ├── event-2026-spring/             22 个子项
│       └── portrait-wang/                 22 个子项
├── 测试照片/                              22 张样片（备份）
├── ai-photo-studio.design                 5 页 + 3 图设计源（墨刀/即时格式）
├── generation-tree.json                   设计稿生成树元数据
├── orchestration-summary.json             编排摘要
├── .scripts/                              7 个工具脚本
├── .trae/                                 3 项（编辑器 metadata）
└── docs/
    ├── code-wiki/                         9 篇旧 wiki（即将被本次覆盖）
    ├── superpowers/                       历史记录
    └── vibe/                              14 个历史分析 run
        ├── analysis/                      多个历史 run
        ├── building-loop/                 9 项
        ├── designing-loop/                5 项
        ├── engineering-loop/              8 项
        └── testing-loop/                  11 项
```

**JS 总规模**：~300 KB / ~30 个文件 / 5,000+ 行

## 3. 6 页面 Shell 模板（重复结构）

每个 `pages/*.html` 第 26-120 行都是**完全相同的 Shell**：

```
┌─ shell-header (h-14, fixed top-0) ─────────────────────────────────┐
│  [📷 AI Photo Studio · 智能修图工作站]   [GPU: RTX 4090 8.2/24]  [中/EN] │
│         [ProjectContext Dropdown (hidden, JS 显示)]                │
├─ shell-tab-bar (fixed top-[56px], max-w container) ────────────────┤
│  [项目] [智能选片] [照片去重] [照片精修] [AI 调色] [批量工作流]    │
│                  ↑ 只有一个 .active（按当前页加）                   │
├─ main content（每页专属）                                            │
└─ footer（部分页面）                                                  │
```

**关键观察**：
- 6 页面复制粘贴 header + tab nav（~95 行 × 6 = 570 行纯复制）
- 仅通过 `class="shell-tab active"` 标记当前页 active 状态
- `data-tab-key` / `data-dom-id="tab-xxx"` 双重标识（部分保留向后兼容命名）
- 右侧 GPU badge 全部硬编码 `RTX 4090 / 8.2/24`（静态装饰）
- lang radio (中/EN) 视觉存在但**无 JS 行为**（只切换 checked，无 i18n 切换）

## 4. 模块依赖图（粗）

```
                  ┌──────────────────────────────────┐
                  │     page-logic.js (1383L)        │
                  │  (DOMContentLoaded → 5 page init) │
                  └──────────┬─────────────┬─────────┘
                             │             │
       ┌─────────────────────┼─────────────┼─────────────────────┐
       ▼                     ▼             ▼                     ▼
  ┌─────────┐         ┌──────────┐   ┌──────────┐          ┌──────────┐
  │ culling │         │  arena   │   │ retouch  │          │  color   │
  │ +enhance│         │  manager │   │  engine  │          │  engine  │
  └────┬────┘         └────┬─────┘   └────┬─────┘          └────┬─────┘
       │                   │              │                     │
       │   ┌───────────────┴──────────────┴─────────────────────┘
       │   │
       ▼   ▼
  ┌────────────────────────┐         ┌──────────────────────────────┐
  │  StateManager (704L)   │◀───────▶│ DataBridge (243L)            │
  │  - state               │         │  - sessionStorage PREFIX     │
  │  - subscribe/notify    │         │  - selectedImages/winners... │
  │  - persist (localStor) │         │  - cross-page navigate()     │
  │  - Undo/Redo stack     │         └──────────────────────────────┘
  │  - cross-page storage  │                      │
  │    event listener      │                      │
  └────────┬───────────────┘                      │
           │                                      │
           ▼                                      ▼
  ┌────────────────────────────────────────────────────────┐
  │           localStorage + sessionStorage                │
  │  (ai-studio-demo-state-v2, ai-studio_* 多键)            │
  └────────────────────────────────────────────────────────┘

  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
  │  mock-data.js    │  │ image-processor  │  │ ui-components.js │
  │  - 152 张 mock   │  │  - Canvas 精修   │  │  - Toast/Modal/  │
  │  - arena groups  │  │  - 8 种调色预设  │  │    Progress/Spin │
  │  - presets       │  │  - 扫描线动画    │  │  - Slider/数字动 │
  │  - 旧 StudioState│  │  - 批量处理模拟  │  │  - focus trap    │
  └──────────────────┘  └──────────────────┘  └──────────────────┘
            ▲                                          ▲
            │ 重复！（state-manager.js 也复制了一份）  │
            └──────────────────────────────────────────┘
                          ⚠ 重复数据

  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
  │  modules/        │  │  components/     │  │  enhance/        │
  │  (14 业务引擎)   │  │  (3 UI 组件)     │  │  (3 页面增强)    │
  │  project-manager │  │  batch-panel     │  │  culling-        │
  │  workflow-engine │  │  project-context │  │  colorgrade-     │
  │  watermark-tool  │  │  step-indicator  │  │  workflow-       │
  │  client-gallery  │  │                  │  │                  │
  │  exif-reader     │  │                  │  │                  │
  │  reference-      │  │                  │  │                  │
  │    presets       │  │                  │  │                  │
  │  filter-sort     │  │                  │  │                  │
  │  compare-view    │  │                  │  │                  │
  │  shortcut-manager│  │                  │  │                  │
  │  ...             │  │                  │  │                  │
  └──────────────────┘  └──────────────────┘  └──────────────────┘
```

**关键发现**：
- ⚠ **重复数据**：`mock-data.js` 的 `PRESETS` / `SAMPLE_IMAGES` 在 `state-manager.js` 中**完整复制了一份**（两边独立维护）
- ⚠ **重复旧状态**：`mock-data.js:153-281` 的 `StudioState` 是**老式 class-based 单例**，而 `state-manager.js` 是**新 IIFE 模块** — 两者并存，新代码优先用 StateManager
- 8 个顶层 js 文件 + 30 个子模块全部用 `window.*` 挂全局，无 ESM import/export
- 跨页数据靠 `DataBridge` (sessionStorage)，跨标签页同步靠 `storage` event

## 5. 技术栈确认

| 类别 | 选型 | 版本/来源 | 证据 |
|------|------|----------|------|
| HTML | HTML5 | 静态多页 | `index.html`, `pages/*.html` |
| CSS | 原生 CSS + CSS Custom Properties (设计 token) | 715 行 token | `colors_and_type.css` |
| CSS 框架 | Tailwind CSS 4.x via CDN | `@tailwindcss/browser@4.3.1` | `pages/*.html:8` |
| 图标 | Lucide static SVG | `1.8.0` (unpkg) | `pages/*.html:9` |
| 字体 | Outfit + JetBrains Mono | Google Fonts | `colors_and_type.css:47-48` |
| JS | 原生 ES2020+ | IIFE 模块 + window 全局 | `js/**` |
| 状态管理 | 自研 StateManager + localStorage | 704 行 | `js/state-manager.js` |
| 跨页通信 | DataBridge (sessionStorage) + storage event | 243 行 | `js/data-bridge.js` |
| 图像处理 | Canvas API + CSS Filter | 原生 | `js/image-processor.js` |
| 文件访问 | File System Access API + webkitdirectory fallback | 原生 | `js/modules/file-manager.js` |
| 构建工具 | **无** | 直接 `index.html` 打开或 http-server | — |
| 包管理 | **无**（无 package.json） | — | `find . -name "package.json" -maxdepth 2` 不存在 |
| 测试 | **无** | — | 无 `test/` 目录 |
| CI/CD | **无** | — | 无 `.github/` |

## 6. 设计系统（前端核心）

来自 `colors_and_type.css`：

| 类别 | 关键值 | 用途 |
|------|--------|------|
| **Brand Accent** | `#d97757` 暖珊瑚 | 主操作、激活态、tab active 下划线 |
| **Brand Dark** | `#141413` | 顶栏 / Header / footer bg |
| **Brand Light** | `#faf9f5` | 主文字色 / bg-surface（页面背景） |
| **Brand Green** | `#788c5d` | 辅助语义（成功状态 / event 预设） |
| **Brand Blue** | `#6a9bcc` | 辅助语义（portrait 预设） |
| **State** | danger #c0392b, warning #d4a147, info #6a9bcc | 状态色 |
| **Surface** | primary/secondary/tertiary/elevated 四级 | 层次 |
| **Text** | primary/secondary/tertiary/on-surface | 4 级对比 |
| **Border** | default/subtle/strong/accent | 4 级边框 |
| **Font Primary** | Outfit (Google Fonts) | 主字体 |
| **Font Mono** | JetBrains Mono / Fira Code | 数字 / 参数 |
| **Spacing** | 1/2/3/4/5/6/8/10/12/16/20 rem | 11 级 spacing scale |
| **Radius** | sm/md/lg/pill | 圆角 |
| **Shadow** | sm/md/lg/xl | 4 级阴影 |
| **Motion** | fast/normal/slow + cubic-bezier | 动效 |

## 7. 业务全景（先记轮廓，Stage 3 细化）

```
                          ┌──────────────────────────┐
                          │   Projects (2562L)       │
                          │   项目中心 / 列表 / CRUD  │
                          └────────────┬─────────────┘
                                       │ (setCurrentProject)
                                       ▼
   ┌────────────┐  7 阶段管线  ┌────────────┐
   │  Culling   │──AI 选片────▶│   152 张   │  presets: wedding/portrait/event
   │  选片      │              │   mock     │
   └─────┬──────┘              └────────────┘
         │ (selectedImages)
         ▼
   ┌────────────┐  4 张/组对决  ┌────────────┐
   │   Arena    │──7 种决策───▶│  winners   │
   │   去重     │  Undo/Redo   │            │
   └─────┬──────┘              └────────────┘
         │ (winners)
         ▼
   ┌────────────┐  11 步管线  ┌────────────┐
   │  Retouch   │──精修参数──▶│ 精修结果   │
   │  精修      │  Canvas 实时 │  (compare) │
   └─────┬──────┘              └────────────┘
         │ (retouched)
         ▼
   ┌────────────┐  5 种算法   ┌────────────┐
   │   Color    │──LUT 导出──▶│ 最终成片   │
   │   调色     │  ROI 蒙版   │            │
   └─────┬──────┘              └────────────┘
         │
         ├──── 手动流：每步独立操作（可单步进入）
         │
         └──── 自动流（workflow.html 1527L）：一键 7 阶段
              P0 扫描 → P1 选片 → P2 Arena → P3 解码
              → P4 精修 → P5 调色 → P6 渲染 → LUT 导出
```

## 8. 启动方式

```bash
# 1. 直接打开（部分 API 受限）
open /Users/blacksheep/AI/AI-studio-demo/index.html
# 浏览器自动 0 秒跳转至 pages/projects.html

# 2. 推荐：本地 http server（File System Access API 才能工作）
cd /Users/blacksheep/AI/AI-studio-demo
python3 -m http.server 8080
# → http://localhost:8080/
# → http://localhost:8080/pages/projects.html

# 入口：projects.html (因为 index.html 只做 0s 跳转)
```

## 9. 宏观认知评分

| 已读 | 数量 | 应读 | 覆盖率 |
|------|------|------|--------|
| index.html | 1 | 1 | 100% |
| pages/*.html 入口段 | 6 | 6 | 100% (已读前 120 行) |
| 顶层 js | 8 | 8 | 100% (全读) |
| modules/* 入口段 | 14 | 14 | 100% (前 50-100 行) |
| enhance/* 入口段 | 3 | 3 | 100% (前 50 行) |
| components/* 入口段 | 3 | 3 | 100% (前 50 行) |
| utils/* | 2 | 2 | 100% (前 50 行) |
| pages/projects-page.js | 1 | 1 | 100% (前 50 行) |
| css | 2 | 2 | 100% (全读) |
| design tokens | 1 | 1 | 100% (前 80 行) |
| design 源 | 1 | 1 | 100% |
| **合计** | **41** | **41** | **100%** |

**Stage 1 评分 = (41/41) × 100 = 100**

---

## 10. 关键发现（供 Stage 3 验证）

- ⚠ **3 套并存的"状态"系统**：`StateManager`（新） + `DataBridge`（跨页） + `StudioState`（旧，mock-data.js 里）
- ⚠ **mock-data 重复**：PRESETS/SAMPLE_IMAGES 在 mock-data.js 和 state-manager.js 各有一份
- ⚠ **6 页面 shell 重复 570 行**：未抽取到 partial
- ⚠ **partials/project-shell.html 存在但未使用**：设计稿早期产物？
- ⚠ **GPU badge 硬编码**：每个页面都写死 `RTX 4090 8.2/24`（静态装饰，无 JS）
- ⚠ **lang radio 视觉有、行为无**：中/EN 切换不会触发 i18n
- ⚠ **Cross-page sync**：用 `storage` event 实现跨 tab 同步（`state-manager.js:617-627`）
- ⚠ **Tailwind v4 CDN**：`@tailwindcss/browser@4.3.1` — 不是生产模式（开发用）
- ⚠ **6 个不同 active 命名**：`data-dom-id="tab-culling"` / `tab-culling-back-2` / `tab-culling-back` 等多种命名规则共存，**可能是设计稿的边线映射遗留**
