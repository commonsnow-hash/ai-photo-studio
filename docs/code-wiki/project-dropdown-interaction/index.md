# 项目下拉菜单交互系统 Wiki

> **30秒快速了解**: Header中的ProjectContext下拉菜单是全局状态切换枢纽，支持快速切换项目并自动应用预设配置。切换时触发`projectchanged`事件，StateManager同步状态，各业务页面响应并更新UI。StepIndicator显示工作流5步进度（选片→去重→精修→调色→完成），与Tab导航协同形成完整业务闭环。

## 文档导航

| 文档 | 内容 | 阅读时间 |
|------|------|---------|
| [01-architecture.md](01-architecture.md) | 系统架构图、组件关系 | 3分钟 |
| [02-project-context.md](02-project-context.md) | ProjectContext组件详解 | 5分钟 |
| [03-state-management.md](03-state-management.md) | 状态管理、跨页数据流 | 8分钟 |
| [04-business-closed-loop.md](04-business-closed-loop.md) | 完整业务流程闭环 | 10分钟 |
| [05-api-reference.md](05-api-reference.md) | API参考手册 | 5分钟 |

## 核心文件索引

| 文件 | 路径 | 职责 |
|------|------|------|
| ProjectContext | [js/components/project-context.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js) | 项目下拉组件 |
| ProjectManager | [js/modules/project-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js) | 项目CRUD、工作流进度 |
| StateManager | [js/state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js) | 全局状态、跨页同步 |
| DataBridge | [js/data-bridge.js](file:///Users/blacksheep/AI/AI-studio-demo/js/data-bridge.js) | 跨页数据传递 |
| StepIndicator | [js/components/step-indicator.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/step-indicator.js) | 工作流进度指示器 |
| shell.css | [css/shell.css](file:///Users/blacksheep/AI/AI-studio-demo/css/shell.css) | Header/Tab样式 |

## 运行方式

无需构建，直接打开HTML文件：
```bash
# 启动本地服务器
python3 -m http.server 8090

# 打开浏览器
http://localhost:8090/pages/projects.html
```

## 关键概念速查

| 概念 | 说明 |
|------|------|
| `projectchanged`事件 | 项目切换时触发的全局事件 |
| `workflowImages` | 跨页传递的工作流图片数据 |
| `z-index层级` | Header(100) > Tab(40) > StepIndicator(30) |
| `applyProjectSettings` | 将项目预设应用到StateManager |
| `restoreWorkflowState` | 从上一阶段恢复工作流数据 |

---

*生成时间: 2026-06-28*  
*分析ID: 2026-06-28-project-dropdown-interaction*