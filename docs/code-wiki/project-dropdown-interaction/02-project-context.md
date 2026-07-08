# 02: ProjectContext 组件详解

## 组件概述

**文件**: [js/components/project-context.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js)

**职责**: 在所有业务页面顶部显示当前项目上下文，提供快速项目切换功能。

**渲染位置**: Header左侧（App Title右侧）

## 核心业务流程

```
用户点击下拉按钮
    │
    ▼
renderRecentProjects()
    │ 从 ProjectManager 获取最近5个项目
    │ 按 updatedAt 降序排列
    ▼
用户选择项目
    │
    ▼
switchProject(projectId)
    │
    ├─▶ ProjectManager.setCurrentProject(id)
    │       保存到 localStorage
    │
    ├─▶ StateManager.applyProjectSettings(project)
    │       应用预设参数到状态
    │
    ├─▶ dispatchEvent('projectchanged')
    │       通知各页面
    │
    └─▶ UI.showToast("已切换到项目: xxx")
```

## 关键代码解析

### 初始化

```javascript
// project-context.js L152-156
function init() {
  if (!window.ProjectManager) {
    console.warn('ProjectManager not loaded');
    return;
  }
  
  createDOM();                    // 创建DOM结构
  updateDisplay();                // 更新当前项目显示
  ProjectManager.subscribe(updateDisplay);  // 订阅状态变化
}
```

**文件**: [project-context.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js#L152-L156)

### 切换项目

```javascript
// project-context.js L101-122
function switchProject(projectId) {
  const oldProject = ProjectManager.getCurrentProject();
  ProjectManager.setCurrentProject(projectId);
  updateDisplay();
  
  const project = ProjectManager.getProject(projectId);
  
  // 关键：同步状态
  if (project && window.StateManager && StateManager.applyProjectSettings) {
    StateManager.applyProjectSettings(project);
  }
  
  // 关键：触发全局事件
  const event = new CustomEvent('projectchanged', {
    detail: { project, previousProject: oldProject }
  });
  document.dispatchEvent(event);
  
  // Toast提示
  if (window.UI && UI.showToast && project) {
    UI.showToast(`已切换到项目: ${project.name}`, 'success');
  }
}
```

**文件**: [project-context.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js#L101-L122)

### 渲染最近项目列表

```javascript
// project-context.js L40-70
function renderRecentProjects() {
  const list = document.getElementById('recentProjectsList');
  if (!list || !window.ProjectManager) return;
  
  // 获取最近5个项目
  const recentProjects = ProjectManager.getAllProjects('active', {
    limit: 5,
    sortBy: 'updatedAt',
    sortOrder: 'desc'
  });
  
  list.innerHTML = '';
  
  if (recentProjects.length === 0) {
    list.innerHTML = '<div class="menu-empty">暂无项目</div>';
    return;
  }
  
  // 渲染项目列表
  recentProjects.forEach(project => {
    const item = document.createElement('button');
    item.className = 'recent-project-item';
    item.dataset.projectId = project.id;
    item.innerHTML = `
      <span class="project-name">${project.name}</span>
      <span class="project-status">${project.status}</span>
    `;
    item.addEventListener('click', () => switchProject(project.id));
    list.appendChild(item);
  });
}
```

**文件**: [project-context.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js#L40-L70)

## DOM结构

```html
<div class="project-context-dropdown" style="position: relative;">
  <!-- 触发按钮 -->
  <button class="project-context-trigger">
    <span class="project-name">张晨 & 李薇 婚礼</span>
    <span class="project-status-badge">active</span>
    <svg class="dropdown-icon">...</svg>
  </button>
  
  <!-- 下拉菜单 -->
  <div class="project-context-menu">
    <div class="menu-header">最近项目</div>
    <div id="recentProjectsList">
      <!-- 动态渲染最近5个项目 -->
    </div>
    <button id="manageAllProjectsBtn">管理所有项目</button>
  </div>
</div>
```

## CSS样式

**文件**: [shell.css](file:///Users/blacksheep/AI/AI-studio-demo/css/shell.css#L83-L108)

```css
.shell-header .project-context-menu {
  position: absolute;
  top: 100%;
  left: 0;
  margin-top: 8px;
  width: 288px;
  z-index: 200;  /* 超出header边界仍可见 */
  opacity: 0;
  visibility: hidden;
  transform: translateY(-8px) scale(0.97);
  transition: all 200ms cubic-bezier(0.4, 0, 0.2, 1);
}

.shell-header .project-context-dropdown.open .project-context-menu {
  opacity: 1;
  visibility: visible;
  transform: translateY(0) scale(1);
}
```

## 事件监听

各业务页面监听 `projectchanged` 事件：

```javascript
// 示例：workflow.html
document.addEventListener('projectchanged', (e) => {
  const { project } = e.detail;
  if (project && window.StateManager) {
    StateManager.applyProjectSettings(project);
    UI.showToast(`已切换到项目: ${project.name}`, 'success');
  }
});
```

## 对其他页面的影响

切换项目后，以下设置自动应用到各页面：

| 页面 | 受影响设置 | 效果 |
|------|-----------|------|
| culling.html | cullingPreset, selectRatio | 应用选片预设 |
| arena.html | 无直接影响 | 继承选片结果 |
| retouching.html | retouchParams | 填充精修参数 |
| colorgrading.html | colorPreset | 选择调色预设 |
| workflow.html | 整个config | 工作流配置 |

---

*返回 [index.md](index.md)* | *下一章 [03-state-management.md](03-state-management.md)*