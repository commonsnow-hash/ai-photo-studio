# Stage 3: 深度分析

## 一、现状分析

### 当前状态
客户选片导出板块由 `workflow-enhance.js` 动态注入，所有默认值都是硬编码的：

| 字段 | ID | 当前默认值 | 来源 |
|------|----|-----------|------|
| 项目名称 | `#cgProjectName` | "张晨 & 李薇 婚礼" | 硬编码 |
| 客户名称 | `#cgClientName` | "李薇女士" | 硬编码 |
| 密码保护 | `#cgPassword` | 未选中 | 硬编码 |
| 显示水印 | `#cgWatermark` | 选中 | 硬编码 |
| 导出照片 | 无ID | 12张固定示例照片 | 硬编码 |
| 水印文字 | 无ID | "© 摄影师工作室" | 硬编码 |

### 问题
1. ❌ 切换项目时，项目名称和客户名称不会更新
2. ❌ 导出时使用的是固定示例照片，不是当前项目的图片
3. ❌ 没有监听 projectchanged 事件
4. ❌ 切换项目时，导入的选片结果不会清空

---

## 二、需要同步的内容详解

### 1. 项目名称（P0 - 必须）
- **UI 控件**: `#cgProjectName` (text input)
- **数据来源**: `project.name`
- **映射关系**: 直接映射，1:1
- **修改时机**: 页面初始化时 + 切换项目时
- **用户可修改**: 是（用户可以手动修改）

### 2. 客户名称（P0 - 必须）
- **UI 控件**: `#cgClientName` (text input)
- **数据来源**: `project.client`
- **映射关系**: 直接映射，1:1
- **修改时机**: 页面初始化时 + 切换项目时
- **用户可修改**: 是

### 3. 导出照片使用项目图片库（P1 - 应该做）
- **当前实现**: 导出时生成 12 张固定示例照片
- **期望实现**: 导出时使用当前项目的 `imageLibrary`
- **数据来源**: `project.imageLibrary` 或 `selectedFiles`（工作流中选择的图片）
- **问题**:
  - 如果还没开始工作流，用项目图片库
  - 如果已经开始了工作流，用 workflowImages（处理后的图片）
  - 还是用选中的 selectedFiles？
- **建议**: 优先使用 `selectedFiles`（如果有的话），否则使用项目图片库

### 4. 密码保护（P2 - 可选）
- **UI 控件**: `#cgPassword` (checkbox) + `#cgPasswordValue` (text input)
- **数据来源**: 项目中没有对应字段
- **建议**: 保持默认值（不启用），切换项目时清空密码并取消勾选
- **原因**: 密码是敏感信息，不应该在项目切换时保留

### 5. 显示水印（P2 - 可选）
- **UI 控件**: `#cgWatermark` (checkbox)
- **数据来源**: 项目中没有直接对应字段
- **建议**: 保持默认值（启用），切换项目时重置为默认
- **原因**: 水印设置更多是工作室级别的配置，不是项目级别的

### 6. 水印文字（P2 - 可选）
- **当前实现**: 硬编码 "© 摄影师工作室"
- **数据来源**: 可能来自全局设置，不是项目设置
- **建议**: 保持不变，或者从全局配置读取

---

## 三、技术实现分析

### 3.1 注入时机问题
- `WorkflowEnhance.init()` 在 `DOMContentLoaded` 后延迟 100ms 调用
- 而 workflow 页面的 `applyProjectSettingsOnLoad()` 在 `init()` 中调用
- 所以 `injectClientGallerySection()` 执行时，项目信息已经加载好了
- 可以在注入后立即用项目数据填充默认值

### 3.2 事件监听问题
- 当前 `injectClientGallerySection()` 只绑定了按钮点击事件
- 没有监听 `projectchanged` 事件
- 需要添加事件监听器，在项目切换时更新 UI

### 3.3 作用域问题
- `injectClientGallerySection()` 在 `WorkflowEnhance` 模块内部
- 可以访问 `ProjectManager`（全局变量）
- 可以监听 `document` 上的 `projectchanged` 事件

---

## 四、与其他模块的关系

```
┌─────────────────────┐     ┌──────────────────────┐
│   ProjectManager    │     │ WorkflowEnhance      │
│  (全局项目管理)     │     │  (客户选片导出板块)  │
└─────────┬───────────┘     └──────────┬───────────┘
          │                            │
          │ projectchanged 事件        │ 监听事件
          │ ─────────────────────────▶ │
          │                            │
          │ getCurrentProject()        │ 调用获取当前项目
          │ ◀───────────────────────── │
          │                            │
┌─────────▼───────────┐     ┌──────────▼───────────┐
│   project-context   │     │  client-gallery.js    │
│  (顶部下拉菜单)     │     │  (生成选片页面)       │
└─────────────────────┘     └──────────────────────┘
```

---

## 五、实现方案对比

### 方案 A：在 workflow-enhance.js 中添加项目同步逻辑
- 在 `injectClientGallerySection()` 中添加 `projectchanged` 监听
- 添加 `updateFromProject(project)` 函数
- 初始化时调用一次

**优点**:
- 代码集中，都在 workflow-enhance.js 中
- 不影响 workflow.html 的主逻辑
- 符合"增强模块"的定位

**缺点**:
- 与 workflow.html 的项目同步逻辑分散在两个地方

### 方案 B：在 workflow.html 中添加同步逻辑
- 在 workflow.html 的 `applyProjectSettingsToUI()` 中添加客户选片相关的同步
- 操作 `#cgProjectName`、`#cgClientName` 等元素

**优点**:
- 所有项目同步逻辑集中在一个地方

**缺点**:
- 需要假设客户选片板块已经注入完成
- 时序问题：workflow-enhance 是延迟注入的

### 推荐方案
**方案 A** - 在 workflow-enhance.js 中处理
- 原因：客户选片导出是增强模块，应该自己管理自己的状态
- 初始化时从 ProjectManager 读取当前项目
- 监听 projectchanged 事件实时更新

---

## 六、详细实现建议

### 需要添加的函数
```javascript
function updateClientGalleryFromProject(project) {
  if (!project) return;
  
  // 1. 更新项目名称
  const projectNameInput = document.getElementById('cgProjectName');
  if (projectNameInput) projectNameInput.value = project.name || '';
  
  // 2. 更新客户名称
  const clientNameInput = document.getElementById('cgClientName');
  if (clientNameInput) clientNameInput.value = project.client || '';
  
  // 3. 重置密码（安全考虑）
  const passwordCb = document.getElementById('cgPassword');
  const passwordInput = document.getElementById('cgPasswordValue');
  if (passwordCb) passwordCb.checked = false;
  if (passwordInput) {
    passwordInput.value = '';
    passwordInput.disabled = true;
    passwordInput.style.opacity = '0.5';
  }
  
  // 4. 水印保持默认（或者从项目设置读取）
  const watermarkCb = document.getElementById('cgWatermark');
  if (watermarkCb) watermarkCb.checked = true;
}
```

### 需要修改的导出逻辑
- 导出时优先使用 `selectedFiles`（如果有的话）
- 否则使用项目的 `imageLibrary`
- 不再使用固定的 12 张示例照片

### 初始化时序
1. DOMContentLoaded → workflow 页面 init()
2. +100ms → WorkflowEnhance.init() → injectClientGallerySection()
3. inject 完成后 → 调用 updateClientGalleryFromProject()
4. 监听 projectchanged 事件 → 调用 updateClientGalleryFromProject()

---

## 七、优先级建议

| 功能 | 优先级 | 说明 |
|------|--------|------|
| 项目名称同步 | P0 | 最基本，用户明确要求 |
| 客户名称同步 | P0 | 最基本，用户明确要求 |
| 导出使用项目图片 | P1 | 更合理的默认行为 |
| 密码重置 | P1 | 安全考虑 |
| 水印设置同步 | P2 | 可以保持默认 |
| 水印文字同步 | P2 | 可以保持默认 |
