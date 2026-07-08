# PLAN: AI Photo Studio 架构重构实施计划

## 执行顺序

### Phase 1: P0 架构重构 (优先级: 必须)

#### Step 1.1: 扩展 StateManager
**文件**: `js/state-manager.js`
**任务**:
1. 读取现有 `mock-data.js` 内容
2. 将 `StudioState` 的 preset 配置迁移到 `StateManager`
3. 添加 `getPreset(presetId)` 方法
4. 添加 `getAllPresets()` 方法
5. 添加 `generateMockImages(count)` 方法
6. 添加分层持久化策略配置

#### Step 1.2: 重构 page-logic.js
**文件**: `js/page-logic.js`
**任务**:
1. 移除内嵌在各 HTML 页面的 IIFE 脚本调用逻辑
2. 保留 `DOMContentLoaded` 入口
3. 确保 `initArenaPage()` 等函数正确调用
4. 添加 `window.arenaInitialized` 检查

#### Step 1.3: 清理 arena.html
**文件**: `pages/arena.html`
**任务**:
1. 移除内嵌的 Enhanced Logic IIFE（行 686-~1100）
2. 保留 HTML 结构和 CSS
3. 依赖 `page-logic.js` 的初始化

#### Step 1.4: 清理 retouching.html
**文件**: `pages/retouching.html`
**任务**:
1. 移除内嵌的 Enhanced Logic IIFE
2. 保留批量处理面板 HTML
3. 依赖 `page-logic.js` 的初始化

#### Step 1.5: 清理 colorgrading.html
**文件**: `pages/colorgrading.html`
**任务**:
1. 移除内嵌的 Enhanced Logic IIFE
2. 保留批量处理面板 HTML
3. 依赖 `page-logic.js` 的初始化

#### Step 1.6: 功能验证
**任务**:
1. 测试 Arena 投票（确保不重复计数）
2. 测试选片流程
3. 测试精修功能
4. 测试调色功能
5. 测试批量工作流

---

### Phase 2: P1 状态管理 (优先级: 强烈建议)

#### Step 2.1: 创建 DataBridge
**文件**: `js/data-bridge.js` (新建)
**任务**:
1. 实现 `DataBridge.set(key, data)`
2. 实现 `DataBridge.get(key)`
3. 实现 `DataBridge.remove(key)`
4. 实现 `DataBridge.navigate(url, keepData)`
5. 实现 `DataBridge.clearAll(includePersisted)`
6. 添加 `ai-studio_` 前缀处理

#### Step 2.2: 迁移数据传递
**文件**: 各页面 HTML
**任务**:
1. 将 `sessionStorage.setItem` 替换为 `DataBridge.set`
2. 将 `sessionStorage.getItem` 替换为 `DataBridge.get`
3. 更新页面跳转使用 `DataBridge.navigate`

#### Step 2.3: 数据传递测试
**任务**:
1. 选片 → 去重数据流
2. 去重 → 精修数据流
3. 精修 → 调色数据流

---

### Phase 3: P2 代码质量 (优先级: 建议)

#### Step 3.1: 创建常量模块
**文件**: `js/constants.js` (新建)
**任务**:
1. 定义选片常量 (`DEFAULT_SELECT_RATIO`, `MIN_KEEP_COUNT`)
2. 定义 Arena 常量 (`IMAGES_PER_ARENA_GROUP`, `MIN_GROUP_SIZE`)
3. 定义 UI 常量 (`DEFAULT_PREVIEW_COUNT`, `MAX_AUDIT_LOG_SIZE`)
4. 定义工作流常量 (`SCAN_FAIL_RATE`)

#### Step 3.2: 替换魔法数字
**文件**: 各 engine 模块
**任务**:
1. `js/modules/culling-engine.js` - 替换选片常量
2. `js/modules/arena-manager.js` - 替换 Arena 常量
3. `js/modules/workflow-engine.js` - 替换工作流常量
4. `js/page-logic.js` - 替换 UI 常量

#### Step 3.3: 创建错误处理模块
**文件**: `js/error-handler.js` (新建)
**任务**:
1. 定义 `WorkflowError` 类
2. 实现 `ErrorHandler.handle(err, context)`
3. 实现用户反馈集成

---

### Phase 4: P3 用户体验 (优先级: 可选)

#### Step 4.1: 全局快捷键
**文件**: `js/page-logic.js`
**任务**:
1. 扩展键盘事件处理
2. 支持方向键、Space、Esc、?

#### Step 4.2: 进度反馈
**文件**: 各 engine 模块
**任务**:
1. 添加 ETA 估算
2. 添加当前处理项信息

---

## 风险控制

| 风险 | 影响 | 缓解措施 |
|------|------|---------|
| HTML 内嵌逻辑移除后功能异常 | 高 | 先备份，验证后删除 |
| sessionStorage 数据丢失 | 中 | 保持 key 一致性 |
| 浏览器兼容性 | 低 | 保持降级方案 |

## 验收标准

1. Arena 投票不重复计数
2. 所有页面功能正常工作
3. 批量工作流正常运行
4. 无 console 错误
5. 页面加载无异常
