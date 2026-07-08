# Stage 1: Macro Understanding - 宏观理解

## 项目概览

**项目名称:** AI Photo Studio (AI Photo Studio - 智能修图工作站)
**项目类型:** 面向摄影师的专业级 Web 应用
**核心功能:** 从选片到最终输出的完整照片处理工作流

---

## 技术栈分析

| 层级 | 技术选型 | 证据 |
|------|---------|------|
| **前端框架** | 原生 HTML/CSS/JavaScript | pages/*.html, js/*.js |
| **样式框架** | Tailwind CSS (CDN) | index.html L15 |
| **图像处理** | Canvas API + CSS Filter | retouch-engine.js, color-engine.js |
| **状态管理** | StateManager (自研) + sessionStorage/localStorage | state-manager.js, data-bridge.js |
| **文件访问** | File System Access API + webkitdirectory fallback | file-manager.js |
| **字体** | Outfit (Google Fonts) | index.html |
| **主题** | 暗色模式 + 暖珊瑚色品牌色 | css/shell.css |

---

## 项目结构

```
AI-studio-demo/
├── pages/                    # 6个主要页面
│   ├── culling.html          # 智能选片 (首页)
│   ├── arena.html             # 照片去重
│   ├── retouching.html        # 照片精修
│   ├── colorgrading.html      # AI调色
│   ├── workflow.html          # 批量工作流
│   └── projects.html          # 项目管理
├── js/
│   ├── modules/               # 核心引擎模块
│   │   ├── culling-engine.js  # 选片引擎 (7阶段)
│   │   ├── arena-manager.js   # 对决管理器 (7种决策)
│   │   ├── retouch-engine.js   # 精修引擎 (11步)
│   │   ├── color-engine.js     # 调色引擎 (5种算法)
│   │   ├── workflow-engine.js  # 工作流引擎 (P0-P6)
│   │   ├── file-manager.js     # 文件管理
│   │   ├── project-manager.js  # 项目管理
│   │   └── ...
│   ├── components/            # 可复用组件
│   ├── pages/                 # 页面逻辑
│   ├── state-manager.js       # 全局状态管理
│   ├── data-bridge.js         # 跨页数据传递
│   └── ...
├── css/
│   ├── shell.css              # 壳样式
│   └── components.css         # 组件样式
├── assets/samples/             # 样例图片 (20张)
└── docs/code-wiki/            # 已有文档
```

---

## 宏观认知

### 1. 双模式工作流架构

**证据:** 
- [state-manager.js L154-250](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L154-L250) - defaultState 定义了 culling/arena/retouch/color/workflow 五个模块状态
- [docs/code-wiki/08-closed-loop.md L1-L80](file:///Users/blacksheep/AI/AI-studio-demo/docs/code-wiki/08-closed-loop.md#L1-L80) - 手动和自动两种闭环模式

**认知:** 系统支持手动逐步操作和自动一键处理两种模式，适应不同用户场景（少量精选 vs 大批量处理）

### 2. 分层模块化设计

**证据:**
- [js/modules/](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/) - 每个功能域有独立引擎
- [culling-engine.js L1-L70](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js#L1-L70) - PHASES/PRESETS 常量定义
- [workflow-engine.js L8-L16](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/workflow-engine.js#L8-L16) - STAGES 七阶段定义

**认知:** 采用"引擎+状态"分离设计，每个功能域有独立引擎维护业务逻辑，StateManager 统一管理跨域状态

### 3. 跨页数据传递机制

**证据:**
- [data-bridge.js](file:///Users/blacksheep/AI/AI-studio-demo/js/data-bridge.js) - 统一前缀 `PREFIX = 'ai-studio_'`
- [state-manager.js L468-L526](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js#L468-L526) - 跨页同步和项目上下文

**认知:** 使用 sessionStorage 进行页面跳转时的临时数据传递，localStorage 进行持久化偏好设置

### 4. 渐进式流程引导

**证据:**
- [culling.html L1860-L1926](file:///Users/blacksheep/AI/AI-studio-demo/pages/culling.html#L1860-L1926) - 选片→去重跳转
- [arena.html L1258-L1325](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L1258-L1325) - 去重→精修跳转
- [retouching.html L1313-L1325](file:///Users/blacksheep/AI/AI-studio-demo/pages/retouching.html#L1313-L1325) - 精修→调色跳转

**认知:** 每个页面都有明确的"下一步"引导，通过 DataBridge.setWinners/getWinners 等方法实现跨页数据衔接

---

## 应读文件清单

| 文件 | 状态 | 说明 |
|------|------|------|
| state-manager.js | ✅ 已读 | 全局状态管理 |
| data-bridge.js | ✅ 已读 | 跨页数据传递 |
| culling-engine.js | ✅ 已读 | 选片引擎 |
| arena-manager.js | ✅ 已读 | 对决管理 |
| workflow-engine.js | ✅ 已读 | 工作流引擎 |
| retouch-engine.js | ✅ 已读 | 精修引擎 |
| color-engine.js | ✅ 已读 | 调色引擎 |
| project-manager.js | ⏳ 待读 | 项目管理 |
| pages/*.html | ⏳ 待读 | 页面实现 |

---

## Stage 1 完成
**进度:** (8/12) × 100 = 67% → 继续深度分析
