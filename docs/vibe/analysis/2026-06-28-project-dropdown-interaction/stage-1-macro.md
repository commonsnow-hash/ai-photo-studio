# Stage 1: Macro Understanding

## 1. 项目定位

**AI Photo Studio** 是一个面向摄影师的智能修图工作站，提供完整的照片处理工作流：
- 智能选片（Culling）
- 照片去重（Arena对决）
- 照片精修（Retouching）
- AI调色（Color Grading）
- 批量工作流（Batch Workflow）

**技术栈**:
- Tailwind CSS v4.3.1（通过 CDN 加载）
- Vanilla JavaScript（无框架，模块化设计）
- Lucide Icons（图标库）
- localStorage + sessionStorage（数据持久化）

**文件结构**（与本次分析相关）:

```
js/
├── components/           # UI组件
│   ├── project-context.js    # 项目下拉组件 ⭐
│   ├── step-indicator.js     # 步骤指示器 ⭐
│   └── batch-panel.js        # 批量处理面板
├── modules/              # 业务模块
│   ├── project-manager.js    # 项目管理模块 ⭐
│   ├── workflow-engine.js    # 工作流引擎
│   ├── culling-engine.js     # 选片引擎
│   ├── arena-manager.js      # Arena管理器
│   ├── retouch-engine.js     # 精修引擎
│   └── color-engine.js       # 调色引擎
├── state-manager.js      # 全局状态管理 ⭐
├── data-bridge.js        # 跨页数据传递 ⭐
├── page-logic.js         # 页面交互逻辑 ⭐
├── mock-data.js          # Mock数据
└── ui-components.js      # UI组件库

pages/
├── projects.html         # 项目管理页
├── culling.html          # 选片页
├── arena.html            # Arena页
├── retouching.html       # 精修页
├── colorgrading.html     # 调色页
├── workflow.html         # 批量工作流页

css/
├── shell.css             # Shell布局样式 ⭐（包含header下拉样式）
├── components.css        # 共享组件样式
├── colors_and_type.css   # 设计系统
```

## 2. 核心架构图

```
┌──────────────────────────────────────────────────────────────────┐
│                        Header (Shell)                             │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │  ProjectContext Component                                    │ │
│  │  ├── project-context-trigger (显示当前项目名+状态)            │ │
│  │  ├── project-context-menu (下拉菜单)                         │ │
│  │  │   ├── recentProjectsList (最近5个项目)                    │ │
│  │  │   └── manageAllProjectsBtn (跳转projects.html)           │ │
│  │  └── 触发 projectchanged 事件 → 各页面响应                   │ │
│  └─────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌──────────────────────────────────────────────────────────────────┐
│                      Tab Navigation Bar                           │
│  [项目管理] [选片] [去重] [精修] [调色] [批量工作流]              │
│  shell-tab-bar (z-index: 40)                                     │
└──────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌──────────────────────────────────────────────────────────────────┐
│                    Step Indicator (工作流进度)                    │
│  StepIndicator Component (z-index: 30)                           │
│  [1 选片 ✓] → [2 去重 ✓] → [3 精修] → [4 调色] → [5 完成]        │
│  显示当前步骤 + 已完成步骤                                         │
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
│  │  └── subscribe()    │  │  ├── workflowImages   │              │
│  └──────────────────────┘  └──────────────────────┘              │
│                              │                                    │
│                              ▼                                    │
│  ┌──────────────────────────────────────────────────────────────┐│
│  │  DataBridge (跨页数据传递)                                   ││
│  │  ├── sessionStorage (临时数据)                              ││
│  │  ├── navigate(url, {keepKeys, fromStage, toStage})         ││
│  │  ├── restoreWorkflowState(stage)                           ││
│  │  └──────────────────────────────────────────────────────────┘│
└──────────────────────────────────────────────────────────────────┘
```

## 3. 关键文件解读

### 3.1 project-context.js (项目下拉组件)

**文件位置**: [js/components/project-context.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js)

**核心职责**:
- 在所有业务页面顶部显示当前项目上下文
- 提供快速项目切换下拉菜单
- 切换项目时触发 `projectchanged` 事件

**关键API**:
- `init()` - 初始化组件，订阅 ProjectManager 状态变化
- `updateDisplay()` - 更新当前项目名和状态显示
- `switchProject(projectId)` - 切换项目，应用设置，触发事件
- `renderRecentProjects()` - 渲染最近5个项目列表

**数据流**:
```
点击下拉按钮 → renderRecentProjects() → 用户选择项目
  → switchProject(projectId) → ProjectManager.setCurrentProject()
  → StateManager.applyProjectSettings(project)
  → dispatchEvent('projectchanged')
  → 各页面监听事件并响应
```

### 3.2 project-manager.js (项目管理模块)

**文件位置**: [js/modules/project-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js)

**核心职责**:
- 项目 CRUD 操作（创建、读取、更新、删除）
- 工作流进度管理（6个阶段：import/culling/arena/retouch/color/delivery）
- 项目状态管理（active/completed/archived/trashed）
- localStorage 持久化

**关键API**:
- `init()` - 从 localStorage 加载项目数据
- `createProject(data)` - 创建新项目
- `getCurrentProject()` - 获取当前项目
- `setCurrentProject(id)` - 设置当前项目
- `updateWorkflowProgress(id, stage, value)` - 更新工作流进度
- `subscribe(callback)` - 订阅状态变化

**Storage Keys**:
- `ai-studio-projects-v1` - 所有项目数据
- `ai-studio-current-project-v1` - 当前项目ID

### 3.3 state-manager.js (全局状态管理)

**文件位置**: [js/state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js)

**核心职责**:
- 统一管理各页面的业务状态（culling/arena/retouch/color/workflow）
- 工作流阶段图片数据管理（workflowImages）
- 跨页数据同步（通过 storage 事件）
- 项目设置应用

**关键API**:
- `init()` - 初始化状态，恢复持久化数据
- `get(path)` / `set(path, value)` - 状态读写
- `subscribe(path, callback)` - 状态订阅
- `applyProjectSettings(project)` - 应用项目设置到状态
- `getWorkflowImages(stage)` / `setWorkflowImages(stage, images)` - 跨页数据传递
- `enableCrossPageSync()` - 启用跨页同步

**状态结构**:
```javascript
{
  culling: { selectedPreset, selectRatio, images, stats },
  arena: { groups, currentGroupIndex, winners, losers, undoStack },
  retouch: { params, steps, compareMode },
  color: { algorithm, params, preset },
  workflow: { config, stages, stats, results },
  workflowImages: { culling: [], arena: [], retouch: [], color: [] },
  ui: { currentPage, toasts }
}
```

### 3.4 step-indicator.js (步骤指示器)

**文件位置**: [js/components/step-indicator.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/step-indicator.js)

**核心职责**:
- 显示工作流5个步骤：选片 → 去重 → 精修 → 调色 → 完成
- 标记当前步骤和已完成步骤
- 支持点击导航（可选）

**关键API**:
- `constructor({container, steps, currentStep, completedSteps, onStepClick})`
- `setCurrentStep(key)` - 设置当前步骤
- `markCompleted(key)` - 标记步骤完成
- `reset()` - 重置状态

**渲染位置**: 在各业务页面（retouching/culling/arena/colorgrading）顶部

### 3.5 data-bridge.js (跨页数据传递)

**文件位置**: [js/data-bridge.js](file:///Users/blacksheep/AI/AI-studio-demo/js/data-bridge.js)

**核心职责**:
- 统一跨页数据传递接口（sessionStorage + localStorage）
- 页面跳转时保留工作流数据
- 恢复目标页的工作流状态

**关键API**:
- `set(key, data, {persist})` / `get(key, fromPersist)` - 数据读写
- `navigate(url, {keepKeys, fromStage, toStage})` - 页面跳转
- `restoreWorkflowState(stage)` - 恢复工作流状态
- `setWorkflowImages(stage, images)` / `getWorkflowImages(stage)` - 工作流图片管理

**数据键映射**:
```
culling → cullingImages / colorGradedImages
arena → selectedImages
retouch → winners / retouchedImages
color → colorGradedImages
```

## 4. 页面Tab与下拉菜单的关系

**所有页面共享**:
- Header 中的 ProjectContext 下拉组件
- Tab 导航栏（跳转各业务页面）
- Footer 状态栏

**页面Tab顺序**:
1. 项目管理 (projects.html) - 项目CRUD、列表、详情
2. 智能选片 (culling.html) - 图片筛选、评分
3. 照片去重 (arena.html) - Arena对决、投票
4. 照片精修 (retouching.html) - AI精修、参数调整
5. AI调色 (colorgrading.html) - 调色算法、LUT生成
6. 批量工作流 (workflow.html) - 全流程自动化

**StepIndicator 与 Tab 的对应**:
- StepIndicator 显示的是**工作流进度**（选片→去重→精修→调色→完成）
- Tab 显示的是**功能页面**（包含项目管理页）

**层级关系**:
- Header (z-index: 100) - 最高层，下拉菜单不被遮挡
- Tab Bar (z-index: 40)
- StepIndicator (z-index: 30) - sticky定位

## 5. 宏观认知评分

| 检查项 | 状态 | 备注 |
|--------|------|------|
| 项目定位 | ✅ | 摄影师智能修图工作站 |
| 技术栈识别 | ✅ | Tailwind + Vanilla JS |
| 文件结构 | ✅ | 已扫描关键目录 |
| 核心架构图 | ✅ | 组件关系图已绘制 |
| 关键文件解读 | ✅ | 5个核心文件已分析 |
| 页面Tab关系 | ✅ | 6个页面Tab已说明 |

**评分**: 6/6 (100%)