# 批量工作流 - 客户选片导出项目同步分析

## 一句话总结

**客户选片导出板块目前完全独立于项目系统，所有默认值都是硬编码的。切换项目时，项目名称、客户名称、导出图片都不会更新。需要在 workflow-enhance.js 中添加项目同步逻辑。**

---

## 问题现状

### 当前状态
客户选片导出板块由 `workflow-enhance.js` 动态注入，所有默认值都是硬编码的：

| 字段 | ID | 当前默认值 | 随项目变化？ |
|------|----|-----------|:-----------:|
| 项目名称 | `#cgProjectName` | "张晨 & 李薇 婚礼" | ❌ 否 |
| 客户名称 | `#cgClientName` | "李薇女士" | ❌ 否 |
| 密码保护 | `#cgPassword` | 未选中 | ❌ 否 |
| 显示水印 | `#cgWatermark` | 选中 | ❌ 否 |
| 导出照片 | 无ID | 12张固定示例照片 | ❌ 否 |

### 涉及文件
- [workflow-enhance.js](file:///Users/blacksheep/AI/AI-studio-demo/js/enhance/workflow-enhance.js) - 客户选片导出板块的注入和逻辑
- [client-gallery.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/client-gallery.js) - 选片页面生成逻辑

---

## 需要同步的内容

### P0 - 必须实现

#### 1. 项目名称同步
- **UI 控件**: `#cgProjectName` (文本输入框)
- **数据来源**: `project.name`
- **映射关系**: 直接映射，1:1
- **更新时机**: 页面初始化 + 项目切换
- **用户可修改**: 是

#### 2. 客户名称同步
- **UI 控件**: `#cgClientName` (文本输入框)
- **数据来源**: `project.client`
- **映射关系**: 直接映射，1:1
- **更新时机**: 页面初始化 + 项目切换
- **用户可修改**: 是

---

### P1 - 应该实现

#### 3. 导出使用项目图片
- **当前**: 导出时使用 12 张固定示例照片
- **期望**: 导出时使用当前项目的图片
- **优先级**:
  1. 如果有 `selectedFiles`（用户选择的文件夹图片），使用它
  2. 否则使用项目的 `imageLibrary`
- **修改位置**: 导出按钮的点击事件处理函数

#### 4. 密码重置
- **当前**: 切换项目时密码保持不变
- **期望**: 切换项目时清空密码、取消勾选密码保护
- **原因**: 安全考虑，密码是敏感信息，不应该跨项目保留

---

### P2 - 可以实现

#### 5. 显示水印开关
- 可以保持默认值（启用），也可以从项目设置读取
- 建议：保持默认，不与项目绑定

#### 6. 水印文字
- 当前硬编码为 "© 摄影师工作室"
- 可以考虑从全局设置读取，不是项目级别的配置

---

## 实现方案

### 推荐方案：在 workflow-enhance.js 中添加项目同步逻辑

#### 理由
1. 客户选片导出是增强模块，应该自己管理自己的状态
2. 代码集中，不影响 workflow.html 主逻辑
3. 符合"增强模块"的定位

#### 需要添加的内容

##### 1. updateClientGalleryFromProject() 函数
```javascript
function updateClientGalleryFromProject(project) {
  if (!project) return;
  
  // 更新项目名称
  const projectNameInput = document.getElementById('cgProjectName');
  if (projectNameInput) projectNameInput.value = project.name || '';
  
  // 更新客户名称
  const clientNameInput = document.getElementById('cgClientName');
  if (clientNameInput) clientNameInput.value = project.client || '';
  
  // 重置密码（安全考虑）
  const passwordCb = document.getElementById('cgPassword');
  const passwordInput = document.getElementById('cgPasswordValue');
  if (passwordCb) passwordCb.checked = false;
  if (passwordInput) {
    passwordInput.value = '';
    passwordInput.disabled = true;
    passwordInput.style.opacity = '0.5';
  }
}
```

##### 2. 监听 projectchanged 事件
在 `injectClientGallerySection()` 末尾添加：
```javascript
document.addEventListener('projectchanged', (e) => {
  updateClientGalleryFromProject(e.detail.project);
});
```

##### 3. 初始化时调用一次
在 `injectClientGallerySection()` 末尾添加：
```javascript
if (window.ProjectManager) {
  const project = ProjectManager.getCurrentProject();
  updateClientGalleryFromProject(project);
}
```

##### 4. 修改导出逻辑
把固定示例照片改为使用项目图片或用户选择的图片：
```javascript
// 优先使用用户选择的图片，否则使用项目图片库
let photos = [];
if (typeof selectedFiles !== 'undefined' && selectedFiles.length > 0) {
  // 使用用户选择的图片
  photos = selectedFiles.slice(0, 20).map((f, i) => ({
    id: 'photo-' + (i + 1),
    src: URL.createObjectURL(f),
    filename: f.name,
    thumbnail: URL.createObjectURL(f)
  }));
} else if (window.ProjectImages && window.ProjectManager) {
  // 使用项目图片库
  const library = ProjectImages.getCurrentLibrary();
  photos = library.slice(0, 20).map((src, i) => ({
    id: 'photo-' + (i + 1),
    src: src,
    filename: `photo-${String(i + 1).padStart(2, '0')}.png`,
    thumbnail: src
  }));
} else {
  // fallback: 示例照片
  photos = Array.from({ length: 12 }, (_, i) => ({ ... }));
}
```

---

## 初始化时序

```
DOMContentLoaded
    ↓
workflow.html init()
    ↓  (+100ms)
WorkflowEnhance.init()
    ↓
injectClientGallerySection()
    ↓
1. 注入 HTML
2. 绑定按钮事件
3. 读取当前项目，填充默认值 ← 新增
4. 监听 projectchanged 事件 ← 新增
```

---

## 优先级总览

| 功能 | 优先级 | 工作量 |
|------|:------:|:------:|
| 项目名称同步 | P0 | 小 |
| 客户名称同步 | P0 | 小 |
| 导出使用项目图片 | P1 | 中 |
| 切换项目重置密码 | P1 | 小 |
| 水印设置同步 | P2 | 小 |
| 水印文字同步 | P2 | 小 |

---

## 验证方法

修复后，按以下步骤验证：

1. 打开 workflow 页面
2. 滚动到"客户选片导出"板块
3. 检查项目名称和客户名称是否与当前项目匹配
4. 切换项目
5. 检查项目名称和客户名称是否更新
6. 检查密码是否被清空
7. 点击导出，检查导出的图片是否是当前项目的图片
