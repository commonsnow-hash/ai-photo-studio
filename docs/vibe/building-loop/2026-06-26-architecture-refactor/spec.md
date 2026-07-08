# SPEC: AI Photo Studio 架构重构规范

## 1. 核心目标

消除双逻辑重复初始化，统一状态管理，建立清晰的模块职责划分。

## 2. 架构变更

### 2.1 统一初始化入口

- `page-logic.js` 作为唯一的初始化入口
- 各页面 HTML 不包含内嵌逻辑脚本
- 通过 `init*Page()` 函数统一分发到各 Engine

### 2.2 状态管理统一

- `StateManager` 作为唯一的状态管理模块
- 包含：状态管理、持久化、预设管理、Mock 数据生成
- `mock-data.js` 中的 `StudioState` 合并到 `StateManager`

### 2.3 数据传递统一

- 新增 `DataBridge` 模块
- 统一使用 `sessionStorage` + `ai-studio_` 前缀
- 提供 `set()`, `get()`, `remove()`, `navigate()`, `clearAll()` API

## 3. 模块职责

| 模块 | 职责 |
|------|------|
| `page-logic.js` | 统一初始化入口 |
| `StateManager` | 状态、持久化、预设、Mock |
| `CullingEngine` | 选片算法（纯逻辑） |
| `ArenaManager` | 对决逻辑（纯逻辑） |
| `RetouchEngine` | 精修处理（纯逻辑） |
| `ColorEngine` | 调色处理（纯逻辑） |
| `WorkflowEngine` | 工作流编排（纯逻辑） |
| `DataBridge` | 跨页数据传递 |

## 4. 数据规范

### 4.1 Storage Key 前缀

所有 localStorage/sessionStorage 使用 `ai-studio_` 前缀：

```javascript
// 示例
'ai-studio_selectedImages'
'ai-studio_winners'
'ai-studio_culling_preset'
```

### 4.2 分层持久化策略

| 层级 | 数据类型 | 持久化时机 |
|------|---------|-----------|
| immediate | 关键配置 | 立即持久化 |
| onComplete | 中间结果 | 完成时持久化 |
| memoryOnly | 临时状态 | 不持久化 |

## 5. 兼容性要求

- Chrome/Edge: 完整功能（File System Access API）
- Safari: 降级支持（webkitdirectory input）
- 现有页面 URL 不变
- 现有导航结构不变
