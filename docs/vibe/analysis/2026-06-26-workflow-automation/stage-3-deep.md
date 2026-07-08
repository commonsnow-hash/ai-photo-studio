# Stage 3 — 深度分析：工作流自动化方案

## 一、当前系统架构总览

### 1.1 系统架构图

```
┌─────────────────────────────────────────────────────────────┐
│                        UI Layer (5 Pages)                   │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌─────┐│
│  │ culling  │ │  arena   │ │ retouch  │ │  color   │ │workfl││
│  │  .html   │ │  .html   │ │  .html   │ │  .html   │ │ow.html││
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘ └──┬──┘│
│       │             │             │             │          │   │
└───────┼─────────────┼─────────────┼─────────────┼──────────┼───┘
        │             │             │             │          │
┌───────▼─────────────▼─────────────▼─────────────▼──────────▼───┐
│                   Business Logic Layer                          │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌──────────┐ │
│  │CullingEngine│ │ArenaManager │ │RetouchEngine│ │ColorEngine│ │
│  └─────────────┘ └─────────────┘ └─────────────┘ └──────────┘ │
│                        ┌──────────────────┐                    │
│                        │ WorkflowEngine   │                    │
│                        └──────────────────┘                    │
└──────────────────────────┬──────────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────────┐
│                   State & Data Layer                            │
│  ┌─────────────┐ ┌─────────────┐ ┌──────────────────────────┐  │
│  │StateManager │ │ mock-data.js│ │    localStorage          │  │
│  └─────────────┘ └─────────────┘ └──────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

### 1.2 关键发现（当前系统问题）

| 问题 | 影响 | 证据 |
|------|------|------|
| **页面间无自动流转** | 每个页面独立，用户需手动导航 | 代码中无 `location.href` 跳转逻辑 |
| **数据依赖 mock** | 图片数据硬编码，无法从文件夹导入 | [mock-data.js](file:///Users/blacksheep/AI/AI-studio-demo/js/mock-data.js) 预生成 152 张 |
| **工作流引擎独立** | WorkflowEngine 存在但未串联页面 | [workflow-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js) 只在 workflow 页面使用 |
| **状态持久化不完整** | 部分状态保存但跨页传递有限 | [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js) #L174-L211 仅保存少量字段 |

---

## 二、需求 1：智能选片页面 - 文件夹选择

### 2.1 需求描述

> 智能选片页面：应该可以选择文件夹，选择后自动展示所选文件夹里面的图片，然后点击开始选片后，展示选择后的图片

### 2.2 技术可行性分析

| 技术方案 | 可行性 | 说明 |
|---------|--------|------|
| `<input type="file" webkitdirectory>` | ✅ 高 | 现代浏览器支持，可选择整个文件夹 |
| File System Access API | ⚠️ 中 | Chrome/Edge 支持，Safari 有限支持 |
| 拖拽文件夹上传 | ✅ 高 | `DataTransferItem.webkitGetAsEntry()` |

**推荐方案**：使用 `<input type="file" webkitdirectory multiple>` + 拖拽上传双模式

### 2.3 实现方案

#### 2.3.1 UI 改动

在选片页面顶部增加「选择文件夹」区域：

```
┌─────────────────────────────────────────────────┐
│  📁 选择照片文件夹                                │
│  ┌───────────────────────────────────────────┐  │
│  │  点击选择 或 拖拽文件夹到此处               │  │
│  │  支持 JPG / PNG / RAW 等格式               │  │
│  └───────────────────────────────────────────┘  │
│  已选择: 0 张照片                                │
└─────────────────────────────────────────────────┘
```

#### 2.3.2 核心逻辑

```javascript
// 文件选择处理
function handleFolderSelect(files) {
  // 1. 过滤图片文件
  const imageFiles = Array.from(files).filter(f => 
    /\.(jpg|jpeg|png|gif|bmp|webp|raw|nef|cr2|cr3|arw|dng)$/i.test(f.name)
  );
  
  // 2. 生成图片 URL（File API + URL.createObjectURL）
  const images = imageFiles.map((file, index) => ({
    id: `imported-${Date.now()}-${index}`,
    filename: file.name,
    file: file,
    sampleSrc: URL.createObjectURL(file),
    // ... 其他字段初始化
  }));
  
  // 3. 存入 StateManager
  StateManager.setImages(images);
  
  // 4. 渲染画廊
  renderGallery(images);
}
```

#### 2.3.3 改动文件清单

| 文件 | 改动类型 | 说明 |
|------|---------|------|
| `pages/culling.html` | UI 新增 | 文件夹选择区域、拖拽区域 |
| `js/page-logic.js` | 逻辑新增 | 文件选择处理、图片加载、画廊渲染 |
| `js/state-manager.js` | 扩展 | 增加导入图片的状态管理 |

---

## 三、需求 2-4：页面间自动流转

### 3.1 需求描述

> 2. 选片完成，自动进入擂台环节
> 3. 擂台完成自动进入精修环节
> 4. 精修完成，自动进入AI调色环节

### 3.2 流转状态机设计

```
┌──────────┐    选片完成     ┌──────────┐    擂台完成     ┌──────────┐
│  选片页   │ ─────────────▶ │ Arena 页 │ ─────────────▶ │  精修页   │
│ culling  │                │  arena   │                │ retouch  │
└──────────┘                └──────────┘                └────┬─────┘
                                                              │
                                                     精修完成 │
                                                              ▼
                           ┌──────────┐    调色完成     ┌──────────┐
                           │ 工作流页  │ ◀──────────── │  调色页   │
                           │ workflow │                │  color   │
                           └──────────┘                └──────────┘
```

### 3.3 自动跳转触发时机

| 页面 | 触发时机 | 跳转目标 | 数据传递 |
|------|---------|---------|---------|
| **选片页** | 7 阶段管线执行完成 | Arena 页 | 选中的图片列表 |
| **Arena 页** | 所有组对决完成 | 精修页 | 胜出的图片列表 |
| **精修页** | 单张精修完成（批量模式） | 调色页 | 当前图片 + 精修参数 |
| **调色页** | 调色完成 | 工作流页 | 调色结果 + LUT |

### 3.4 实现方案

#### 3.4.1 统一导航模块

新增 `navigation.js` 模块：

```javascript
const AppNavigation = {
  // 页面路径映射
  pages: {
    culling: 'culling.html',
    arena: 'arena.html',
    retouch: 'retouching.html',
    color: 'colorgrading.html',
    workflow: 'workflow.html'
  },
  
  // 跳转并传递状态
  navigateTo(page, data = {}) {
    // 1. 保存传递的数据到 sessionStorage（临时数据）
    if (Object.keys(data).length > 0) {
      sessionStorage.setItem('nav-data-' + page, JSON.stringify(data));
    }
    // 2. 跳转页面
    window.location.href = this.pages[page];
  },
  
  // 获取传递过来的数据
  getNavData(page) {
    const raw = sessionStorage.getItem('nav-data-' + page);
    if (raw) {
      sessionStorage.removeItem('nav-data-' + page);
      return JSON.parse(raw);
    }
    return null;
  }
};
```

#### 3.4.2 各页面完成回调

**选片页完成 → 跳转到 Arena：**
```javascript
// 在 CullingEngine 的 completeCallback 中
CullingEngine.setCompleteCallback((result) => {
  // 1. 保存选片结果
  StateManager.update('culling', (c) => ({
    ...c,
    images: result.images,
    selectedCount: result.selectedCount
  }));
  
  // 2. 生成 Arena 分组数据
  const selectedImages = result.images.filter(i => i.selected);
  const groups = ArenaManager.createGroups(selectedImages);
  StateManager.set('arena.groups', groups);
  
  // 3. 自动跳转到 Arena 页
  setTimeout(() => {
    showToast('选片完成，进入擂台对决...', 1500);
    AppNavigation.navigateTo('arena', { fromCulling: true });
  }, 1500);
});
```

**Arena 完成 → 跳转到精修：**
```javascript
ArenaManager.setCompleteCallback((winners) => {
  // 1. 保存胜出图片
  StateManager.setArenaWinners(winners);
  
  // 2. 设置当前精修图片为第一张胜出图
  if (winners.length > 0) {
    StateManager.setCurrentImage(winners[0].id);
  }
  
  // 3. 自动跳转
  setTimeout(() => {
    showToast(`擂台完成，胜出 ${winners.length} 张，进入精修...`, 1500);
    AppNavigation.navigateTo('retouch', { fromArena: true, batchMode: true });
  }, 1500);
});
```

**精修完成 → 跳转到调色：**
```javascript
// 批量精修模式：完成一张自动下一张，全部完成则跳转
function onRetouchComplete(imageId) {
  const winners = StateManager.get('arena.winners');
  const currentIndex = winners.findIndex(w => w.id === imageId);
  
  if (currentIndex < winners.length - 1) {
    // 继续下一张
    const nextImage = winners[currentIndex + 1];
    StateManager.setCurrentImage(nextImage.id);
    loadRetouchImage(nextImage);
  } else {
    // 全部完成，跳转调色
    setTimeout(() => {
      showToast('精修完成，进入 AI 调色...', 1500);
      AppNavigation.navigateTo('color', { fromRetouch: true, batchMode: true });
    }, 1500);
  }
}
```

#### 3.4.3 改动文件清单

| 文件 | 改动类型 | 说明 |
|------|---------|------|
| `js/navigation.js` | 新增文件 | 统一导航模块 |
| `js/page-logic.js` | 修改 | 各页面完成回调 + 自动跳转 |
| `js/modules/culling-engine.js` | 扩展 | 增加完成回调 |
| `js/modules/arena-manager.js` | 扩展 | 增加完成回调 |
| `js/modules/retouch-engine.js` | 扩展 | 增加批量模式 + 完成回调 |

---

## 四、需求 5：批量工作流 - 一键自动化

### 4.1 需求描述

> 批量工作流，就是自动建立工作流，不用人工介入，人工只做一步：选择照片文件夹

### 4.2 核心设计理念

**「一键式」体验**：用户只做 1 件事 → 选择文件夹，剩下全部自动完成。

```
用户操作: 选择文件夹
    ↓
系统自动: 扫描解码 → 智能选片 → Arena 对决 → 人像精修 → AI 调色 → 渲染输出
    ↓
最终结果: 展示处理完成的照片 + 导出选项
```

### 4.3 两种实现路径对比

| 方案 | 描述 | 优点 | 缺点 | 推荐度 |
|------|------|------|------|--------|
| **A. 单页工作流模式** | 全部在 workflow 页面内完成，模拟各阶段 | 实现简单、无刷新、体验流畅 | 与现有 5 页面架构有一定重复 | ⭐⭐⭐⭐ |
| **B. 跨页自动跳转模式** | 按顺序自动跳转 5 个页面 | 复用现有页面、用户看到完整流程 | 页面刷新导致体验中断 | ⭐⭐ |

**推荐方案 A**：在工作流页面内实现完整的「一键式」流水线，模拟所有阶段的进度展示。

### 4.4 工作流页面重新设计

#### 4.4.1 页面布局

```
┌─────────────────────────────────────────────────────────────┐
│  ⚡ 批量工作流                    [选择文件夹] [开始处理]   │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─ 进度总览 ────────────────────────────────────────────┐ │
│  │  P0 扫描  P1 选片  P2 擂台  P3 解码  P4 精修  P5 调色 │ │
│  │  ✓✓✓✓✓  ━━━━━━●━━━  ○○○○○  ○○○○○  ○○○○○  ○○○○○       │ │
│  └───────────────────────────────────────────────────────┘ │
│                                                             │
│  ┌─ 当前阶段详情 ────────────────────────────────────────┐ │
│  │  正在进行: P1 智能选片                                  │ │
│  │  [ 进度条: ████████████████░░░░ 72% ]                  │ │
│  │  已处理: 109 / 152 张                                   │ │
│  │  已选中: 32 张                                          │ │
│  │                                                         │ │
│  │  ┌─ 实时预览网格 ───────────────────────────────┐     │ │
│  │  │  缩略图滚动展示正在处理的图片                    │     │ │
│  │  │  ✓ 选中   ✗ 淘汰   ○ 处理中                     │     │ │
│  │  └───────────────────────────────────────────────┘     │ │
│  └───────────────────────────────────────────────────────┘ │
│                                                             │
│  ┌─ 统计面板 ────────────────────────────────────────────┐ │
│  │  总耗时: 03:24    预计剩余: 08:15                      │ │
│  │  成功: 109   失败: 0   跳过: 0                         │ │
│  └───────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

#### 4.4.2 核心逻辑设计

```javascript
// 工作流引擎增强版
class BatchWorkflow {
  constructor() {
    this.stages = ['scan', 'cull', 'arena', 'decode', 'retouch', 'color', 'render'];
    this.currentStage = 0;
    this.images = [];
    this.results = [];
    this.isRunning = false;
  }
  
  async start(folderFiles) {
    this.isRunning = true;
    
    // P0: 扫描解码
    await this.runStage('scan', folderFiles);
    
    // P1: 智能选片
    await this.runStage('cull');
    
    // P2: Arena 对决
    await this.runStage('arena');
    
    // P3: 高清解码
    await this.runStage('decode');
    
    // P4: 人像精修
    await this.runStage('retouch');
    
    // P5: AI 调色
    await this.runStage('color');
    
    // P6: 渲染输出
    await this.runStage('render');
    
    // 完成
    this.onComplete();
  }
  
  async runStage(stageId, inputData) {
    this.updateStageStatus(stageId, 'running');
    
    // 根据阶段调用对应引擎
    switch (stageId) {
      case 'scan':
        return await this.scanImages(inputData);
      case 'cull':
        return await this.runCulling();
      case 'arena':
        return await this.runArena();
      // ... 其他阶段
    }
  }
}
```

#### 4.4.3 实时预览设计

- 每个阶段展示对应数量的缩略图网格
- 处理中的图片显示动态效果（脉冲动画）
- 已完成的图片显示标记（✓ 选中 / ✗ 淘汰）
- 自动滚动展示最新处理的图片

### 4.5 改动文件清单

| 文件 | 改动类型 | 说明 |
|------|---------|------|
| `pages/workflow.html` | UI 重设计 | 增加文件夹选择、进度总览、实时预览 |
| `js/modules/workflow-engine.js` | 大改 | 增强为完整的批量工作流引擎 |
| `js/page-logic.js` | 修改 | 工作流页面交互逻辑 |

---

## 五、数据流设计

### 5.1 数据流转图

```
文件夹选择
    │
    ▼
┌─────────┐  raw images  ┌─────────┐  selected  ┌─────────┐
│  P0 扫描 │────────────▶│ P1 选片  │──────────▶│ P2 擂台 │
└─────────┘              └─────────┘            └────┬────┘
                                                      │ winners
                                                      ▼
                                               ┌─────────┐
                                               │ P3 解码 │
                                               └────┬────┘
                                                    │ hd images
                                                    ▼
                                               ┌─────────┐  retouched  ┌─────────┐
                                               │ P4 精修 │────────────▶│ P5 调色 │
                                               └─────────┘             └────┬────┘
                                                                           │ graded
                                                                           ▼
                                                                      ┌─────────┐
                                                                      │ P6 渲染 │
                                                                      └─────────┘
```

### 5.2 数据结构扩展

在 StateManager 中增加 `workflow` 命名空间的扩展：

```javascript
workflow: {
  engineState: 'IDLE',  // IDLE | RUNNING | PAUSED | COMPLETED | ERROR
  sourceType: 'folder', // mock | folder
  sourceFolder: null,   // 文件夹名称
  totalImages: 0,       // 原始图片总数
  stages: { /* ... */ },
  currentStageData: {   // 当前阶段的实时数据
    processingIndex: 0,
    previewImages: [],  // 预览用的缩略图
    recentResults: []   // 最近处理结果
  },
  finalResults: [],     // 最终处理完成的图片
  stats: { /* ... */ }
}
```

---

## 六、实施优先级与路线图

### 6.1 优先级排序

| 优先级 | 需求 | 理由 |
|--------|------|------|
| **P0** | 需求 1: 文件夹选择 | 基础中的基础，没有这个其他都白搭 |
| **P0** | 需求 5: 批量工作流一键式 | 核心价值主张，用户最想要的功能 |
| **P1** | 需求 2: 选片→擂台跳转 | 流程串联第一步 |
| **P1** | 需求 3: 擂台→精修跳转 | 流程串联第二步 |
| **P2** | 需求 4: 精修→调色跳转 | 流程串联第三步，价值相对较低 |

### 6.2 分阶段实施计划

#### Phase 1: 文件夹选择 + 批量工作流（核心价值）

**目标**：用户选文件夹 → 一键跑完所有流程 → 看到结果

1. 实现文件夹选择组件（选片页 + 工作流页都能用）
2. 增强 WorkflowEngine，实现完整 7 阶段流水线
3. 重设计工作流页面，展示实时进度和预览
4. 完成结果展示页面

#### Phase 2: 页面间自动流转

**目标**：单页模式下的流程串联

1. 选片完成 → 自动跳 Arena
2. Arena 完成 → 自动跳精修
3. 精修完成 → 自动跳调色
4. 各页面增加「下一步」按钮和进度指示

---

## 七、风险与注意事项

| 风险 | 影响 | 缓解措施 |
|------|------|---------|
| **大量图片内存占用** | 几百张图片的 ObjectURL 可能导致内存溢出 | 使用缩略图预览、限制同时展示数量、及时 revoke URL |
| **RAW 格式无法解码** | 浏览器无法直接显示 RAW 文件 | 只展示 JPG/PNG，RAW 显示占位图 + 文件信息 |
| **页面刷新状态丢失** | 跳转页面时状态可能丢失 | 用 localStorage 持久化 + sessionStorage 传递临时数据 |
| **模拟效果真实度** | 纯前端模拟容易被看出假 | 增加随机延迟、进度条非匀速、真实图片处理效果 |
| **性能问题** | 大量图片 Canvas 处理卡顿 | 用 Web Worker、分帧处理、虚拟滚动 |

---

## 八、质量检查

- [x] 项目类型已分类（纯前端 Web Demo）
- [x] 系统架构图已绘制
- [x] 模块依赖关系清晰
- [x] 5 个需求逐项分析
- [x] 数据流设计完整
- [x] 实施路线图明确
- [x] 风险评估完成
