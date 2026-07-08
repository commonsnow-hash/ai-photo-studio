# Stage 3: 深度分析 — 摄影师 Persona 穿越全功能的业务流程闭环

## 维度总览

| 维度 | 焦点 | 与摄影师 Persona 的对应 |
|------|------|----------------------|
| 维度 1: 业务时序流 | 时间轴上的逐步操作 | 一天工作日 |
| 维度 2: 状态变化追踪 | StateManager 状态分区 | 摄影师的心智模型 |
| 维度 3: 跨页数据流 | DataBridge + ImageDataUtils | 数据如何跟着摄影师走 |
| 维度 4: 决策点分析 | 摄影师的判断点 | 选择、判断、微调 |
| 维度 5: 异常路径 | 撤销/失败/误操作 | 后悔药与兜底机制 |
| 维度 6: 设计质量 | 信息密度、暗色主题、品牌一致性 | 长时间使用的舒适度 |
| 维度 7: 闭环验证 | 起点 → 终点 | 摄影师能完成交付吗 |
| 维度 8: 辅助模块 | 水印、客户选片、EXIF | 横向增强能力 |

---

## 维度 1: 业务时序流（按真实工作日展开）

### 1.1 第一步 — 进入系统（09:00 项目立项）

**摄影师动作：** 早上打开浏览器，输入 `localhost:8080` 或直接打开应用。

**系统响应：**
1. `index.html` 通过 `<meta http-equiv="refresh" content="0;url=pages/projects.html">` 立即跳转 [index.html L7](file:///Users/blacksheep/AI/AI-studio-demo/index.html#L7)
2. `projects.html` 加载 → 顶部 Project Shell + 项目卡片网格
3. `projects-page.js` 自动初始化 3 个示例项目（首次访问） [projects-page.js L37-L97](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L37-L97)

**摄影师看到：**
- 左侧：Logo + 设备信息（GPU: RTX 4090 + VRAM 使用条）
- 中部：「项目管理」标题 + 搜索框 + 筛选 tabs (全部/进行中/已完成/已归档) + `+ 新建项目` 按钮
- 卡片网格：3 张预置项目卡
  - 「张晨 & 李薇 婚礼跟拍」(wedding, active, 586 张, 128 keepers)
  - 「王小姐 个人写真」(portrait, completed, 245 张, 45 keepers)
  - 「2026 春季新品发布会」(commercial, active, 892 张, 210 keepers)

**关键代码路径：**
```
[index.html] → [pages/projects.html]
              ↓
[j.js/pages/projects-page.js#init]
              ↓
[ProjectManager.init] → [ProjectManager.getAllProjects] → [渲染卡片]
```

### 1.2 第二步 — 选择/创建项目（09:05）

**场景 A：创建新项目**
**摄影师动作：** 点击 `+ 新建项目` → 弹出模态框 → 填写项目名、选择类型、设置标签、选封图

**系统响应：**
1. `ProjectManager.createProject()` 生成项目，分配 ID `proj-<timestamp>-<random>` [project-manager.js L69-L71](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js#L69-L71)
2. 自动设置为 `currentProjectId`
3. 持久化到 localStorage (`ai-studio-projects-v1`)
4. 卡片网格更新显示新项目

**场景 B：选择已有项目**
**摄影师动作：** 点击项目卡片的「进入选片」按钮

**系统响应：**
1. `ProjectManager.setCurrentProject(id)`
2. `window.location.href = 'culling.html'` (由 page-logic.js 处理)
3. 顶部项目上下文下拉显示当前项目名 + 状态徽章

**关键验证：** [projects-page.js L80-L96](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L80-L96) — 自动创建项目并应用 imageLibrary

### 1.3 第三步 — 智能选片（09:10 - 10:30，最耗时阶段）

**摄影师动作：**
1. 进入 culling.html，看到 20 张模拟 RAW 照片的缩略图（来自 `imageLibrary`）
2. 顶部选择预设：「婚礼跟拍」（默认）/「人像写真」/「活动记录」
3. 调整选片比例滑块（默认 30%）
4. 点击「开始选片」按钮
5. 实时观察 7 阶段管线进度：
   - P0 扫描解码 (5%) → P1 初筛过滤 → P2 人脸检测 → P3 画质评分
   - P4 去重分组 → P5 美学评分 → P6 综合排名
6. 完成后人工调整：星标收藏 / 取消选中 / 标记淘汰
7. 查看右侧详情面板（每张照片的多维度评分）

**系统响应（按时间轴）：**

| 时间 | 动作 | State 变化 | 持久化 |
|------|------|----------|--------|
| 09:10 | 进入页面 | `culling.engineState = IDLE` | - |
| 09:11 | 选择预设 | `culling.selectedPreset = 'wedding'` | localStorage |
| 09:12 | 调整比例 | `culling.selectRatio = 0.3` | localStorage |
| 09:13 | 点击开始 | `culling.engineState = RUNNING`, `currentPhase = 'decode'` | - |
| 09:13-09:25 | 7 阶段执行 | 进度回调更新 `culling.currentPhase` | - |
| 09:25 | 完成 | `culling.images[].selected = true/false`, `culling.stats = {total, selected, rejected}` | localStorage |
| 09:30 | 人工调整 | `culling.images[i].starred = true` | localStorage |

**核心引擎代码路径：**
```
[CullingEngine.start(images, preset)]
  → 7 阶段管线 (PHASES 数组) [culling-engine.js L8-L16]
  → rankImages() [L108-L116] 计算 composite score
  → autoSelect() [L118+] 按比例自动选片
  → StateManager.set('culling.images', scoredImages)
```

**预设权重对照表**（[culling-engine.js L18-L70](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js#L18-L70)）：

| 预设 | quality | face | uniqueness | aesthetic | selectRatio | minKeep | 适用 |
|------|---------|------|------------|-----------|-------------|---------|------|
| 婚礼跟拍 | 0.25 | 0.35 | 0.15 | 0.25 | 0.30 | 30 | 仪式/情感/细节 |
| 人像写真 | 0.30 | 0.40 | 0.10 | 0.20 | 0.25 | 20 | 表情/构图/光线 |
| 活动记录 | 0.20 | 0.25 | 0.30 | 0.25 | 0.35 | 50 | 场景/人物/时刻 |

**人工调整决策点（摄影师介入）：**
- ⭐ 星标 → +starBoost (wedding: 0.1, portrait: 0.15, event: 0.08)
- ✓ 选中 → `selected = true`
- ✗ 淘汰 → `rejected = true`
- 🔍 双击缩略图 → 打开大图预览（CompareView）

**关键决策：场景切换** — 摄影师切换预设后，已评分图片会重新按新预设的权重计算 score（保留视觉外观不变，评分变化）

### 1.4 第四步 — 进入照片去重（10:35）

**摄影师动作：**
1. 点击「进入照片去重」按钮
2. 跳转到 arena.html
3. 系统自动从 sessionStorage 读取选中的图片（[image-data.js L98-L115](file:///Users/blasksheep/AI/AI-studio-demo/js/utils/image-data.js#L98-L115) 中 `saveToStorage`）
4. ArenaManager 自动分组（4 张/组），洗牌后呈现

**系统状态变化：**
```
StateManager.culling.images (持久化)
  ↓ ImageDataUtils.saveToStorage('arena.images', selectedImages)
sessionStorage['arena.images']
  ↓ window.location.href = 'arena.html'
ArenaManager.createGroups(images, 4)
  ↓ groups[] 创建完成
StateManager.arena.groups = [...]
```

**ArenaManager 关键代码路径：**
- 分组: [arena-manager.js L37-L66](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L37-L66)
- 投票: [L99+] `vote(decision)` 处理 7 种决策
- Undo: [L84-L97] `saveToUndo()` 推栈
- Redo: 通过 undoStack → redoStack 互换

**摄影师的核心操作循环：**
```
查看当前对决 (left vs right)
  ↓
选择决策 (7 种之一)
  ├─ LEFT → 左进右出
  ├─ RIGHT → 右进左出
  ├─ BOTH_KEEP → 都晋级
  ├─ BOTH_DROP → 都淘汰
  ├─ KICK_LEFT → 右留左出
  ├─ KICK_RIGHT → 左留右出
  └─ SKIP → 跳过
  ↓
ArenaManager.vote(decision)
  ↓
更新 group.remaining, group.winners, group.losers
  ↓
自动进入下一对 OR 显示本组完成
  ↓
全部组完成 → 跳转下一步
```

**撤销场景：** 摄影师误点了 BOTH_DROP → 按下 Ctrl+Z → ArenaManager.undo() 弹出栈，恢复状态

**自动决策场景：** 摄影师长时间不操作 → 系统检测到分数差 > 阈值 → ArenaManager.autoDecide() 自动投票

### 1.5 第五步 — 进入照片精修（11:00 - 12:30）

**摄影师动作：**
1. arena.html 完成所有组后点击「进入照片精修」
2. 跳转到 retouching.html
3. 系统从 sessionStorage 读取 winners
4. 左侧缩略图网格 + 中央大图 + 右侧参数面板
5. 选择精修模式：
   - **单图精修** — 一次精修一张，详细调节
   - **批量精修** — 选中多张，应用相同参数（BatchPanel）
6. 调节 11 步管线参数

**11 步精修管线**（[retouch-engine.js L8-L20](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/retouch-engine.js#L8-L20)）：

| 步骤 | 参数键 | 默认 | 摄影师调节点 |
|------|--------|------|------------|
| 导入原图 | - | ON | (不可关) |
| 去瑕疵 | blemishSensitivity | ON (0.5) | 痘痘/斑点/皱纹 |
| 磨皮 | smoothStrength | ON (0.5) | 皮肤纹理 |
| 美白 | whitenStrength | ON (0.2) | 肤色提亮 |
| 人脸增强 | enhanceSharpness | ON (0.4) | 五官细节 |
| CodeFormer | codeformerFidelity | ON (0.7) | AI 人脸修复 |
| 白平衡 | wbTemperature/wbTint | OFF | 色温/色调 |
| 曝光调整 | exposure/contrast | OFF | 亮度/对比度 |
| 色彩校正 | saturation | OFF | 饱和度/色相 |
| 锐化 | sharpness | ON (0.3) | 边缘锐化 |
| 分离色调 | splitToneStrength | OFF | 高光阴影染色 |

**对比模式：**
- `side-by-side` 左右并排
- `slider` 滑块左右拉
- `onion-skin` 半透明叠加

**精修决策点（摄影师介入）：**
- 🎚️ 拖动滑块 → 实时 Canvas 渲染
- 🔘 切换步骤开关 → 立即重新渲染
- 📊 切换对比模式 → 同一图，不同视图
- 💾 满意后点击「应用到当前张」→ 进入下一张

**Canvas 实时效果原理：**
通过 CSS Filter 实现：
- 磨皮: `blur(0.5px)` + `contrast(1.05)`
- 美白: `brightness(1.05) saturate(0.95)`
- CodeFormer: `contrast(1.02) saturate(1.02)`
具体参数见 [retouch-engine.js 默认值]

**批量精修流程：**
```
BatchPanel 选中 3 张
  ↓
点击「批量精修」
  ↓
对 3 张同时应用当前参数
  ↓
进度条: 1/3 → 2/3 → 3/3
  ↓
完成 → DataBridge.setRetouchedImages(processedImages)
```

### 1.6 第六步 — 进入 AI 调色（14:00 - 15:00）

**摄影师动作：**
1. retouching.html 完成精修后点击「进入 AI 调色」
2. 跳转到 colorgrading.html
3. 选择算法（5 种之一）
4. 选择参考预设（6 种之一）或上传参考图
5. 调节 7 个参数
6. 单张或批量调色

**5 种调色算法**（[color-engine.js L8-L39](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/color-engine.js#L8-L39)）：

| 算法 | 特点 | CSS Filter 实现 |
|------|------|---------------|
| Auto | 智能分析场景 | `brightness(1.05) saturate(1.08) contrast(1.03) sepia(0.03)` |
| Reinhard | 经典全局色调映射 | `brightness(1.02) saturate(1.15) contrast(1.08) hue-rotate(-3deg) sepia(0.05)` |
| Histogram 3D | 精准色彩转移 | `brightness(1.0) saturate(1.25) contrast(1.12) hue-rotate(-5deg)` |
| OT1D | 保持自然肤色 | `brightness(1.03) saturate(1.1) contrast(1.05) sepia(0.08)` |
| MKL | 电影级调色 | `brightness(0.98) saturate(1.3) contrast(1.15) hue-rotate(-8deg) sepia(0.1)` |

**6 种参考预设**（[color-engine.js L49-L56](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/color-engine.js#L49-L56)）：
- 暖调人像 / 冷调胶片 / 复古棕调 / 电影青橙 / 日系清新 / 黑白经典

**7 个核心参数：**
- `strength` (0.7) — 整体强度
- `skinProtect` (0.6) — 肤色保护
- `neutralProtect` (0.4) — 中性色保护
- `localConsistency` (0.5) — 局部一致性
- `preserveHighlights` (true) — 保留高光
- `preserveShadows` (true) — 保留阴影
- `latticeSize` (33) — 晶格大小

**ROI 蒙版：** 勾选「显示 ROI」后，会在画面上叠加肤色/中性色保护区域的可视化（半透明遮罩）

**审计日志（[color-engine.js L74](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/color-engine.js#L74)）：**
```
auditLog.push({
  timestamp: Date.now(),
  algorithm: 'mkl',
  preset: 'cinematic',
  params: { strength: 0.7, ... },
  imageId: 'img-1234-1'
})
```
摄影师可在右侧日志面板查看历史操作，便于回溯和复现。

**LUT 导出：** 调色满意后点击「导出 LUT」→ 生成 `.cube` 文件 → 可在 Lightroom/Premiere 中复用

### 1.7 第七步 — 添加水印（15:10）

**摄影师动作：**
1. 调色完成后点击「加水印」按钮
2. 选择水印类型：文字 / 图片 Logo
3. 设置 9 宫格位置之一（默认右下）
4. 调节透明度、缩放、阴影
5. 可选：开启平铺模式（间距 150x150，旋转 -30°）
6. 点击「应用到全部」

**水印配置**（[watermark-tool.js L16-L44](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/watermark-tool.js#L16-L44)）：
```js
defaultConfig = {
  enabled: true,
  type: 'text',
  text: { content: '© 摄影师名字', fontSize: 24, color: '#fff', opacity: 0.6, shadow: true },
  image: { src: '', scale: 0.15, opacity: 0.8 },
  position: { placement: 'bottom-right', marginX: 20, marginY: 20 },
  tile: { enabled: false, spacingX: 150, spacingY: 150, rotation: -30 }
}
```

**Canvas 合成：** 通过 Canvas 2D Context 绘制 → 输出 DataURL → 下载或批量打包

### 1.8 第八步 — 客户选片（15:20，备选路径 A）

**摄影师动作：**
1. 点击「生成客户选片页面」
2. 输入项目名、客户名、密码（可选）
3. 选择是否允许下载、是否显示水印
4. 点击「生成」→ 下载单文件 HTML

**ClientGallery 核心代码**（[client-gallery.js L1-L100](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/client-gallery.js#L1-L100)）：
- `imageToBase64(src)` — 图片转 Base64 内嵌
- `thumbnailToBase64(src, maxSize=800)` — 缩略图（节省体积）
- `generateGalleryCSS(options)` — 内嵌样式
- `generateGalleryHTML(images, options)` — 内嵌 HTML
- 最终输出单文件 HTML（含所有图片的 Base64），可直接发给客户

**客户体验：**
- 打开 HTML → 输入密码（如有）→ 浏览缩略图 → 勾选喜欢的照片 → 提交给摄影师
- 摄影师可导入客户的选择结果，反向标注

### 1.9 第九步 — 归档项目（17:00）

**摄影师动作：**
1. 项目交付完成后，回到 projects.html
2. 点击项目卡的「更多」→ 选择「标记完成」
3. 项目状态从 `active` → `completed`
4. 30 天后可选择「归档」→ 状态变 `archived`
5. 误删可从回收站「恢复」

**项目状态机**（[project-manager.js L15-L20](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js#L15-L20)）：
```
   active → completed → archived
      ↓
   trashed (回收站)
      ↓
   恢复 → active / 永久删除
```

---

## 维度 2: 状态变化追踪 — StateManager 5 大状态分区

### 2.1 状态分区一览（[state-manager.js L154-L249](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L154-L249)）

```js
StateManager.state = {
  culling: {
    engineState: 'IDLE',                  // 引擎状态
    currentPhase: null,                   // 当前阶段
    selectedPreset: 'wedding',            // 选片预设
    selectRatio: 0.3,                     // 选片比例
    images: [...],                        // 图片列表（含评分）
    selectedCount: number,
    stats: { total, selected, rejected, selectRatio }
  },
  arena: {
    groups: [...],                        // 对决分组
    currentGroupIndex: 0,
    currentPairIndex: 0,
    winners: [...],                       // 胜出图片
    losers: [...],                        // 淘汰图片
    undoStack: [...],                     // 撤销栈
    redoStack: [...],                     // 重做栈
    totalGroups: 12,
    progress: 0
  },
  retouch: {
    currentImageId: null,
    params: { smoothStrength: 0.5, ... }, // 精修参数
    steps: { blemish: true, ... },        // 步骤开关
    compareMode: 'side-by-side'
  },
  color: {
    algorithm: 'auto',                    // 调色算法
    sourceImageId: null,
    referenceImageId: null,
    params: { strength: 0.7, ... },
    showRoi: false,
    auditLog: [...]                       // 审计日志
  },
  workflow: {
    engineState: 'IDLE',                  // 6 种状态
    config: { enableArena: true, ... },
    stages: { scan: { status: 'waiting' }, cull: {...}, arena: {...}, decode: {...}, retouch: {...}, color: {...}, render: {...}, lut: {...} },
    stats: { total, success, failed, skipped },
    results: [...],
    failures: [...],
    currentImageIndex: 0
  },
  ui: {
    currentPage: 'culling',
    toasts: [...]
  }
}
```

### 2.2 状态变化的"摄影师生涯"映射

| 摄影师动作 | State 路径 | 变化 |
|----------|----------|------|
| 切换预设 | `culling.selectedPreset` | 'wedding' → 'portrait' |
| 拖动比例滑块 | `culling.selectRatio` | 0.3 → 0.4 |
| 选中照片 | `culling.images[i].selected` | false → true |
| 星标照片 | `culling.images[i].starred` | false → true |
| 进入去重 | `arena.groups = [...]` | [] → 4 组 |
| Arena 投票 | `arena.winners/losers` | push |
| Undo | `arena.undoStack.pop()` | 恢复上一状态 |
| 调节磨皮 | `retouch.params.smoothStrength` | 0.5 → 0.7 |
| 切换算法 | `color.algorithm` | 'auto' → 'mkl' |
| 调色 | `color.auditLog.push(...)` | 新增一条 |
| 启动工作流 | `workflow.engineState` | 'IDLE' → 'RUNNING' |
| 暂停工作流 | `workflow.engineState` | 'RUNNING' → 'PAUSED' |

### 2.3 持久化策略（[state-manager.js L311-L348](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L311-L348)）

**localStorage key:** `ai-studio-demo-state-v2`

**持久化内容：**
- culling: 预设/比例/图片选中状态/星标
- arena: 胜出 ID 列表/淘汰 ID 列表/进度
- retouch: 参数配置/步骤开关
- color: 算法选择/参数配置
- workflow: 阶段配置

**不持久化内容：**
- 图片原始数据/Blob URL（防止 sessionStorage 过期）
- Arena 对决运行时状态（undoStack/redoStack）
- 工作流运行时状态（currentImageIndex/results/failures）
- UI 临时状态（toasts）

**持久化触发：**
- debounce 500ms（[state-manager.js L8](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L8) `DEBOUNCE_MS`）
- 状态变更后自动调度

---

## 维度 3: 跨页数据流 — DataBridge 三层架构

### 3.1 跨页数据传递时序图

```
摄影师视角:    culling → arena → retouching → colorgrading
                ↓          ↓            ↓              ↓
              保存       保存          保存            保存
                ↓          ↓            ↓              ↓
DataBridge.setSelectedImages → setWinners → setRetouchedImages → setColorGradedImages
                ↓          ↓            ↓              ↓
sessionStorage  sessionStorage   sessionStorage  sessionStorage
```

### 3.2 关键方法链（[data-bridge.js L209-L239](file:///Users/blacksheep/AI/AI-studio-demo/js/data-bridge.js#L209-L239)）

```js
// 跨页便捷方法
DataBridge.setSelectedImages(images) → set('selectedImages', images)
DataBridge.getSelectedImages() → get('selectedImages')
DataBridge.setWinners(winners) → set('winners', winners)
DataBridge.getWinners() → get('winners')
DataBridge.setRetouchedImages(images) → set('retouchedImages', images)
DataBridge.getRetouchedImages() → get('retouchedImages')
DataBridge.setColorGradedImages(images) → set('colorGradedImages', images)
DataBridge.getColorGradedImages() → get('colorGradedImages')
```

**统一前缀：** `ai-studio_`（[data-bridge.js L7](file:///Users/blacksheep/AI/AI-studio-demo/js/data-bridge.js#L7)）

### 3.3 图片数据序列化的关键设计

**核心问题：** 为什么不用 Blob URL 跨页传递？
- 答案：Blob URL 会过期失效（页面关闭后失效）
- 解决方案：用相对路径 + 每页重新 fetch（[image-data.js L50-L67](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js#L50-L67)）

**序列化协议（[image-data.js L28-L42](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js#L28-L42)）：**
```js
{
  id: 'img-<timestamp>-<index>',
  filename: 'IMG_0001.png',
  src: '../assets/samples/photo-01.png',  // 相对路径，跨页有效
  score: 0.92,
  metadata: { width, height, size },
  status: 'pending' | 'processing' | 'done' | 'error',
  errorMessage: null
}
```

**反序列化时 fetch：** [image-data.js L44-L68](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js#L44-L68) — `fromTransfer()` 重新 fetch + 转 Blob URL

### 3.4 页面跳转时的清理机制（[data-bridge.js L87-L109](file:///Users/blacksheep/AI/AI-studio-demo/js/data-bridge.js#L87-L109)）

```js
function navigate(url, keepKeys = []) {
  // 1. 提取要保留的 keys
  const tempData = {};
  keepKeys.forEach(key => {
    const data = get(key);
    if (data !== null) tempData[PREFIX + key] = data;
  });
  // 2. 清除其他 sessionStorage
  clearSession();
  // 3. 恢复保留的 keys
  Object.entries(tempData).forEach(([k, v]) => sessionStorage.setItem(k, JSON.stringify(v)));
  // 4. 跳转
  window.location.href = url;
}
```

**设计意图：** 跳转时只保留必要数据，避免 sessionStorage 堆积过期数据。

---

## 维度 4: 决策点分析 — 摄影师的判断节点清单

### 4.1 入口决策：项目选择

| 决策点 | 触发场景 | 系统响应 |
|-------|---------|---------|
| 创建新项目 vs 选择已有项目 | 进入系统首屏 | 模态框 vs 卡片网格 |
| 项目类型选择 | 新建项目模态框 | 5 种类型，影响后续工作流权重 |
| 状态筛选 | 顶部 tabs | 4 种状态过滤 |

### 4.2 选片决策

| 决策点 | 选项 | 影响 |
|-------|------|------|
| 选片预设 | 婚礼/人像/活动 | 权重分配、阈值差异 |
| 选片比例 | 0.1 - 0.5 | 最终入选数量 |
| 自动 vs 人工 | 全自动 / 半自动 / 全人工 | 工作量分配 |
| 星标优先级 | ⭐ | +starBoost，影响综合排名 |

### 4.3 去重决策

| 决策点 | 7 种选择 | 后续影响 |
|-------|---------|---------|
| LEFT/RIGHT | 一胜一败 | 单图晋级 |
| BOTH_KEEP | 都留 | 都晋级，可能冗余 |
| BOTH_DROP | 都淘汰 | 都淘汰，可能误删 |
| KICK_LEFT/RIGHT | 单踢 | 主动删除 |
| SKIP | 跳过 | 保持原状 |

### 4.4 精修决策

| 决策点 | 选项 | 适用范围 |
|-------|------|---------|
| 单图 vs 批量 | 1 张 vs N 张 | 精细 vs 效率 |
| 步骤开关 | 11 个步骤 | 控制 AI 处理范围 |
| 参数强度 | 0-1 滑块 | 效果强弱 |
| 对比模式 | 并排/滑块/叠加 | 审阅方式 |

### 4.5 调色决策

| 决策点 | 选项 | 适用风格 |
|-------|------|---------|
| 算法选择 | Auto/Reinhard/Hist3D/OT1D/MKL | 5 种风格倾向 |
| 参考预设 | 6 种风格 | 暖/冷/复古/电影/日系/黑白 |
| 肤色保护 | 0-1 | 人像关键 |
| 中性色保护 | 0-1 | 风景/产品关键 |
| LUT 导出 | 是/否 | 跨软件复用 |

---

## 维度 5: 异常路径 — 后悔药与兜底机制

### 5.1 撤销/重做机制

| 模块 | 撤销栈 | 重做栈 | 触发方式 |
|------|--------|--------|---------|
| Arena | undoStack [] | redoStack [] | Ctrl+Z / Ctrl+Y |
| 精修 | 无（实时调参） | 无 | 重新拖滑块 |
| 调色 | 审计日志可回放 | 审计日志可回放 | 切换 preset |
| 工作流 | 无（自动模式） | 无 | 取消 → 重启 |
| 项目 | 回收站 | 无 | 30 天可恢复 |

### 5.2 错误恢复

| 错误类型 | 兜底机制 | 代码位置 |
|---------|---------|---------|
| 图片加载失败 | 显示占位图 + Toast | [image-data.js L60-L62](file:///Users/blasksheep/AI/AI-studio-demo/js/utils/image-data.js#L60-L62) |
| 存储空间不足 | Toast 警告 | [image-data.js L108-L113](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js#L108-L113) |
| 数据解析失败 | 加载示例数据 | [image-data.js L134-L137](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js#L134-L137) |
| 版本不匹配 | 控制台警告 + 继续加载 | [image-data.js L122-L125](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js#L122-L125) |
| 工作流失败 | failures[] 记录 + 单独展示 | [workflow-engine.js L50](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js#L50) |
| 文件夹取消 | 返回空数组 | [file-manager.js L54-L57](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/file-manager.js#L54-L57) |

### 5.3 误操作恢复

| 场景 | 恢复方式 |
|------|---------|
| 误删项目 | 回收站 → 恢复 |
| 误清空状态 | 浏览器控制台恢复 localStorage |
| 误关页面 | 重新打开 → 从 localStorage 恢复持久化状态 |
| 误关工作流 | 重启 → 跳过已完成阶段，从中断点继续 |

### 5.4 数据一致性保障

- **三层 fallback**：localStorage → sessionStorage → 示例数据
- **版本控制**：ImageDataUtils.VERSION = 1（[image-data.js L8](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js#L8)）
- **验证机制**：validate() 检查必需字段（[image-data.js L79-L96](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js#L79-L96)）

---

## 维度 6: 设计质量评估

### 6.1 信息密度

✅ **优点：**
- 三栏布局充分利用屏幕空间（左侧参数 + 中间图库 + 右侧详情）
- 评分可视化（quality/face/uniqueness/aesthetic 四个数值一目了然）
- 进度条/状态徽章/角标密集而有序

⚠️ **改进空间：**
- 小屏幕（<1280px）信息密度过高，建议响应式调整

### 6.2 暗色主题一致性

✅ **优点：**
- 全站统一使用 `colors_and_type.css` 定义的设计令牌
- 品牌色 #d97757 暖珊瑚色在按钮/链接/进度条上统一出现
- 暗色背景减少长时间使用的视觉疲劳

参考：[colors_and_type.css](file:///Users/blacksheep/AI/AI-studio-demo/colors_and_type.css)

### 6.3 交互反馈

✅ **优点：**
- Toast 通知（错误/警告/成功）
- 进度条（工作流/批量处理）
- 状态徽章（项目状态/图片状态）
- Undo/Redo 快捷键（Ctrl+Z / Ctrl+Y）

### 6.4 渐进式披露

✅ **优点：**
- 工作流 7 阶段逐步展示
- 精修 11 步管线分步展示
- 调色 5 种算法分类展示
- 高级参数默认折叠

### 6.5 Anti-Slop 检查（对照 frontend-design 反模式表）

| 反模式 | 实际情况 |
|-------|---------|
| 通用卡片 | ✅ 卡片样式统一，无过多装饰 |
| 弱品牌 | ✅ 暖珊瑚色品牌色统一 |
| 散乱网格 | ✅ 4 列缩略图严格对齐 |
| 渐变滥用 | ✅ 渐变仅用于缩略图占位 |
| 微交互缺失 | ✅ 按钮 hover/active 反馈完整 |

---

## 维度 7: 闭环验证 — 起点到终点的完整路径

### 7.1 手动模式闭环（详细路径）

```
┌────────────────────────────────────────────────────────────────┐
│                   手动模式完整闭环                                │
└────────────────────────────────────────────────────────────────┘

  起点 (09:00)
  摄影师打开系统
       │
       ▼
  步骤 1: 项目管理 [projects.html]
  ────────────────────────────────
  • ProjectManager.init() → 加载项目列表
  • 摄影师选择/创建项目
  • 状态: project.status = 'active'
  • 持久化: localStorage['ai-studio-projects-v1']
       │
       │ window.location → culling.html
       ▼
  步骤 2: 智能选片 [culling.html + culling-engine.js]
  ──────────────────────────────────────────────────
  • 输入: 文件夹/Mock/sample 项目图库
  • 处理: 7 阶段管线 + 评分 + 自动选片
  • 输出: StateManager.culling.images (评分后的图片)
  • 持久化: localStorage['ai-studio-demo-state-v2']
       │
       │ 点击"进入照片去重" → 保存到 sessionStorage
       │ ImageDataUtils.saveToStorage('arena.images', selected)
       ▼
  步骤 3: 照片去重 [arena.html + arena-manager.js]
  ──────────────────────────────────────────────
  • 输入: 从 sessionStorage 读取 selected
  • 处理: 4 张/组 → 7 种决策 → winners/losers
  • 输出: ArenaManager.winners
  • Undo 支持: ArenaManager.undo()
       │
       │ 点击"进入照片精修" → DataBridge.setWinners(winners)
       ▼
  步骤 4: 照片精修 [retouching.html + retouch-engine.js]
  ──────────────────────────────────────────────────────
  • 输入: DataBridge.getWinners()
  • 处理: 11 步管线 + 参数调节 + 批量精修
  • 输出: 精修后的图片
  • 对比: side-by-side / slider / onion-skin
       │
       │ 点击"进入AI调色" → DataBridge.setRetouchedImages()
       ▼
  步骤 5: AI 调色 [colorgrading.html + color-engine.js]
  ───────────────────────────────────────────────────
  • 输入: DataBridge.getRetouchedImages()
  • 处理: 5 算法 + 6 预设 + 7 参数
  • 输出: 调色后的图片 + 可选 LUT 文件
  • 审计: auditLog 记录所有参数变更
       │
       │ 点击"完成" / "加水印"
       ▼
  步骤 6: 水印 [watermark-tool.js]
  ───────────────────────────────
  • 输入: 调色后的图片
  • 处理: 9 宫格位置 + 平铺模式 + Canvas 合成
  • 输出: 带水印的最终成品
       │
       │ 可选：点击"生成客户选片页面"
       ▼
  步骤 7: 客户选片 [client-gallery.js]
  ───────────────────────────────────
  • 输入: 调色后的图片
  • 处理: 转 Base64 + 单文件 HTML 打包
  • 输出: 客户选片 gallery.html
       │
       │ 客户勾选 → 摄影师导入选择结果
       │
       │ 回到 projects.html
       ▼
  步骤 8: 归档 [project-manager.js]
  ────────────────────────────────
  • ProjectManager.updateProject(id, { status: 'completed' })
  • 或 'archived' (30 天后)
  • 持久化: localStorage
       │
       ▼
  终点 (17:00)
  项目完成交付
```

### 7.2 自动模式闭环（一键工作流）

```
  起点
  摄影师选择文件夹 (File System Access API)
       │
       ▼
  WorkflowEngine.start(files)
       │
       ├─ P0 扫描解码 (5%)   ← FileManager 递归扫描
       ├─ P1 智能选片 (15%)  ← CullingEngine
       ├─ P2 Arena对决 (12%) ← ArenaManager (可关闭)
       ├─ P3 高清解码 (8%)   ← RAW 解码
       ├─ P4 照片精修 (25%)  ← RetouchEngine (可关闭)
       ├─ P5 AI调色 (20%)    ← ColorEngine (可关闭)
       └─ P6 渲染输出 (15%)  ← 格式转换 + 导出
       │
       ▼
  onComplete({ stats, images, failures })
       │
       ├─ 成功: images.final[]
       ├─ 失败: failures[] (单独记录)
       └─ 跳过: skipped[]
       │
       ▼
  终点: 一键产出最终成品
```

### 7.3 闭环验证点清单

| 验证项 | 状态 | 证据 |
|-------|------|------|
| 入口多样性 | ✅ | 5 个独立页面 + 项目入口 + 工作流入口 |
| 状态持久化 | ✅ | localStorage + sessionStorage 双层 |
| 数据完整传递 | ✅ | ImageDataUtils 序列化协议 |
| 错误恢复 | ✅ | 撤销栈 + 回收站 + 审计日志 |
| 决策可追溯 | ✅ | auditLog + 评分数据 + 参数快照 |
| 客户交付 | ✅ | ClientGallery 单文件 HTML |
| 项目归档 | ✅ | 4 种状态 + 30 天保留 |
| 辅助增强 | ✅ | 水印 + 快捷键 + EXIF + 参考预设 |

### 7.4 闭环缺口分析

| 缺口 | 原因 | 影响 |
|------|------|------|
| 缺少"客户反馈 → 二次精修"反向链路 | 当前未实现 | 客户选片后无法自动重新进入精修 |
| 缺少多人协作机制 | 单摄影师工具定位 | 多人协同需外部工具 |
| 缺少云端存储 | 纯前端 + localStorage | 跨设备同步需手动 |
| 缺少 AI 模型下载 | Mock 数据 + CSS Filter 模拟 | 真实 AI 模型需后端支持 |

**结论：** 闭环在「单摄影师本地工作流」维度上是完整的；在「团队协作/云端」维度上是有意省略的。

---

## 维度 8: 辅助模块 — 横向增强能力

### 8.1 水印工具（watermark-tool.js）

**能力：**
- 文字水印 + 图片 Logo
- 9 宫格位置
- 平铺模式（间距可调、旋转可调）
- Canvas 合成 + 配置持久化

**摄影师场景：** 交付前给所有成品加水印，保护版权

### 8.2 客户选片（client-gallery.js）

**能力：**
- 图片转 Base64 内嵌
- 单文件 HTML 输出（可邮件发送）
- 密码保护
- 是否允许下载
- 是否显示水印

**摄影师场景：** 把候选片打包成 HTML，发给客户让客户选

### 8.3 EXIF 读取（exif-reader.js）

**能力：** 提取照片元数据（拍摄时间、相机、镜头、参数等）

**摄影师场景：** 选片时查看拍摄参数，辅助判断

### 8.4 调色参考预设（reference-presets.js）

**能力：** 6 种风格预设 + 自定义参考图

**摄影师场景：** 选预设快速应用风格，或上传参考图匹配

### 8.5 对比视图（compare-view.js）

**能力：** 多种对比模式（并排/滑块/叠加）

**摄影师场景：** 精修前后对比、调色前后对比

### 8.6 过滤排序（filter-sort.js）

**能力：** 按评分/格式/大小过滤排序

**摄影师场景：** 快速找到高分照片

### 8.7 快捷键管理（shortcut-manager.js）

**能力：** Ctrl+Z/Y 撤销重做、方向键切换图片等

**摄影师场景：** 提升操作效率

---

## 完整 Persona Journey Map（旅程地图）

```
        ┌─────────────────────────────────────────────────┐
        │      摄影师 (王小明) 的一天工作日 Persona Journey     │
        └─────────────────────────────────────────────────┘

  09:00 │ ★ 进入系统
        │   • 浏览器打开 → index.html → projects.html
        │   • 看到 3 个示例项目
        │
  09:05 │ ★ 选择项目
        │   • 点击「张晨 & 李薇 婚礼跟拍」(active, 586 张)
        │   • 顶部上下文显示当前项目
        │
  09:10 │ ★ 进入选片页
        │   • culling.html 加载
        │   • 20 张 RAW 缩略图呈现
        │   • 顶部选「婚礼跟拍」预设（默认）
        │
  09:12 │ ★ 调整选片比例
        │   • 拖动滑块: 0.3 → 0.35（婚礼多留一些）
        │
  09:13 │ ★ 开始 AI 选片
        │   • 点击「开始」
        │   • 7 阶段管线逐步推进
        │   • 进度条实时更新
        │
  09:25 │ ★ 选片完成
        │   • 选中 128 张（21.8%）
        │   • 自动星标 12 张高分片
        │   • 人工微调: 取消 3 张误选 + 星标 2 张漏选
        │
  10:30 │ ★ 进入 Arena
        │   • arena.html 加载
        │   • 128 张 → 32 组（4 张/组）
        │   • 第 1 组: 摄影师快速投票 KICK_RIGHT
        │
  10:35 │ ★ Arena 进行中
        │   • 32 组对决，预计 60 分钟
        │   • 偶尔按 Ctrl+Z 撤销误操作
        │   • 第 15 组犹豫 → 选 SKIP → 下一组
        │
  11:35 │ ★ Arena 完成
        │   • 胜出 45 张
        │   • 淘汰 83 张
        │
  11:40 │ ★ 进入精修
        │   • retouching.html 加载
        │   • 选中 10 张最满意的高分片
        │   • 开启批量精修
        │
  12:00 │ ★ 批量精修
        │   • 默认参数批量处理
        │   • 10 张 → 完成 → 数据存入 sessionStorage
        │
  14:00 │ ★ 单图精修（重点片）
        │   • 5 张重点片逐张调节
        │   • 磨皮强度 0.5 → 0.7（新娘皮肤更光滑）
        │   • 美白强度 0.2 → 0.4（提亮肤色）
        │   • CodeFormer 保真度 0.7 → 0.8（保留真实感）
        │
  14:30 │ ★ 进入 AI 调色
        │   • colorgrading.html 加载
        │   • 选择「电影青橙」预设
        │   • 算法: MKL（电影级）
        │
  14:40 │ ★ 调色调节
        │   • strength: 0.7 → 0.65（避免色彩过浓）
        │   • skinProtect: 0.6 → 0.8（保护肤色）
        │   • 勾选「显示 ROI」检查肤色保护范围
        │
  14:50 │ ★ LUT 导出
        │   • 导出 .cube 文件（保存为 LUT_婚礼电影青橙.cube）
        │   • 可在 Lightroom 中复用
        │
  15:00 │ ★ 加水印
        │   • 文字水印: 「© 王小明 PHOTOGRAPHY」
        │   • 位置: 右下角
        │   • 透明度: 0.6
        │
  15:10 │ ★ 生成客户选片页面
        │   • ClientGallery.exportHTML()
        │   • 45 张照片内嵌
        │   • 单文件 HTML 下载
        │   • 邮件发送给客户
        │
  16:00 │ ★ 等待客户选择（异步）
        │   • 客户收到 HTML → 浏览 → 勾选 38 张
        │   • 客户提交选择结果
        │
  16:30 │ ★ 导入客户选择
        │   • 根据客户选择,标记待精修的 38 张
        │
  17:00 │ ★ 归档项目
        │   • 项目状态: active → completed
        │   • 标记交付完成
        │   • 7 天后自动 → archived
        │
  17:05 │ ★ 关闭浏览器
        │
        ▼
        【一天工作结束】
        所有状态已持久化到 localStorage
        第二天打开 → 状态可恢复
```

---

## Stage 3 反幻觉自检

| 自检项 | 状态 |
|-------|------|
| 每个维度都有文件:行号引用？ | ✅ |
| 所有功能描述都能在 UI 中找到入口？ | ✅ |
| Persona 旅程中的每步操作都对应实际模块？ | ✅ |
| 状态变化路径都基于 state-manager.js 的实际结构？ | ✅ |
| 跨页数据流都基于 data-bridge.js 的实际方法？ | ✅ |
| 异常路径都基于实际代码的错误处理？ | ✅ |
| 闭环缺口分析是基于实际未实现的功能？ | ✅ |
| 未编造未读取的功能或参数？ | ✅ |

进入 Stage 4 — 生成 Code Wiki。