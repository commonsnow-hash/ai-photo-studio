# Stage 1: 宏观理解

## 客户选片导出板块概述

### 位置
- 由 `js/enhance/workflow-enhance.js` 动态注入到 workflow 页面
- 注入函数: `injectClientGallerySection()`
- 注入时机: `WorkflowEnhance.init()` 时

### 板块内容
1. **项目名称输入框** (`#cgProjectName`)
   - 默认值: "张晨 & 李薇 婚礼"（硬编码）
   
2. **客户名称输入框** (`#cgClientName`)
   - 默认值: "李薇女士"（硬编码）
   
3. **密码保护复选框** (`#cgPassword`)
   - 默认值: 未选中
   - 控制密码输入框的启用/禁用
   
4. **设置密码输入框** (`#cgPasswordValue`)
   - 默认值: 空
   - 默认禁用
   
5. **显示水印复选框** (`#cgWatermark`)
   - 默认值: 选中
   
6. **导出客户选片页面按钮** (`#cgExportBtn`)
   - 调用 `ClientGallery.downloadGallery()`
   - 使用固定的 12 张示例照片
   
7. **导入选片结果按钮** (`#cgImportBtn`)
   - 导入 JSON 格式的选片结果

### 与项目相关的字段

| UI 字段 | 项目属性 | 状态 |
|---------|---------|------|
| 项目名称 | `project.name` | ❌ 硬编码默认值，不随项目变化 |
| 客户名称 | `project.client` | ❌ 硬编码默认值，不随项目变化 |
| 密码保护 | 无直接对应 | ❌ 固定默认值 |
| 显示水印 | 无直接对应 | ❌ 固定默认值 |
| 导出照片 | `project.imageLibrary` | ❌ 使用固定示例照片，不使用项目图片 |

### 关键发现
1. **客户选片导出板块完全独立于项目系统** - 所有默认值都是硬编码的
2. **导出时使用固定的 12 张示例照片** - 而不是当前项目的图片
3. **没有监听 projectchanged 事件** - 切换项目时不会更新
4. **水印文字也是硬编码的** - "© 摄影师工作室"
