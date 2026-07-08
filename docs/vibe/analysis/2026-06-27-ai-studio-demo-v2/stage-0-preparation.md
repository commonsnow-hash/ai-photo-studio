# Stage 0 — Preparation

**Run-ID:** `2026-06-27-ai-studio-demo-v2`
**Date:** 2026-06-27 21:44 (Asia/Shanghai)
**Analyst:** Mavis

---

## 1. 用户请求

> "这是一个 demo 程序，请认真分析系统的功能和前端设计"
> （指令方式：`/vibe-analysis`）

## 2. 意图提取

| 维度 | 提取 |
|------|------|
| 目的 | 综合性分析 — 既有**功能**梳理（业务流 / 模块 / 闭环），也有**前端设计**评估（视觉 / 组件 / UX） |
| 对象 | `/Users/blacksheep/AI/AI-studio-demo`（AI Photo Studio 智能修图工作站 demo） |
| 深度 | "认真" → 深度分析（不是 30 秒速览） |
| 输出 | Code Wiki（多文件，可导航），不是单文件长文 |

## 3. Scope 决定

- **模式 A — 全流程**：Stage 0 → 4 全走，生成完整 Code Wiki
- **Scope：完整项目**：6 个页面 + 全部 js/ + 全部 css/ + assets/ + 已有 `docs/code-wiki/` 旧版 9 篇
- **同时覆盖 7+1 维度**：功能 / 架构 / 数据 / 状态 / UI 组件 / 集成 / 质量 + **设计质量**（前端项目触发）

## 4. Depth 决定

**深度分析（Deep）**
- 至少读 6 个 HTML 页面入口 + 10 个核心 JS 模块 + 2 个 CSS + 1 个 design 源
- 反幻觉：每条论断附 `file:line` 引用
- 画架构图：system context / module dependency / data flow

## 5. 输出路径

- Stage 产物：`docs/vibe/analysis/2026-06-27-ai-studio-demo-v2/stage-{0..4}-*.md`
- 终稿 Code Wiki：`docs/code-wiki/`（**覆盖旧版 9 篇** — 既然要"认真分析"，旧的 30 秒速览质量不够）

## 6. 不做的事

- ❌ 不改代码（vibe-analysis 是只读分析）
- ❌ 不调用 mavis-team（用户没要求，单线 depth 分析已足）
- ❌ 不跑 build/test（纯静态 demo，无 build pipeline）

---

## 评分：3/3 × 100 = 100

| 项 | 状态 |
|---|------|
| 输出路径确定 | ✅ `docs/vibe/analysis/2026-06-27-ai-studio-demo-v2/` + `docs/code-wiki/` |
| scope 子集确定 | ✅ 完整 6 页面 + 全部模块 |
| depth 确定 | ✅ Deep（7+1 维度） |
