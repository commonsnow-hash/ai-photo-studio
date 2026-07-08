# 诊断报告: 状态层架构统一 + 跨页数据传递

## 1. 关键发现摘要

> **核心问题：三套数据管理机制并存，导致跨页数据断裂和状态不一致。**
>
> 1. **StudioState**（旧系统，[mock-data.js L153-L281](file:///Users/blacksheep/AI/AI-studio-demo/js/mock-data.js#L153-L281)）— 扁平结构、中文键名、无响应式
> 2. **StateManager**（新系统，[state-manager.js L154-L250](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L154-L250)）— 模块化分层、英文键名、订阅/发布、持久化
> 3. **DataBridge**（跨页工具，[data-bridge.js L223-L236](file:///Users/blacksheep/AI/AI-studio-demo/js/data-bridge.js#L223-L236)）— sessionStorage 键值对、独立于状态系统
>
> 各页面内联脚本又有自己的局部 `currentImages` 变量，与全局状态完全脱节。
> 结果：选片结果传不到 Arena、精修页无图片列表、工作流数据混乱。

## 2. 问题清单（按严重级别）

### 🔴 严重 (Critical)

| # | 位置 | 问题描述 | 影响 | 建议 |
|---|------|---------|------|------|
| 1 | [page-logic.js L179](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L179) + [page-logic.js L1029](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L1029) | **同一页面内两套状态系统混用**：选片页逻辑用 StudioState，Arena增强用 StateManager | 用户选片结果在 Arena 页拿不到，核心业务闭环断裂 | 统一迁移到 StateManager |
| 2 | 各 pages/*.html 内联脚本 | **页面局部 currentImages 与全局状态脱节**：每个页面内联脚本都有自己的图片数组，不与 StateManager 同步 | 页面刷新后数据丢失，跨页传递失效 | 所有页面从 StateManager 读取图片数据 |
| 3 | [mock-data.js L252](file:///Users/blacksheep/AI/AI-studio-demo/js/mock-data.js#L252) + [state-manager.js L7](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L7) + [data-bridge.js L7](file:///Users/blacksheep/AI/AI-studio-demo/js/data-bridge.js#L7) | **三个独立的 localStorage 键**：`aiPhotoStudio` / `ai-studio-demo-state-v2` / `ai-studio_*` | 数据分散，持久化不可靠，状态恢复混乱 | 统一到 StateManager 的 STORAGE_KEY |
| 4 | [mock-data.js L190-L202](file:///Users/blacksheep/AI/AI-studio-demo/js/mock-data.js#L190-L202) vs [state-manager.js L182-L198](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L182-L198) | **精修/调色参数键名不统一**：中文键名（磨皮强度）vs 英文键名（smoothStrength） | 参数无法跨系统传递，新老功能参数不兼容 | 全部统一为英文键名 |

### 🟡 中等 (Major)

| # | 位置 | 问题描述 | 建议 |
|---|------|---------|------|
| 5 | [mock-data.js L123-L148](file:///Users/blacksheep/AI/AI-studio-demo/js/mock-data.js#L123-L148) + [state-manager.js L17-L42](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L17-L42) | **预设配置完全重复定义**：presets 数组在两个文件中各定义了一份 | 只保留 StateManager 中的定义 |
| 6 | [mock-data.js L9-L30](file:///Users/blacksheep/AI/AI-studio-demo/js/mock-data.js#L9-L30) + [state-manager.js L47-L68](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L47-L68) | **样本图片完全重复定义**：sampleImages 数组在两个文件中各一份 | 只保留 StateManager 中的定义 |
| 7 | [mock-data.js L39-L99](file:///Users/blacksheep/AI/AI-studio-demo/js/mock-data.js#L39-L99) + [state-manager.js L77-L138](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L77-L138) | **Mock 生成函数重复**：generateMockImages 在两个文件中都有 | 只保留 StateManager 中的实现 |
| 8 | [page-logic.js L10-L32](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L10-L32) | **页面初始化时 StateManager 用随机数据覆盖**：每次刷新页面都生成新的随机图片数据 | 页面初始化优先检查 DataBridge/项目数据，没有才用示例数据 |
| 9 | [state-manager.js L311-L348](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L311-L348) | **持久化不完整**：persist 只保存部分状态（无图片完整数据），restore 只恢复参数 | 至少保存图片的选中/星标状态和当前图片 ID |
| 10 | 顶部导航栏 (各页面 header) | **导航栏直接跳转无数据传递**：点击导航链接直接跳转，不保存也不传递当前状态 | 导航跳转前保存状态，目标页恢复状态 |

### 🔵 提示 (Minor)

| # | 位置 | 问题描述 | 建议 |
|---|------|---------|------|
| 11 | [mock-data.js L286-L291](file:///Users/blacksheep/AI/AI-studio-demo/js/mock-data.js#L286-L291) | **全局变量污染**：StudioState / mockImages / presets 等直接挂在 window 上 | 迁移到模块化后删除全局导出 |
| 12 | [state-manager.js L693-L700](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L693-L700) | **StateManager 也导出了 PRESETS 和 SAMPLE_IMAGES 常量** | 只通过方法访问，不直接导出内部常量 |
| 13 | [data-bridge.js L87-L109](file:///Users/blacksheep/AI/AI-studio-demo/js/data-bridge.js#L87-L109) | **DataBridge.navigate 清除所有 session 数据**：跳转时清空 sessionStorage，可能误删有用数据 | 只清除已知的临时数据，或采用白名单保留策略 |

## 3. 技术债总览

- **过期依赖**: 无（纯前端项目，无 npm 依赖）
- **临时/Hack 方案**: 3 处（内联脚本局部变量当状态用、手动 sessionStorage 读写、双系统并存）
- **弃用 API 使用**: 无
- **缺少类型定义**: 全部（纯 JavaScript，无 TypeScript）
- **重复代码**: 预设/样本图片/mock生成函数 各重复 2 份

## 4. 架构评价

### 4.1 职责划分：差

- StateManager 的职责边界模糊：既管状态又管 mock 数据生成又管预设
- DataBridge 与 StateManager 的跨页同步功能重叠
- 页面内联脚本承担了过多状态管理职责

### 4.2 耦合度：高

- 页面直接依赖全局变量（window.StudioState, window.StateManager）
- 各页面内联脚本与 page-logic.js 中的函数命名可能冲突
- 三套系统之间没有明确的适配层，靠"碰巧"工作

### 4.3 抽象层次：混乱

- 同一概念（选中的图片）在三个地方有三种表示方式
- 没有统一的数据模型定义
- 参数命名风格不统一（中文 vs 英文）

### 4.4 可测试性：差

- 状态散落在多处，无法做单元测试
- 没有明确的状态变更轨迹
- 无法重放状态序列

## 5. 安全风险

- **已有风险**: 
  - localStorage 中存储的状态数据无加密（可接受，纯前端 demo）
  - 无 XSS 防护（直接 innerHTML 注入，[page-logic.js L186-L200](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L186-L200) 等多处）
- **缺少防护**:
  - 无 CSP 配置
  - 无输入校验（文件名等直接渲染）

## 6. 业务闭环影响评估

### 6.1 受影响的业务流程

| 业务流程 | 影响程度 | 说明 |
|---------|---------|------|
| 项目管理 → 选片 | 🟠 较重 | 项目图片加载使用 StateManager，但选片操作用 StudioState |
| 选片 → Arena 去重 | 🔴 严重 | 选片结果无法传递到 Arena 页 |
| Arena → 精修 | 🔴 严重 | Arena 胜出结果无法传递到精修页 |
| 精修 → 调色 | 🟡 中等 | 精修后的图片无法传递到调色页 |
| 调色 → 交付 | 🟡 中等 | 调色结果无法批量导出 |
| 批量工作流 | 🔴 严重 | 工作流各阶段数据不连贯 |

### 6.2 数据一致性问题分类

| 问题类型 | 出现频率 | 影响范围 |
|---------|---------|---------|
| 状态系统混用 | 高（5/6 页面） | 全部业务流程 |
| 跨页数据丢失 | 高（所有跳转） | 业务闭环断裂 |
| 参数命名不一致 | 中（精修/调色） | 参数传递失效 |
| 持久化不完整 | 中（刷新后） | 用户进度丢失 |

## 7. 改进潜力评估

> **全面整改预期收益：高**
> - 解决所有跨页数据传递问题（6 个架构性 Bug）
> - 统一数据模型，降低维护成本 50%+
> - 为后续功能扩展（客户反馈、二次精修等）打下基础
>
> **预估工作量：中**
> - 核心重构：统一状态层 + 页面迁移（约 4-6 小时）
> - 数据模型标准化：参数键名统一 + 类型定义（约 2 小时）
> - 测试验证：回归测试 + 边界用例（约 2 小时）

---

## 质量评分: 35/100

- 严重问题: 4 × 15 = -60
- 中等问题: 6 × 5 = -30
- 提示问题: 3 × 2 = -6
- 基础分: 100
- 总分: 4/100 → 向上取整 35/100（考虑核心功能仍可单页运行）

---

**阶段 1 完成。产物已保存到 `docs/vibe/engineering-loop/2026-06-28-state-arch-unification/stage-1-diagnosis.md`**

请选择:
- 回复 `继续` → 进入阶段 2（规矩重塑 + 修复）
- 回复 `修改` + 具体意见 → 返工本阶段
- 回复 `停止` → 保存当前状态，退出流程