# 01 — 架构设计

> 范围：建立项目 + 智能选片两个环节所涉及的架构设计决策。

---

## 1. 架构风格（一句话）

**纯原生前端 SPA-like 多页面应用，采用"分层 + 模块自治 + 双状态层渐进迁移"的混合架构。**

---

## 2. 分层架构图

```
┌──────────────────────────────────────────────────────────────────┐
│                          视图层（View）                          │
│  pages/*.html              # HTML 入口 + 部分内联增强脚本          │
│  js/pages/*.js             # 页面初始化逻辑（projects-page.js）    │
│  js/enhance/*.js           # 增强 UI 注入（culling-enhance.js）    │
│  components/*.js           # 通用组件（header, project-context）  │
└──────────────────────────────────────────────────────────────────┘
                              ▲ 触发事件
                              │ 读取 state
                              │
┌──────────────────────────────────────────────────────────────────┐
│                          引擎层（Engine）                         │
│  modules/culling-engine.js   # 7 阶段管线、评分算法、批量操作      │
│  modules/project-manager.js  # 项目 CRUD、状态机、持久化           │
│  modules/file-manager.js     # 文件/图片管理                       │
│  modules/filter-sort.js      # 筛选/排序                           │
│  modules/exif-reader.js      # EXIF 读取（mock）                   │
└──────────────────────────────────────────────────────────────────┘
                              ▲ 调用
                              │
┌──────────────────────────────────────────────────────────────────┐
│                          状态层（State）                          │
│  state-manager.js            # 统一状态层（NEW）                  │
│  page-logic.js#StudioState   # 业务状态层（OLD，待统一）          │
└──────────────────────────────────────────────────────────────────┘
                              ▲ 读写
                              │
┌──────────────────────────────────────────────────────────────────┐
│                          数据层（Data）                           │
│  mock-data.js                # 模拟数据（images / presets）        │
│  utils/project-images.js     # 项目 → 图片列表映射                 │
│  utils/image-data.js         # 图片 Blob/URL 桥接                 │
│  localStorage                # 浏览器持久化                        │
│  sessionStorage              # 跨页会话传递                        │
└──────────────────────────────────────────────────────────────────┘
```

---

## 3. 模块通信方式

### 3.1 全局挂载（window namespace）

每个模块用 IIFE 封装后挂到 `window`：

```js
const ProjectManager = (() => { ... })();
window.ProjectManager = ProjectManager;
```

**典型证据**：
- [culling-engine.js:277](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js#L277) → `window.CullingEngine = CullingEngine;`
- [project-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js) 末尾 → `window.ProjectManager = ProjectManager;`
- [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js) → `window.StateManager = StateManager;`

⚠️ **设计权衡**：好处是跨页面直接可用；坏处是命名冲突风险 + 无 tree-shaking。

### 3.2 自定义事件（CustomEvent）

模块间通过派发 DOM CustomEvent 解耦：

```js
// ProjectManager.createProject() 派发
window.dispatchEvent(new CustomEvent('projectchange', { detail: { project } }));

// project-context.js 监听
window.addEventListener('projectchange', (e) => {
  this.refreshHeader();
});
```

依据：[project-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js) 与 [project-context.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js)

### 3.3 直接函数调用（最常见）

视图层直接调用引擎层 API：
```js
// projects-page.js:412
ProjectManager.createProject({ name, client, type, tags });
```

---

## 4. 依赖方向

✅ **严格单向**（下层 → 上层不可逆）：

```
HTML → page-*.js → modules/* → mock-data.js
                                → state-manager.js
                                → utils/*
```

⚠️ **违规点 1**：`page-logic.js` 同时引用了 `state-manager.js` 和旧的 `StudioState`，存在业务逻辑层直接耦合两套状态的不优雅设计。

⚠️ **违规点 2**：`culling-enhance.js` 模拟了 EXIF 而绕过了 `exif-reader.js`（详见 [culling-enhance.js:193-205](file:///Users/blacksheep/AI/AI-studio-demo/js/enhance/culling-enhance.js#L193-L205)），是已知的简化实现。

---

## 5. 关键设计决策

| 决策 | 文件 | 理由 |
|------|------|------|
| 入口 DOMContentLoaded 双模式保险 | [projects-page.js:486-490](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L486-L490) | 防止脚本加载顺序错位 |
| 内联新版 + page-logic.js 后备 | [page-logic.js:147-155](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L147-L155) | 渐进迁移不破坏旧测试 |
| Mock EXIF 写死 | [culling-enhance.js:193-205](file:///Users/blacksheep/AI/AI-studio-demo/js/enhance/culling-enhance.js#L193-L205) | 简化演示，无真实 EXIF 解析 |
| 跨页图片用相对路径 + 每页重新 fetch | [image-data.js](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js) | 规避 Blob URL 过期问题 |

---

## 6. 架构健康度评分

| 维度 | 评分 | 说明 |
|------|------|------|
| **模块化** | 8/10 | IIFE + window 隔离良好，但无命名空间 |
| **依赖方向** | 7/10 | 大体单向，但 page-logic.js 双状态耦合 |
| **可测试性** | 5/10 | 无单元测试，仅靠 E2E 模拟 |
| **可扩展性** | 6/10 | 加新业务页容易；改核心抽象难 |
| **架构文档** | 6/10 | 无 ADR，本 Wiki 首次补全 |
| **错误处理** | 5/10 | 视图层有 Toast；底层 try/catch 不全 |
| **可观测性** | 2/10 | 无埋点、无日志、无监控 |

**总体评分 5.6 / 7.0 = 80%** — 作为前端 Demo 合格，作为生产级产品仍需重大重构（主要是状态层统一与可观测性补充）。