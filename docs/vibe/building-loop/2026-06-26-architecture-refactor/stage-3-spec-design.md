# Stage 3: 方案设计

> Run ID: `2026-06-26-architecture-refactor`
> 基于: `stage-1-analysis.md`, `stage-2-classification.md`

---

## 1. 架构设计规范 (SPEC)

### 1.1 目标架构

```
┌─────────────────────────────────────────────────────────────────┐
│                      重构后架构                                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                      page-logic.js                        │  │
│  │                   (统一初始化入口)                        │  │
│  │  ┌────────────────────────────────────────────────────┐ │  │
│  │  │ DOMContentLoaded → 统一分发到各模块初始化函数        │ │  │
│  │  │                                                    │ │  │
│  │  │ · initCullingPage()    → CullingEngine          │ │  │
│  │  │ · initArenaPage()      → ArenaManager            │ │  │
│  │  │ · initRetouchingPage() → RetouchEngine           │ │  │
│  │  │ · initColorGradingPage() → ColorEngine           │ │  │
│  │  │ · initWorkflowPage()   → WorkflowEngine         │ │  │
│  │  └────────────────────────────────────────────────────┘ │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐            │
│  │ CullingEngine│  │ArenaManager │  │RetouchEngine│            │
│  │  (纯逻辑)    │  │  (纯逻辑)    │  │  (纯逻辑)    │            │
│  └─────────────┘  └─────────────┘  └─────────────┘            │
│                                                                  │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐            │
│  │ ColorEngine │  │WorkflowEngine│ │  DataBridge │            │
│  │  (纯逻辑)    │  │  (纯逻辑)    │  │  (数据传递)  │            │
│  └─────────────┘  └─────────────┘  └─────────────┘            │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                     StateManager                          │  │
│  │  (统一状态管理 + 持久化 + 预设 + Mock数据)              │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 1.2 模块职责定义

| 模块 | 文件 | 职责 | 依赖 |
|------|------|------|------|
| `page-logic.js` | `js/page-logic.js` | 统一初始化入口，调用各模块 | StateManager, 所有 Engine |
| `StateManager` | `js/state-manager.js` | 状态管理、持久化、预设、Mock | 无 |
| `CullingEngine` | `js/modules/culling-engine.js` | 选片算法 | StateManager |
| `ArenaManager` | `js/modules/arena-manager.js` | 对决逻辑 | StateManager |
| `RetouchEngine` | `js/modules/retouch-engine.js` | 精修处理 | StateManager |
| `ColorEngine` | `js/modules/color-engine.js` | 调色处理 | StateManager |
| `WorkflowEngine` | `js/modules/workflow-engine.js` | 工作流编排 | StateManager, 所有 Engine |
| `DataBridge` | `js/data-bridge.js` | 跨页数据传递 | StateManager |

### 1.3 DataBridge API 规范

```javascript
/**
 * DataBridge - 统一跨页数据传递
 */
const DataBridge = {
  /**
   * 设置数据
   * @param {string} key - 数据键名
   * @param {*} data - 数据值
   * @param {object} options - 选项
   * @param {boolean} options.persist - 是否持久化到 localStorage
   */
  set(key, data, options = {}) {},

  /**
   * 获取数据
   * @param {string} key - 数据键名
   * @returns {*} 数据值
   */
  get(key) {},

  /**
   * 移除数据
   * @param {string} key - 数据键名
   */
  remove(key) {},

  /**
   * 页面跳转
   * @param {string} url - 目标 URL
   * @param {object} keepData - 跳转时保留的数据键
   */
  navigate(url, keepData = []) {},

  /**
   * 清除所有数据
   * @param {boolean} includePersisted - 是否包含持久化数据
   */
  clearAll(includePersisted = false) {}
};
```

### 1.4 StateManager 扩展 API

```javascript
// 新增 API
const StateManager = {
  // 现有 API...
  init() {},
  get(key) {},
  set(key, value) {},
  subscribe(callback) {},
  persist() {},

  // 新增: 预设管理
  /**
   * 获取预设配置
   * @param {string} presetId - 预设 ID
   * @returns {object} 预设配置
   */
  getPreset(presetId) {},

  /**
   * 获取所有预设
   * @returns {object} 所有预设
   */
  getAllPresets() {},

  // 新增: Mock 数据生成
  /**
   * 生成 Mock 图片数据
   * @param {number} count - 图片数量
   * @returns {Array} 图片数组
   */
  generateMockImages(count = 20) {},

  // 新增: 分层持久化
  /**
   * 持久化策略配置
   */
  persistenceStrategy: {
    immediate: ['selectedPreset', 'selectRatio'],
    onComplete: ['arena.winners', 'workflow.stages'],
    memoryOnly: ['currentPair', 'progress', 'temp_*']
  }
};
```

---

## 2. 实施计划 (PLAN)

### 阶段 1: P0 架构重构 (预计 4 小时)

#### 步骤 1.1: 扩展 StateManager
- [ ] 迁移 `mock-data.js` 的 `StudioState` 到 `StateManager`
- [ ] 添加 `getPreset()`, `getAllPresets()`, `generateMockImages()` 方法
- [ ] 添加分层持久化策略配置

#### 步骤 1.2: 重构 page-logic.js
- [ ] 移除所有内嵌在 HTML 中的 IIFE 脚本
- [ ] 统一 `DOMContentLoaded` 入口
- [ ] 添加各页面的 `init*Page()` 函数

#### 步骤 1.3: 清理页面 HTML
- [ ] `pages/arena.html` - 移除内嵌脚本，依赖 page-logic.js
- [ ] `pages/retouching.html` - 移除内嵌脚本，依赖 page-logic.js
- [ ] `pages/colorgrading.html` - 移除内嵌脚本，依赖 page-logic.js

#### 步骤 1.4: 验证功能
- [ ] 测试 Arena 投票不重复计数
- [ ] 测试选片、精修、调色功能正常
- [ ] 测试批量工作流正常运行

### 阶段 2: P1 状态管理 (预计 2 小时)

#### 步骤 2.1: 创建 DataBridge 模块
- [ ] 创建 `js/data-bridge.js`
- [ ] 实现 `set()`, `get()`, `remove()`, `navigate()`, `clearAll()`
- [ ] 统一使用 `ai-studio_` 前缀

#### 步骤 2.2: 迁移跨页数据传递
- [ ] `pages/culling.html` - 使用 DataBridge
- [ ] `pages/arena.html` - 使用 DataBridge
- [ ] `pages/retouching.html` - 使用 DataBridge
- [ ] `pages/colorgrading.html` - 使用 DataBridge

#### 步骤 2.3: 测试数据传递
- [ ] 测试选片 → 去重数据传递
- [ ] 测试去重 → 精修数据传递
- [ ] 测试精修 → 调色数据传递

### 阶段 3: P2 代码质量 (预计 3 小时)

#### 步骤 3.1: 创建常量模块
- [ ] 创建 `js/constants.js`
- [ ] 定义所有魔法数字/字符串
- [ ] 各模块替换常量引用

#### 步骤 3.2: 创建错误处理模块
- [ ] 创建 `js/error-handler.js`
- [ ] 定义 `WorkflowError` 类
- [ ] 添加 `ErrorHandler.handle()`

#### 步骤 3.3: 添加 JSDoc 注释
- [ ] 为关键函数添加文档注释
- [ ] 确保 TypeScript/JSDoc 类型定义完整

### 阶段 4: P3 用户体验 (预计 2 小时)

#### 步骤 4.1: 全局快捷键
- [ ] 扩展 `page-logic.js` 快捷键处理
- [ ] 支持 `←` `→` `Space` `Esc` `?`

#### 步骤 4.2: 进度反馈增强
- [ ] 添加 ETA 估算
- [ ] 添加当前处理项信息

---

## 3. 回滚计划

如果重构过程中出现问题：

| 步骤 | 回滚操作 |
|------|---------|
| 步骤 1.1 | 保留 `mock-data.js` 备份，恢复 `StateManager` 原始代码 |
| 步骤 1.2-1.3 | 恢复 HTML 内嵌脚本到各页面 |
| 步骤 2.x | 删除 `data-bridge.js`，恢复原有 `sessionStorage` 调用 |

---

## Stage 3 完成

**阶段 3 完成。产物已保存到：**
- `docs/vibe/building-loop/2026-06-26-architecture-refactor/stage-3-spec-design.md`
- `docs/vibe/building-loop/2026-06-26-architecture-refactor/spec.md`
- `docs/vibe/building-loop/2026-06-26-architecture-refactor/plan.md`

请选择:
- 回复 `继续` → 进入阶段 4 (方案对齐)
- 回复 `修改` + 具体意见 → 返工本阶段
- 回复 `停止` → 保存当前状态，退出流程
