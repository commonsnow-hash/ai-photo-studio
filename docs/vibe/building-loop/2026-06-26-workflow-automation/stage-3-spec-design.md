# Stage 3 — 方案设计

## 一、设计原则

1. **增量式开发**：不破坏现有功能，在现有基础上增强
2. **最小可用优先**：Phase 1 先做核心价值（一键工作流）
3. **真实感优先**：模拟效果要足够真实，有进度、有延迟、有细节
4. **可复用组件**：文件夹选择、进度条等组件设计为可复用

## 二、架构设计

### 2.1 四层架构（继承现有）

```
┌─────────────────────────────────────────┐
│           UI Layer                      │
│  工作流页 + 选片页 + 其他页面            │
└───────────────┬─────────────────────────┘
                │
┌───────────────▼─────────────────────────┐
│       Business Logic Layer              │
│  WorkflowEngine + CullingEngine + ...   │
└───────────────┬─────────────────────────┘
                │
┌───────────────▼─────────────────────────┐
│       State & Data Layer                │
│  StateManager + FileManager             │
└───────────────┬─────────────────────────┘
                │
┌───────────────▼─────────────────────────┐
│       Infrastructure                    │
│  File API + Canvas + localStorage       │
└─────────────────────────────────────────┘
```

### 2.2 新增模块

| 模块 | 文件 | 职责 |
|------|------|------|
| FileManager | `js/modules/file-manager.js` | 文件选择、读取、预览、内存管理 |
| Navigation | `js/navigation.js` | 页面导航、跨页数据传递 |

### 2.3 增强模块

| 模块 | 改动 | 说明 |
|------|------|------|
| WorkflowEngine | 大改 | 从简单状态展示升级为完整流水线引擎 |
| StateManager | 小改 | 扩展 workflow 状态结构 |
| CullingEngine | 小改 | 增加完成回调 |
| ArenaManager | 小改 | 增加自动决策模式 + 完成回调 |
| RetouchEngine | 小改 | 增加批量处理接口 |

## 三、核心功能设计

### 3.1 文件导入功能

#### 3.1.1 UI 设计

```
┌─────────────────────────────────────────────────┐
│  📁 选择照片文件夹                                │
│  ┌───────────────────────────────────────────┐  │
│  │                                           │  │
│  │         点击选择 或 拖拽文件夹到此处        │  │
│  │                                           │  │
│  │  支持格式: JPG, PNG, WEBP, RAW            │  │
│  │                                           │  │
│  └───────────────────────────────────────────┘  │
│  已选择: 0 张照片                                │
└─────────────────────────────────────────────────┘
```

#### 3.1.2 FileManager API

```javascript
FileManager = {
  // 打开文件夹选择对话框
  async pickFolder() → FileList
  
  // 处理拖拽
  handleDrop(dataTransfer) → File[]
  
  // 过滤图片文件
  filterImages(files) → File[]
  
  // 创建图片预览（ObjectURL）
  createPreview(file) → { id, url, filename, size }
  
  // 批量创建预览
  createPreviews(files) → Array
  
  // 释放内存
  revokePreview(url)
  
  // 全部释放
  clearAllPreviews()
}
```

### 3.2 工作流引擎增强

#### 3.2.1 阶段定义（7 阶段）

| 阶段 | ID | 名称 | 输入 | 输出 | 调用模块 |
|------|----|------|------|------|---------|
| P0 | scan | 扫描解码 | 文件夹文件 | 图片列表 | FileManager |
| P1 | cull | 智能选片 | 全部图片 | 选中图片 | CullingEngine |
| P2 | arena | Arena 对决 | 选中图片 | 胜出图片 | ArenaManager |
| P3 | decode | 高清解码 | 胜出图片 | 高清图 | (模拟) |
| P4 | retouch | 人像精修 | 高清图 | 精修图 | RetouchEngine |
| P5 | color | AI 调色 | 精修图 | 调色图 | ColorEngine |
| P6 | render | 渲染输出 | 调色图 | 最终图 | (模拟) |

#### 3.2.2 WorkflowEngine 增强 API

```javascript
WorkflowEngine = {
  // 配置
  setConfig(config)
  getConfig()
  
  // 控制
  async start(files)     // 开始工作流
  pause()                // 暂停
  resume()               // 继续
  stop()                 // 停止
  reset()                // 重置
  
  // 状态查询
  getState()             // 获取当前状态
  getStages()            // 获取各阶段状态
  getStats()             // 获取统计
  getCurrentStage()      // 当前阶段
  getProgress()          // 总进度 0-1
  
  // 回调
  onProgress(callback)   // 进度更新回调
  onStageChange(callback)// 阶段变化回调
  onComplete(callback)   // 完成回调
  onError(callback)      // 错误回调
}
```

#### 3.2.3 状态定义

```javascript
{
  engineState: 'IDLE',  // IDLE | RUNNING | PAUSED | COMPLETED | ERROR
  currentStage: 'scan', // 当前阶段 ID
  overallProgress: 0,   // 总进度 0-1
  stages: {
    scan:    { status, progress, itemsTotal, itemsDone, itemsFailed, elapsed },
    cull:    { status, progress, itemsTotal, itemsDone, itemsFailed, elapsed },
    arena:   { status, progress, itemsTotal, itemsDone, itemsFailed, elapsed },
    decode:  { status, progress, itemsTotal, itemsDone, itemsFailed, elapsed },
    retouch: { status, progress, itemsTotal, itemsDone, itemsFailed, elapsed },
    color:   { status, progress, itemsTotal, itemsDone, itemsFailed, elapsed },
    render:  { status, progress, itemsTotal, itemsDone, itemsFailed, elapsed }
  },
  stats: {
    total: 0,
    success: 0,
    failed: 0,
    skipped: 0
  },
  images: {
    all: [],         // 全部导入的图片
    selected: [],    // 选片后选中的
    winners: [],     // Arena 胜出的
    retouched: [],   // 精修完成的
    colorGraded: [], // 调色完成的
    final: []        // 最终输出
  },
  results: [],        // 最终结果
  failures: []        // 失败记录
}
```

### 3.3 工作流页面重设计

#### 3.3.1 页面结构

```
┌─────────────────────────────────────────────────────────────┐
│  ⚡ 批量工作流                     [选择文件夹] [开始] [暂停]│
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─ 阶段进度条（顶部） ──────────────────────────────────┐  │
│  │  P0  P1  P2  P3  P4  P5  P6                           │  │
│  │  ✓✓✓  ████████░░  ○○○○○○○○○                           │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌─ 当前阶段详情 ────────────────────────────────────────┐  │
│  │  正在进行: P1 智能选片                                  │  │
│  │  [ 详细进度条: ████████████████░░░░ 72% ]              │  │
│  │  已处理: 109 / 152 张  |  已选中: 32 张                │  │
│  │                                                         │  │
│  │  ┌─ 实时预览网格 ───────────────────────────────┐     │  │
│  │  │  [缩略图] [缩略图] [缩略图] [缩略图] ...       │     │  │
│  │  │  ✓ 选中   ✗ 淘汰   ○ 处理中   ○ 等待中         │     │  │
│  │  └───────────────────────────────────────────────┘     │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌─ 统计面板（底部） ────────────────────────────────────┐  │
│  │  总耗时: 03:24    预计剩余: 08:15    速度: 36 张/分   │  │
│  │  成功: 109   失败: 0   跳过: 0                        │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

#### 3.3.2 状态对应的 UI 变化

| 状态 | 选择文件夹 | 开始按钮 | 暂停按钮 | 进度条 | 预览区 |
|------|-----------|---------|---------|--------|--------|
| IDLE | 可点击 | 禁用 | 隐藏 | 0% | 空 |
| 文件夹已选 | 可重选 | 启用 | 隐藏 | 0% | 显示导入的缩略图 |
| RUNNING | 禁用 | 隐藏 | 启用 | 动态更新 | 动态更新 |
| PAUSED | 禁用 | 继续 | 启用 | 暂停 | 暂停 |
| COMPLETED | 可重选 | 重新开始 | 隐藏 | 100% | 显示最终结果 |
| ERROR | 可重选 | 重试 | 隐藏 | 错误态 | 错误信息 |

## 四、数据模型

### 4.1 WorkflowImage（工作流图片）

```javascript
{
  id: string,              // 唯一 ID
  filename: string,        // 文件名
  file: File,              // 原始 File 对象
  previewUrl: string,      // 预览 URL (ObjectURL)
  size: number,            // 文件大小 bytes
  width: number,           // 宽度（加载后）
  height: number,          // 高度（加载后）
  
  // 各阶段状态
  stages: {
    scan:    { status: 'done', result: 'success' },
    cull:    { status: 'done', result: 'selected'|'rejected', score: 0.85 },
    arena:   { status: 'pending', result: 'winner'|'loser' },
    decode:  { status: 'pending' },
    retouch: { status: 'pending' },
    color:   { status: 'pending' },
    render:  { status: 'pending' }
  },
  
  // 结果
  retouchedUrl: string,    // 精修后 URL
  colorGradedUrl: string,  // 调色后 URL
  finalUrl: string         // 最终输出 URL
}
```

## 五、实施计划

### Phase 1：核心价值（一键工作流）

| 任务 | 说明 | 预估 |
|------|------|------|
| 1. 创建 FileManager 模块 | 文件选择、预览、内存管理 | 0.5 天 |
| 2. 增强 WorkflowEngine | 7 阶段流水线、状态管理、回调 | 1 天 |
| 3. 重设计工作流页面 UI | 阶段进度、实时预览、统计面板 | 1 天 |
| 4. 集成测试 | 端到端测试、修复问题 | 0.5 天 |

### Phase 2：页面间自动流转

| 任务 | 说明 | 预估 |
|------|------|------|
| 1. 创建 Navigation 模块 | 统一导航、跨页数据传递 | 0.3 天 |
| 2. 选片→Arena 自动跳转 | 选片完成回调 + 跳转 | 0.2 天 |
| 3. Arena→精修自动跳转 | Arena 完成回调 + 跳转 | 0.2 天 |
| 4. 精修→调色自动跳转 | 精修完成回调 + 跳转 | 0.2 天 |
| 5. 各页面导航栏 | 上一步/下一步按钮 | 0.3 天 |

### 里程碑

- **M1**：FileManager 完成，能选择文件夹并显示预览
- **M2**：WorkflowEngine 完成，能模拟跑完 7 阶段
- **M3**：工作流页面完成，UI 完整
- **M4**：端到端跑通，一键工作流可用
