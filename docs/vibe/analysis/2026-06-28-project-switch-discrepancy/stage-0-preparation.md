# Stage 0: 准备

## 分析目标
分析为什么顶部导航栏项目下拉菜单更换项目时，只有智能选片 tab 页面的内容会变化，其他 tab（去重、精修、调色、批量工作流）都不会变化，所展示的内容和选择的项目无关。

## 分析范围
- **涉及页面**:
  - pages/culling.html（智能选片）
  - pages/arena.html（照片去重）
  - pages/retouching.html（照片精修）
  - pages/colorgrading.html（AI 调色）
  - pages/workflow.html（批量工作流）

- **涉及模块**:
  - js/components/project-context.js（项目下拉菜单）
  - js/modules/project-manager.js（项目管理）
  - js/state-manager.js（状态管理）

- **关注重点**:
  - 各页面的 `projectchanged` 事件监听器
  - 各页面的图片加载逻辑
  - 各页面和项目数据的绑定关系
  - 为什么 culling 页面会变化而其他页面不会

## 分析深度
- 深度：深入到函数级别的代码分析
- 重点：对比各页面的差异，找出根因

## Run-ID
`2026-06-28-project-switch-discrepancy`
