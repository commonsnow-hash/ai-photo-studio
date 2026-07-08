# 08 - 决策日志（ADR）

> **范围：** 项目关键架构决策的"为什么"记录

---

## 什么是 ADR？

**ADR** (Architecture Decision Record) 记录**重大架构决策**的：
1. **Context** — 背景与约束
2. **Decision** — 决策内容
3. **Consequences** — 后果（正/负）

ADR 回答"为什么这样设计"，不是"怎么用"。

---

## ADR-001：IIFE + window.\* 而非 ESM

### Context

- 纯前端静态多页 demo
- 无构建工具链（无 webpack/vite/rollup）
- 6 页面共享多个模块
- 团队规模小

### Decision

所有 JS 模块用 **IIFE（立即调用函数表达式）** 包裹私有 state，通过 `window.*` 挂公共 API。

```js
const StateManager = (() => {
  let state = {};
  // ...
  return { get, set, subscribe, ... };
})();
window.StateManager = StateManager;
```

### Consequences

**正面**：
- 零构建、零依赖
- 直接 `<script>` 引入
- 适合 demo / 静态部署

**负面**：
- 全局命名空间污染（30 个 window.* 变量）
- 加载顺序敏感
- 缓存破坏 `?v=20260627-X` 手动管理
- 无 tree-shaking

### Alternatives Considered

| 方案 | 拒绝原因 |
|------|---------|
| ESM (import/export) | 需要构建工具 |
| CommonJS (require) | 浏览器原生不支持 |
| AMD (requirejs) | 已过时 |

---

## ADR-002：6 HTML 而非单页 SPA

### Context

- 6 个功能页面（projects / culling / arena / retouching / color / workflow）
- 共享 shell（Header / Tab Bar / Footer）
- 业务上**用户**经常**在页面间跳转**（如从选片到去重）

### Decision

拆成 **6 个独立 HTML 页面**，共享同一 shell 模板（手写复制 690 行），跨页数据走 `sessionStorage` (DataBridge)。

### Consequences

**正面**：
- 单页加载小（每个 page 50-100KB JS）
- 浏览器后退/前进工作自然
- 跨页数据不污染单页 state

**负面**：
- **shell 复制 690 行**（最大架构债）
- 加载顺序敏感（5 阶段）
- `partials/project-shell.html` 抽 partial 失败

### Alternatives Considered

| 方案 | 拒绝原因 |
|------|---------|
| 单页 SPA (hash router) | 团队规模小 + demo 阶段没必要 |
| 单页 SPA (history router) | 同上 |
| Web Component | 引入额外学习成本 |

---

## ADR-003：localStorage 作主存储（无 IndexedDB）

### Context

- 数据量：~80KB（152 张图 ID + 元数据 + 配置）
- 无后端
- 跨页同步需求

### Decision

用 **localStorage**（核心状态 / 配置） + **sessionStorage**（跨页数据流）。

### Consequences

**正面**：
- API 简单（同步）
- 5MB 配额够用
- storage event 跨 tab 同步免费送

**负面**：
- 5MB 上限（不适合图片）
- 同步阻塞（写入 100KB 卡 10ms）
- 无 schema 校验
- 无加密
- 无事务

### Alternatives Considered

| 方案 | 拒绝原因 |
|------|---------|
| IndexedDB | 异步 API 复杂，demo 阶段没必要 |
| WebSQL | 已废弃 |
| File System Access API | 需用户每次授权，UX 差 |

---

## ADR-004：Tailwind CDN 而非构建后 CSS

### Context

- 6 页面共享 utility class
- 设计 token 已在 `colors_and_type.css` 定义（715 行）
- 无构建工具

### Decision

用 **Tailwind CSS 4.3.1 浏览器版**（CDN 实时编译），通过 `<style type="text/tailwindcss">` 内联 `@theme` 桥接设计 token。

```html
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.3.1/dist/index.global.js"></script>
<style type="text/tailwindcss">
  @theme inline {
    --color-primary: var(--bg-primary);
    --color-secondary: var(--bg-secondary);
  }
</style>
```

### Consequences

**正面**：
- 零构建
- 实时编译（改 class 即生效）
- 与设计 token 桥接（`bg-primary` 等）

**负面**：
- **首次加载慢**（CDN + 实时编译）
- 每次刷新重新编译
- 不适合生产（应构建成 .css）

### Alternatives Considered

| 方案 | 拒绝原因 |
|------|---------|
| Vite 构建 | 团队规模小 + 改动成本 |
| PostCSS 单独 | 配置复杂 |
| 纯 CSS（无 utility） | 写 utility 重复 |

---

## ADR-005：StateManager（IIFE）替代 class State

### Context

- 需要全局状态机
- 旧 `StudioState`（class 单例）维护成本高
- 团队偏好 IIFE 模式

### Decision

新 `StateManager` 用 IIFE + 闭包私有 state + 公开 API（get/set/subscribe/persist/restore）。

```js
const StateManager = (() => {
  let state = {};
  const subscribers = new Map();
  let persistTimer = null;

  function get(path = '*') { ... }
  function set(path, value) { ... }
  function subscribe(path, callback) { ... }

  return { get, set, subscribe, init, persist, restore, reset, ... };
})();
```

### Consequences

**正面**：
- 私有 state 强封装
- 订阅模式支持响应式 UI
- persist/restore 自带防抖
- enableCrossPageSync 自动监听 storage event

**负面**：
- 旧 `StudioState` **未完全删**（`page-logic.js:179, 407` 仍读）
- ⚠ **Source of truth 模糊**

### Alternatives Considered

| 方案 | 拒绝原因 |
|------|---------|
| Redux / Zustand | 引入外部库 |
| class State | 旧 StudioState 已证明维护成本高 |
| 纯函数 | 缺订阅 / 持久化 |

---

## ADR-006：错误处理：ErrorHandler 0 引用（半成品）

### Context

- 多文件 / 多模块需要统一错误处理
- 用户需要知道错误发生
- 团队希望有 4 级降级链

### Decision

设计完美 `ErrorHandler` class（9 种 ErrorType / 4 级降级 / 报告埋点），但**不强制集成到业务代码**。

### Consequences

**正面**：
- 抽象层已建好，未来集成成本低
- 4 级降级（Feedback / UI / global / console）

**负面**：
- ⚠ **当前 0 引用**（最大架构债）
- 所有 catch 只 `console.warn`，用户感知不到
- 集成需要团队约定

### Status

**待集成**。推荐方案：
1. 全局 `window.addEventListener('error'/'unhandledrejection')`
2. 替换所有 `console.warn` catch 为 `ErrorHandler.handle()`

---

## ADR-007：静态 GPU Badge / Language Toggle 装饰

### Context

- 设计师要求"专业感"装饰元素
- 实际能力无法动态获取 GPU 信息
- i18n 实际未实现

### Decision

`GPU: RTX 4090` 和 `中/EN` radio 视觉存在，**无 JS 行为**（纯装饰）。

### Consequences

**正面**：
- 视觉专业感强
- 无 JS 维护成本

**负面**：
- ⚠ **UI 误导**（用户可能尝试切换 EN）
- 缺诚实（demo 假装有 i18n 能力）

### Status

**待整改**。建议：
- 接入 `navigator.gpu`（真 GPU 信息）
- 删除 EN radio 或加 `console.log` 提示"i18n 待实现"

---

## ADR-008：缓存破坏 `?v=20260627-X`

### Context

- 浏览器缓存会缓存 `<script src="../js/X.js">`
- 频繁迭代（项目根有 14 个 run）
- 团队希望强制刷新

### Decision

在 `<script src>` 后加 `?v=20260627-X` 后缀，手动管理版本号（3/4/5/6 4 个版本共存）。

### Consequences

**正面**：
- 强制刷新新版本
- 不需要构建工具

**负面**：
- **4 个版本共存**（45+29+1+10 = 85 处）
- 改一处要 grep 替换多处
- 缺统一版本管理

### Status

**待引入构建工具时统一管理**。

---

## 决策时间线

```
2026-06-25  项目初始化（design 源 + colors_and_type）
    ↓
2026-06-26  ADR-001 IIFE + window.* (决策)
            ADR-002 6 HTML 多页架构 (决策)
            ADR-003 localStorage (决策)
            ADR-005 StateManager 替代 StudioState (决策)
    ↓
2026-06-26  ADR-004 Tailwind CDN (决策)
            ADR-006 ErrorHandler 设计 (决策) ← 半成品
            ADR-007 装饰性 UI (决策)
            ADR-008 缓存破坏 (决策)
    ↓
2026-06-27  wiki v2 (本次分析)
```

---

## 待决 ADR（未来需要）

| # | 主题 | 触发条件 |
|---|------|---------|
| ADR-009 | 是否引入 Vite 构建 | 上线前必决 |
| ADR-010 | 是否改用 IndexedDB | 图片元数据 > 5MB |
| ADR-011 | 是否引入 TypeScript | 团队扩张 |
| ADR-012 | 是否改用 ESM (import/export) | 引入构建时 |
| ADR-013 | 是否引入 Vue/React | 功能复杂度再升 |

---

## ADR 模板

```markdown
# ADR-XXX：标题

## Context
- 背景与约束
- 团队规模 / 时间 / 技术栈
- 已有 ADR 的依赖

## Decision
- 决策内容
- 关键代码示例
- 涉及文件 / 行号

## Consequences

### 正面
- ...

### 负面
- ...

## Alternatives Considered
| 方案 | 拒绝原因 |
|------|---------|
| ... | ... |

## Status
- Active / Superseded by ADR-XXX / Deprecated
```

---

## 参考

- [ADR 起源](https://github.com/joelparkerhenderson/architecture_decision_records)
- [Mavis ADR 实践](https://internal/adr)
- 本项目 Stage 1-3 分析产物
