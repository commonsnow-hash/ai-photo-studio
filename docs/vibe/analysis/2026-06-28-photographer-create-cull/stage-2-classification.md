# Stage 2 — Project Type Classification（项目类型分类）

## 分类依据（特征文件 → 类型映射）

| 特征 | 文件证据 | 映射结论 |
|------|---------|---------|
| 多 HTML 页面 + 共享 CSS/JS | `pages/projects.html`, `pages/culling.html`, `pages/arena.html`, `pages/retouching.html`, `pages/colorgrading.html`, `pages/workflow.html` | ✅ Web Frontend |
| 无构建步骤、无 package.json、无 framework | `.trae/` 项目根无 package.json；所有 JS 用 IIFE + window 挂载 | ✅ Web Frontend（Vanilla） |
| 业务实体：项目 / 照片 / 评分 / 选片管线 | `js/modules/project-manager.js`, `js/modules/culling-engine.js`, `js/mock-data.js` | ✅ Web Frontend（SaaS-like） |
| 无 auth / billing / 多租户 | 全项目无登录、无订阅、无 RBAC | ❌ SaaS（虽形似，但无后端 SaaS 特征） |

**主类型**：**Web Frontend（多页面 Vanilla JS Demo）**

**次类型记录**：
- 设计维度上具有 SaaS 形态（业务工作流），但不具备 SaaS 的多租户/计费/权限 → 仍归类 Web Frontend，启用 SaaS 设计 skill 作为参考
- 不含移动 App / 小程序 / 桌面 / 后端，纯前端

## 已加载的 adaptation 文件

| Adaptation | 路径 | 用途 |
|-----------|------|------|
| Web Frontend 主适配 | [web.md](file:///Users/blacksheep/AI/AI-studio-demo/.trae/skills/vibe-analysis/prompts/adaptations/web.md) | 维度 8 设计质量分析依据；WCAG 2.1 AA、AI Aesthetic 检测、Design Tokens 检查清单 |
| Business Flow scope | [business-flow.md](file:///Users/blacksheep/AI/AI-studio-demo/.trae/skills/vibe-analysis/prompts/scope-adaptations/business-flow.md) | 业务流程视角分析（实体生命周期、状态机、关键操作链路） |
| Architecture scope | [architecture.md](file:///Users/blacksheep/AI/AI-studio-demo/.trae/skills/vibe-analysis/prompts/scope-adaptations/architecture.md) | 架构视角分析（分层、模块通信、设计决策） |

## 设计 skill 知识库加载（Web Frontend + SaaS 形态）

按 Stage 2 设计 skill 加载表，作为 Stage 3 维度 8（设计质量）的**只读知识库**引用：

| 设计 skill | 路径 | 引用要点 |
|----------|------|---------|
| `frontend-design` | `.trae/skills/frontend-design/SKILL.md` | 美学指南（Typography / Color & Theme / Motion / Spatial / Backgrounds）/ Anti-Patterns 表 |
| `frontend-dev` | `.trae/skills/frontend-dev/SKILL.md` | Design Rules / Anti-Slop 技术 / Forbidden Patterns / Creative Arsenal / motion-recipes |
| `frontend-ui-engineering` | `.trae/skills/frontend-ui-engineering/SKILL.md` | "Avoid AI Aesthetic" 表 / WCAG 2.1 AA / Component colocate / State coverage |

> 注：本任务是**只读分析**，不调用这些 skill 执行；只引用其检查清单与反模式表，作为评估维度 8（设计质量）的客观依据。

## Stop Checkpoint

**This project is classified as `Web Frontend` (Vanilla, Multi-page Demo with SaaS-like workflow), loading adaptation at `.trae/skills/vibe-analysis/prompts/adaptations/web.md`, scope adaptations at `.trae/skills/vibe-analysis/prompts/scope-adaptations/business-flow.md` and `architecture.md`.**

---

## 适配加载矩阵

| 类别 | 适配项 | 状态 |
|------|-------|------|
| 主类型 | Web Frontend (`web.md`) | ✅ 已加载 |
| Scope 1 | Business Flow (`business-flow.md`) | ✅ 已加载 |
| Scope 2 | Architecture (`architecture.md`) | ✅ 已加载 |
| 设计 skill 1 | `frontend-design` | ✅ 引用为知识库 |
| 设计 skill 2 | `frontend-dev` | ✅ 引用为知识库 |
| 设计 skill 3 | `frontend-ui-engineering` | ✅ 引用为知识库 |

## 反幻觉自检

| 检查项 | 状态 |
|-------|------|
| 类型判定有据 | ✅ 通过 — 基于多 HTML 页面 + IIFE 模块模式 |
| 不跳过加载 | ✅ 通过 — 已 Read web.md / business-flow.md / architecture.md |
| 多类型不遗漏 | ✅ 通过 — 已识别次类型（SaaS-like），按设计 skill 表加载 |
| 框架版本验证 | ✅ N/A — 本项目无第三方框架（纯原生 JS） |

## 质量评分: 100/100

- 应加载适配: 3（主类型 1 + scope 子集 2）
- 已加载适配: 3
- 加载率: (3/3) × 100 = 100%

---

**阶段 2 完成。产物已保存到 `docs/vibe/analysis/2026-06-28-photographer-create-cull/stage-2-classification.md`**

**项目类型: Web Frontend，已加载 adaptation: web.md + business-flow.md + architecture.md**

请回复 `继续` 进入阶段 3（深度分析）。