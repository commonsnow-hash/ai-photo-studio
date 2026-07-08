# 项目下拉菜单修复实施计划

## 任务清单

### 任务 1: 修复 StateManager 变量引用 (P0)
- 文件: js/state-manager.js
- 修改内容:
  - getPreset: presets → window.presets || []
  - getAllPresets: presets → window.presets || []
  - generateMockImages → window.generateMockImages || (() => [])
  - getSampleImages: sampleImages → window.sampleImages || []
  - 添加 getSampleImage 安全引用
- 预计时间: 5 分钟

### 任务 2: 修复 ProjectManager 示例数据初始化 (P1)
- 文件: js/modules/project-manager.js
- 修改内容:
  - 在 init() 中添加 initSampleData() 调用
  - 实现 initSampleData() 方法（3 个示例项目）
  - 实现 upgradeExistingProjects() 方法
- 预计时间: 15 分钟

### 任务 3: 验证下拉菜单事件机制 (P2)
- 文件: js/components/project-context.js
- 验证内容:
  - mousedown 事件关闭逻辑
  - stopPropagation 正确使用
  - 菜单项点击后正确关闭
- 预计时间: 5 分钟

### 任务 4: 验证 z-index 层级 (P3)
- 验证内容:
  - 下拉菜单显示在最上层
  - 不被 step-indicator 或其他元素遮挡
- 预计时间: 5 分钟

### 任务 5: 跨页面功能测试 (P2)
- 测试页面:
  - pages/culling.html
  - pages/arena.html
  - pages/retouching.html
  - pages/colorgrading.html
  - pages/workflow.html
- 测试项:
  - 下拉菜单打开/关闭
  - 最近项目列表显示
  - 项目切换功能
  - 控制台错误检查
- 预计时间: 15 分钟

## 总预计时间: 45 分钟

## 执行顺序
1. 任务 1 (P0) → 任务 2 (P1) → 任务 3 (P2) → 任务 4 (P3) → 任务 5 (P2)
