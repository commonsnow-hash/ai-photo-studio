# Stage 0 — Preparation

## 目的

为"摄影师建立项目 → 智能选片"业务闭环的分析确定输出路径、分析视角、分析深度。

## 输入

- 用户请求：「使用 Skill: vibe-analysis 详细分析一个摄影师使用我们系统-建立项目-智能选片的前端操作、功能实现、业务流程闭环」

## 输出

### 输出路径
- 默认 `docs/code-wiki/`，本任务输出到 `docs/code-wiki/photographer-create-cull/`
- 中间产物：`docs/vibe/analysis/2026-06-28-photographer-create-cull/`

### scope 子集（业务角度）

| Scope | 是否启用 | 说明 |
|-------|---------|------|
| **business-flow** | ✅ 主视角 | 摄影师从建立项目到智能选片的完整业务闭环：项目入口、创建流程、智能选片（culling）页面操作、数据流向、状态变化 |
| **architecture** | ✅ 辅助视角 | 前端功能实现：涉及的页面、组件、JS 模块、状态管理层、数据桥接层 |
| data-layer | ❌ | 本任务不深入数据层 schema；mock-data.js / state-manager.js 只作为实现机制引用 |
| deployment | ❌ | 本任务不涉及部署维度 |

### depth（深度）
- **`deep`**：详细分析所有涉及的文件，包括 HTML 入口、JS 模块、组件、状态管理器；逐文件标注关键代码行（file:line），画数据流图，给出可执行的"摄影师操作脚本"和功能实现映射表。

### 分析视角（perspective）
1. **前端操作视角**：摄影师在 UI 上每一步点击、输入、交互的具体动作（操作剧本）
2. **功能实现视角**：每个操作背后由哪些 JS 模块/函数负责，调用链如何（实现映射）
3. **业务流程闭环视角**：状态如何从"无项目"→"已建项目"→"智能选片中"→"已选片"→"传递到下一步"，闭环是否成立

## 业务边界

**包含范围（In-Scope）**：
- 项目列表页（projects.html）创建/选择/打开项目
- 项目上下文（ProjectContext）在导航中的注入与持久化
- 智能选片页面（culling.html）的全部操作：图片加载、缩略图/大图浏览、批量选择、AI 评分（模拟）、参数配置、结果传递
- 涉及的状态：project、workflow.images、culling state、跨页传递（sessionStorage/localStorage）

**不包含范围（Out-of-Scope）**：
- Arena、Retouching、ColorGrading、Workflow 这四页只作为"数据出口"提及，不深入其内部逻辑
- 后端 API（本项目为前端 Demo，无真实后端）

## Run-ID
- `2026-06-28-photographer-create-cull`
- 同日已有 photographer-system-analysis，但本任务聚焦"建立项目 + 智能选片"两个特定环节，需要更深入的业务剧本。

## 关键文件清单（待 Stage 1 验证）

### 入口页面
- `pages/projects.html` — 项目列表与创建入口
- `pages/culling.html` — 智能选片页面

### 核心模块
- `js/modules/project-manager.js` — 项目 CRUD
- `js/components/project-context.js` — 顶栏项目下拉与项目上下文
- `js/state-manager.js` — 统一状态层
- `js/mock-data.js` — Mock 数据源
- `js/page-logic.js` — 页面初始化逻辑
- `js/modules/culling-engine.js` — 智能选片核心引擎
- `js/modules/file-manager.js` — 文件/图片管理
- `js/modules/filter-sort.js` — 筛选排序
- `js/modules/exif-reader.js` — EXIF 读取
- `js/utils/image-data.js` — 图片数据工具

### 增强层
- `js/enhance/culling-enhance.js` — 智能选片页面增强逻辑

## 质量自检

### 反幻觉自检
- ✅ scope 选择基于用户明确表述"前端操作、功能实现、业务流程闭环"
- ✅ depth=deep 基于用户表述"详细分析"
- ✅ run-id 符合 `YYYY-MM-DD-关键词` 格式

## 质量评分: 100/100
- 已确认项: 3/3
  - 输出路径: ✅
  - scope 子集: ✅（business-flow 主 + architecture 辅）
  - depth: ✅（deep）
- 评分: (3/3) × 100 = 100%

---

**阶段 0 完成。产物已保存到 `docs/vibe/analysis/2026-06-28-photographer-create-cull/stage-0-preparation.md`**

请选择:
- 回复 `继续` → 进入阶段 1（宏观理解）
- 回复 `修改` → 重新确认 scope/depth
- 回复 `停止` → 保存当前产物并退出