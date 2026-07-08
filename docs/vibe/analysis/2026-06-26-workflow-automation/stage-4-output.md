# Stage 4 — 输出：工作流自动化分析报告

## 30 秒概览

**目标**：实现「一键式」AI 修图工作流 —— 用户只需选择文件夹，系统自动完成选片→擂台→精修→调色全流程。

**核心结论**：
1. ✅ **技术完全可行**：浏览器端通过 File API + Canvas 即可实现
2. 🎯 **推荐路径**：优先做「工作流页面一键式」（P0），再做「页面间自动跳转」（P1）
3. 📦 **改动范围**：6 个模块 + 3 个页面，预估 5 个开发日
4. ⚠️ **主要风险**：大量图片内存占用、RAW 格式显示、模拟真实度

---

## 一、5 个需求解决方案速览

| # | 需求 | 方案 | 优先级 | 改动量 |
|---|------|------|--------|--------|
| 1 | 选片页支持文件夹选择 | `<input webkitdirectory>` + 拖拽 + File API | **P0** | 中 |
| 2 | 选片完成→自动进擂台 | 完成回调 + AppNavigation 跳转 | P1 | 小 |
| 3 | 擂台完成→自动进精修 | 完成回调 + AppNavigation 跳转 | P1 | 小 |
| 4 | 精修完成→自动进调色 | 完成回调 + AppNavigation 跳转 | P2 | 小 |
| 5 | 批量工作流一键式 | WorkflowEngine 增强 + 工作流页重设计 | **P0** | 大 |

---

## 二、整体架构设计

### 2.1 两种模式并存

```
┌─────────────────────────────────────────────────────┐
│                   用户入口                            │
│  ┌───────────────┐      ┌──────────────────────┐   │
│  │  单页分步模式  │      │   一键工作流模式      │   │
│  │  (手动导航)    │      │   (全自动)            │   │
│  └───────┬───────┘      └──────────┬───────────┘   │
│          │                         │                │
│          ▼                         ▼                │
│  选片→擂台→精修→调色       选文件夹→全流程自动跑     │
│  (每页独立完成一个环节)     (在工作流页内完成全部)    │
└─────────────────────────────────────────────────────┘
```

**为什么两种模式都要？**
- **单页分步模式**：满足用户对每个环节精细控制的需求，也符合现有架构
- **一键工作流模式**：满足「懒人模式」需求，突出 AI 自动化的价值感

---

## 三、关键技术方案

### 3.1 文件夹选择

使用 `<input type="file" webkitdirectory multiple>` + 拖拽上传

```javascript
// 核心逻辑
const input = document.createElement('input');
input.type = 'file';
input.webkitdirectory = true;
input.multiple = true;

input.onchange = (e) => {
  const files = Array.from(e.target.files);
  const images = files.filter(f => /\.(jpg|jpeg|png|webp)$/i.test(f.name));
  
  // 生成预览 URL
  const imageData = images.map((file, i) => ({
    id: `img-${Date.now()}-${i}`,
    filename: file.name,
    sampleSrc: URL.createObjectURL(file),
    // ...
  }));
  
  StateManager.setImages(imageData);
};
```

### 3.2 统一导航模块

新增 `js/navigation.js`，管理页面间跳转和数据传递：

```
AppNavigation.navigateTo(page, data)
    ↓
1. 数据存入 sessionStorage
2. window.location.href 跳转
    ↓
目标页面初始化时
    ↓
AppNavigation.getNavData(page) 取出数据
```

### 3.3 工作流引擎增强

现有 `WorkflowEngine` 升级为完整的批量流水线：

| 阶段 | 代码来源 | 说明 |
|------|---------|------|
| P0 扫描解码 | 新增 + File API | 读取文件夹图片 |
| P1 智能选片 | CullingEngine | 调用选片算法 |
| P2 Arena 对决 | ArenaManager | 自动决策模式 |
| P3 高清解码 | 模拟 | 等待效果 |
| P4 人像精修 | RetouchEngine | 批量精修 |
| P5 AI 调色 | ColorEngine | 批量调色 |
| P6 渲染输出 | 模拟 | 导出效果 |
| P7 LUT 生成 | 模拟 | 生成 LUT |

---

## 四、实施路线图

### Phase 1: 核心价值（2-3 天）— 一键工作流

**目标**：用户选文件夹 → 一键跑完 → 看到结果

1. 实现「文件夹选择组件」（可复用）
2. 增强 WorkflowEngine：7 阶段完整流水线
3. 重设计工作流页面：实时进度 + 缩略图预览
4. 完成结果展示：胜出照片 + 统计信息

### Phase 2: 流程串联（1-2 天）— 页面自动跳转

**目标**：单页模式下也能自动流转

1. 新增 AppNavigation 导航模块
2. 选片完成 → 自动跳 Arena
3. Arena 完成 → 自动跳精修
4. 精修完成 → 自动跳调色
5. 各页面增加「上一步/下一步」导航栏

### Phase 3: 体验优化（1 天）

1. 增加跳过/暂停/继续控制
2. 优化内存管理（及时 revoke ObjectURL）
3. 增加错误处理和重试
4. 动画和过渡效果优化

---

## 五、文件改动清单

### 新增文件

| 文件 | 说明 |
|------|------|
| `js/navigation.js` | 统一页面导航模块 |
| `js/components/folder-picker.js` | 文件夹选择组件（可选） |

### 修改文件

| 文件 | 改动量 | 说明 |
|------|--------|------|
| `pages/culling.html` | 中 | 增加文件夹选择区域 |
| `pages/workflow.html` | 大 | 重设计为一键工作流模式 |
| `pages/arena.html` | 小 | 增加完成后自动跳转 |
| `pages/retouching.html` | 小 | 增加批量模式 + 自动跳转 |
| `pages/colorgrading.html` | 小 | 增加完成提示 |
| `js/page-logic.js` | 大 | 各页面初始化 + 流转逻辑 |
| `js/modules/workflow-engine.js` | 大 | 增强为完整流水线引擎 |
| `js/modules/culling-engine.js` | 小 | 增加完成回调 |
| `js/modules/arena-manager.js` | 小 | 增加完成回调 + 自动决策 |
| `js/modules/retouch-engine.js` | 中 | 增加批量处理模式 |
| `js/state-manager.js` | 小 | 扩展 workflow 状态 |

---

## 六、关键设计决策

### 决策 1：工作流模式用单页还是多页跳转？

**决定：单页（工作流页面内完成全部）**

理由：
- 用户体验更好，没有页面刷新的割裂感
- 状态管理简单，不需要跨页传递大量数据
- 动画效果更容易做
- 可以随时暂停/继续，查看中间结果

**但同时也保留多页跳转模式**，作为「分步操作」的补充。

### 决策 2：图片预览用 ObjectURL 还是 Canvas 缩略图？

**决定：ObjectURL 直接显示，不生成缩略图**

理由：
- 实现简单，性能好
- 现代浏览器对几百张图片的 ObjectURL 完全 hold 住
- 如果遇到性能问题再优化（虚拟滚动 + 及时释放）

### 决策 3：RAW 格式怎么处理？

**决定：显示占位图 + 文件信息，标注「RAW 格式」**

理由：
- 浏览器无法直接解码 RAW（需要 WASM 解码器，太重）
- Demo 场景下，用户能理解 RAW 是原始格式
- 如果用户选的都是 JPG/PNG，就没有这个问题

---

## 七、下一步建议

**如果确认方案可行，建议按以下顺序执行：**

1. **立即开始 Phase 1**（核心价值最高）
   - 先做文件夹选择组件
   - 再做工作流引擎增强
   - 最后做工作流页面 UI

2. **Phase 1 完成后验证**，再决定是否继续 Phase 2

3. 如需进一步细化技术方案，可以进入 `vibe-building-loop` 开始实施

---

## 分析产出物

- [stage-0-preparation.md](file:///Users/blacksheep/AI/AI-studio-demo/docs/vibe/analysis/2026-06-26-workflow-automation/stage-0-preparation.md) — 需求与范围定义
- [stage-3-deep.md](file:///Users/blacksheep/AI/AI-studio-demo/docs/vibe/analysis/2026-06-26-workflow-automation/stage-3-deep.md) — 深度技术分析（详细版）

---

**分析完成时间**：2026-06-26  
**分析覆盖度**：5/5 需求完整覆盖  
**推荐下一步**：进入 vibe-building-loop 开始实施 Phase 1
