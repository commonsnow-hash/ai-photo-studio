# AI Photo Studio 业务闭环分析

> 生成时间: 2026-06-26
> 项目路径: `/Users/blacksheep/AI/AI-studio-demo`

## 概览 (30秒总结)

AI Photo Studio 是一个**照片批量处理工作流系统**，包含5个核心功能闭环：

| 功能 | 入口 | 出口 | 核心引擎 |
|------|------|------|----------|
| 智能选片 | 文件夹 | 精选照片列表 | CullingEngine |
| 照片去重 | 精选照片 | 每组胜出照片 | ArenaManager |
| 照片精修 | 单张照片 | 精修后照片 | RetouchEngine |
| AI调色 | 精修照片 | 调色后照片 | ColorEngine |
| 批量工作流 | 文件夹 | 完整处理照片 | WorkflowEngine |

---

## 系统架构图

```
┌─────────────────────────────────────────────────────────────────┐
│                         AI Photo Studio                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐         │
│  │  智能选片   │───▶│  照片去重   │───▶│  照片精修   │         │
│  │ CullingLoop │    │  ArenaLoop  │    │ RetouchLoop │         │
│  └──────┬──────┘    └──────┬──────┘    └──────┬──────┘         │
│         │                  │                  │                 │
│         └──────────────────┴──────────────────┘                 │
│                           │                                    │
│                    ┌──────▼──────┐                            │
│                    │   AI调色    │                            │
│                    │ ColorLoop   │                            │
│                    └──────┬──────┘                            │
│                           │                                    │
│                    ┌──────▼──────┐                            │
│                    │ 批量工作流   │                            │
│                    │WorkflowLoop │                            │
│                    └─────────────┘                            │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              StateManager (全局状态管理)                  │   │
│  │  · sessionStorage 跨页数据传递                          │   │
│  │  · localStorage 持久化                                   │   │
│  │  · 订阅发布模式                                          │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 一、智能选片闭环 (Culling Loop)

### 1.1 闭环流程

```
┌──────────────┐
│ 1. 选择文件夹 │
│ FileManager  │
└──────┬───────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│              7阶段 AI 选片管线 (CullingEngine)           │
├──────────────────────────────────────────────────────────┤
│ P1: 扫描解码 → P2: 初筛过滤 → P3: 人脸检测 →           │
│ P4: 画质评分 → P5: 去重分组 → P6: 美学评分 → P7: 综合排名 │
└──────┬──────────────────────────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│                      批量选择                            │
│  · 按评分排序                                            │
│  · 按预设比例选择 (默认30%→70%)                          │
│  · 支持手动调整                                          │
└──────┬──────────────────────────────────────────────────┘
       │
       ▼
┌──────────────┐
│ 3. 精选照片  │
│ 列表输出     │
└──────────────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│                   一键跳转: 照片去重                      │
│         sessionStorage 传递 selectedImages                 │
└──────────────────────────────────────────────────────────┘
```

### 1.2 核心数据结构

```javascript
// 选片预设 (CullingEngine.PRESETS)
{
  wedding: {
    weights: { quality: 0.25, face: 0.35, uniqueness: 0.15, aesthetic: 0.25 },
    config: { selectRatio: 0.7, minKeep: 30, starBoost: 0.1 }
  }
}

// 图片数据结构
{
  id: "DSC_4501",
  filename: "DSC_4501.RAW",
  score: 0.92,           // 综合评分
  qualityScore: 0.88,     // 画质评分
  faceScore: 0.95,       // 人脸评分
  uniqueness: 0.85,      // 唯一性评分
  aestheticScore: 0.90,   // 美学评分
  selected: true,         // 是否选中
  starred: false,         // 是否加星
  phaseResults: { ... }   // 各阶段结果
}
```

### 1.3 闭环要素

| 要素 | 实现方式 | 文件位置 |
|------|----------|----------|
| 输入验证 | FileManager.filterImages() | file-manager.js |
| 预设管理 | CullingEngine.PRESETS | culling-engine.js:18-70 |
| 评分算法 | calculateCompositeScore() | culling-engine.js:90-106 |
| 批量选择 | autoSelect() | culling-engine.js:118-130 |
| 进度追踪 | onProgress callback | culling-engine.js:143-145 |
| 撤销/重做 | StateManager state | state-manager.js |

---

## 二、照片去重闭环 (Arena Loop)

### 2.1 闭环流程

```
┌──────────────┐
│ 1. 接收精选  │
│ 照片列表    │
└──────┬───────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│              分组 PK 系统 (ArenaManager)                  │
├──────────────────────────────────────────────────────────┤
│                                                              │
│   ┌─────────┐   ┌─────────┐   ┌─────────┐   ┌─────────┐  │
│   │  组 1   │   │  组 2   │   │  组 3   │   │  组 N   │  │
│   │ 4张照片 │   │ 4张照片 │   │ 4张照片 │   │ 4张照片 │  │
│   └────┬────┘   └────┬────┘   └────┬────┘   └────┬────┘  │
│        │              │              │              │        │
│        ▼              ▼              ▼              ▼        │
│   ┌─────────┐   ┌─────────┐   ┌─────────┐   ┌─────────┐    │
│   │ 1vs2 PK │   │ 1vs2 PK │   │ 1vs2 PK │   │ 1vs2 PK │    │
│   └────┬────┘   └────┬────┘   └────┬────┘   └────┬────┘    │
│        │              │              │              │          │
│        ▼              ▼              ▼              ▼          │
│   ┌─────────────────────────────────────────────────────┐     │
│   │                  7种决策                             │     │
│   │  左侧胜出 | 右侧胜出 | 都保留 | 都淘汰 | 踢掉左/右 | 跳过  │
│   └─────────────────────────────────────────────────────┘     │
│                                                              │
└──────┬──────────────────────────────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│                    每组输出 1-2 张照片                    │
└──────┬──────────────────────────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│                   一键跳转: 照片精修                       │
│         sessionStorage 传递 winners                       │
└──────────────────────────────────────────────────────────┘
```

### 2.2 7种决策类型

```javascript
// ArenaManager.DecisionType
{
  LEFT: 'left',        // 左侧胜出
  RIGHT: 'right',      // 右侧胜出
  BOTH_KEEP: 'both_keep',    // 都保留
  BOTH_DROP: 'both_drop',    // 都淘汰
  KICK_LEFT: 'kick_left',    // 踢掉左
  KICK_RIGHT: 'kick_right',  // 踢掉右
  SKIP: 'skip'         // 跳过
}
```

### 2.3 闭环要素

| 要素 | 实现方式 | 文件位置 |
|------|----------|----------|
| 分组算法 | createGroups() | arena-manager.js:37-66 |
| PK对决 | getCurrentPair() | arena-manager.js:72-82 |
| 投票处理 | vote() | arena-manager.js:99-159 |
| 撤销/重做 | undo()/redo() | arena-manager.js:218-279 |
| 自动决策 | autoDecide() | arena-manager.js:289-307 |
| 进度追踪 | getProgress() | arena-manager.js:309-313 |

---

## 三、照片精修闭环 (Retouch Loop)

### 3.1 闭环流程

```
┌──────────────┐
│ 1. 接收单张  │
│ 待精修照片  │
└──────┬───────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│              11步 精修管线 (RetouchEngine)                │
├──────────────────────────────────────────────────────────┤
│                                                              │
│  导入 ──▶ 去瑕疵 ──▶ 磨皮 ──▶ 美白 ──▶ 人脸增强 ──▶      │
│  CodeFormer ──▶ 白平衡 ──▶ 曝光 ──▶ 色彩校正 ──▶         │
│  锐化 ──▶ 分离色调                                        │
│                                                              │
│  每个步骤可独立开关，参数可调                              │
│                                                              │
└──────┬─────────────────────────────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│                    实时预览对比                           │
│  · 左右滑动对比 (Before/After)                            │
│  · 参数调整即时生效                                        │
└──────┬──────────────────────────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│                    批量精修模式                           │
│  · 左侧缩略图网格                                          │
│  · 批量处理 + 进度条                                       │
│  · 单张状态标记                                            │
└──────────────────────────────────────────────────────────┘
```

### 3.2 精修步骤

```javascript
// RetouchEngine.RETOUCH_STEPS
[
  { id: 'import', name: '导入原图', alwaysOn: true },
  { id: 'blemish', name: '去瑕疵', paramKey: 'blemishSensitivity' },
  { id: 'skin_smooth', name: '磨皮', paramKey: 'smoothStrength' },
  { id: 'whitening', name: '美白', paramKey: 'whitenStrength' },
  { id: 'face_enhance', name: '人脸增强', paramKey: 'enhanceSharpness' },
  { id: 'codeformer', name: 'CodeFormer', paramKey: 'codeformerFidelity' },
  { id: 'white_balance', name: '白平衡', paramKey: 'wbTemperature' },
  { id: 'exposure', name: '曝光调整' },
  { id: 'color_correct', name: '色彩校正' },
  { id: 'sharpness', name: '锐化' },
  { id: 'split_tone', name: '分离色调', paramKey: 'splitToneStrength' }
]
```

### 3.3 闭环要素

| 要素 | 实现方式 | 文件位置 |
|------|----------|----------|
| 参数管理 | setParams() | retouch-engine.js:67-70 |
| 步骤开关 | toggleStep() | retouch-engine.js:72-77 |
| Canvas处理 | applyStep() | retouch-engine.js:92-229 |
| 批量处理 | startBatchRetouch() | retouching.html Enhanced Logic |
| 导出 | toDataURL() | retouch-engine.js:252 |

---

## 四、AI调色闭环 (Color Loop)

### 4.1 闭环流程

```
┌──────────────┐
│ 1. 接收精修  │
│ 完成照片    │
└──────┬───────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│              调色系统 (ColorEngine)                       │
├──────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │                    5种算法                           │  │
│  │  Auto | Reinhard | Histogram3D | OT1D | MKL         │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │                    6种预设                           │  │
│  │  暖调人像 | 冷调胶片 | 复古棕调 | 电影青橙 | 日系清新 | 黑白经典 │
│  └──────────────────────────────────────────────────────┘  │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │                    参数控制                          │  │
│  │  强度 | 肤色保护 | 中性色保护 | 局部一致性 | 高光/阴影保留 │
│  └──────────────────────────────────────────────────────┘  │
│                                                              │
└──────┬─────────────────────────────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│                    ROI 人脸蒙版                          │
│  · 可视化肤色保护区域                                     │
│  · 实时预览效果                                          │
└──────────────────────────────────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│                    LUT 导出                              │
│  · .cube 格式文件生成                                    │
│  · 可应用于其他软件                                       │
└──────────────────────────────────────────────────────────┘
```

### 4.2 调色算法

```javascript
// ColorEngine.ALGORITHMS
[
  { id: 'auto', name: '自动模式', description: '智能分析场景，自动优化色彩' },
  { id: 'reinhard', name: 'Reinhard', description: '经典颜色转移算法，全局色调映射' },
  { id: 'histogram3d', name: 'Histogram 3D', description: '3D直方图匹配，精准色彩转移' },
  { id: 'ot1d', name: 'OT1D', description: '一维最优传输，保持自然肤色' },
  { id: 'mkl', name: 'MKL', description: '多变量核学习，电影级调色' }
]
```

### 4.3 闭环要素

| 要素 | 实现方式 | 文件位置 |
|------|----------|----------|
| 算法切换 | setAlgorithm() | color-engine.js:101-110 |
| 参数调整 | setParams() | color-engine.js:88-95 |
| 实时预览 | applyColorGrade() | color-engine.js:172-212 |
| ROI蒙版 | drawRoiOverlay() | color-engine.js:214-245 |
| 审计日志 | addAuditLog() | color-engine.js:247-261 |
| LUT导出 | generateLUT() | color-engine.js:267-275 |

---

## 五、批量工作流闭环 (Workflow Loop)

### 5.1 闭环流程

```
┌──────────────┐
│ 1. 选择文件夹│
│ (File System │
│  Access API) │
└──────┬───────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│              7阶段 批量工作流 (WorkflowEngine)            │
├──────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐         │
│  │ P0:扫描 │→│ P1:选片 │→│ P2:去重 │→│ P3:解码 │→       │
│  │ 解码    │ │ 过滤    │ │ 对决    │ │ 高清   │         │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘         │
│                                                              │
│  ┌─────────┐ ┌─────────┐                                  │
│  │ P4:精修 │→│ P5:调色 │→│ P6:渲染输出                   │
│  │         │ │         │ │                               │
│  └─────────┘ └─────────┘                                  │
│                                                              │
│  每个阶段独立进度追踪，支持暂停/恢复                        │
│                                                              │
└──────┬─────────────────────────────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│                    完成统计                               │
│  · 总数 | 成功数 | 失败数 | 耗时                         │
│  · 失败详情列表                                           │
└──────────────────────────────────────────────────────────┘
```

### 5.2 阶段配置

```javascript
// WorkflowEngine.STAGES
[
  { id: 'scan', name: '扫描解码', weight: 0.05 },
  { id: 'cull', name: '智能选片', weight: 0.15 },
  { id: 'arena', name: '照片去重', weight: 0.12 },
  { id: 'decode', name: '高清解码', weight: 0.08 },
  { id: 'retouch', name: '照片精修', weight: 0.25 },
  { id: 'color', name: 'AI调色', weight: 0.20 },
  { id: 'render', name: '渲染输出', weight: 0.15 }
]
```

### 5.3 闭环要素

| 要素 | 实现方式 | 文件位置 |
|------|----------|----------|
| 文件选择 | showDirectoryPicker() | file-manager.js:14-80 |
| 阶段执行 | runScanStage() 等 | workflow-engine.js |
| 暂停/恢复 | pause()/resume() | workflow-engine.js:662-672 |
| 进度计算 | calculateOverallProgress() | workflow-engine.js:133-149 |
| 失败处理 | failures[] 数组 | workflow-engine.js:50 |
| 统计报告 | getStats() | workflow-engine.js:107-109 |

---

## 六、数据流分析

### 6.1 跨页数据传递

```
┌─────────────────────────────────────────────────────────────────┐
│                     sessionStorage 数据传递                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  culling.html ──────────▶ arena.html ──────────▶ retouching.html │
│  selectedImages ────────▶ winners ────────────▶ retouchedImages │
│                                                                  │
│  retouching.html ──────▶ colorgrading.html                      │
│  retouchedImages ─────▶ colorGradedImages                       │
│                                                                  │
│  传递方式: sessionStorage.setItem('key', JSON.stringify(data))  │
│  获取方式: JSON.parse(sessionStorage.getItem('key'))            │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 6.2 状态持久化

```javascript
// StateManager 持久化层级
{
  localStorage: {
    // 跨会话持久化 (配置、选择状态)
    'ai-studio-demo-state-v2': {
      culling: { selectedPreset, selectRatio, images[] },
      arena: { winners[], losers[] },
      retouch: { params{}, steps{} },
      color: { algorithm, params{} },
      workflow: { config{} }
    }
  },

  sessionStorage: {
    // 单次会话传递 (页面间跳转)
    selectedImages: [...],
    winners: [...],
    currentImages: [...]
  }
}
```

---

## 七、模块依赖图

```
┌─────────────────────────────────────────────────────────────────┐
│                         依赖关系图                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                     page-logic.js                        │    │
│  │              (页面初始化 & 事件绑定)                      │    │
│  └────────────────────────┬────────────────────────────────┘    │
│                           │                                     │
│           ┌───────────────┼───────────────┐                     │
│           ▼               ▼               ▼                     │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐               │
│  │ CullingEngine│ │ArenaManager │ │ RetouchEngine│             │
│  └──────┬──────┘ └──────┬──────┘ └──────┬──────┘               │
│         │               │               │                       │
│         └───────────────┼───────────────┘                       │
│                         ▼                                       │
│               ┌─────────────────┐                                │
│               │  StateManager  │                                │
│               │  (全局状态)     │                                │
│               └────────┬────────┘                                │
│                        │                                         │
│           ┌────────────┼────────────┐                           │
│           ▼            ▼            ▼                           │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐               │
│  │ ColorEngine │ │WorkflowEngine│ │ FileManager │               │
│  └─────────────┘ └─────────────┘ └─────────────┘               │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 八、关键技术实现

### 8.1 文件夹选择 (File System Access API)

```javascript
// file-manager.js - pickFolderWithFSAPI()
async function pickFolderWithFSAPI() {
  const dirHandle = await window.showDirectoryPicker();
  const files = [];
  // 递归遍历文件夹，只获取图片文件
  for await (const entry of dirHandle.values()) {
    if (entry.kind === 'file' && isImage(entry.name)) {
      const file = await entry.getFile();
      files.push(file);
    }
  }
  return files;
}
```

### 8.2 Canvas 精修处理

```javascript
// retouch-engine.js - applyStep()
function applyStep(canvas, stepId) {
  switch (stepId) {
    case 'blemish': {
      // 模糊滤镜实现去瑕疵
      ctx.filter = `blur(${strength * 4}px)`;
      ctx.drawImage(canvas, 0, 0);
      break;
    }
    case 'whitening': {
      // 亮度提升实现美白
      ctx.filter = `brightness(${1 + strength * 0.2})`;
      ctx.drawImage(canvas, 0, 0);
      break;
    }
    // ... 其他步骤
  }
}
```

### 8.3 批量工作流暂停/恢复

```javascript
// workflow-engine.js - runXxxStage()
async function runCullStage(imageList) {
  for (let i = 0; i < imageList.length; i++) {
    while (engineState === ENGINE_STATES.PAUSED) {
      await sleep(100);  // 暂停时循环等待
    }
    if (engineState !== ENGINE_STATES.RUNNING) return null;
    // 正常处理...
  }
}
```

---

## 九、Quality Checklist

- [x] Project type: Web Frontend (SPA)
- [x] 5个核心业务闭环已识别
- [x] 模块依赖关系已梳理
- [x] 数据流 (跨页传递) 已分析
- [x] 状态管理架构已文档化
- [x] 关键技术实现已提取
- [x] 闭环入口/出口已明确

---

## 十、后续建议

| 发现 | 建议 |
|------|------|
| 双逻辑初始化问题曾导致Arena投票重复 | 建议统一入口，移除重复的事件绑定 |
| sessionStorage 传递使用相对路径 | 已在各页面 fetch 时动态加载 |
| 批量工作流依赖 mock 数据 | 建议增加真实图片文件导入测试 |
