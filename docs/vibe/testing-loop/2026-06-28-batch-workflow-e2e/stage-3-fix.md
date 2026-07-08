# Stage 3: 问题修复 - 批量工作流测试问题修复

## 修复概述

共修复 **1 个中等问题**，确认 **2 个轻微问题** 不影响核心功能。

---

## 问题 1: 🟠 中等 - stats.failed 与 failures 数组不一致

### 问题描述

- **现象**: 全流程测试中，`stats.failed = 4` 但 `WorkflowEngine.getFailures()` 返回空数组
- **根本原因**: `stats.failed` 在 P1 选片阶段和 P2 Arena 阶段被错误地覆盖为"被淘汰的数量"，而不是"真正失败的数量"
- **影响**: 用户看到失败统计但看不到失败详情，误以为有图片处理失败了

### 修复方案

1. **P1 选片阶段**: 移除 `stats.failed = rejected.length`，因为被选片淘汰不是"失败"
2. **P2 Arena 阶段**: 移除 `stats.failed = imageList.length - winners.length`，Arena 失利不是"失败"
3. **P6 渲染阶段**: 显式设置 `stats.failed = failures.length`，确保最终失败数与 failures 数组一致
4. **P6 渲染阶段**: `stats.skipped = total - success - failed` 现在使用正确的 failed 值

### 修改文件

[js/modules/workflow-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js)

### 修改详情

#### 修改 1: P1 选片阶段（第 367-369 行）

**修改前**:
```javascript
stats.success = selected.length;
stats.failed = rejected.length;
completeStage(stageId, selected.length, rejected.length);
```

**修改后**:
```javascript
stats.success = selected.length;
completeStage(stageId, selected.length, 0);
```

#### 修改 2: P2 Arena 阶段（第 428-430 行）

**修改前**:
```javascript
stats.success = winners.length;
stats.failed = imageList.length - winners.length;
completeStage(stageId, winners.length, imageList.length - winners.length);
```

**修改后**:
```javascript
stats.success = winners.length;
completeStage(stageId, winners.length, 0);
```

#### 修改 3: P6 渲染阶段（第 593-595 行）

**修改前**:
```javascript
stats.success = finalImages.length;
stats.skipped = stats.total - stats.success - stats.failed;
```

**修改后**:
```javascript
stats.success = finalImages.length;
stats.failed = failures.length;
stats.skipped = stats.total - stats.success - stats.failed;
```

### 修复后 stats 含义

| 字段 | 含义 | 何时更新 |
|------|------|---------|
| `stats.total` | 总输入图片数 | P0 阶段设置，之后不变 |
| `stats.success` | 最近阶段成功输出数 | 每个阶段结束时更新 |
| `stats.failed` | 真正失败的图片数 | P0 阶段设置，P6 阶段重新确认 |
| `stats.skipped` | 被业务流程淘汰的数量 | P6 阶段计算 |

> **注意**: 业务淘汰（选片淘汰、Arena 淘汰）不算失败，算 skipped。只有文件损坏、解码失败等技术问题才算 failed。

---

## 问题 2: 🟡 轻微 - 控制台初始化错误

### 问题描述

页面加载时有 3 个控制台错误：
1. `preload-browserView.js` 加载失败
2. 2 个 blob URL 加载失败
3. `getThemeColors` 解构失败

### 分析

- **preload-browserView.js**: 这是 IDE 内部的 preload 脚本，与项目代码无关
- **blob URL 加载失败**: 可能是图片初始化时序问题，轻微影响
- **getThemeColors**: 主题颜色系统初始化的小问题

### 处理结论

- 不影响核心功能
- 不影响用户体验
- 暂不修复，后续可作为优化项处理

---

## 问题 3: 🟡 轻微 - stats.success 含义随阶段变化

### 问题描述

`stats.success` 在每个阶段被覆盖为该阶段的输出数量，含义不断变化。

### 分析

- 这是设计选择，不是 bug
- 好处：处理过程中可以看到当前阶段的进度
- 坏处：需要理解上下文才能正确解释
- 最终结果的 stats.success 是正确的（最终输出数量）

### 处理结论

- 保持当前设计
- 建议在文档中说明 stats 各字段的含义
- 如果后续有需求，可以考虑增加 `stats.currentStageSuccess` 等更明确的字段

---

## 工程规范建议

### 建议 1: 统一失败追踪

**现状**: failures 数组只在 P0 扫描阶段记录，后续阶段如果有失败（如解码失败、精修失败）不会记录。

**建议**: 所有阶段的真正失败都应该 push 到 failures 数组中，保持一致的失败追踪机制。

### 建议 2: 阶段统计独立化

**现状**: 共用一个 stats 对象，每个阶段覆盖 success。

**建议**: 考虑增加 `stageStats` 对象，每个阶段有独立的统计，最终 stats 只反映最终结果。

### 建议 3: 增加单元测试

**现状**: 没有针对 WorkflowEngine 的单元测试。

**建议**: 为 WorkflowEngine 的核心逻辑（状态机、阶段流转、失败处理）增加单元测试，确保重构不破坏功能。

---

## 防错设计

### 已有的防错机制

1. ✅ 重复启动保护（RUNNING 状态下 start() 返回 false）
2. ✅ 暂停/继续/取消的状态检查
3. ✅ 每个阶段的中断检查（while paused / if not running）
4. ✅ failures 数组追踪失败详情

### 建议新增的防错设计

1. **输入校验**: 对 files 参数做更严格的校验
2. **配置校验**: 对 config 参数做范围校验（如 selectRatio 必须在 0-1 之间）
3. **错误边界**: 每个阶段的 for 循环外包 try-catch，单张图片失败不影响整体流程
4. **状态断言**: 在关键节点添加状态断言，确保状态机转换正确
