# 06 - Batch Workflow (批量工作流)

> **关联分析:** [vibe-analysis run-id 2026-06-28-batch-workflow](file:///Users/blacksheep/AI/AI-studio-demo/docs/vibe/analysis/2026-06-28-batch-workflow/)
> **核心模块:** [workflow-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js)

---

## 🚀 30 秒快速了解

**Batch Workflow** 是 AI Photo Studio 的**一键批量处理引擎**，摄影师选择文件夹后，系统自动完成 P0→P1→P2→P3→P4→P5→P6 七阶段流水线处理，最终输出精修调色后的成片。

**核心特点:**
- 一键启动，无需逐页操作
- 7 阶段流水线，可配置开关
- 加权进度追踪
- 暂停/恢复/取消支持
- 失败追踪与统计

---

## 1. P0-P6 七阶段详解

### 1.1 阶段总览

```
┌────────────────────────────────────────────────────────────────┐
│                  Batch Workflow P0-P6 Pipeline                  │
├────────────────────────────────────────────────────────────────┤
│                                                                 │
│  P0 scan ──▶ P1 cull ──▶ P2 arena ──▶ P3 decode ──▶          │
│  (5%)       (15%)      (12%)       (8%)                        │
│                                                                 │
│  P4 retouch ──▶ P5 color ──▶ P6 render                         │
│  (25%)          (20%)       (15%)                               │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

### 1.2 各阶段详情

| 阶段 | ID | 名称 | 权重 | 调用的业务引擎 | 核心功能 |
|------|----|------|------|---------------|---------|
| **P0** | scan | 扫描解码 | 5% | FileManager | 文件夹扫描、RAW解码、元数据提取 |
| **P1** | cull | 智能选片 | 15% | CullingEngine | 7阶段AI管线选片、评分排名 |
| **P2** | arena | Arena对决 | 12% | ArenaManager | 相似组对决、7种决策投票 |
| **P3** | decode | 高清解码 | 8% | Mock | 全分辨率RAW解码 |
| **P4** | retouch | 照片精修 | 25% | RetouchEngine | 11步精修管线、Canvas效果 |
| **P5** | color | AI调色 | 20% | ColorEngine | 颜色转移、风格匹配、CSS Filter |
| **P6** | render | 渲染输出 | 15% | Canvas | 格式转换、导出成片 |

### 1.3 阶段状态

```javascript
stages[stageId] = {
  id: 'scan',           // 阶段ID
  name: '扫描解码',      // 阶段名称
  shortName: 'P0',       // 简称
  status: 'waiting',     // waiting | running | completed | paused | error
  progress: 0,          // 0-100
  elapsed: 0,            // 耗时(秒)
  itemsTotal: 0,        // 总数
  itemsDone: 0,         // 已完成
  itemsFailed: 0        // 失败数
}
```

---

## 2. 状态机

### 2.1 状态流转

```
                    ┌─────────────┐
                    │    IDLE     │ ← 初始状态
                    └──────┬──────┘
                           │ start()
                           ▼
    ┌────────────────────────────────────────┐
    │                RUNNING                   │
    │  (P0 scan → P1 cull → P2 arena → ...)  │
    └──────┬───────────────────────┬─────────┘
           │                       │
           │ pause()               │ cancel()
           ▼                       ▼
    ┌─────────────┐         ┌─────────────┐
    │   PAUSED    │         │  CANCELLED  │
    └──────┬──────┘         └─────────────┘
           │ resume()
           └──────────▶ (返回 RUNNING)
                           │
                           │ finish() / error()
                           ▼
                    ┌─────────────┐
                    │  COMPLETED  │
                    └─────────────┘
```

### 2.2 引擎状态

```javascript
const ENGINE_STATES = {
  IDLE: 'IDLE',           // 空闲
  RUNNING: 'RUNNING',     // 运行中
  PAUSED: 'PAUSED',       // 已暂停
  COMPLETED: 'COMPLETED',  // 已完成
  ERROR: 'ERROR',         // 错误
  CANCELLED: 'CANCELLED'  // 已取消
};
```

---

## 3. 配置选项

### 3.1 默认配置

```javascript
const defaultConfig = {
  selectRatio: 0.7,        // 选片比例 (0.1-1.0)
  preset: 'wedding',        // 选片预设 (wedding/portrait/event)
  enableArena: true,        // 是否启用Arena对决
  enableRetouch: true,      // 是否启用精修
  enableColor: true,        // 是否启用调色
  retouchPreset: 'natural', // 精修预设
  colorPreset: 'auto'       // 调色预设
};
```

### 3.2 配置影响

| 配置项 | 影响阶段 | 说明 |
|--------|---------|------|
| selectRatio | P1 cull | 控制选片数量，0.7表示保留70% |
| preset | P1 cull | 选片权重预设，影响评分算法 |
| enableArena | P2 arena | false时跳过对决，直接进入P3 |
| enableRetouch | P4 retouch | false时跳过精修，直接进入P5 |
| enableColor | P5 color | false时跳过调色，直接进入P6 |

---

## 4. 数据结构

### 4.1 内部数据结构

```javascript
let images = {
  all: [],           // 全部图片 (P0扫描后)
  selected: [],      // 选中图片 (P1选片后)
  winners: [],       // 胜出图片 (P2 Arena后)
  decoded: [],       // 解码图片 (P3解码后)
  retouched: [],     // 精修图片 (P4精修后)
  colorGraded: [],   // 调色图片 (P5调色后)
  final: []          // 最终成片 (P6渲染后)
};

let stats = {
  total: 0,          // 总数
  success: 0,        // 成功数
  failed: 0,         // 失败数
  skipped: 0         // 跳过数
};

let failures = [];   // 失败记录
```

### 4.2 失败记录

```javascript
// failures[] 中的每条记录
{
  stageId: 'P1 cull',      // 失败阶段
  imageId: 'img-001',       // 图片ID
  filename: 'DSC_0001.jpg', // 文件名
  reason: '文件加载失败',    // 失败原因
  timestamp: 1719456000000  // 时间戳
}
```

---

## 5. 进度计算

### 5.1 加权进度算法

```javascript
function calculateOverallProgress() {
  let totalWeight = 0;
  let completedWeight = 0;

  STAGES.forEach(stage => {
    const stageState = stages[stage.id];
    totalWeight += stage.weight;

    if (stageState.status === 'completed') {
      completedWeight += stage.weight;
    } else if (stageState.status === 'running') {
      // 运行中阶段按进度比例计算
      completedWeight += stage.weight * (stageState.progress / 100);
    }
  });

  return totalWeight > 0 ? (completedWeight / totalWeight) * 100 : 0;
}
```

### 5.2 进度回调

```javascript
callbacks.onProgress = function(data) {
  // data = {
  //   stage: 'P2 arena',        // 当前阶段ID
  //   stageProgress: 45,         // 当前阶段进度 0-100
  //   overallProgress: 28.5,      // 整体进度 0-100
  //   currentImageIndex: 45,      // 当前处理到第几张
  //   totalImages: 100,          // 总数
  //   stats: { total, success, failed, skipped }
  // }
};
```

---

## 6. 摄影师干预点

### 6.1 干预时机

```
P0 scan ────── 无干预点 (自动扫描)
      │
      ▼
P1 cull ────── 可干预: 预设选择、比例调整 (开始前)
      │
      ▼
P2 arena ───── 可干预: 7种投票决策、Ctrl+Z撤销 (运行时)
      │
      ▼
P3 decode ──── 无干预点 (自动解码)
      │
      ▼
P4 retouch ─── 可干预: 11步开关、6个参数调节 (运行时)
      │
      ▼
P5 color ───── 可干预: 算法选择、6种预设、ROI蒙版 (运行时)
      │
      ▼
P6 render ──── 无干预点 (自动渲染)
```

### 6.2 干预效果

| 干预点 | 可调整内容 | 影响范围 |
|--------|---------|---------|
| P1 cull (开始前) | preset, selectRatio | 选片数量和权重 |
| P2 arena (运行时) | 7种投票, Ctrl+Z | 对决结果 |
| P4 retouch (运行时) | 11步开关, 参数 | 精修效果 |
| P5 color (运行时) | 算法, 预设, ROI | 调色效果 |

---

## 7. 关键代码路径

### 7.1 启动流程

```
用户选择文件夹
       │
       ▼
FileManager.pickFolder() → files[]
       │
       ▼
WorkflowEngine.start(config) → engineState = RUNNING
       │
       ▼
runScanStage(files) → P0 scan
       │
       ▼
runCullStage() → P1 cull
       │
       ▼
runArenaStage() → P2 arena (可选)
       │
       ▼
runDecodeStage() → P3 decode
       │
       ▼
runRetouchStage() → P4 retouch (可选)
       │
       ▼
runColorStage() → P5 color (可选)
       │
       ▼
runRenderStage() → P6 render
       │
       ▼
onComplete({ results, failures })
```

### 7.2 暂停/恢复

```javascript
WorkflowEngine.pause() {
  engineState = ENGINE_STATES.PAUSED;
  // 各阶段中的循环检查 engineState === PAUSED
  // 暂停在当前图片处理完成后生效
}

WorkflowEngine.resume() {
  engineState = ENGINE_STATES.RUNNING;
  // 继续处理下一张图片
}

WorkflowEngine.cancel() {
  engineState = ENGINE_STATES.CANCELLED;
  // 立即停止所有处理
}
```

### 7.3 核心文件

| 文件 | 位置 | 职责 |
|------|------|------|
| workflow-engine.js | js/modules/ | 核心引擎，P0-P6编排 |
| workflow-enhance.js | js/enhance/ | 横向增强，水印/客户选片 |
| file-manager.js | js/modules/ | 文件夹选择，图片加载 |
| culling-engine.js | js/modules/ | P1选片引擎 |
| arena-manager.js | js/modules/ | P2对决引擎 |
| retouch-engine.js | js/modules/ | P4精修引擎 |
| color-engine.js | js/modules/ | P5调色引擎 |

---

## 8. 与手动工作流的对比

| 维度 | 手动工作流 | Batch Workflow |
|------|-----------|----------------|
| 操作方式 | 逐页独立操作 | 一键自动 |
| 干预时机 | 每阶段可精细调整 | 仅P1/P2/P4/P5可干预 |
| 时间成本 | 高 (每步需人工) | 低 (全自动) |
| 精度 | 高 (人工精修) | 中 (预设参数) |
| 适用场景 | 精选照片 | 批量初加工 |
| 可控性 | 完全可控 | 配置可选 |

---

## 9. 扩展点

### 9.1 横向增强 (workflow-enhance.js)

- **水印设置**: 文字/图片 logo + 9宫格位置 + 平铺模式
- **客户选片区**: 单文件 HTML 导出 (ClientGallery)
- **快捷键**: 暂停/恢复快捷键

### 9.2 未来扩展方向

| 方向 | 说明 |
|------|------|
| 断点续传 | 保存进度到localStorage，中断后可继续 |
| 并行处理 | Web Worker多线程加速 |
| 批量参数 | 每阶段参数模板保存/加载 |
| 实时预览 | P4/P5处理时显示缩略图预览 |

---

## 10. 总结

### Batch Workflow 优势

1. **一键自动化**: 选文件夹→等结果→拿成片
2. **可配置开关**: 按需启用Arena/精修/调色
3. **加权进度**: 真实反映处理完成度
4. **失败追踪**: 每阶段失败记录可查
5. **完整闭环**: P0→P6覆盖选片到交付全流程

### 当前限制

1. **无断点续传**: 中断后需重头来
2. **无并行处理**: 单线程同步处理
3. **无实时预览**: 只能看到最终结果
4. **无参数保存**: 每次需重新配置

---

**关联文档:**
- [vibe-analysis 2026-06-28-batch-workflow](file:///Users/blacksheep/AI/AI-studio-demo/docs/vibe/analysis/2026-06-28-batch-workflow/)
- [02-business-flows.md](02-business-flows.md) - 业务流概览
- [05-modules-deepdive.md](05-modules-deepdive.md) - 模块详解
