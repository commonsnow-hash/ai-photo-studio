# 04: 业务流程闭环

## 完整工作流闭环

### 7阶段闭环图

```
┌─────────────────────────────────────────────────────────────────────┐
│                     摄影师完整工作流闭环                              │
│                     7阶段 × 5步骤 × 6页面                            │
└─────────────────────────────────────────────────────────────────────┘

阶段0: 项目管理
┌─────────────────────────────────────────────────────────────┐
│  projects.html                                              │
│  ├── 创建项目（名称/客户/类型）                               │
│  ├── 配置预设（选片/精修/调色）                               │
│  └── ProjectManager.createProject()                         │
│      → localStorage: ai-studio-projects-v1                  │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       │ 用户选择项目（Header下拉）
                       │ ProjectContext.switchProject(id)
                       │ StateManager.applyProjectSettings()
                       │ dispatchEvent('projectchanged')
                       ▼

阶段1: 智能选片
┌─────────────────────────────────────────────────────────────┐
│  culling.html                                               │
│  StepIndicator: [1 选片] 当前                                │
│  ├── 选择文件夹 → FileManager.pickFolder()                  │
│  ├── AI评分 → CullingEngine.process()                      │
│  ├── 参数调整（保留比例30%、评分过滤）                        │
│  ├── 筛选结果 → StateManager.setWorkflowImages('culling')   │
│  └── 进度更新 → ProjectManager.updateWorkflowProgress()     │
│      → workflowImages.culling = selectedImages              │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       │ DataBridge.navigate('arena.html', {
                       │   fromStage: 'culling',
                       │   toStage: 'arena'
                       │ })
                       ▼

阶段2: Arena对决
┌─────────────────────────────────────────────────────────────┐
│  arena.html                                                 │
│  StepIndicator: [1 ✓] [2 去重] 当前                         │
│  ├── 加载 workflowImages.culling                            │
│  ├── 创建对比组 → ArenaManager.createGroups()               │
│  ├── 投票决策（左胜/右胜/都保留/都淘汰）                      │
│  │   ├── Undo/Redo支持                                      │
│  │   └── 键盘快捷键（←→↑↓）                                  │
│  ├── 胜出 → StateManager.setWorkflowImages('arena')         │
│  └── 进度更新                                                │
│      → workflowImages.arena = winners                       │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       │ DataBridge.navigate('retouching.html', {
                       │   fromStage: 'arena',
                       │   toStage: 'retouch'
                       │ })
                       ▼

阶段3: 照片精修
┌─────────────────────────────────────────────────────────────┐
│  retouching.html                                            │
│  StepIndicator: [1 ✓] [2 ✓] [3 精修] 当前                   │
│  ├── 加载 workflowImages.arena                              │
│  ├── RetouchEngine 11步管线                                 │
│  │   ├── 磨皮 (smooth: 0.5)                                 │
│  │   ├── 美白 (whiten: 0.2)                                 │
│  │   ├── 去瑕疵 (blemish: 0.5)                              │
│  │   ├── CodeFormer (fidelity: 0.7)                        │
│  │   └── 白平衡 (temperature: 0)                            │
│  ├── 参数调整 → StateManager.set('retouch.params')          │
│  ├── 结果 → StateManager.setWorkflowImages('retouch')       │
│  └── 进度更新                                                │
│      → workflowImages.retouch = processedImages             │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       │ DataBridge.navigate('colorgrading.html', {
                       │   fromStage: 'retouch',
                       │   toStage: 'color'
                       │ })
                       ▼

阶段4: AI调色
┌─────────────────────────────────────────────────────────────┐
│  colorgrading.html                                          │
│  StepIndicator: [1 ✓] [2 ✓] [3 ✓] [4 调色] 当前             │
│  ├── 加载 workflowImages.retouch                            │
│  ├── ColorEngine 5种算法                                    │
│  │   ├── cinematic (电影感)                                 │
│  │   ├── natural (自然)                                     │
│  │   ├── vintage (复古)                                     │
│  │   ├── moody (氛围)                                       │
│  │   ├── portrait (人像)                                    │
│  ├── LUT导出 → colorEngine.exportLUT()                      │
│  ├── 结果 → StateManager.setWorkflowImages('color')         │
│  └── 进度更新                                                │
│      → workflowImages.color = colorGradedImages             │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       │ 返回项目管理 或 导出交付
                       ▼

阶段5-6: 导出交付
┌─────────────────────────────────────────────────────────────┐
│  workflow.html 或 projects.html                            │
│  ├── 导出全部图片 → FileManager.exportAll()                 │
│  ├── 生成客户选片页面 → generateClientPage()                │
│  ├── 更新项目状态 → ProjectManager.updateProject(id, {      │
│  │     status: 'completed',                                 │
│  │     workflowProgress: { delivery: 100 }                  │
│  │   })                                                     │
│  └── Toast提示 "项目已完成"                                  │
└─────────────────────────────────────────────────────────────┘
                       │
                       │ 用户切换下一个项目（Header下拉）
                       │ 闭环回到阶段1
                       ▼
              [新一轮工作流开始]
```

## 项目下拉菜单在闭环中的角色

### 核心枢纽位置

ProjectContext 下拉菜单位于闭环的**起点和切换点**：

```
                    ┌──────────────┐
                    │ ProjectContext│
                    │   下拉菜单    │
                    └──────────────┘
                           │
           ┌───────────────┼───────────────┐
           │               │               │
           ▼               ▼               ▼
    ┌──────────┐    ┌──────────┐    ┌──────────┐
    │ 项目A    │    │ 项目B    │    │ 项目C    │
    │ (婚礼)   │    │ (活动)   │    │ (证件)   │
    └──────────┘    └──────────┘    └──────────┘
           │               │               │
           ▼               ▼               ▼
    选片 → Arena         选片 → Arena     选片 → Arena
           │               │               │
           ▼               ▼               ▼
    精修 → 调色         精修 → 调色     精修 → 调色
           │               │               │
           ▼               ▼               ▼
    导出交付            导出交付         导出交付
```

### 快速切换场景

| 场景 | 操作流程 |
|------|---------|
| 多项目并行 | 点击下拉 → 选择项目B → 自动应用B的设置 → 继续B的工作流 |
| 项目完成后切换 | 项目A完成 → 下拉选择项目B → 开始B的第一阶段 |
| 中途切换调整 | 在精修阶段 → 下拉选择项目C → 处理C → 返回项目A继续 |

## StepIndicator 与闭环的关系

### 进度可视化

StepIndicator 实时显示当前项目的工作流进度：

```
阶段1完成: [1 选片 ✓] [2 去重] [3 精修] [4 调色] [5 完成]
阶段2完成: [1 选片 ✓] [2 去重 ✓] [3 精修] [4 调色] [5 完成]
阶段3完成: [1 选片 ✓] [2 去重 ✓] [3 精修 ✓] [4 调色] [5 完成]
阶段4完成: [1 选片 ✓] [2 去重 ✓] [3 精修 ✓] [4 调色 ✓] [5 完成]
阶段5完成: [1 ✓] [2 ✓] [3 ✓] [4 ✓] [5 完成 ✓]
```

### 与 ProjectManager 的同步

```javascript
// 项目进度结构 (project-manager.js L189-194)
workflowProgress: {
  import: 0,      // 导入阶段
  culling: 0,     // 选片阶段 (0-100)
  arena: 0,       // Arena阶段
  retouch: 0,     // 精修阶段
  color: 0,       // 调色阶段
  delivery: 0     // 导出阶段
}

// StepIndicator 读取进度
const completedSteps = [];
if (project.workflowProgress.culling >= 100) completedSteps.push('culling');
if (project.workflowProgress.arena >= 100) completedSteps.push('arena');
if (project.workflowProgress.retouch >= 100) completedSteps.push('retouch');
if (project.workflowProgress.color >= 100) completedSteps.push('color');

new StepIndicator({
  currentStep: 'retouch',
  completedSteps: completedSteps
});
```

## 批量工作流（独立流程）

### workflow.html 的特殊性

批量工作流页面 `workflow.html` 是一个**独立的自动化流程**：

- 不使用 StepIndicator（有自己的 BatchPanel 进度条）
- 整合了选片 → Arena → 精修 → 调色 → 导出 的全流程
- 支持批量文件夹输入、批量处理、批量导出

### BatchPanel 7阶段进度

**文件**: [batch-panel.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/batch-panel.js#L178-L246)

```
阶段权重:
P0: 导入    (5%)
P1: 选片    (15%)
P2: Arena   (20%) ← 可选
P3: 精修    (25%)
P4: 调色    (20%) ← 可选
P5: 水印    (10%)
P6: 导出    (5%)

总进度 = Σ(阶段权重 × 阶段完成率)
```

### 与 ProjectContext 的关系

```javascript
// workflow.html 初始化时
const project = ProjectManager.getCurrentProject();
if (project && project.settings) {
  // 应用项目配置到 BatchConfig
  StateManager.applyProjectSettings(project);
  BatchConfig.watermark.text = project.settings.watermarkText || '© 摄影师工作室';
}
```

---

*返回 [index.md](index.md)* | *上一章 [03-state-management.md](03-state-management.md)* | *下一章 [05-api-reference.md](05-api-reference.md)*