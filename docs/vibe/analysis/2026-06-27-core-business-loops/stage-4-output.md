# Stage 4: Output - Code Wiki 生成

## 输出概览

本次分析生成以下核心业务闭环文档:

---

## 核心闭环 1: 智能选片闭环

### 流程图
```
原始照片文件夹 / Mock数据
    │
    ▼
┌─────────────────────────────┐
│     7阶段 AI 选片管线         │
├─────────────────────────────┤
│ P0: 扫描解码 (RAW解码)        │
│ P1: 初筛过滤 (曝光/模糊)      │
│ P2: 人脸检测 (表情/清晰度)    │
│ P3: 画质评分 (锐度/噪点)      │
│ P4: 去重分组 (感知哈希)       │
│ P5: 美学评分 (构图/色彩)      │
│ P6: 综合排名 (加权计算)       │
└──────────────┬──────────────┘
               │
               ▼
精选照片列表 + 多维度评分
```

### 关键文件
- [js/modules/culling-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js) - 选片引擎
- [pages/culling.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/culling.html) - 选片页面
- [js/state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js) - 状态管理 (L154-168)

### 预设配置
| 预设 | 权重配置 | 适用场景 |
|------|---------|---------|
| wedding (婚礼) | quality:0.25, face:0.35, uniqueness:0.15, aesthetic:0.25 | 保留仪式、情感、细节 |
| portrait (人像) | quality:0.30, face:0.40, uniqueness:0.10, aesthetic:0.20 | 优选表情、构图、光线 |
| event (活动) | quality:0.20, face:0.25, uniqueness:0.30, aesthetic:0.25 | 覆盖场景、人物、关键时刻 |

---

## 核心闭环 2: 照片去重闭环 (Arena)

### 流程图
```
精选照片 (6-12张)
    │
    ▼
┌─────────────────────────────┐
│     分组对决机制              │
├─────────────────────────────┤
│ 1. 每4张一组,随机打乱          │
│ 2. 组内两两对决               │
│ 3. 7种决策:                  │
│    - LEFT: 保留左边           │
│    - RIGHT: 保留右边          │
│    - BOTH_KEEP: 都保留        │
│    - BOTH_DROP: 都不保留      │
│    - KICK_LEFT: 去掉左边       │
│    - KICK_RIGHT: 去掉右边      │
│    - SKIP: 跳过               │
│ 4. Undo/Redo 支持            │
│ 5. 自动决策 (剩余无法判断时)   │
└──────────────┬──────────────┘
               │
               ▼
胜出照片列表 (通常 1-3张/组)
```

### 关键文件
- [js/modules/arena-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js) - 对决管理
- [pages/arena.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html) - 去重页面

### 数据结构
```javascript
group = {
  id: number,
  images: Image[],        // 原始图片
  currentLeft: number,    // 当前左边索引
  currentRight: number,   // 当前右边索引
  winners: Image[],       // 胜出者
  losers: Image[],        // 淘汰者
  remaining: Image[],     // 剩余待判
  finished: boolean
}
```

---

## 核心闭环 3: 照片精修闭环

### 流程图
```
待精修照片 (来自 Arena 胜出者)
    │
    ▼
┌─────────────────────────────┐
│     11步精修管线             │
├─────────────────────────────┤
│ S1:  导入原图                │
│ S2:  去瑕疵 (blemishSensitivity)│
│ S3:  磨皮 (smoothStrength)    │
│ S4:  美白 (whitenStrength)    │
│ S5:  人脸增强 (enhanceSharpness)│
│ S6:  CodeFormer (fidelity)   │
│ S7:  白平衡 (wbTemperature)   │
│ S8:  曝光调整                │
│ S9:  色彩校正                │
│ S10: 锐化                    │
│ S11: 分离色调 (splitTone)    │
└──────────────┬──────────────┘
               │
               ▼
精修后照片 + 参数持久化
```

### 关键文件
- [js/modules/retouch-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/retouch-engine.js) - 精修引擎
- [pages/retouching.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/retouching.html) - 精修页面

---

## 核心闭环 4: AI 调色闭环

### 流程图
```
精修后照片 + 参考图(可选)
    │
    ▼
┌─────────────────────────────┐
│     5种调色算法              │
├─────────────────────────────┤
│ Auto: 智能场景分析            │
│ Reinhard: 经典颜色转移        │
│ Histogram 3D: 3D直方图匹配    │
│ OT1D: 一维最优传输            │
│ MKL: 多变量核学习            │
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│     ROI 蒙版控制              │
├─────────────────────────────┤
│ - skinProtect: 肤色保护       │
│ - neutralProtect: 中性色保护  │
│ - preserveHighlights: 高光保护 │
│ - preserveShadows: 阴影保护   │
└──────────────┬──────────────┘
               │
               ▼
调色后照片 + LUT 导出
```

### 关键文件
- [js/modules/color-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/color-engine.js) - 调色引擎
- [pages/colorgrading.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/colorgrading.html) - 调色页面

---

## 核心闭环 5: 批量工作流闭环

### 流程图
```
照片文件夹
    │
    ▼
┌─────────────────────────────────────────────────────────────┐
│                    P0-P6 七阶段流水线                        │
├─────────────────────────────────────────────────────────────┤
│ P0: 扫描解码 (5%)     - 文件扫描、RAW解码                      │
│ P1: 智能选片 (15%)    - AI自动选片过滤                         │
│ P2: Arena对决 (12%)   - 相似组对决筛选                         │
│ P3: 高清解码 (8%)     - 全分辨率RAW解码                        │
│ P4: 照片精修 (25%)    - 11步AI精修管线                         │
│ P5: AI调色 (20%)      - 颜色转移、风格匹配                     │
│ P6: 渲染输出 (15%)    - 格式转换、导出                         │
├─────────────────────────────────────────────────────────────┤
│ 支持暂停/继续/取消                                               │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
              ┌─────────────────────┐
              │  结果画廊 │ 失败列表  │
              └─────────────────────┘
```

### 关键文件
- [js/modules/workflow-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js) - 工作流引擎
- [pages/workflow.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/workflow.html) - 工作流页面

---

## 核心闭环 6: 项目管理闭环

### 流程图
```
项目列表
    │
    ├── 创建 ──▶ ACTIVE
    │              │
    │              ├── 编辑 ──▶ 更新
    │              ├── 完成 ──▶ COMPLETED
    │              ├── 归档 ──▶ ARCHIVED
    │              └── 删除 ──▶ TRASHED
    │
    └── 批量操作 (归档/删除/恢复)
```

### 关键文件
- [js/modules/project-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js) - 项目管理
- [pages/projects.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/projects.html) - 项目页面

### CRUD API
```javascript
ProjectManager.createProject(data)
ProjectManager.getProject(id)
ProjectManager.getAllProjects()
ProjectManager.updateProject(id, data)
ProjectManager.deleteProject(id)      // 软删除 → TRASHED
ProjectManager.restoreProject(id)      // 从 TRASHED 恢复
ProjectManager.permanentDelete(id)    // 硬删除
ProjectManager.archiveProject(id)
ProjectManager.batchArchive(ids[])
ProjectManager.batchDelete(ids[])
```

---

## 数据流总图

```
┌─────────────────────────────────────────────────────────────────────┐
│                         AI Photo Studio 数据流                        │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│   ┌─────────┐      ┌─────────┐      ┌─────────┐      ┌─────────┐    │
│   │ Culling │ ──▶ │  Arena  │ ──▶ │ Retouch │ ──▶ │  Color  │    │
│   │  Page   │      │  Page   │      │  Page   │      │  Page   │    │
│   └────┬────┘      └────┬────┘      └────┬────┘      └────┬────┘    │
│        │                │                │                │         │
│        ▼                ▼                ▼                ▼         │
│   ┌─────────────────────────────────────────────────────────────┐   │
│   │                      StateManager                           │   │
│   │  culling.images[] / arena.winners[] / retouch.params / ...  │   │
│   └─────────────────────────────────────────────────────────────┘   │
│                               │                                     │
│                               ▼                                     │
│   ┌─────────────────────────────────────────────────────────────┐   │
│   │                      DataBridge                              │   │
│   │  setWinners() / getSelectedImages() / setRetouchedImages()   │   │
│   └─────────────────────────────────────────────────────────────┘   │
│                               │                                     │
│         ┌─────────────────────┼─────────────────────┐              │
│         │                     │                     │              │
│         ▼                     ▼                     ▼              │
│   ┌──────────┐          ┌──────────┐          ┌──────────┐         │
│   │ session  │          │ session  │          │ session  │         │
│   │ Storage  │          │ Storage  │          │ Storage  │         │
│   └──────────┘          └──────────┘          └──────────┘         │
│                               │                                     │
│                               ▼                                     │
│   ┌─────────────────────────────────────────────────────────────┐   │
│   │                      localStorage                            │   │
│   │  ai-studio-demo-state-v2 / ai-studio-projects-v1            │   │
│   └─────────────────────────────────────────────────────────────┘   │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 关键设计模式

### 1. IIFE 模块化
```javascript
const Module = (() => {
  let privateState;
  function publicAPI() { ... }
  return { publicAPI };
})();
```

### 2. 发布-订阅状态
```javascript
StateManager.subscribe('path', callback)
StateManager.notifySubscribers(path, newValue, oldValue)
```

### 3. 防抖持久化
```javascript
schedulePersist() // 500ms 防抖
```

---

## 质量检查清单

- [x] 项目类型已分类 (Web Frontend)
- [x] 系统架构图存在
- [x] 模块依赖图存在
- [x] 主要目录职责已说明
- [x] 关键类/函数已文档化
- [x] 数据流已描述
- [x] 依赖已列出
- [x] 跨切关注已文档化 (错误处理、持久化)
- [x] 30秒概览在顶部

---

## 下一步建议

| 发现 | 推荐 |
|------|------|
| 阶段结果未反馈决策 | 考虑在 culling-engine 中增加自适应权重调整 |
| 批量预览性能问题 | 考虑 Web Worker 异步处理 |
| LUT 导出兼容性 | 考虑增加更多 LUT 格式支持 |
| 阶段跳过逻辑 | 考虑在 workflow-engine 中完善跳过状态同步 |

---

## Stage 4 完成
**输出位置:** `docs/vibe/analysis/2026-06-27-core-business-loops/`
