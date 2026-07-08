# Stage 3: 方案设计

## 修复目标
修复顶部导航栏项目下拉菜单在所有业务页面中的功能问题，确保：
1. 下拉菜单可以正常打开和关闭
2. 显示最近项目列表
3. 项目切换功能正常工作
4. 不会被其他 UI 元素遮挡

## 修复方案总览

### 方案 1: StateManager 变量引用修复（P0 - 严重）

**问题**: `state-manager.js` 中直接引用 `presets`、`generateMockImages`、`sampleImages`、`getSampleImage` 等变量，这些变量实际定义在 `mock-data.js` 中并挂载到 `window` 上。

**根因**: 虽然 mock-data.js 在 state-manager.js 之前加载，但在 IIFE 作用域内直接使用未声明的变量，在某些执行上下文中可能导致 ReferenceError。

**修复方案**:
1. 将所有直接引用改为通过 `window.xxx` 访问
2. 添加空值保护，防止 mock-data.js 未加载时崩溃
3. 在文件顶部添加依赖声明注释

**修改文件**: `js/state-manager.js`

**修改点**:
- 第 670 行: `presets` → `window.presets || []`
- 第 671 行: `presets` → `window.presets || []`
- 第 674 行: `generateMockImages` → `window.generateMockImages || (() => [])`
- 第 678 行: `sampleImages` → `window.sampleImages || []`
- 添加 `getSampleImage` 的安全引用

---

### 方案 2: 项目数据初始化修复（P1 - 高）

**问题**: 业务页面（选片、去重、精修、调色、批量工作流）访问时，ProjectManager 中没有项目数据，导致下拉菜单只显示"管理所有项目"按钮，没有最近项目列表。

**根因**: `initSampleProjects()` 函数只在 `projects-page.js` 中定义和调用，仅在项目管理页面执行。用户直接访问业务页面时不会初始化示例项目。

**修复方案**:
1. 将示例项目初始化逻辑移到 `project-manager.js` 中，作为 `init()` 方法的一部分
2. 添加 `initSampleData()` 方法，在没有项目数据时自动创建示例项目
3. 保持与现有 `projects-page.js` 中相同的示例项目数据

**修改文件**: `js/modules/project-manager.js`

**修改点**:
- 在 `init()` 方法中添加 `initSampleData()` 调用
- 新增 `initSampleData()` 方法，包含 3 个示例项目
- 新增 `upgradeExistingProjects()` 方法（从 projects-page.js 迁移）

---

### 方案 3: 下拉菜单事件机制优化（P2 - 中）

**问题**: 
1. `project-context.js` 使用 `mousedown` 事件关闭菜单，而 `projects.html` 中使用 `click` 事件，行为不一致
2. 点击菜单项后可能因为事件冒泡导致菜单立即关闭

**修复方案**:
1. 统一使用 `mousedown` 事件机制（已在 project-context.js 中实现）
2. 确保所有交互都有正确的 `stopPropagation()`
3. 验证事件冒泡不会导致意外关闭

**修改文件**: `js/components/project-context.js`

**验证点**:
- 点击按钮 → 打开菜单 ✓
- 点击菜单外区域 → 关闭菜单 ✓
- 点击菜单项 → 执行操作后关闭菜单 ✓
- 点击菜单内空白区域 → 不关闭菜单 ✓

---

### 方案 4: z-index 层级验证与优化（P3 - 低）

**问题**: 下拉菜单可能被步骤指示器或其他 UI 元素遮挡。

**当前状态**（已检查）:
- `.shell-header` z-index: 100 !important ✓
- `.project-context-menu` z-index: 200 ✓
- step-indicator z-index: 30 ✓

**修复方案**:
1. 验证当前设置是否足够
2. 检查是否有其他高 z-index 元素可能遮挡
3. 如有问题，调整 z-index 值

**修改文件**: `css/shell.css`（如需要）

---

### 方案 5: 跨页面一致性检查（P3 - 低）

**问题**: 确保所有业务页面的下拉菜单行为一致。

**检查清单**:
- [ ] 所有页面都有 `#projectContext` HTML 结构
- [ ] 所有页面都引入了 `project-manager.js`
- [ ] 所有页面都引入了 `project-context.js`
- [ ] 脚本加载顺序正确（project-manager → project-context）
- [ ] ProjectContext 正确初始化

**修改文件**: 5 个业务页面 HTML（如需要）

---

## 实施计划

### 任务 1: 修复 StateManager 变量引用
- **优先级**: P0
- **预计耗时**: 5 分钟
- **文件**: `js/state-manager.js`
- **步骤**:
  1. 修改 getPreset 方法，使用 window.presets
  2. 修改 getAllPresets 方法，使用 window.presets
  3. 修改 generateMockImages 引用，使用 window.generateMockImages
  4. 修改 getSampleImages 方法，使用 window.sampleImages
  5. 添加 getSampleImage 的安全引用
  6. 添加空值保护

### 任务 2: 修复 ProjectManager 示例数据初始化
- **优先级**: P1
- **预计耗时**: 15 分钟
- **文件**: `js/modules/project-manager.js`
- **步骤**:
  1. 在 init() 方法中添加 initSampleData() 调用
  2. 实现 initSampleData() 方法
  3. 实现 upgradeExistingProjects() 方法
  4. 确保数据格式与 projects-page.js 一致

### 任务 3: 验证下拉菜单事件机制
- **优先级**: P2
- **预计耗时**: 5 分钟
- **文件**: `js/components/project-context.js`
- **步骤**:
  1. 审查事件绑定逻辑
  2. 确保 stopPropagation 正确使用
  3. 验证 mousedown 事件工作正常

### 任务 4: 验证 z-index 层级
- **优先级**: P3
- **预计耗时**: 5 分钟
- **步骤**:
  1. 启动浏览器测试
  2. 检查下拉菜单是否被遮挡
  3. 如有问题，调整 z-index

### 任务 5: 跨页面功能测试
- **优先级**: P2
- **预计耗时**: 15 分钟
- **页面**: culling, arena, retouching, colorgrading, workflow
- **测试项**:
  1. 下拉菜单能否打开
  2. 是否显示最近项目列表
  3. 点击项目能否切换
  4. 切换后是否有 toast 提示
  5. 菜单能否正常关闭

---

## 风险评估

| 风险 | 影响 | 概率 | 缓解措施 |
|------|------|------|----------|
| 修改 ProjectManager 影响项目管理页面 | 中 | 低 | 保持与现有 projects-page.js 逻辑一致，添加幂等性检查 |
| StateManager 修改导致其他功能异常 | 高 | 低 | 仅修改变量引用方式，不改变业务逻辑 |
| 事件修改导致菜单关闭异常 | 中 | 中 | 充分测试所有交互场景 |

---

## 验收标准

1. ✅ 所有业务页面的下拉菜单都能正常打开和关闭
2. ✅ 下拉菜单中显示最近项目列表（至少 3 个示例项目）
3. ✅ 点击项目可以切换，并有成功提示
4. ✅ 下拉菜单不会被其他 UI 元素遮挡
5. ✅ 控制台没有相关错误
6. ✅ 项目管理页面功能不受影响

---

## spec 完整度评估
- 评分: 90/100
- 说明: 方案设计完整，覆盖了所有已发现的问题，风险评估充分，实施计划清晰
