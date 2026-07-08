# 05: API Reference

## ProjectContext API

**文件**: [js/components/project-context.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js)

| 方法 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| `init()` | - | `void` | 初始化组件，创建DOM并订阅状态 |
| `updateDisplay()` | - | `void` | 更新当前项目名和状态显示 |
| `switchProject(projectId)` | `string` | `void` | 切换项目，触发`projectchanged`事件 |
| `renderRecentProjects()` | - | `void` | 渲染最近5个项目列表 |
| `createDOM()` | - | `void` | 创建下拉菜单DOM结构 |

### 初始化示例

```javascript
// 页面加载时自动初始化
if (window.ProjectContext && typeof ProjectContext.init === 'function') {
  ProjectContext.init();
}
```

### 监听项目切换

```javascript
document.addEventListener('projectchanged', (e) => {
  const { project, previousProject } = e.detail;
  console.log('切换项目:', previousProject?.name, '→', project?.name);
});
```

---

## ProjectManager API

**文件**: [js/modules/project-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js#L685-L737)

| 方法 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| `init()` | - | `void` | 从localStorage加载项目数据 |
| `subscribe(callback)` | `Function` | `Function` | 订阅状态变化，返回取消函数 |
| `createProject(data)` | `Object` | `Object` | 创建新项目 |
| `updateProject(id, updates)` | `string, Object` | `Object/null` | 更新项目 |
| `deleteProject(id)` | `string` | `boolean` | 软删除项目（移入垃圾桶） |
| `restoreProject(id)` | `string` | `Object/null` | 恢复已删除项目 |
| `getProject(id)` | `string` | `Object/null` | 获取单个项目 |
| `getAllProjects(filter, options)` | `string, Object` | `Object[]` | 获取项目列表 |
| `getCurrentProject()` | - | `Object/null` | 获取当前项目 |
| `setCurrentProject(id)` | `string` | `boolean` | 设置当前项目 |
| `updateWorkflowProgress(id, stage, value)` | `string, string, number` | `Object/null` | 更新工作流进度 |
| `getRecentProjects(limit)` | `number` | `Object[]` | 获取最近项目 |
| `applyProjectSettings(project)` | `Object` | `void` | 应用项目设置到StateManager |

### 项目数据结构

```javascript
{
  id: 'proj-abc123',
  name: '张晨 & 李薇 婚礼',
  client: '李薇女士',
  type: 'wedding',
  status: 'active',  // active/completed/archived/trashed
  createdAt: '2026-06-28T10:00:00Z',
  updatedAt: '2026-06-28T15:30:00Z',
  workflowProgress: {
    import: 100,
    culling: 75,
    arena: 50,
    retouch: 0,
    color: 0,
    delivery: 0
  },
  settings: {
    cullingPreset: 'wedding',
    retouchParams: { smooth: 0.5, whiten: 0.2 },
    colorPreset: 'cinematic',
    watermarkText: '© 摄影师工作室'
  },
  stats: {
    totalImages: 500,
    selectedImages: 150,
    processedImages: 75
  }
}
```

### 使用示例

```javascript
// 创建项目
const project = ProjectManager.createProject({
  name: '客户A 婚礼',
  client: '客户A',
  type: 'wedding'
});

// 设置当前项目
ProjectManager.setCurrentProject(project.id);

// 更新工作流进度
ProjectManager.updateWorkflowProgress(project.id, 'culling', 75);

// 订阅状态变化
const unsubscribe = ProjectManager.subscribe((event, data) => {
  if (event === 'currentProjectChanged') {
    console.log('当前项目变更:', data);
  }
});
```

---

## StateManager API

**文件**: [js/state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L594-L642)

| 方法 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| `init(initialImages)` | `Array` | `void` | 初始化状态 |
| `get(path)` | `string` | `any` | 获取状态值（支持路径如`culling.selectRatio`） |
| `set(path, value)` | `string, any` | `void` | 设置状态值，触发订阅回调 |
| `subscribe(path, callback)` | `string, Function` | `Function` | 订阅路径变化，返回取消函数 |
| `getWorkflowImages(stage)` | `string` | `Array` | 获取工作流阶段图片 |
| `setWorkflowImages(stage, images)` | `string, Array` | `boolean` | 设置工作流阶段图片 |
| `applyProjectSettings(project)` | `Object` | `void` | 应用项目设置 |
| `enableCrossPageSync()` | - | `void` | 启用跨页同步 |
| `persist()` | - | `boolean` | 手动持久化到localStorage |
| `restore()` | - | `boolean` | 恢复持久化数据 |
| `addAuditLog(action, details)` | `string, Object` | `void` | 添加审计日志 |

### 状态路径示例

```javascript
// 读取状态
StateManager.get('culling.selectedPreset');        // 'wedding'
StateManager.get('retouch.params.smooth');         // 0.5
StateManager.get('workflowImages.arena');          // [{src, ...}]

// 设置状态
StateManager.set('culling.selectRatio', 30);
StateManager.set('workflowImages.retouch', images);

// 订阅变化
StateManager.subscribe('culling.selectRatio', (newVal, oldVal) => {
  console.log('选片比例:', oldVal, '→', newVal);
});
```

### workflowImages 阶段映射

| 阶段 | 用途 | 来源页面 |
|------|------|---------|
| `culling` | 选片结果 | culling.html → arena.html |
| `arena` | Arena胜出 | arena.html → retouching.html |
| `retouch` | 精修结果 | retouching.html → colorgrading.html |
| `color` | 调色结果 | colorgrading.html → 导出 |

---

## DataBridge API

**文件**: [js/data-bridge.js](file:///Users/blacksheep/AI/AI-studio-demo/js/data-bridge.js#L292-L410)

| 方法 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| `set(key, data, options)` | `string, any, Object` | `boolean` | 设置数据到sessionStorage |
| `get(key, fromPersist)` | `string, boolean` | `any` | 获取数据 |
| `remove(key)` | `string` | `boolean` | 删除数据 |
| `clear()` | - | `boolean` | 清空sessionStorage |
| `navigate(url, options)` | `string, Object` | `void` | 页面跳转并保留数据 |
| `restoreWorkflowState(stage)` | `string` | `Array` | 恢复工作流状态 |
| `setWorkflowImages(stage, images)` | `string, Array` | `boolean` | 设置工作流图片 |
| `getWorkflowImages(stage)` | `string` | `Array` | 获取工作流图片 |
| `getFromPersist(key)` | `string` | `any` | 从localStorage获取持久化数据 |
| `setToPersist(key, data)` | `string, any` | `boolean` | 持久化到localStorage |

### navigate() 参数

```javascript
DataBridge.navigate('arena.html', {
  keepKeys: ['cullingImages', 'selectedImages'],  // 保留的数据键
  fromStage: 'culling',                           // 来源阶段
  toStage: 'arena'                                // 目标阶段
});
```

### restoreWorkflowState() 阶段映射

```javascript
// Arena页初始化时
const images = DataBridge.restoreWorkflowState('arena');
// 优先从 StateManager.workflowImages.arena 获取
// 后备从 sessionStorage.selectedImages 获取
```

---

## StepIndicator API

**文件**: [js/components/step-indicator.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/step-indicator.js)

| 方法 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| `constructor(options)` | `Object` | `StepIndicator` | 创建实例 |
| `setCurrentStep(key)` | `string` | `void` | 设置当前步骤 |
| `markCompleted(key)` | `string` | `void` | 标记步骤完成 |
| `reset()` | - | `void` | 重置所有状态 |
| `destroy()` | - | `void` | 销毁实例 |

### constructor options

```javascript
new StepIndicator({
  container: document.getElementById('step-container'),  // DOM容器
  steps: [
    { key: 'culling', label: '选片' },
    { key: 'arena', label: '去重' },
    { key: 'retouch', label: '精修' },
    { key: 'color', label: '调色' },
    { key: 'done', label: '完成' }
  ],
  currentStep: 'retouch',       // 当前步骤
  completedSteps: ['culling', 'arena'],  // 已完成步骤
  onStepClick: (key) => {       // 点击回调（可选）
    if (key === 'culling') window.location.href = 'culling.html';
  }
});
```

---

## 事件系统

### CustomEvent

| 事件名 | 触发时机 | detail结构 |
|--------|---------|------------|
| `projectchanged` | 项目切换 | `{project, previousProject}` |
| `workflowImagesUpdated` | 工作流图片更新 | `{stage, images}` |
| `batchProgressUpdated` | 批量处理进度 | `{stage, percent, stats}` |

### StorageEvent（跨页同步）

监听其他标签页的 localStorage/sessionStorage 修改：

```javascript
window.addEventListener('storage', (e) => {
  if (e.key === 'ai-studio-state-v1') {
    // 其他页修改了状态，同步到当前页
    StateManager.restore();
  }
});
```

---

## UI组件 API

**文件**: [js/page-logic.js](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L74-L136)

| 方法 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| `showToast(message, type, duration)` | `string, string, number` | `HTMLElement` | 显示Toast通知 |
| `showModal(options)` | `Object` | `HTMLElement` | 显示Modal对话框 |
| `hideModal()` | - | `void` | 隐藏Modal |
| `showConfirm(message, onConfirm, onCancel)` | `string, Function, Function` | `void` | 显示确认对话框 |

---

*返回 [index.md](index.md)* | *上一章 [04-business-closed-loop.md](04-business-closed-loop.md)*