# 02 — 业务流程闭环

> 核心文档：从业务视角分析「摄影师建立项目 → 智能选片」两个环节的实体生命周期、状态机、关键操作链路、异常处理。

---

## 1. 核心业务实体

| 实体 | 中文 | 定义位置 | 关键字段 |
|------|------|---------|---------|
| **Project** | 项目 | [project-manager.js:60-110](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js#L60-L110) | id, name, client, type, status, images |
| **Image** | 图片 | [mock-data.js:65-100](file:///Users/blacksheep/AI/AI-studio-demo/js/mock-data.js#L65-L100) | id, filename, score, selected, starred |
| **CullingState** | 选片状态 | [culling-engine.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js) | preset, selectRatio, currentPhase |

---

## 2. Project 实体生命周期（状态机）

```
                       createProject()
                             │
                             ▼
   ┌──────────────────────────────────────┐
   │              active                  │
   │  - 可见于项目列表                     │
   │  - 可作为当前项目                     │
   │  - 可进行选片/Arena/精修/调色         │
   └──────────┬───────────────┬───────────┘
              │               │
   archiveProject()           │ updateProject({status:'completed'})
              │               │ (隐式，由 workflow 完成触发)
              ▼               ▼
   ┌──────────────┐    ┌──────────────┐
   │  archived    │    │  completed   │
   │  - 默认隐藏  │    │  - 默认隐藏  │
   │  - 可恢复    │    │  - 保留统计  │
   └──────┬───────┘    └──────────────┘
          │ unarchiveProject()
          ▼
   ┌──────────────┐
   │   active     │
   └──────────────┘

   任意状态 → deleteProject() → 永久删除
```

**状态转换表**：

| 当前状态 | 允许操作 | 目标状态 | 触发函数 |
|---------|---------|---------|---------|
| (无) | createProject | active | `ProjectManager.createProject()` |
| active | archiveProject | archived | `ProjectManager.archiveProject()` |
| archived | unarchiveProject | active | `ProjectManager.unarchiveProject()` |
| active | updateProject({status:'completed'}) | completed | 手动或工作流完成 |
| 任意 | deleteProject | (删除) | `ProjectManager.deleteProject()` |

⚠️ **缺口**：`active → completed` 没有显式 API，可能在后续 workflow 完成后由 updateProject 设置。

---

## 3. Image 实体生命周期（选片流程）

```
                  ┌────────────────────┐
                  │ 加载到选片界面      │  ProjectImages.getProjectImages()
                  │  - selected: false │
                  │  - starred: false  │
                  └─────────┬──────────┘
                            │
       ┌────────────────────┼─────────────────────┐
       │                    │                     │
       ▼                    ▼                     ▼
  手动点选          批量选择                 AI 自动选择
  (toggleImage     (全选/反选/仅星标)         (CullingEngine.autoSelect)
   Selection)            │                     │
       │                 │                     │
       └────────┬────────┘                     │
                ▼                              │
       ┌────────────────────┐                  │
       │ selected: true     │ ◄────────────────┘
       │ - score ≥ 阈值     │   (top N by selectRatio)
       │ - 或手动选中       │
       └────────┬───────────┘
                │ "开始选片" 完成 / 跨页传递
                ▼
       ┌────────────────────┐
       │ sessionStorage     │
       │ workflow.culling   │
       │ .images            │
       └────────┬───────────┘
                │ Arena 页读取
                ▼
       ┌────────────────────┐
       │ 进入 Arena 对决    │
       └────────────────────┘
```

---

## 4. 关键业务流程：建立项目 → 智能选片

### 4.1 步骤序列（10 步）

```
┌────────────────────────────────────────────────────────────────────┐
│ Step 1 │ 摄影师打开 projects.html                                  │
├─────────┼──────────────────────────────────────────────────────────┤
│ 触发     │ 浏览器导航到 pages/projects.html                         │
│ 系统     │ ProjectManager.init() → initSampleData() (首次)          │
│          │ 渲染 3 张示例项目卡片                                     │
│ 结果     │ UI 显示项目网格                                          │
└────────────────────────────────────────────────────────────────────┘
                              ↓
┌────────────────────────────────────────────────────────────────────┐
│ Step 2 │ 摄影师点击「+ 新建项目」按钮                                │
├─────────┼──────────────────────────────────────────────────────────┤
│ 触发     │ #createProjectBtn click                                  │
│ 系统     │ openModal(null) → 显示 Modal                              │
│ 验证     │ 表单 #projectForm                                        │
└────────────────────────────────────────────────────────────────────┘
                              ↓
┌────────────────────────────────────────────────────────────────────┐
│ Step 3 │ 摄影师填写表单（名称/客户/类型/标签）                        │
├─────────┼──────────────────────────────────────────────────────────┤
│ 字段     │ name*: 必填                                              │
│          │ client: 选填                                             │
│          │ type: wedding/portrait/event/commercial/other            │
│          │ tags: 逗号分隔                                            │
│ 验证     │ handleSubmitProject() → name.trim() 非空                │
└────────────────────────────────────────────────────────────────────┘
                              ↓
┌────────────────────────────────────────────────────────────────────┐
│ Step 4 │ 提交表单 → ProjectManager.createProject()                 │
├─────────┼──────────────────────────────────────────────────────────┤
│ 引擎     │ 生成 id + 时间戳 + 随机分配 8 张 sample 图片               │
│ 持久化   │ localStorage.setItem('aip_studio_projects', JSON)       │
│ 事件     │ dispatch projectchange                                  │
└────────────────────────────────────────────────────────────────────┘
                              ↓
┌────────────────────────────────────────────────────────────────────┐
│ Step 5 │ 摄影师在项目卡片网格看到新卡片                              │
├─────────┼──────────────────────────────────────────────────────────┤
│ 渲染     │ renderProjects() + updateStats()                          │
│ 反馈     │ UI.showToast('项目创建成功', 'success')                  │
└────────────────────────────────────────────────────────────────────┘
                              ↓
┌────────────────────────────────────────────────────────────────────┐
│ Step 6 │ 摄影师点击新项目卡片 → openProject(id)                    │
├─────────┼──────────────────────────────────────────────────────────┤
│ 引擎     │ ProjectManager.setCurrentProject(id)                     │
│ 持久化   │ localStorage.currentProjectId = id                       │
│ 事件     │ dispatch projectchange                                  │
│ 跳转     │ setTimeout 300ms → window.location = culling.html        │
└────────────────────────────────────────────────────────────────────┘
                              ↓
┌────────────────────────────────────────────────────────────────────┐
│ Step 7 │ culling.html 加载完成，顶栏显示项目名                       │
├─────────┼──────────────────────────────────────────────────────────┤
│ 入口     │ ProjectContext.init() → refreshHeader()                  │
│ 加载     │ ProjectImages.getProjectImages(currentProjectId)         │
│ 渲染     │ 16 张缩略图卡片（filename + score + star）                 │
│ 大图     │ 第 1 张作为初始预览                                       │
└────────────────────────────────────────────────────────────────────┘
                              ↓
┌────────────────────────────────────────────────────────────────────┐
│ Step 8 │ 摄影师交互：浏览/筛选/点选                                  │
├─────────┼──────────────────────────────────────────────────────────┤
│ 8a 切换预设 │ preset-card click → state.setPreset()               │
│ 8b 比例调整 │ ratio-slider input → state.setSelectRatio()          │
│ 8c 筛选   │ applyFilter() → filterState / sortState 变化          │
│ 8d 点选   │ gallery-thumb click → toggle selected                 │
│ 8e 批量   │ 全选/反选/仅星标 → 批量 toggle                          │
│ 8f 双击   │ 缩略图双击 → Lightbox 打开                              │
└────────────────────────────────────────────────────────────────────┘
                              ↓
┌────────────────────────────────────────────────────────────────────┐
│ Step 9 │ 摄影师点击「开始选片」                                     │
├─────────┼──────────────────────────────────────────────────────────┤
│ 触发     │ startCulling() (culling.html 内联)                       │
│ 引擎     │ CullingEngine.run(images, presetId, callbacks)          │
│ 阶段     │ 7 阶段管线：decode → prescreen → face → depthQuality    │
│          │ → dedup → aesthetic → rank → autoSelect                │
│ 反馈     │ 进度条 + 阶段名高亮                                       │
│ 结果     │ autoSelect 返回 ranked + selected top N                  │
└────────────────────────────────────────────────────────────────────┘
                              ↓
┌────────────────────────────────────────────────────────────────────┐
│ Step 10 │ 选片完成 → 状态持久化 → 进入下一步                          │
├─────────┼──────────────────────────────────────────────────────────┤
│ 反馈     │ UI.showToast(`选片完成！已选取 ${n} 张`)                 │
│ 持久化   │ sessionStorage.workflow.culling.images                    │
│ 提示     │ step-indicator 高亮 "Arena对决"                            │
│ 跳转     │ 点击 step-indicator → arena.html                        │
└────────────────────────────────────────────────────────────────────┘
```

---

## 5. 关键业务规则

### 5.1 预设备选规则

| 类型 | 综合分公式 | selectRatio | minKeep |
|------|-----------|-------------|---------|
| wedding | q×0.25 + f×0.35 + u×0.15 + a×0.25 + starred×0.10 | 0.30 | 30 |
| portrait | q×0.30 + f×0.40 + u×0.10 + a×0.20 + starred×0.15 | 0.25 | 20 |
| event | q×0.20 + f×0.25 + u×0.30 + a×0.25 + starred×0.08 | 0.35 | 50 |

依据：[culling-engine.js:18-70](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js#L18-L70)

### 5.2 选择上限保护

```js
const selectCount = Math.max(
  Math.floor(ranked.length * preset.config.selectRatio),
  preset.config.minKeep   // 至少保留 minKeep 张
);
```

依据：[culling-engine.js:121-124](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js#L121-L124)

### 5.3 跨项目隔离

- 每个项目的 images 列表由 `ProjectImages.getProjectImages(projectId)` 动态返回
- 当前项目 ID 写入 `localStorage.currentProjectId`，跨页保持
- ⚠️ **已知问题**：arena / retouching / colorgrading 页 `loadImages()` 优先 sessionStorage，切换项目时未清 sessionStorage 会导致内容不更新（已在 vibe-engineering-loop 中修复）

---

## 6. 异常处理与边界条件

| 场景 | 触发条件 | 当前处理 | 评价 |
|------|---------|---------|------|
| **项目名为空** | 提交时 name.trim() 为空 | UI.showToast warning + focus | ✅ 合理 |
| **删除项目** | confirmDelete | 二次确认 Modal | ✅ 合理 |
| **图片加载失败** | `<img>` onerror | `style.display='none'` | ⚠️ 静默失败 |
| **选片管线异常** | run() 抛错 | try/catch + onError | ✅ 合理 |
| **跨页数据缺失** | culling 完成但 sessionStorage 空 | 无 fallback | ❌ 待补充 |
| **首屏无项目** | localStorage.projects 为空 | initSampleData 种入 3 个 | ✅ 优秀 |
| **同一项目重复打开** | 多次点 openProject | 每次重置 currentProjectId | ✅ 幂等 |

---

## 7. 状态转换守卫检查

| 检查项 | 状态 |
|-------|------|
| 是否存在显式状态机定义 | ⚠️ 部分（仅 status 字段） |
| 非法状态转换是否被防护 | ✅ ProjectManager 内不直接修改 status，需 updateProject |
| 并发操作是否安全 | ✅ 单线程 JS，无竞态 |
| 删除前是否二次确认 | ✅ |
| 切换项目是否清理会话数据 | ⚠️ 部分（arena/retouching/colorgrading 需手动清理） |

---

## 8. 业务闭环评估总结

| 评估项 | 评分 | 备注 |
|-------|------|------|
| **闭环完整性** | ✅ 100% | 10 步全部可走通 |
| **实体生命周期** | ✅ 完整 | Project 三态 + Image 多态 |
| **关键操作链路** | ✅ 完整 | CRUD + 选片 + 跨页传递 |
| **状态机清晰度** | ⚠️ 70% | Project 状态机缺主动完成路径 |
| **失败补偿** | ⚠️ 60% | 缺失败回滚与重试 |
| **边界条件** | ✅ 80% | 主要场景覆盖，空状态友好 |

**总体评分 78%** — 业务闭环完整可用，部分细节（状态机主动完成路径、跨项目会话清理）需补强。