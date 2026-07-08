# 问题诊断报告：项目下拉菜单在特定页面失效

**Run ID**: 2026-06-28-dropdown-fix-analysis

**诊断时间**: 2026-06-28

---

## 问题概述

用户报告：项目下拉菜单在照片去重、照片精修、AI调色、批量工作流页面均无效果。

---

## 根因分析

### 1. 代码引用检查

| 页面 | 引用 project-context.js | 调用 init() | 下拉菜单状态 |
|------|------------------------|-------------|-------------|
| projects.html | ✅ | ✅ 有自己的 initProjectContext() | ✅ 正常 |
| retouching.html | ✅ | ❌ 未调用 | ❌ 不工作 |
| arena.html | ✅ | ❌ 未调用 | ❌ 不工作 |
| culling.html | ✅ | ❌ 未调用 | ❌ 不工作 |
| colorgrading.html | ✅ | ❌ 未调用 | ❌ 不工作 |
| workflow.html | ✅ | ❌ 未调用 | ❌ 不工作 |

### 2. 根本原因

**ProjectContext.init() 方法从未被调用！**

**证据 1**: retouching.html L503 引用了脚本
```html
<script src="../js/components/project-context.js?v=20260627-6"></script>
```

**证据 2**: retouching.html L527-535 的 init 函数
```javascript
function init() {
  if (!document.querySelector('.retouching-layout')) return;

  applyProjectSettingsOnLoad();
  listenProjectChange();
  initStepIndicator();
  loadImages();
  bindEvents();
  // ❌ 缺少: ProjectContext.init();
}
```

**证据 3**: projects.html L1847-1864 有自己的实现
```javascript
function initProjectContext() {
  const ctxBtn = $('#projectContextBtn');
  // ... 手动绑定事件
}
```

### 3. 问题流程图

```
┌─────────────────────────────────────────────────────────────────┐
│                     当前架构问题                                  │
└─────────────────────────────────────────────────────────────────┘

projects.html                    其他业务页面
     │                                 │
     ▼                                 ▼
┌─────────────────┐          ┌─────────────────┐
│ initProject     │          │ ProjectContext   │
│ Context()       │          │ .init()         │
│ (手动绑定事件)   │          │ (从未调用)       │
└─────────────────┘          └─────────────────┘
     │                                 │
     ▼                                 ▼
  ✅ 正常                        ❌ 不工作
```

---

## 解决方案

### 方案 A（推荐）：在各页面调用 ProjectContext.init()

在每个业务页面的 `init()` 函数末尾添加：

```javascript
function init() {
  if (!document.querySelector('.retouching-layout')) return;

  applyProjectSettingsOnLoad();
  listenProjectChange();
  initStepIndicator();
  loadImages();
  bindEvents();
  
  // ✅ 新增：初始化项目下拉组件
  if (window.ProjectContext && typeof ProjectContext.init === 'function') {
    ProjectContext.init();
  }
}
```

### 方案 B（备选）：统一初始化入口

在所有页面底部添加统一初始化：

```javascript
// 所有页面底部添加
document.addEventListener('DOMContentLoaded', () => {
  if (window.ProjectContext && typeof ProjectContext.init === 'function') {
    ProjectContext.init();
  }
});
```

---

## 需要修改的文件

| 文件 | 修改位置 | 修改内容 |
|------|---------|---------|
| [retouching.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/retouching.html#L527-L535) | init() 函数 | 添加 `ProjectContext.init()` |
| [arena.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html) | init() 函数 | 添加 `ProjectContext.init()` |
| [culling.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/culling.html) | init() 函数 | 添加 `ProjectContext.init()` |
| [colorgrading.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/colorgrading.html) | init() 函数 | 添加 `ProjectContext.init()` |
| [workflow.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/workflow.html) | init() 函数 | 添加 `ProjectContext.init()` |

---

## 架构建议

**问题本质**：ProjectContext 组件存在但未正确集成到页面生命周期。

**长期建议**：
1. 创建一个 `shell-init.js` 统一初始化所有共享组件
2. 在所有业务页面引入并调用
3. 或者使用 iframe 方式加载 shell，实现真正的布局复用

---

## 结论

| 问题 | 原因 | 解决方案 |
|------|------|---------|
| 下拉菜单不工作 | `ProjectContext.init()` 未被调用 | 在各页面 init() 中添加调用 |
| 仅 projects.html 正常 | projects.html 有自己的实现 | 统一使用 ProjectContext 组件 |

---

**诊断完成。建议下一步：使用 `vibe-engineering-loop` 进行代码修复。**