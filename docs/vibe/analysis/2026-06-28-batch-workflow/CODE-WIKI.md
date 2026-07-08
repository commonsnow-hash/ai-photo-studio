# 批量工作流业务闭环 - Code Wiki

> 分析时间：2026-06-28  
> 分析范围：摄影师使用"批量工作流"的完整业务流程闭环  
> 系统类型：Web 前端应用 + SaaS 风格 UI

---

## 一、业务流程总览

### 摄影师使用批量工作流的完整闭环

```
┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
│  选择项目 │ →  │  选择文件 │ →  │ 配置参数 │ →  │ 启动执行 │
└──────────┘    └──────────┘    └──────────┘    └──────────┘
                                                            ↓
┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
│  导出交付  │ ←  │ 查看结果 │ ←  │ 监控进度 │ ←  │ 执行中   │
└──────────┘    └──────────┘    └──────────┘    └──────────┘
```

### 七阶段流水线 (P0-P6)

| 阶段 | 名称 | 权重 | 输入 | 输出 | 可开关 |
|------|------|------|------|------|--------|
| P0 | 扫描解码 | 5% | 文件列表 | images.all | 否 |
| P1 | 智能选片 | 15% | all图片 | images.selected | 否 |
| P2 | Arena对决 | 12% | selected图片 | images.winners | 是 |
| P3 | 高清解码 | 8% | winners图片 | images.decoded | 否 |
| P4 | 照片精修 | 25% | decoded图片 | images.retouched | 是 |
| P5 | AI调色 | 20% | retouched图片 | images.colorGraded | 是 |
| P6 | 渲染输出 | 15% | colorGraded图片 | images.final | 否 |

### 数据流转

```
files → P0 → images.all
       → P1 → images.selected
       → P2 → images.winners
       → P3 → images.decoded
       → P4 → images.retouched
       → P5 → images.colorGraded
       → P6 → images.final
```

---

## 二、核心文件索引

| 文件 | 职责 | 关键结构 |
|------|------|---------|
| [pages/workflow.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/workflow.html) | 批量工作流页面 UI | 配置面板 / 进度面板 / 结果面板 |
| [js/modules/workflow-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js) | 工作流引擎 | STAGES / engineState / images / start() |
| [js/enhance/workflow-enhance.js](file:///Users/blacksheep/AI/AI-studio-demo/js/enhance/workflow-enhance.js) | 工作流增强 | 水印 / 客户相册 / 导出增强 |

---

## 三、引擎状态机

### 全局状态

```
          ┌─────────┐
    ┌───▶  IDLE   │
    │     └────┬────┘
    │          │ start()
    │          ▼
    │     ┌─────────┐  pause()   ┌─────────┐
    │     │ RUNNING │──────────▶│ PAUSED  │
    │     └────┬────┘◀──────────┴────┬────┘
    │          │ resume()        │
    │          │ cancel()        │
    │          ▼              │ cancel()
    │     ┌─────────┐         │
    │     │CANCELLED│         │
    │     └─────────┘         │
    │                          ▼
    │     ┌─────────┐  error  ┌─────────┐
    └─────│COMPLETED│◀───────│  ERROR  │
          └─────────┘        └─────────┘
```

### 阶段状态

每个阶段独立维护 4 种状态：
- `waiting` — 等待中
- `running` — 进行中
- `completed` — 已完成
- `error` — 出错

---

## 四、核心 API

### 主流程控制

```javascript
// 启动工作流
WorkflowEngine.start(files, {
  config: {
    selectRatio: 0.7,
    enableArena: true,
    enableRetouch: true,
    enableColor: true,
    retouchPreset: 'natural',
    colorPreset: 'auto'
  },
  onProgress: (data) => {},
  onStageChange: (stageId, event, stageInfo) => {},
  onComplete: (result) => {},
  onError: (error) => {}
})

// 控制
WorkflowEngine.pause()       // 暂停
WorkflowEngine.resume()      // 继续
WorkflowEngine.cancel()      // 取消
WorkflowEngine.reset()       // 重置
```

### 查询接口

```javascript
WorkflowEngine.getStages()              // 获取所有阶段
WorkflowEngine.getStage(stageId)        // 获取某阶段
WorkflowEngine.getState()               // 引擎状态 + 当前阶段
WorkflowEngine.getStats()               // 统计数据
WorkflowEngine.getImages(category)    // 获取某类图片
WorkflowEngine.getConfig()              // 当前配置
WorkflowEngine.getFailures()            // 失败列表
```

---

## 五、数据结构

### images 对象

```javascript
{
  all: [],           // P0 扫描后
  selected: [],      // P1 选片后
  winners: [],       // P2 Arena 后
  decoded: [],       // P3 高清解码后
  retouched: [],     // P4 精修后
  colorGraded: [],   // P5 调色后
  final: []          // P6 输出后
}
```

### 单张图片对象演化

```javascript
// P0 基础
{ id, filename, file, previewUrl, size, isRaw, width, height }

// P1 选片追加
{ score, qualityScore, faceScore, aestheticScore, selected, groupId }

// P2 Arena 追加
{ arenaWins, arenaLosses, groupRank }

// P3 解码追加
{ decoded, fullResWidth, fullResHeight, decodeTime }

// P4 精修追加
{ retouched, retouchSteps, retouchParams }

// P5 调色追加
{ colorGraded, colorStyle, colorStrength, skinProtect }

// P6 输出追加
{ rendered, outputFormat, outputQuality, outputSize }
```

### stats 对象

```javascript
{ total, success, failed, skipped }
```

### failures 数组

```javascript
[{
  imageId: 'wf-0-i',
  filename: 'DSC_001.RAW',
  stage: 'scan',
  reason: '文件损坏',
  timestamp: 1234567890
}]
```

---

## 六、进度计算

总进度 = Σ(阶段权重 × 阶段进度) / 总权重 × 100%

```
overallProgress = Σ( stage.weight × stage.progress / 100)
```

阶段权重总和 = 5 + 15 + 12 + 8 + 25 + 20 + 15 = 100%

---

## 七、UI 结构

### 三栏布局

```
┌─────────────┬────────────────────────┬────────────────┐
│  左栏配置     │    中栏进度              │  右栏结果       │
│              │                        │                │
│  输入路径     │  顶部：总进度条          │  成功结果网格   │
│  输出路径     │  阶段：P0-P6 圆点       │  失败列表      │
│              │                        │                │
│  阶段开关     │  阶段列表（7 阶段）      │  导出按钮      │
│  · 智能选片   │                        │                │
│  · Arena     │  当前阶段详情            │                │
│  · 照片精修   │                        │                │
│  · AI调色    │  实时预览网格            │                │
│              │                        │                │
│  参数设置     │  统计数据               │                │
│              │                        │                │
│  开始按钮     │  暂停/继续/取消         │                │
└─────────────┴────────────────────────┴────────────────┘
```

### 状态与面板切换

| 状态 | 配置面板 | 进度面板 | 结果面板 |
|------|---------|---------|---------|
| IDLE | ✅ 显示 | ❌ 隐藏 | ❌ 隐藏 |
| RUNNING | ❌ 隐藏 | ✅ 显示 | ❌ 隐藏 |
| PAUSED | ❌ 隐藏 | ✅ 显示 | ❌ 隐藏 |
| COMPLETED | ❌ 隐藏 | ❌ 隐藏 | ✅ 显示 |
| ERROR | ❌ 隐藏 | ✅ 显示 | ❌ 隐藏 |

---

## 八、配置项

| 配置项 | 默认值 | 范围 | 说明 |
|--------|--------|------|------|
| selectRatio | 0.7 | 0-1 | 选片比例 |
| preset | 'wedding' | - | 场景预设 |
| enableArena | true | bool | 启用 Arena 对决去重 |
| enableRetouch | true | bool | 启用照片精修 |
| enableColor | true | bool | 启用 AI 调色 |
| retouchPreset | 'natural' | - | 精修预设 |
| colorPreset | 'auto' | - | 调色预设 |

### 可配置阶段矩阵

| 阶段 | 开关配置 | 默认开启 |
|------|---------|---------|
| P0 扫描解码 | - | 必须 |
| P1 智能选片 | - | 必须 |
| P2 Arena 对决 | enableArena | ✅ 默认开 |
| P3 高清解码 | - | 必须 |
| P4 照片精修 | enableRetouch | ✅ 默认开 |
| P5 AI 调色 | enableColor | ✅ 默认开 |
| P6 渲染输出 | - | 必须 |

---

## 九、模块依赖

```
workflow.html (UI)
       │
       ▼
WorkflowEngine (核心引擎)
   ├── FileManager          (文件扫描/类型判断)
   ├── Culling 简化版      (选片算法 - 内置)
   ├── Arena 简化版        (对决分组 - 内置)
   ├── Retouch 简化版      (精修步骤 - 内置)
   ├── Color 简化版        (调色算法 - 内置)
   ├── StateManager        (全局状态 - 待集成)
   └── ImageDataUtils      (图片数据 - 待集成)
```

> **注意**：WorkflowEngine 内部有各阶段的简化实现，与各功能页面的完整引擎存在代码重复。

---

## 十、错误处理

### 错误类型与策略

| 错误类型 | 发生阶段 | 处理方式 |
|---------|---------|---------|
| 文件加载失败 | P0 | 计入 failures，继续 |
| RAW 解码失败 | P0/P3 | 随机 3% 模拟，计入 failed |
| 用户取消 | 任意阶段 | 停止，state → CANCELLED |
| 异常中断 | 任意阶段 | onError 回调 |

### 暂停/恢复机制

每个阶段的 for 循环中定期检查：
```javascript
while (engineState === PAUSED) await sleep(100);
if (engineState !== RUNNING) return null;
```

---

## 十一、亮点与待改进

### ✅ 亮点

1. **七阶段流水线完整** — 覆盖从导入到导出全流程
2. **加权进度计算** — 总进度准确反映整体工作量
3. **完整控制能力** — 暂停/继续/取消三态控制
4. **失败可追溯** — 记录哪张图在哪个阶段失败
5. **可视化进度** — 缩略图实时状态反馈
6. **灵活配置** — 3 个阶段可开关，按需组合

### ⚠️ 待改进

1. **代码重复** — WorkflowEngine 简化版 vs 各页面完整版
2. **StateManager 未集成** — 独立维护状态，与全局状态系统不互通
3. **无持久化** — 刷新页面进度丢失
4. **无断点续传** — 中断后只能从头开始
5. **高级功能待打通** — 水印、客户相册（workflow-enhance.js 独立注入）

---

## 十二、业务价值

批量工作流是摄影师最高频使用的核心功能：

- **效率提升** — 一次配置，全自动处理数百张照片
- **一致性保证** — 批量处理确保风格统一
- **可追溯** — 失败可追溯，成功可导出
- **可监控** — 实时进度，随时干预
