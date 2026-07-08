# Stage 1: 想法分析与定位

## 原始需求描述
修复顶部导航栏项目下拉菜单在照片去重、照片精修、AI调色、批量工作流页面中均无任何效果的问题。

## 建设模式判定
- **模式**: 增量功能修复（Bug Fix）
- **依据**: 
  - 项目下拉菜单组件已存在（project-context.js）
  - 所有业务页面已有 HTML 结构和脚本引入
  - 问题是功能异常而非缺失

## 问题范围概述

### 已确认的问题

1. **state-manager.js 引用未定义变量（严重）**
   - 位置: `js/state-manager.js` 第 670、674、678 行
   - 问题: 直接使用 `presets`、`generateMockImages`、`sampleImages`、`getSampleImage` 变量
   - 现象: 控制台报错 `ReferenceError: generateMockImages is not defined`
   - 影响: 可能导致 StateManager 初始化失败，进而影响依赖它的功能

2. **下拉菜单无项目数据（中等）**
   - 位置: 所有业务页面的项目下拉菜单
   - 问题: 点击后只显示"管理所有项目"按钮，无最近项目列表
   - 可能原因: ProjectManager 中没有项目数据，或渲染逻辑有问题

3. **下拉菜单 z-index 层级问题（已修复？需验证）**
   - 位置: `css/shell.css` 和 `js/components/step-indicator.js`
   - 当前状态: 
     - `.shell-header` z-index: 100 !important
     - `.project-context-menu` z-index: 200
     - step-indicator z-index: 30
   - 需验证: 下拉菜单是否还会被其他元素遮挡

### 已确认正常的功能

1. **下拉菜单点击可打开**
   - 测试页面: workflow.html
   - 结果: 点击后菜单确实展开，显示"管理所有项目"按钮

2. **脚本加载顺序正确**
   - project-manager.js 在 project-context.js 之前加载
   - mock-data.js 在 state-manager.js 之前加载

3. **组件自动初始化**
   - project-context.js 会在 DOMContentLoaded 时自动调用 init()

## 信息完整度评估
- 评分: 85/100
- 说明: 已通过代码审查和浏览器测试确认了主要问题，但还需要进一步验证部分细节（如 z-index 遮挡问题是否完全解决）

## 下一步计划
进入 Stage 2，对问题进行分类和拆解，确定修复范围和优先级。
