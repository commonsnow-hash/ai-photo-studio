# 01: 系统架构

## 组件关系图

```
┌──────────────────────────────────────────────────────────────────┐
│                        Header (Shell)                             │
│  z-index: 100 | fixed                                             │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │  ProjectContext Component                                    │ │
│  │  ├── 触发按钮 (显示当前项目名+状态)                            │ │
│  │  ├── 下拉菜单 (z-index: 200)                                  │ │
│  │  │   ├── 最近5个项目列表                                      │ │
│  │  │   └── "管理所有项目"按钮                                   │ │
│  │  └── switchProject() → projectchanged事件                    │ │
│  └─────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
                              │
                              │ projectchanged事件
                              ▼
┌──────────────────────────────────────────────────────────────────┐
│                      Tab Navigation Bar                           │
│  z-index: 40 | fixed                                              │
│  [项目管理] [选片] [去重] [精修] [调色] [批量工作流]              │
└──────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌──────────────────────────────────────────────────────────────────┐
│                    Step Indicator (工作流进度)                    │
│  z-index: 30 | sticky                                             │
│  StepIndicator Component                                          │
│  [1 选片 ✓] → [2 去重 ✓] → [3 精修] → [4 调色] → [5 完成]        │
│  位置: culling/arena/retouching/colorgrading 页面顶部            │
└──────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌──────────────────────────────────────────────────────────────────┐
│                       Page Content                                │
│  各业务页面根据当前项目设置加载配置和数据                           │
└──────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌──────────────────────────────────────────────────────────────────┐
│                    Data Layer                                      │
│  ┌──────────────────────┐  ┌──────────────────────┐              │
│  │  ProjectManager      │  │  StateManager        │              │
│  │  ├── 项目 CRUD       │  │  ├── culling state   │              │
│  │  ├── 工作流进度      │  │  ├── arena state     │              │
│  │  ├── localStorage   │  │  ├── retouch state   │              │
│  │  │  (持久化)         │  │  ├── workflowImages  │              │
│  │  └── subscribe()    │  │  └── crossPageSync   │              │
│  └──────────────────────┘  └──────────────────────┘              │
│                              │                                    │
│                              ▼                                    │
│  ┌──────────────────────────────────────────────────────────────┐│
│  │  DataBridge (跨页数据传递)                                   ││
│  │  ├── sessionStorage (临时数据)                              ││
│  │  ├── navigate(url, {keepKeys, fromStage, toStage})         ││
│  │  └── restoreWorkflowState(stage)                           ││
│  └──────────────────────────────────────────────────────────────┘│
└──────────────────────────────────────────────────────────────────┘
```

## 模块依赖关系

```
project-context.js
    │
    ├──▶ ProjectManager (getCurrentProject, getRecentProjects, setCurrentProject)
    │
    ├──▶ StateManager (applyProjectSettings)
    │
    └──▶ UI (showToast)
    
step-indicator.js
    │
    └──▶ 无外部依赖（纯UI组件）

page-logic.js
    │
    ├──▶ StateManager (get, subscribe)
    │
    ├──▶ DataBridge (navigate, restoreWorkflowState)
    │
    ├──▶ FileManager (pickFolder)
    │
    ├──▶ CullingEngine / ArenaManager / RetouchEngine / ColorEngine
    │
    └──▶ UI (showToast, showModal)
```

## z-index层级图

```
层级 200: .project-context-menu (下拉菜单内容)
          └─────────────────────┐
                                 │
层级 100: .shell-header          │
          ┌──────────────────────┴──────────────────┐
          │ Header (fixed, 最高层)                   │
          └─────────────────────────────────────────┘
                                 │
层级 40:  .shell-tab-bar         │
          ┌──────────────────────┴──────────────────┐
          │ Tab导航栏 (fixed)                        │
          └─────────────────────────────────────────┘
                                 │
层级 30:  .step-indicator        │
          ┌──────────────────────┴──────────────────┐
          │ StepIndicator (sticky)                   │
          └─────────────────────────────────────────┘
                                 │
层级 0:   页面内容               │
          ┌──────────────────────┴──────────────────┐
          │ 各业务页面内容                            │
          └─────────────────────────────────────────┘
```

**修复历史**: Header z-index 从50提升到100，解决下拉菜单被StepIndicator遮挡问题。

## 页面Tab与StepIndicator对应关系

| Tab页面 | StepIndicator步骤 | StepIndicator显示 |
|---------|------------------|------------------|
| projects.html | 无 | 不显示 |
| culling.html | culling | [1 选片] 当前 |
| arena.html | arena | [1 ✓] [2 去重] 当前 |
| retouching.html | retouch | [1 ✓] [2 ✓] [3 精修] 当前 |
| colorgrading.html | color | [1 ✓] [2 ✓] [3 ✓] [4 调色] 当前 |
| workflow.html | 无 | 不显示（独立批量流程） |

---

*返回 [index.md](index.md)*