# 03: 状态管理与数据流

## 状态管理架构

### 三层架构

```
┌─────────────────────────────────────────────────────────────────┐
│                     第一层：持久化存储                            │
│                                                                  │
│  localStorage                                                    │
│  ├── ai-studio-projects-v1 (项目数据)                            │
│  ├── ai-studio-current-project-v1 (当前项目ID)                   │
│  ├── ai-studio-state-v1 (状态快照)                               │
│                                                                  │
│  sessionStorage                                                  │
│  ├── cullingImages (选片结果临时存储)                             │
│  ├── selectedImages (Arena选择)                                  │
│  ├── winners (Arena胜出)                                         │
│  └── retouchedImages / colorGradedImages                        │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ 读写
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     第二层：状态管理器                            │
│                                                                  │
│  ProjectManager                                                  │
│  ├── 项目 CRUD                                                   │
│  ├── 工作流进度 (6阶段)                                          │
│  └── subscribe() 发布订阅                                        │
│                                                                  │
│  StateManager                                                    │
│  ├── culling state                                               │
│  ├── arena state                                                 │
│  ├── retouch state                                               │
│  ├── color state                                                 │
│  ├── workflowImages (跨页数据)                                   │
│  └── crossPageSync (storage事件监听)                             │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ API调用
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     第三层：页面组件                              │
│                                                                  │
│  ProjectContext / StepIndicator / BatchPanel / 各页面逻辑        │
│                                                                  │
│  事件通信                                                        │
│  ├── projectchanged (CustomEvent)                                │
│  ├── storage (StorageEvent)                                      │
│  └── subscribe回调                                               │
└─────────────────────────────────────────────────────────────────┘
```

## workflowImages 跨页数据传递

### 数据传递链路

```
选片页                    Arena页                   精修页                   调色页
culling.html             arena.html               retouching.html         colorgrading.html
    │                        │                        │                        │
    ▼                        ▼                        ▼                        ▼
workflowImages.culling   workflowImages.arena     workflowImages.retouch  workflowImages.color
    │                        │                        │                        │
    │                        │                        │                        │
    │   DataBridge.navigate('arena.html')            │                        │
    │─────────────────────▶│                          │                        │
    │                        │                        │                        │
    │                        │   DataBridge.navigate('retouching.html')        │
    │                        │──────────────────────▶│                        │
    │                        │                        │                        │
    │                        │                        │   DataBridge.navigate('colorgrading.html')
    │                        │                        │──────────────────────▶│
    │                        │                        │                        │
    │                        │                        │                        │   导出交付
    │                        │                        │                        │──────────▶
```

### workflowImages 结构

**文件**: [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L110-L115)

```javascript
workflowImages: {
  culling: [],    // 选片结果 → 传递给 Arena
  arena: [],      // Arena胜出 → 传递给 精修
  retouch: [],    // 精修结果 → 传递给 调色
  color: []       // 调色结果 → 传递给 导出
}
```

### DataBridge.restoreWorkflowState()

**文件**: [data-bridge.js](file:///Users/blacksheep/AI/AI-studio-demo/js/data-bridge.js#L246-L289)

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

## StateManager 核心 API

### 状态读写

**文件**: [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L594-L642)

```javascript
// 获取状态值
StateManager.get('culling.selectedPreset');      // 'wedding'
StateManager.get('retouch.params.smooth');       // 0.5
StateManager.get('workflowImages.arena');        // [{src, ...}]

// 设置状态值（自动触发订阅回调）
StateManager.set('culling.selectRatio', 30);
StateManager.set('workflowImages.retouch', images);

// 订阅状态变化
const unsubscribe = StateManager.subscribe('culling.selectRatio', (newValue, oldValue) => {
  console.log('选片比例变化:', oldValue, '→', newValue);
});
unsubscribe();  // 取消订阅
```

### 项目设置应用

**文件**: [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L473-L497)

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

  schedulePersist();
}
```

## 跨页同步机制

**文件**: [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L558-L562)

```javascript
function enableCrossPageSync() {
  if (crossPageSyncEnabled) return;
  window.addEventListener('storage', handleStorageEvent);
  crossPageSyncEnabled = true;
}
```

监听其他标签页的 localStorage 修改，自动同步：
- `culling.selectedPreset` / `selectRatio`
- `retouch.params` / `steps`
- `color.algorithm` / `params`
- `workflow.config`
- `workflowImages.*`

## 完整状态结构

```javascript
{
  // 选片状态
  culling: {
    selectedPreset: 'wedding',      // 预设类型
    selectRatio: 30,                // 保留比例
    images: [],                     // 图片列表
    stats: { total, selected, rejected }
  },

  // Arena状态
  arena: {
    groups: [],                     // 对比组
    currentGroupIndex: 0,           // 当前组索引
    winners: [],                    // 胜出图片
    losers: [],                     // 淘汰图片
    undoStack: [],                  // Undo栈
    redoStack: []                   // Redo栈
  },

  // 精修状态
  retouch: {
    params: {
      smooth: 0.5,                  // 磨皮强度
      whiten: 0.2,                  // 美白强度
      blemish: 0.5,                 // 去瑕疵
      codeformer: 0.7,              // CodeFormer保真度
      temperature: 0                // 白平衡色温
    },
    steps: 11,                      // 处理步骤数
    compareMode: false              // 对比模式
  },

  // 调色状态
  color: {
    algorithm: 'cinematic',         // 算法类型
    params: { strength, saturation },
    preset: 'cinematic'             // 预设名称
  },

  // 批量工作流状态
  workflow: {
    config: {                       // 配置参数
      watermark: { text, position, opacity },
      export: { format, quality }
    },
    stages: {},                     // 各阶段状态
    stats: { total, completed, failed },
    results: []                     // 处理结果
  },

  // 跨页传递的图片数据
  workflowImages: {
    culling: [],                    // 选片 → Arena
    arena: [],                      // Arena → 精修
    retouch: [],                    // 精修 → 调色
    color: []                       // 调色 → 导出
  },

  // UI状态
  ui: {
    currentPage: 'culling',
    toasts: []
  }
}
```

---

*返回 [index.md](index.md)* | *上一章 [02-project-context.md](02-project-context.md)* | *下一章 [04-business-closed-loop.md](04-business-closed-loop.md)*