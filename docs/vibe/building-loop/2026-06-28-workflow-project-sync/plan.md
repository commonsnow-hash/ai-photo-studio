# 实施计划

## 任务清单

### Task 1: 添加 applyProjectSettingsToUI 函数
- 根据项目设置更新配置面板的 UI 控件
- 选片比例、精修预设、调色风格

### Task 2: 修改 applyProjectSettingsOnLoad
- 调用 applyProjectSettingsToUI
- 调用 loadDefaultImages

### Task 3: 修改 listenProjectChange
- 增加参数同步
- 增加状态重置
- 重新加载项目图片

### Task 4: 添加 loadDefaultImages 函数
- 从项目图片库加载图片
- 更新文件夹信息和配置面板

### Task 5: 添加 resetWorkflowState 函数
- 重置页面状态（图片、进度、预览等）

### Task 6: 浏览器测试验证
- 测试切换项目时各部分是否更新
- 测试手动选择文件夹是否仍然可用
