# 02 - 业务闭环与功能流程

> **范围：** 5 步手动工作流 + 7 阶段自动流水线 + 横向增强

---

## 1. 业务全景

```
                    ┌────────────────────────────┐
                    │   用户（专业摄影师）         │
                    └──────────────┬─────────────┘
                                   │
              ┌────────────────────┼────────────────────┐
              │                                          │
              ▼                                          ▼
   ┌──────────────────┐                      ┌──────────────────┐
   │  手动工作流       │                      │  自动工作流        │
   │  (5 步独立操作)    │                      │  (一键 P0-P6)     │
   └────────┬─────────┘                      └────────┬─────────┘
            │                                          │
            ▼                                          ▼
   ┌──────────────────────────────────────────────────────────────┐
   │          最终交付：精修+调色后的成片 + LUT 文件                  │
   └──────────────────────────────────────────────────────────────┘
```

---

## 2. Step 1 — Projects（项目中心）

**入口**：`pages/projects.html` (2562L)
**模块**：`js/pages/projects-page.js` (19,028 B) + `js/modules/project-manager.js` (19,106 B)

### 核心能力

| 功能 | 入口 | 数据 |
|------|------|------|
| 项目列表（卡片） | `#projectsGrid` | `ProjectManager.getAllProjects('all')` |
| 新建项目 | 顶部 `+ 新建项目` 按钮 | 5 种类型 + 4 种状态 |
| 编辑/删除/恢复 | 卡片操作菜单 | 回收站机制 |
| 搜索/筛选 | 顶部搜索框 | `searchQuery` + `currentFilter` |
| 客户/统计 | 卡片副标题 | photoCount + workflow progress |

### 项目类型（5 种，project-manager.js:32-39）

```js
const PROJECT_TYPES = {
  WEDDING: 'wedding',     // 婚礼跟拍
  PORTRAIT: 'portrait',   // 人像写真
  EVENT: 'event',         // 活动记录
  COMMERCIAL: 'commercial',
  OTHER: 'other'
};
```

### 项目状态（4 种，project-manager.js:22-30）

```js
const PROJECT_STATUS = {
  ACTIVE: 'active',       // 进行中
  COMPLETED: 'completed', // 已完成
  ARCHIVED: 'archived',   // 已归档
  TRASHED: 'trashed'      // 回收站
};
```

### 状态机

```
  新建 ──→ active ──→ completed
              │           │
              │           ↓
              └─────→ archived
                          │
                  active/archived
                          ↓
                      trashed ──→ 恢复 → active / 永久删除
```

### 数据流

```
localStorage `ai-studio-projects-v1`
       ↓
ProjectManager.getAllProjects(status)
       ↓
projects-page.js renderProjects() → 卡片 DOM
       ↓
用户点击 → ProjectManager.setCurrentProject(id)
       ↓
localStorage `ai-studio-current-project-v1`
       ↓
storage event → ProjectContext.updateDisplay()
```

### 关键文件

| 文件 | 角色 |
|------|------|
| `pages/projects.html:1816` | 引入 `projects-page.js` |
| `js/pages/projects-page.js:34-86` | `initSampleProjects()` 注入 6 个示例项目 |
| `js/modules/project-manager.js:46-48` | `projects[]` 内存缓存 |
| `js/components/project-context.js:13-25` | 监听 storage event + ProjectManager.subscribe |

---

## 3. Step 2 — Culling（智能选片）

**入口**：`pages/culling.html` (1836L)
**模块**：`js/modules/culling-engine.js` (8KB) + `js/enhance/culling-enhance.js` (16,639 B)

### 7 阶段管线（culling-engine.js:5-15）

```
┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐
│ 1.decode │→ │2.prescreen│→ │  3.face  │→ │4.depthQua│
│ RAW 解码  │  │ 初筛过滤  │  │ 人脸检测  │  │  画质评分 │
└──────────┘  └──────────┘  └──────────┘  └──────────┘
                                               │
                                               ▼
┌──────────┐  ┌──────────┐  ┌──────────┐
│ 7.rank   │← │6.aesthetic│← │  5.dedup │
│ 综合排名  │  │ 美学评分  │  │  去重分组 │
└──────────┘  └──────────┘  └──────────┘
```

### 3 预设（culling-engine.js:17-95）

| 预设 | 权重 (Q/F/U/A) | selectRatio | minKeep | hashThreshold | starBoost |
|------|----------------|-------------|---------|---------------|-----------|
| **wedding** 婚礼跟拍 | .25 / .35 / .15 / .25 | 0.3 | 30 | 0.85 | 0.1 |
| **portrait** 人像写真 | .30 / .40 / .10 / .20 | 0.25 | 20 | 0.8 | 0.15 |
| **event** 活动记录 | ... | ... | ... | ... | ... |

### 7 维度评分（mock-data.js:77-80）

每张图生成 4 个分数：
- `score` 综合分
- `qualityScore` 画质分
- `faceScore` 人脸分
- `uniqueness` 唯一性分
- `aestheticScore` 美学分

加上 7 阶段 `phaseResults` 详情（pass + detail 文本）

### 核心交互

| 操作 | 行为 | 快捷键 |
|------|------|--------|
| 选片 | 点缩略图 / `P` | P |
| 拒片 | `X` | X |
| 待定 | `U` | U |
| 对比 | `C` | C |
| 下一张 | `→` / `Space` | →/Space |
| 1-5 星 | 评分 | 1/2/3/4/5 |
| 筛选 | 评分范围 + 星级 + 格式 | UI 按钮 |
| EXIF | 侧栏 | UI 按钮 |

### 数据流

```
state-manager.js:
  culling.images = 152 张 (DSC_4501 - DSC_4652)
  culling.selectedPreset = 'wedding'
  culling.selectRatio = 0.3
  culling.stats = { total, selected, rejected, selectRatio }
       ↓
DataBridge.setSelectedImages(images)
       ↓
sessionStorage `ai-studio_selectedImages`
       ↓
Arena 页面读取 → 进入 Step 3
```

---

## 4. Step 3 — Arena（照片去重）

**入口**：`pages/arena.html` (1232L)
**模块**：`js/modules/arena-manager.js` (9,591 B)

### 7 种决策（arena-manager.js:7-22）

| ID | Label | 行为 |
|----|-------|------|
| `left` | 保留左边 | winners.push(left), losers.push(right) |
| `right` | 保留右边 | 反之 |
| `both_keep` | 都保留 | 两者都入 winners |
| `both_drop` | 都不保留 | 两者都入 losers |
| `kick_left` | 去左边 | left 入 losers |
| `kick_right` | 去右边 | right 入 losers |
| `skip` | 跳过 | 当前对不动，进下一对 |

### 分组与对战

```js
// arena-manager.js:74-92
createGroups(images, imagesPerGroup = 4) {
  groups = [];
  const shuffled = [...images].sort(() => Math.random() - 0.5);
  for (let i = 0; i < shuffled.length; i += imagesPerGroup) {
    if (groupImages.length >= 2) {
      groups.push({ id: groups.length + 1, images, currentLeft, currentRight, ... });
    }
  }
}
```

- **每组 4 张** → 内部两两对决（C(4,2) = 6 对，决策后可继续）
- **共 12 组**（mock 生成时按 `12` 固定）
- **保留 60%**（APP_CONSTANTS.ARENA.KEEP_RATIO = 0.6）

### Undo/Redo 栈（state-manager.js:175-178 + arena-manager.js）

```js
arena: {
  undoStack: [],   // 决策历史栈
  redoStack: [],   // 重做栈
  ...
}

// undo:
undoStack.pop() → 应用反向 → redoStack.push()
// redo:
redoStack.pop() → 应用正向 → undoStack.push()
```

### 核心交互

| 操作 | 行为 |
|------|------|
| 投票 | 点卡片 / 1-7 数字键 |
| Undo | `Ctrl+Z` |
| Redo | `Ctrl+Shift+Z` |
| 自动决策 | 设定置信度后 AI 自动选 |
| 跳过 | `S` |
| 全清 | 顶部 `重新开始` |

### 数据流

```
culling.selectedImages (来自 Step 2)
       ↓
ArenaManager.createGroups(images, 4)
       ↓
groups: [{ id, images, currentLeft, currentRight, winners, losers, status }]
       ↓
用户投票 → 决策记录入 undoStack
       ↓
DataBridge.setWinners(winners)
       ↓
sessionStorage `ai-studio_winners`
       ↓
Retouching 页面读取 → 进入 Step 4
```

---

## 5. Step 4 — Retouching（照片精修）

**入口**：`pages/retouching.html` (1000L)
**模块**：`js/modules/retouch-engine.js` (8,440 B) + `js/modules/compare-view.js` (38,852 B)

### 11 步管线（retouch-engine.js:5-17）

| Step | Name | Param | 必选 |
|------|------|-------|------|
| 1 | import 导入原图 | — | ✅ alwaysOn |
| 2 | blemish 去瑕疵 | blemishSensitivity | ☐ 可关 |
| 3 | skin_smooth 磨皮 | smoothStrength | ☐ |
| 4 | whitening 美白 | whitenStrength | ☐ |
| 5 | face_enhance 人脸增强 | enhanceSharpness | ☐ |
| 6 | codeformer AI 人脸修复 | codeformerFidelity | ☐ |
| 7 | white_balance 白平衡 | wbTemperature / wbTint | ☐ |
| 8 | exposure 曝光调整 | exposure | ☐ |
| 9 | color_correct 色彩校正 | saturation / contrast | ☐ |
| 10 | sharpness 锐化 | sharpness | ☐ |
| 11 | split_tone 分离色调 | splitToneStrength | ☐ |

### 6 个可调参数

```js
// retouch-engine.js:25-36
const defaultParams = {
  blemishSensitivity: 0.5,
  smoothStrength: 0.5,
  whitenStrength: 0.2,
  enhanceSharpness: 0.4,
  codeformerFidelity: 0.7,
  wbTemperature: 0,
  wbTint: 0
};
```

### 对比视图（compare-view.js）

5 种对比模式：

| Mode | 描述 |
|------|------|
| `split_h` | 左右分割 |
| `split_v` | 上下分割 |
| `overlay` | 叠加（透明度滑块） |
| `grid_4` | 4 宫格 |
| `survey` | Survey 模式（多图轮询评分） |

**支持**：同步缩放 (0.1x - 8x) + 平移 + 放大镜 (loupe, 200px, 2x zoom)

### 核心交互

| 操作 | 行为 |
|------|------|
| 调参数 | 6 滑块实时影响 canvas 预览 |
| 开/关步骤 | 6 toggle |
| 对比 | 切换 5 种模式 |
| EXIF | 侧栏展示相机参数 |
| 批量精修 | 一键应用当前参数到全部选中 |

### 数据流

```
arena.winners (来自 Step 3)
       ↓
RetouchEngine.applyRetouch(img, params)
       ↓
ImageProcessor.applyRetouch() → canvas
       ↓
用户调整参数 → state.retouch.params (实时)
       ↓
DataBridge.setRetouchedImages(images)
       ↓
sessionStorage `ai-studio_retouchedImages`
       ↓
ColorGrading 页面读取 → 进入 Step 5
```

---

## 6. Step 5 — Color Grading（AI 调色）

**入口**：`pages/colorgrading.html` (1201L)
**模块**：`js/modules/color-engine.js` (7,871 B) + `js/enhance/colorgrade-enhance.js` (5,983 B)

### 5 种算法（color-engine.js:7-43）

| ID | Name | 描述 | Filter 公式 |
|----|------|------|-------------|
| `auto` | 自动模式 | 智能分析场景 | `brightness(1.05) saturate(1.08) contrast(1.03) sepia(0.03)` |
| `reinhard` | Reinhard | 经典颜色转移 | `brightness(1.02) saturate(1.15) contrast(1.08) hue-rotate(-3deg) sepia(0.05)` |
| `histogram3d` | Histogram 3D | 3D 直方图匹配 | `brightness(1.0) saturate(1.25) contrast(1.12) hue-rotate(-5deg)` |
| `ot1d` | OT1D | 一维最优传输 | `brightness(1.03) saturate(1.1) contrast(1.05) sepia(0.08)` |
| `mkl` | MKL | 多变量核学习 | `brightness(0.98) saturate(1.3) contrast(1.15) hue-rotate(-8deg) sepia(0.1)` |

### 6 种参考预设

```
┌──────────────┬──────────────┬──────────────┐
│  暖调人像    │   冷调胶片   │  复古棕调    │
│  warm_       │  cool_       │  vintage     │
│  portrait    │  film        │              │
├──────────────┼──────────────┼──────────────┤
│  电影青橙    │   日系清新   │  黑白经典    │
│  cinematic   │  日系清新    │  bw_classic  │
│              │  (中文 key)  │              │
└──────────────┴──────────────┴──────────────┘
```

### 参数（state-manager.js:201-215）

```js
color: {
  algorithm: 'auto',
  sourceImageId: null,
  referenceImageId: null,
  params: {
    strength: 0.7,            // 强度
    skinProtect: 0.6,         // 肤色保护
    neutralProtect: 0.4,      // 中性色保护
    localConsistency: 0.5,    // 局部一致性
    preserveHighlights: true, // 保留高光
    preserveShadows: true,    // 保留阴影
    latticeSize: 33           // 网格大小
  },
  showRoi: false,             // ROI 蒙版显示开关
  auditLog: []                // 最近 50 条审计日志
}
```

### 核心交互

| 操作 | 行为 |
|------|------|
| 选算法 | 5 选项卡切换 |
| 选预设 | 6 缩略图（含 thumbnail 渐变预览） |
| 调参数 | 4 滑块 + 3 toggle |
| ROI 蒙版 | 框选区域限定影响范围 |
| LUT 导出 | 下载 .cube 文件 |
| 审计日志 | 颜色空间、参数快照 |

### 数据流

```
retouched images (来自 Step 4)
       ↓
ColorEngine.applyColorGrading(img, algorithm, strength)
       ↓
ImageProcessor.applyColorGrading() → canvas
       ↓
用户调整参数 → state.color.params (实时)
       ↓
addAuditLog() → state.color.auditLog[0..49]
       ↓
DataBridge.setColorGradedImages(images)
       ↓
sessionStorage `ai-studio_colorGradedImages`
       ↓
Workflow 终稿 / 导出
```

---

## 7. 7 阶段自动流水线

**入口**：`pages/workflow.html` (1527L)
**模块**：`js/modules/workflow-engine.js` (21,876 B) + `js/enhance/workflow-enhance.js` (20,261 B)

### 7 阶段权重（workflow-engine.js:13-21）

| 阶段 | ID | Name | Weight | 调用的业务引擎 |
|------|----|----- |--------|---------------|
| P0 | scan | 扫描解码 | 0.05 | FileManager |
| P1 | cull | 智能选片 | 0.15 | CullingEngine |
| P2 | arena | Arena 对决 | 0.12 | ArenaManager |
| P3 | decode | 高清解码 | 0.08 | (mock) |
| P4 | retouch | 照片精修 | 0.25 | RetouchEngine + ImageProcessor |
| P5 | color | AI 调色 | 0.20 | ColorEngine |
| P6 | render | 渲染输出 | 0.15 | canvas.toDataURL() |
| + | lut | LUT 生成 | — | ColorEngine 导出 |

### 状态机（workflow-engine.js:23-32）

```
  IDLE ──start()──→ RUNNING ──pause()──→ PAUSED
                       │                     │
                       │                  resume()
                       │                     │
                       ├──finish()──→ COMPLETED
                       ├──error()──→ ERROR
                       └──cancel()──→ CANCELLED
```

### 配置（workflow-engine.js:34-43）

```js
const defaultConfig = {
  selectRatio: 0.7,        // 全自动选片比例
  preset: 'wedding',       // 选片预设
  enableArena: true,       // 是否启用 Arena
  enableRetouch: true,
  enableColor: true,
  retouchPreset: 'natural',
  colorPreset: 'auto'
};
```

### 横向增强（workflow-enhance.js 注入）

1. **水印设置**：文字/图片 logo + 9 宫格位置 + 平铺模式（基于 WatermarkTool）
2. **客户选片区**：单文件 HTML 导出（基于 ClientGallery）
3. **快捷键**

### 数据流

```
用户选择输入文件夹（FileManager.pickFolder()）
       ↓
FileManager → images[] (File objects)
       ↓
WorkflowEngine.start(config)
       ↓
P0 scan → P1 cull → P2 arena → P3 decode → P4 retouch → P5 color → P6 render
   ↓       ↓          ↓           ↓            ↓             ↓          ↓
  progress  progress   progress    progress     progress      progress   终稿
   ↓       ↓          ↓           ↓            ↓             ↓          ↓
  实时更新 state.workflow.stages[*].status/progress/elapsed
       ↓
  results[] / failures[]
       ↓
  canvas.toDataURL() → 显示终稿网格
       ↓
  ClientGallery.export() → 单文件 HTML
       ↓
  WatermarkTool.apply() → 加水印
       ↓
  下载 .cube LUT 文件
```

---

## 8. 横向增强功能（5 类）

| 类别 | 模块 | 注入页面 | 功能 |
|------|------|---------|------|
| **筛选排序** | `filter-sort.js` | culling | 评分范围、星级、格式、5 维排序 |
| **EXIF 读取** | `exif-reader.js` | culling | Make/Model/光圈/快门/ISO/Lens |
| **快捷键** | `shortcut-manager.js` | 全部 | 3 套方案：default/lightroom/captureone |
| **多图对比** | `compare-view.js` | culling, retouching | 5 模式 + 同步缩放/平移/放大镜 |
| **水印** | `watermark-tool.js` | workflow | 文字/图片 + 9 宫格 + 平铺 |
| **客户选片** | `client-gallery.js` | workflow | 单文件 HTML 导出 + base64 内嵌 |
| **参考预设** | `reference-presets.js` | colorgrading | 电影/日系/复古/... 风格 |

---

## 9. 完整业务闭环

```
                  ┌──────────────┐
                  │  Projects    │
                  │  (项目中心)   │
                  └──────┬───────┘
                         │ setCurrentProject
                         ▼
   ┌────────────┐  ┌────────────┐  ┌────────────┐
   │  手动 1    │  │  手动 2    │  │  自动      │
   │  Culling   │  │  Arena     │  │  Workflow  │
   │  (7 阶段)  │  │ (7 决策)   │  │ (7 阶段)   │
   └─────┬──────┘  └─────┬──────┘  └─────┬──────┘
         │               │               │
         │ selected ────→│ winners       │
         │               │               │ results
         │               ▼               │
         │         ┌────────────┐        │
         └────────▶│ Retouching │        │
                   │ (11 步)    │        │
                   └─────┬──────┘        │
                         │ retouched     │
                         ▼               │
                   ┌────────────┐        │
                   │  Color     │◀───────┘
                   │ (5 算法)   │  retouched
                   └─────┬──────┘
                         │ final
                         ▼
                   ┌────────────┐
                   │  终稿       │
                   │ + LUT      │
                   │ + 水印      │
                   │ + 客户选片   │
                   └────────────┘
```

---

## 10. 业务流评估

| 维度 | 评价 |
|------|------|
| **闭环完整性** | ⭐⭐⭐⭐⭐ 5 步手动 + 7 阶段自动 + 横向增强全闭环 |
| **可恢复性** | ⭐⭐⭐ Arena 有 Undo/Redo，其他 4 步**无** |
| **可重入性** | ⭐⭐⭐ tab bar 始终可见，可从任意阶段进入 |
| **可中断性** | ⭐⭐ workflow 状态机有 PAUSED/CANCELLED，其他**无** |
| **可分享性** | ⭐⭐ ClientGallery 可生成单文件 HTML 客户选片 |
| **数据保真** | ⭐⭐ DataBridge sessionStorage，关 tab 数据丢（除 localStorage 部分）|
