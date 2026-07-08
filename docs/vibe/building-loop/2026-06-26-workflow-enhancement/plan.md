# 实施计划 (Plan)

## 项目：AI Photo Studio 工作流贯通与体验提升
### 预计工期：4 个阶段 / 12 个子任务
---

## 阶段 1：基础组件建设

### 任务 1.1：创建 ImageData 工具模块
- **文件**：`js/utils/image-data.js`
- **内容**：
  - `ImageDataUtils.create(raw, index)` - 创建标准 ImageData 对象
  - `ImageDataUtils.toTransfer(img)` - 转换为跨页传递格式（去除 blob URL）
  - `ImageDataUtils.fromTransfer(data)` - 从传递格式恢复（加载 blob）
  - `ImageDataUtils.validate(data)` - 校验数据格式
  - `ImageDataUtils.batchToTransfer(images)` - 批量转换
  - `ImageDataUtils.batchFromTransfer(dataList)` - 批量恢复
- **验收标准**：
  - 可以正确创建 ImageData 对象
  - toTransfer 后的结果不包含 previewUrl
  - fromTransfer 后可以正确加载图片
  - validate 能检测出缺失必填字段的数据

### 任务 1.2：创建批量处理面板组件
- **文件**：`js/components/batch-panel.js`
- **内容**：
  - BatchPanel 类，构造函数接受配置
  - 渲染方法：标题、进度条、缩略图网格、操作按钮
  - 状态管理：idle / processing / done / error
  - 事件绑定：按钮点击、缩略图点击
  - 进度更新方法
- **验收标准**：
  - 可以在任意容器中渲染批量面板
  - 四张状态切换正确
  - 进度条和百分比同步更新
  - 缩略图点击回调正常工作

### 任务 1.3：创建步骤指示器组件
- **文件**：`js/components/step-indicator.js`
- **内容**：
  - StepIndicator 类
  - 5 个步骤：选片 → 擂台 → 精修 → 调色 → 完成
  - 当前步骤高亮、已完成步骤打勾
  - 方法：setCurrentStep, markCompleted, reset
- **验收标准**：
  - 可以正确渲染步骤指示器
  - 当前步骤和已完成步骤样式正确
  - 方法调用后 UI 正确更新

---

## 阶段 2：选片 + Arena 页面改造

### 任务 2.1：改造选片页面
- **文件**：`pages/culling.html`, `js/page-logic.js`
- **内容**：
  - 使用 ImageDataUtils 统一数据格式
  - 添加步骤指示器（当前：选片）
  - 「进入 Arena 擂台」按钮添加确认对话框
  - 将 HTML 中的 Enhanced Logic 迁移到 page-logic.js
  - 删除 HTML 中的 Enhanced Logic 脚本
- **验收标准**：
  - 选片页面功能正常
  - 数据格式符合 ImageData 规范
  - 步骤指示器正确显示
  - 跳转前有确认对话框
  - 控制台无错误

### 任务 2.2：改造 Arena 页面
- **文件**：`pages/arena.html`, `js/page-logic.js`
- **内容**：
  - 使用 ImageDataUtils 统一数据格式
  - 添加步骤指示器（当前：擂台，已完成：选片）
  - 页面加载时显示骨架屏
  - 侧边栏 winner 列表使用 BatchPanel 组件风格
  - 「进入人像精修」按钮添加确认对话框
  - 将 HTML 中的 Enhanced Logic 迁移到 page-logic.js
  - 删除 HTML 中的 Enhanced Logic 脚本
- **验收标准**：
  - Arena 页面功能正常
  - 数据格式符合 ImageData 规范
  - 步骤指示器正确显示
  - 加载时有骨架屏
  - 跳转前有确认对话框
  - 控制台无错误

---

## 阶段 3：精修 + 调色页面改造

### 任务 3.1：改造精修页面
- **文件**：`pages/retouching.html`, `js/page-logic.js`
- **内容**：
  - 使用 ImageDataUtils 统一数据格式
  - 左侧批量面板替换为 BatchPanel 组件
  - 添加步骤指示器（当前：精修，已完成：选片+擂台）
  - 页面加载时显示骨架屏
  - 「进入 AI 调色」按钮添加确认对话框
  - 将 HTML 中的 Enhanced Logic 迁移到 page-logic.js
  - 删除 HTML 中的 Enhanced Logic 脚本
- **验收标准**：
  - 精修页面功能正常
  - 批量面板使用 BatchPanel 组件
  - 步骤指示器正确显示
  - 加载时有骨架屏
  - 跳转前有确认对话框
  - 控制台无错误

### 任务 3.2：改造调色页面
- **文件**：`pages/colorgrading.html`, `js/page-logic.js`
- **内容**：
  - 使用 ImageDataUtils 统一数据格式
  - 左侧批量面板替换为 BatchPanel 组件
  - 添加步骤指示器（当前：调色，已完成：选片+擂台+精修）
  - 页面加载时显示骨架屏
  - 完成态视觉优化（成功动画）
  - 将 HTML 中的 Enhanced Logic 迁移到 page-logic.js
  - 删除 HTML 中的 Enhanced Logic 脚本
- **验收标准**：
  - 调色页面功能正常
  - 批量面板使用 BatchPanel 组件
  - 步骤指示器正确显示
  - 加载时有骨架屏
  - 完成态有成功动画
  - 控制台无错误

---

## 阶段 4：收尾验证

### 任务 4.1：端到端测试
- **内容**：
  - 从选片页面开始，完整走一遍工作流
  - 验证每个页面的数据传递正确
  - 验证批量处理功能正常
  - 验证步骤指示器状态正确
- **验收标准**：
  - 完整工作流无错误
  - 数据在各页面间正确传递
  - 所有 UI 组件正常工作

### 任务 4.2：清理和优化
- **内容**：
  - 检查并删除冗余代码
  - 检查 CSS 一致性
  - 优化动画和过渡效果
  - 确保所有页面响应式正常
- **验收标准**：
  - 无冗余代码
  - UI 风格统一
  - 动画流畅

---

## 依赖关系

```
阶段 1 (基础组件)
    ↓
阶段 2 (选片 + Arena)
    ↓
阶段 3 (精修 + 调色)
    ↓
阶段 4 (收尾验证)
```

- 阶段 1 是基础，必须先完成
- 阶段 2 和阶段 3 的页面改造可以部分并行（但数据格式要先统一）
- 阶段 4 依赖所有页面改造完成

---

## 风险和应对

| 风险 | 概率 | 影响 | 应对措施 |
|------|------|------|---------|
| 原有逻辑太复杂，迁移困难 | 中 | 高 | 分步骤迁移，每步验证，保留原有代码作为 fallback |
| 组件 API 设计不合理，需要返工 | 中 | 中 | 先用一个页面试点，验证后再推广到其他页面 |
| 状态同步出问题 | 高 | 中 | 以 StateManager 为真相来源，页面变量只是引用 |
| 测试不充分，遗漏 bug | 中 | 高 | 每个阶段都做充分测试，最后端到端验证 |
