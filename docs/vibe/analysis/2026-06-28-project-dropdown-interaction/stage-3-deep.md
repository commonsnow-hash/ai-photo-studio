# Stage 3: Deep Analysis

## 维度1: 入口与导航

### 1.1 应用入口

**主入口**: `pages/projects.html`（项目管理页）

用户进入应用的典型流程：
```
projects.html (项目列表) → 选择项目 → 进入工作流
  → culling.html (选片) → arena.html (去重) 
  → retouching.html (精修) → colorgrading.html (调色)
  → workflow.html (批量工作流) 或 返回项目管理
```

### 1.2 Header 导航结构

**文件**: [shell.css](file:///Users/blacksheep/AI/AI-studio-demo/css/shell.css#L27-L34)

```css
.shell-header {
  height: var(--header-height);
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--border-subtle);
  z-index: 100 !important;  /* 修复后提高到100 */
}
```

**组成元素**:
1. **App Title**: "AI Photo Studio" + 图标
2. **ProjectContext**: 项目下拉菜单（本次分析重点）
3. **Device Badge**: GPU信息显示（仅在workflow页）
4. **Language Toggle**: 中文/EN切换

### 1.3 Tab 导航栏

**文件**: [shell.css](file:///Users/blacksheep/AI/AI-studio-demo/css/shell.css#L270-L315)

```css
.shell-tab-bar {
  height: var(--tab-height);
  background: var(--bg-primary);
  border-bottom: 1px solid var(--border-subtle);
}
```

**6个Tab页**:
| Tab | 页面 | 功能 |
|-----|------|------|
| 项目管理 | projects.html | 项目CRUD、列表 |
| 智能选片 | culling.html | 图片筛选、评分 |
| 照片去重 | arena.html | Arena对决投票 |
| 照片精修 | retouching.html | AI精修参数 |
| AI调色 | colorgrading.html | 调色算法LUT |
| 批量工作流 | workflow.html | 全流程自动化 |

### 1.4 StepIndicator 导航

**文件**: [step-indicator.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/step-indicator.js#L17-L23)

**5个工作流步骤**:
```javascript
this.steps = [
  { key: 'culling', label: '选片' },
  { key: 'arena', label: '去重' },
  { key: 'retouch', label: '精修' },
  { key: 'color', label: '调色' },
  { key: 'done', label: '完成' }
];
```

**渲染位置**: 在 culling/arena/retouching/colorgrading 4个页面顶部动态创建

**初始化代码**（各页面）:
```javascript
// retouching.html L537-L564
function initStepIndicator() {
  const stepContainer = document.createElement('div');
  stepContainer.id = 'workflow-step-indicator';
  document.querySelector('.retouching-layout').prepend(stepContainer);
  
  if (window.StepIndicator) {
    new StepIndicator({
      container: stepContainer,
      currentStep: 'retouch',
      completedSteps: ['culling', 'arena'],
      onStepClick: (key) => { window.location.href = key + '.html'; }
    });
  }
}
```

### 1.5 导航层级关系（z-index）

| 元素 | z-index | 定位方式 | 层级说明 |
|------|---------|---------|---------|
| Header | 100 | fixed | 最高层，下拉菜单不被遮挡 |
| Tab Bar | 40 | fixed | 顶部固定导航 |
| StepIndicator | 30 | sticky | 滚动时粘在顶部 |
| 下拉菜单 | 200 | absolute | 相对header，超出header边界 |
| Footer | 40 | fixed | 底部固定 |

**修复历史**: Header z-index 从50提升到100，解决下拉菜单被StepIndicator遮挡的问题。

---

## 维度2: 核心业务逻辑

### 2.1 ProjectContext 组件业务流程

**文件**: [project-context.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js)

**核心业务流程图**:

```
┌─────────────────────────────────────────────────────────────────┐
│                  ProjectContext 业务闭环                         │
└─────────────────────────────────────────────────────────────────┘

        ┌─────────────────────────────────────┐
        │  用户点击下拉按钮                     │
        │  projectContextBtn.click()          │
        └──────────────────────┬──────────────┘
                               │
                               ▼
        ┌─────────────────────────────────────┐
        │  renderRecentProjects()             │
        │  从 ProjectManager 获取最近5个项目    │
        │  按 updatedAt 降序排列              │
        └──────────────────────┬──────────────┘
                               │
                               ▼
        ┌─────────────────────────────────────┐
        │  用户选择项目                         │
        │  recent-project-item.click()        │
        └──────────────────────┬──────────────┘
                               │
                               ▼
        ┌─────────────────────────────────────┐
        │  switchProject(projectId)           │
        │  第101-122行                        │
        └──────────────────────┬──────────────┘
                               │
        ┌──────────────────────┴──────────────┐
        │                                      │
        ▼                                      ▼
┌───────────────────────┐          ┌───────────────────────┐
│ ProjectManager        │          │ StateManager          │
│ .setCurrentProject()  │          │ .applyProjectSettings │
│ 保存到 localStorage   │          │ 应用预设和参数         │
└───────────────────────┘          └───────────────────────┘
                               │
                               ▼
        ┌─────────────────────────────────────┐
        │  dispatchEvent('projectchanged')    │
        │  第114-117行                        │
        │  {detail: {project, previousProject}}│
        └──────────────────────┬──────────────┘
                               │
                               ▼
        ┌─────────────────────────────────────┐
        │  各页面监听并响应                     │
        │  document.addEventListener           │
        │  ('projectchanged', handler)        │
        └──────────────────────┬──────────────┘
                               │
                               ▼
        ┌─────────────────────────────────────┐
        │  UI.showToast() 提示切换成功         │
        │  页面内容根据新项目配置更新           │
        └─────────────────────────────────────┘
```

**关键代码解析**:

```javascript
// project-context.js L101-122
function switchProject(projectId) {
  if (!window.ProjectManager) return;

  const oldProject = ProjectManager.getCurrentProject();  // 获取旧项目
  ProjectManager.setCurrentProject(projectId);             // 设置新项目
  updateDisplay();                                          // 更新UI显示
  document.getElementById('projectContextMenu')?.classList.remove('open');

  const project = ProjectManager.getProject(projectId);    // 获取项目详情
  
  // 应用项目设置到 StateManager
  if (project && window.StateManager && StateManager.applyProjectSettings) {
    StateManager.applyProjectSettings(project);            // ← 关键：同步状态
  }

  // 触发全局事件
  const event = new CustomEvent('projectchanged', {
    detail: { project, previousProject: oldProject }
  });
  document.dispatchEvent(event);                            // ← 关键：通知各页面

  // Toast提示
  if (window.UI && UI.showToast && project) {
    UI.showToast(`已切换到项目: ${project.name}`, 'success');
  }
}
```

### 2.2 项目切换对各页面的影响

**项目设置结构** (project-manager.js L189-194):
```javascript
settings: {
  cullingPreset: 'wedding',       // 选片预设
  retouchParams: {},              // 精修参数
  colorPreset: 'cinematic'        // 调色预设
}
```

**StateManager.applyProjectSettings()** (state-manager.js L473-497):

```javascript
function applyProjectSettings(project) {
  if (!project || !project.settings) return;

  const settings = project.settings;

  // 应用选片预设
  if (settings.cullingPreset !== undefined) {
    state.culling.selectedPreset = settings.cullingPreset;
    notifySubscribers('culling.selectedPreset', settings.cullingPreset, null);
  }

  // 应用精修参数
  if (settings.retouchParams && typeof settings.retouchParams === 'object') {
    Object.assign(state.retouch.params, settings.retouchParams);
    notifySubscribers('retouch.params', deepClone(state.retouch.params), null);
  }

  // 应用调色预设
  if (settings.colorPreset !== undefined) {
    state.color.preset = settings.colorPreset;
    notifySubscribers('color.preset', settings.colorPreset, null);
  }

  schedulePersist();  // 持久化到 localStorage
}
```

**影响范围**:
| 页面 | 受影响的设置 | 效果 |
|------|-------------|------|
| culling.html | cullingPreset, selectRatio | 自动应用选片预设和保留比例 |
| retouching.html | retouchParams | 自动填充精修参数默认值 |
| colorgrading.html | colorPreset | 自动选择调色预设 |
| workflow.html | 整个config | 工作流配置继承项目设置 |

### 2.3 页面监听 projectchanged 事件

**workflow.html 示例** (workflow.html 内联脚本 L1003-1012):

```javascript
function listenProjectChange() {
  document.addEventListener('projectchanged', (e) => {
    const { project } = e.detail;
    if (project && window.StateManager) {
      StateManager.applyProjectSettings(project);
      if (window.UI && UI.showToast) {
        UI.showToast(`已切换到项目: ${project.name}`, 'success');
      }
    }
  });
}
```

---

## 维度3: 数据流与状态管理

### 3.1 数据流向全景图

```
┌─────────────────────────────────────────────────────────────────────┐
│                         数据流向全景                                 │
└─────────────────────────────────────────────────────────────────────┘

                    ┌──────────────────────┐
                    │     localStorage     │
                    │  (持久化数据)         │
                    │  - projects数据      │
                    │  - currentProjectId  │
                    │  - state快照         │
                    └─────────────┬────────┘
                                  │
              ┌───────────────────┼───────────────────┐
              │                   │                   │
              ▼                   ▼                   ▼
┌─────────────────────┐ ┌─────────────────────┐ ┌─────────────────────┐
│   ProjectManager    │ │    StateManager     │ │     DataBridge      │
│                     │ │                     │ │                     │
│ - 项目CRUD          │ │ - culling state     │ │ - sessionStorage   │
│ - 工作流进度        │ │ - arena state       │ │   (临时数据)        │
│ - subscribe()      │ │ - retouch state     │ │ - navigate()       │
│                     │ │ - workflowImages    │ │ - restoreWorkflow  │
└─────────────────────┘ └─────────────────────┘ └─────────────────────┘
              │                   │                   │
              │                   │                   │
              ▼                   ▼                   ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     页面组件                                         │
├─────────────────────────────────────────────────────────────────────┤
│  ProjectContext  StepIndicator  BatchPanel  各页面逻辑               │
│                     │                                               │
│                     ▼                                               │
│            CustomEvent: projectchanged                              │
│            StorageEvent: 跨页同步                                    │
└─────────────────────────────────────────────────────────────────────┘
```

### 3.2 workflowImages 跨页数据传递

**核心机制**: StateManager + DataBridge 双层传递

**数据传递链路**:

```
选片页 (culling) → Arena页 (arena) → 精修页 (retouch) → 调色页 (color)
     │                  │                  │                  │
     ▼                  ▼                  ▼                  ▼
workflowImages.culling  workflowImages.arena  workflowImages.retouch  workflowImages.color
     │                  │                  │                  │
     └                  └                  └                  └
     └──────────────────┴──────────────────┴──────────────────┘
                               │
                               ▼
                    DataBridge.restoreWorkflowState(stage)
```

**StateManager.workflowImages 结构** (state-manager.js L110-115):

```javascript
workflowImages: {
  culling: [],    // 选片结果 → 传递给 Arena
  arena: [],      // Arena胜出 → 传递给 精修
  retouch: [],    // 精修结果 → 传递给 调色
  color: []       // 调色结果 → 传递给 导出
}
```

**DataBridge.restoreWorkflowState()** (data-bridge.js L246-289):

```javascript
function restoreWorkflowState(stage) {
  // 优先从 StateManager 获取
  if (window.StateManager && typeof StateManager.getWorkflowImages === 'function') {
    const images = StateManager.getWorkflowImages(stage);
    if (images && images.length > 0) {
      return images;
    }
  }

  // 后备从 sessionStorage 获取
  const stageKeys = {
    culling: ['colorGradedImages', 'cullingImages'],
    arena: ['selectedImages'],
    retouch: ['winners'],
    color: ['retouchedImages']
  };

  const keys = stageKeys[stage] || [];
  for (const key of keys) {
    const data = get(key);
    if (data && Array.isArray(data) && data.length > 0) {
      // 同步回 StateManager
      if (window.StateManager && typeof StateManager.setWorkflowImages === 'function') {
        StateManager.setWorkflowImages(stage, data);
      }
      return data;
    }
  }

  return [];
}
```

### 3.3 跨页同步机制

**StateManager.enableCrossPageSync()** (state-manager.js L558-562):

```javascript
function enableCrossPageSync() {
  if (crossPageSyncEnabled) return;
  window.addEventListener('storage', handleStorageEvent);  // 监听 storage 事件
  crossPageSyncEnabled = true;
}
```

**handleStorageEvent()** (state-manager.js L504-556):

监听其他标签页对 localStorage 的修改，自动同步状态：
- `culling.selectedPreset` / `selectRatio`
- `retouch.params` / `steps`
- `color.algorithm` / `params`
- `workflow.config`
- `workflowImages.*`

---

## 维度4: API/接口设计

### 4.1 ProjectContext 公开API

| 方法 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| `init()` | - | void | 初始化组件 |
| `updateDisplay()` | - | void | 更新当前项目显示 |
| `switchProject(projectId)` | string | void | 切换项目，触发事件 |

**文件**: [project-context.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js#L152-L156)

### 4.2 ProjectManager 公开API

| 方法 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| `init()` | - | void | 从localStorage加载项目 |
| `subscribe(callback)` | Function | Function | 订阅状态变化，返回取消函数 |
| `createProject(data)` | Object | Object | 创建项目 |
| `updateProject(id, updates)` | string, Object | Object/null | 更新项目 |
| `deleteProject(id)` | string | boolean | 软删除项目 |
| `getProject(id)` | string | Object/null | 获取单个项目 |
| `getAllProjects(filter, options)` | string, Object | Object[] | 获取项目列表 |
| `getCurrentProject()` | - | Object/null | 获取当前项目 |
| `setCurrentProject(id)` | string | boolean | 设置当前项目 |
| `updateWorkflowProgress(id, stage, value)` | string, string, number | Object/null | 更新工作流进度 |
| `applyProjectSettings(project)` | Object | void | 应用项目设置 |

**文件**: [project-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js#L685-L737)

### 4.3 StateManager 公开API

| 方法 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| `init(initialImages)` | Array | void | 初始化状态 |
| `get(path)` | string | any | 获取状态值 |
| `set(path, value)` | string, any | void | 设置状态值 |
| `subscribe(path, callback)` | string, Function | Function | 订阅状态变化 |
| `getWorkflowImages(stage)` | string | Array | 获取工作流图片 |
| `setWorkflowImages(stage, images)` | string, Array | boolean | 设置工作流图片 |
| `applyProjectSettings(project)` | Object | void | 应用项目设置 |
| `enableCrossPageSync()` | - | void | 启用跨页同步 |
| `persist()` | - | boolean | 手动持久化 |
| `restore()` | - | boolean | 恢复持久化数据 |

**文件**: [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L594-L642)

### 4.4 DataBridge 公开API

| 方法 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| `set(key, data, {persist})` | string, any, Object | boolean | 设置数据 |
| `get(key, fromPersist)` | string, boolean | any | 获取数据 |
| `navigate(url, options)` | string, Object | void | 页面跳转并保留数据 |
| `restoreWorkflowState(stage)` | string | Array | 恢复工作流状态 |
| `setWorkflowImages(stage, images)` | string, Array | boolean | 设置工作流图片 |
| `getWorkflowImages(stage)` | string | Array | 获取工作流图片 |

**文件**: [data-bridge.js](file:///Users/blacksheep/AI/AI-studio-demo/js/data-bridge.js#L292-L410)

---

## 维度5: 安全与认证

### 5.1 当前安全措施

| 检查项 | 状态 | 说明 |
|--------|------|------|
| XSS防护 | ⚠️ 未验证 | innerHTML直接插入用户数据 |
| localStorage加密 | ❌ 未实现 | 数据明文存储 |
| 项目权限控制 | ❌ 未实现 | 无用户认证和权限 |
| CSRF防护 | N/A | 无后端API |

**潜在风险**:
- 项目名称、客户名称等字段通过 innerHTML 直接渲染，存在XSS风险
- localStorage 数据明文存储，敏感信息可被读取

### 5.2 项目设置示例

**项目Modal中的密码保护** (workflow.html L358-L363):

```html
<div class="toggle-row">
  <span class="toggle-label">密码保护</span>
  <div class="toggle-switch" data-toggle="passwordProtect" id="passwordProtectToggle">
    <input type="checkbox" id="passwordProtectCheckbox">
  </div>
</div>
<div class="param-row" id="passwordRow" style="display: none;">
  <input type="text" class="text-input" placeholder="设置密码" id="projectPasswordInput">
</div>
```

**状态**: 仅UI展示，未实现实际密码验证逻辑

---

## 维度6: 错误处理

### 6.1 错误处理模式

**try-catch + fallback**:

```javascript
// project-manager.js L88-101
function loadFromStorage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      projects = JSON.parse(saved);
    }
    ...
  } catch (e) {
    console.error('Failed to load projects:', e);
    projects = [];  // fallback: 清空列表
  }
}

// state-manager.js L220-223
function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
    return true;
  } catch (e) {
    console.warn('State persist failed:', e);
    return false;
  }
}
```

### 6.2 错误处理覆盖

| 场景 | 处理方式 | 代码位置 |
|------|---------|---------|
| localStorage读写失败 | try-catch + console.warn/error | project-manager.js L98-101, L108-109 |
| 项目不存在 | 返回 null 或 false | project-manager.js L281, L339 |
| sessionStorage读写失败 | try-catch + console.warn | data-bridge.js L28-30, L57-59 |
| 图片加载失败 | onerror隐藏图片 | page-logic.js L176, L228-230 |
| 状态订阅回调错误 | try-catch + console.error | state-manager.js L125-128 |

---

## 维度7: 日志与可观测性

### 7.1 日志方式

| 类型 | 方式 | 代码位置 |
|------|------|---------|
| 错误日志 | console.error | project-manager.js L99, L108 |
| 警告日志 | console.warn | state-manager.js L221, L270; project-context.js L15 |
| Toast通知 | UI.showToast() | project-context.js L120; page-logic.js |
| 审计日志 | StateManager.addAuditLog() | state-manager.js L417-427 |

### 7.2 Toast机制

**page-logic.js L74-136 showToast()**:

```javascript
function showToast(message, duration = 2000) {
  // 动态计算toast堆叠位置
  const existingCount = _activeToasts.length;
  const bottomOffset = 80 + existingCount * (48 + 8);
  
  toast.style.cssText = `
    position: fixed;
    bottom: ${bottomOffset}px;
    z-index: 9999;
    animation: toastIn 0.3s ease;
  `;
  
  // 2秒后自动消失，并重新排列剩余toast
  setTimeout(() => {
    toast.style.animation = 'toastOut 0.3s ease forwards';
    ...
  }, duration);
}
```

---

## 维度8: 设计质量（前端特有）

### 8.1 ARIA无障碍属性

**StepIndicator** (step-indicator.js L35-L36, L78-L81):

```javascript
this.container.setAttribute('role', 'navigation');
this.container.setAttribute('aria-label', '工作流步骤导航');

stepEl.setAttribute('aria-label', `${step.label}${isCompleted ? '，已完成' : isCurrent ? '，当前步骤' : ''}`);
if (isCurrent) {
  stepEl.setAttribute('aria-current', 'step');
}
```

**BatchPanel** (batch-panel.js L48-L63):

```javascript
const liveRegion = document.createElement('div');
liveRegion.id = 'batch-live-region';
liveRegion.setAttribute('aria-live', 'polite');
liveRegion.setAttribute('aria-atomic', 'true');
// 用于向屏幕阅读器实时播报进度更新
```

**进度条ARIA** (batch-panel.js L106-L111):

```javascript
progressBarBg.setAttribute('role', 'progressbar');
progressBarBg.setAttribute('aria-valuemin', '0');
progressBarBg.setAttribute('aria-valuemax', '100');
progressBarBg.setAttribute('aria-valuenow', '0');
progressBarBg.setAttribute('aria-label', '批量处理进度');
```

### 8.2 键盘导航支持

**Arena页快捷键** (page-logic.js L532-L557):

```javascript
document.addEventListener('keydown', function(e) {
  if (!document.querySelector('.arena-layout')) return;
  
  switch(e.key) {
    case 'ArrowLeft':  voteButtons[0].click();  // 左侧胜出
    case 'ArrowRight': voteButtons[1].click();  // 右侧胜出
    case 'ArrowUp':    voteButtons[2].click();  // 跳过
    case 'ArrowDown':  voteButtons[3].click();  // 都保留
  }
});
```

**Lightbox键盘导航** (page-logic.js L1400-L1407):

```javascript
document.addEventListener('keydown', (e) => {
  if (!lightbox.classList.contains('active')) return;
  switch(e.key) {
    case 'Escape': this.close(); break;
    case 'ArrowLeft': this.navigate(-1); break;
    case 'ArrowRight': this.navigate(1); break;
  }
});
```

### 8.3 WCAG 2.1 AA合规检查

| 检查项 | 状态 | 说明 |
|--------|------|------|
| 非文本内容替代 | ⚠️ 部分 | 图片有alt属性，但封面背景图无替代 |
| 键盘可操作 | ✅ | 快捷键支持、tabindex设置 |
| 焦点可见 | ⚠️ 未验证 | 无focus-visible样式检查 |
| 目标尺寸 | ⚠️ 未验证 | 按钮/开关尺寸未测量 |
| 屏幕阅读器支持 | ✅ | ARIA role/label设置，live region |

---

## 业务流程闭环分析

### 完整业务闭环

```
┌─────────────────────────────────────────────────────────────────────┐
│                     摄影师完整工作流闭环                              │
└─────────────────────────────────────────────────────────────────────┘

   ┌─────────────────────────────────────────────────────────────┐
   │  1. 项目管理                                                │
   │  projects.html                                              │
   │  ├── 创建项目（名称/客户/类型）                               │
   │  ├── 配置预设（选片/精修/调色）                               │
   │  └── ProjectManager.createProject()                         │
   └──────────────────────┬──────────────────────────────────────┘
                          │
                          ▼
   ┌─────────────────────────────────────────────────────────────┐
   │  2. 项目选择                                                │
   │  Header ProjectContext下拉                                  │
   │  ├── ProjectContext.switchProject(projectId)               │
   │  ├── StateManager.applyProjectSettings()                   │
   │  └── dispatchEvent('projectchanged')                       │
   └──────────────────────┬──────────────────────────────────────┘
                          │
                          ▼
   ┌─────────────────────────────────────────────────────────────┐
   │  3. 智能选片                                                │
   │  culling.html                                               │
   │  ├── 选择文件夹 → FileManager.pickFolder()                  │
   │  ├── AI评分 → CullingEngine.process()                      │
   │  ├── 筛选保留比例                                            │
   │  └── workflowImages.culling = selectedImages               │
   └──────────────────────┬──────────────────────────────────────┘
                          │
                          ▼ DataBridge.navigate('arena.html')
   ┌─────────────────────────────────────────────────────────────┐
   │  4. Arena对决                                               │
   │  arena.html                                                 │
   │  ├── 创建对比组 → ArenaManager.createGroups()               │
   │  ├── 投票决策（左侧胜/右侧胜/都保留/都淘汰）                   │
   │  ├── Undo/Redo支持                                          │
   │  └── workflowImages.arena = winners                        │
   └──────────────────────┬──────────────────────────────────────┘
                          │
                          ▼ DataBridge.navigate('retouching.html')
   ┌─────────────────────────────────────────────────────────────┐
   │  5. 照片精修                                                │
   │  retouching.html                                            │
   │  ├── 加载Arena胜出图片                                       │
   │  ├── RetouchEngine 11步管线                                 │
   │  ├── 参数调整（磨皮/美白/去瑕疵/CodeFormer）                  │
   │  └── workflowImages.retouch = processedImages              │
   └──────────────────────┬──────────────────────────────────────┘
                          │
                          ▼ DataBridge.navigate('colorgrading.html')
   ┌─────────────────────────────────────────────────────────────┐
   │  6. AI调色                                                  │
   │  colorgrading.html                                          │
   │  ├── 加载精修图片                                            │
   │  ├── ColorEngine 5种算法                                    │
   │  ├── LUT导出                                                │
   │  └── workflowImages.color = colorGradedImages              │
   └──────────────────────┬──────────────────────────────────────┘
                          │
                          ▼ 返回项目管理 或 导出交付
   ┌─────────────────────────────────────────────────────────────┐
   │  7. 导出交付                                                │
   │  workflow.html 或 projects.html                            │
   │  ├── 导出全部图片                                            │
   │  ├── 生成客户选片页面                                        │
   │  ├── 更新项目状态为"已完成"                                  │
   │  └── ProjectManager.updateProject(id, {status: 'completed'})│
   └─────────────────────────────────────────────────────────────┘
```

### 项目下拉菜单在整个闭环中的角色

**核心枢纽**: ProjectContext 下拉菜单是**全局状态切换的入口**

| 时机 | 作用 |
|------|------|
| 进入任意业务页 | 显示当前项目上下文 |
| 切换项目 | 应用新项目的预设配置 |
| StepIndicator点击 | 跳转到对应步骤页面 |
| 工作流完成 | 可从下拉菜单快速切换到下一个项目 |

### StepIndicator 与 Tab 的协作

**StepIndicator**: 显示**当前项目的工作流进度**
- 标记已完成步骤（绿色勾选）
- 显示当前步骤（橙色高亮）
- 支持点击跳转（可选）

**Tab**: 显示**系统功能页面**
- 包含项目管理页（不在StepIndicator中）
- 6个独立功能入口

**协作场景**:
1. 用户在项目管理页创建项目 → 通过下拉菜单选择项目
2. 进入选片页 → StepIndicator显示"1 选片"为当前步骤
3. 完成选片跳转Arena → StepIndicator更新"1 选片 ✓"，"2 去重"为当前
4. 完成去重跳转精修 → StepIndicator更新"2 去重 ✓"...

---

## 分析评分

| 维度 | 状态 | 完整度 |
|------|------|--------|
| 1. 入口与导航 | ✅ | 完整分析导航层级 |
| 2. 核心业务逻辑 | ✅ | 完整闭环流程图 |
| 3. 数据流与状态管理 | ✅ | workflowImages链路分析 |
| 4. API/接口设计 | ✅ | 4个模块API文档 |
| 5. 安全与认证 | ⚠️ | 识别风险但无实现 |
| 6. 错误处理 | ✅ | try-catch覆盖分析 |
| 7. 日志与可观测性 | ✅ | Toast/审计日志 |
| 8. 设计质量 | ✅ | ARIA/WCAG检查 |

**评分**: 8/8 (100%)