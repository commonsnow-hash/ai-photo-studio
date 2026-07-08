# Stage 5: 首次实施

## 实施进度

### 任务 1: 修复 StateManager 变量引用 ✅ 已完成
- **文件**: `js/state-manager.js`
- **修改内容**:
  - `getPreset()`: 改用 `window.presets || []`，添加空值保护
  - `getAllPresets()`: 改用 `window.presets || []`
  - `generateMockImages()`: 改用 `window.generateMockImages`，添加类型检查
  - `getSampleImage()`: 改用 `window.getSampleImage`，添加 fallback 逻辑
  - `getSampleImages()`: 改用 `window.sampleImages || []`
- **验证**: 语法正确，逻辑保持不变

### 任务 2: 修复 ProjectManager 示例数据初始化 ✅ 已完成
- **文件**: `js/modules/project-manager.js`
- **修改内容**:
  - 在 `init()` 中添加 `initSampleData()` 调用
  - 实现 `initSampleData()` 方法，包含 3 个示例项目
  - 实现 `upgradeExistingProjects()` 方法，升级现有项目数据
  - 实现 `createProjectInternal()` 内部方法，不触发通知
  - 实现 `updateStatsInternal()` 内部方法
  - 实现 `updateProjectInternal()` 内部方法
- **幂等性保证**: 已有项目时不重复创建，只升级缺失字段

### 任务 3: 验证下拉菜单事件机制 ⏳ 待验证
- **状态**: 代码审查通过，project-context.js 已使用 mousedown 机制
- **待浏览器测试验证**

### 任务 4: 验证 z-index 层级 ⏳ 待验证
- **状态**: 代码审查通过，z-index 设置合理
  - .shell-header: 100 !important
  - .project-context-menu: 200
  - step-indicator: 30
- **待浏览器测试验证**

### 任务 5: 跨页面功能测试 ⏳ 待测试
- **待浏览器测试验证**

## 实施总结

已完成代码修改，下一步需要通过浏览器测试验证所有修复是否生效。

**代码修改文件**:
1. ✅ `js/state-manager.js` - 修复变量引用
2. ✅ `js/modules/project-manager.js` - 添加示例数据初始化

**待验证**:
- 浏览器功能测试
- 跨页面一致性验证
- 无控制台错误
