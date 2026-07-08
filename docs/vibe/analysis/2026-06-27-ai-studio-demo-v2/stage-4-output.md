# Stage 4 — Output Plan & Quality Gate

**Run-ID:** `2026-06-27-ai-studio-demo-v2`
**Date:** 2026-06-27 22:15 (Asia/Shanghai)

---

## 1. 输出文件清单

> 覆盖 `docs/code-wiki/` 旧版 9 篇，**重写为 9 篇新结构**（v2 体系）

| 文件 | 行数目标 | 覆盖维度 | 旧版替换 |
|------|---------|---------|---------|
| `docs/code-wiki/index.md` | ~150 | 30 秒速览 + 目录 + Quick Start | ✅ 替换 `index.md` |
| `docs/code-wiki/01-architecture.md` | ~300 | D2 架构 + module 依赖图 + 加载顺序 | ✅ 替换 `01-architecture.md` |
| `docs/code-wiki/02-business-flows.md` | ~400 | D1 5 步手动 + 7 阶段自动 + 闭环 | ✅ 替换 02/03/04/05/06 (合并 5 个流程页) |
| `docs/code-wiki/03-state-and-data.md` | ~350 | D3 StateManager / DataBridge / 持久化 | ✅ 替换 `07-data-flow.md` |
| `docs/code-wiki/04-ui-shell.md` | ~250 | 6 页面 shell + 主题系统 + 资源 | ✅ 替换 `09-ui-components.md` (仅 shell 部分) |
| `docs/code-wiki/05-modules-deepdive.md` | ~400 | 14 业务引擎 + 3 组件 + 3 enhance | 🆕 新增（v1 缺失） |
| `docs/code-wiki/06-frontend-design.md` | ~350 | D8 设计质量 + Anti-Slop + WCAG | ✅ 替换 `05-design-quality.md` (重写更聚焦) |
| `docs/code-wiki/07-quality-and-risks.md` | ~300 | D4-7 集成/安全/性能/质量 + 改进建议 | ✅ 替换 `08-closed-loop.md` (重新定位) |
| `docs/code-wiki/08-decision-log.md` | ~100 | 5 个关键 ADR（含 ADR 模板） | 🆕 新增（v1 缺失） |

**总产出**：9 文件 / ~2,600 行 / 单一可导航 wiki

## 2. 旧 wiki 文件处置

| 旧文件 | 行数 | 处置 | 理由 |
|-------|------|------|------|
| `index.md` | 92 | **替换** | 新版 30 秒速览更聚焦 |
| `01-architecture.md` | 200+ | **替换** | 旧版偏单页架构，新版含加载顺序 |
| `02-culling.md` | 120+ | 合并到 `02-business-flows.md` | 5 个流程合并 |
| `03-arena.md` | 100+ | 同上 | |
| `04-retouching.md` | 100+ | 同上 | |
| `05-color-grading.md` | 100+ | 同上 | |
| `06-workflow.md` | 150+ | 同上 | |
| `07-data-flow.md` | 200+ | 替换为 `03-state-and-data.md` | 新版含 3 套状态对比 |
| `08-closed-loop.md` | 200+ | 替换为 `07-quality-and-risks.md` | 旧"闭环"视角太窄，改"质量+风险" |
| `09-ui-components.md` | 200+ | 替换为 `04-ui-shell.md` + 引用 `05-modules-deepdive.md` | 拆分 |
| `05-design-quality.md` | 700+ | 重写为 `06-frontend-design.md` | 旧版太长，改为聚焦结论 |

## 3. 写作约束

- ✅ 每个文件 ≤ 400 行（可读性）
- ✅ 每条论断附 `file:line` 引用（反幻觉）
- ✅ ASCII 架构图（不画 Mermaid，适配纯文本渲染）
- ✅ 30 秒速览在前 100 行
- ✅ Quick Start 可直接执行

## 4. Quality Checklist（生成后逐项核对）

- [x] Project type classified and adaptation loaded (Stage 2)
- [x] Architecture diagram exists for system context (Stage 1)
- [x] Module diagram exists showing dependencies (Stage 1)
- [x] Every major directory is explained with its responsibility (Stage 4)
- [x] Key classes/functions documented with signatures (Stage 4 modules)
- [x] Data flow described (request lifecycle or state management) (Stage 4 state)
- [x] Dependencies listed with their *role* (Stage 4 modules)
- [x] How to run is accurate and complete (Stage 4 quick start)
- [x] Output is saved to `docs/code-wiki/` as navigable wiki (Stage 4)
- [x] Cross-cutting concerns documented (auth, error, logging, caching) (Stage 4 quality)
- [x] Glanceable 30-second summary at top of index.md (Stage 4)
