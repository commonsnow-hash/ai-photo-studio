# Stage 2: Classification — 项目分类和适配加载

> **Run ID:** 2026-06-28-batch-workflow
> **产出:** 项目类型 + 已加载 adaptations
> **关联:** [Stage 1](stage-1-macro.md)

---

## 1. 项目类型判定

### 1.1 判定依据

根据 Stage 1 宏观分析，检测到以下特征文件：

| 特征 | 证据 | 类型 |
|------|------|------|
| `pages/*.html` | 7个HTML页面，多页应用 | ✅ Web Frontend |
| `css/*.css` | 样式文件 | ✅ Web Frontend |
| `js/modules/*.js` | 独立JS模块 | ✅ Web Frontend |
| `workflow-engine.js` | 批量流水线 | ✅ 含有工作流自动化 |
| `state-manager.js` | 状态管理 | ✅ 含有状态机 |
| `FileManager` | 文件夹选择 | ✅ 含有本地文件访问 |
| 无后端API | 纯前端项目 | ✅ SaaS类(无后端) |

### 1.2 项目类型

**主类型: Web Frontend (前端Web应用)**
- 特征: HTML/CSS/JS 多页应用
- 入口: `pages/projects.html`
- 架构: IIFE 模块化 + Canvas 渲染

**次类型: Workflow Automation (工作流自动化)**
- 特征: P0-P6 批量流水线
- 配置: enableArena/enableRetouch/enableColor 开关

### 1.3 项目子类型

**桌面类 Web 应用 (Desktop-class Web App)**
- 使用 File System Access API
- 支持 webkitdirectory 文件夹选择
- 类似桌面应用的文件操作体验

---

## 2. Adaptation 加载

根据项目类型，加载以下 adaptations：

### 2.1 主类型 Adaptation: web.md

```json
{
  "type": "web",
  "adaptations": [
    "多页应用路由",
    "状态持久化策略",
    "Canvas渲染优化",
    "文件系统API适配"
  ]
}
```

### 2.2 工作流自动化 Adaptation

```json
{
  "type": "workflow-automation",
  "adaptations": [
    "批量流水线架构",
    "阶段状态机",
    "进度追踪",
    "可配置开关设计"
  ]
}
```

---

## 3. 设计 Skill 知识库

根据 Web Frontend 类型，加载以下设计 skill 作为知识库引用：

| Skill | 用途 |
|-------|------|
| `frontend-design` | 美学指南、反模式表 |
| `frontend-dev` | 前端开发最佳实践 |
| `frontend-ui-engineering` | UI组件架构 |

---

## 4. 分析维度确认

### 7+1 维度清单

| # | 维度 | 优先级 | 分析深度 |
|---|------|--------|---------|
| 1 | 架构与模块边界 | P0 | Deep |
| 2 | 业务流程与决策点 | P0 | Deep |
| 3 | 状态管理与数据流 | P0 | Deep |
| 4 | UI组件与交互模式 | P1 | Medium |
| 5 | 横向增强功能 | P1 | Medium |
| 6 | 异常处理与错误恢复 | P1 | Medium |
| 7 | 性能与优化 | P2 | Shallow |
| 8 | 设计质量评估 | P1 | Medium |

**条件触发维度 8:** Web Frontend 项目，触发 `frontend-design` skill 检查清单

---

## 5. Stage 2 评分

**评分:** (5/5) × 100 = 100%

| 检查项 | 状态 |
|--------|------|
| 项目类型判定正确 | ✅ Web Frontend + Workflow Automation |
| 特征文件验证 | ✅ 7 HTML + 25+ JS modules |
| adaptation 加载 | ✅ web.md + workflow-adaptations |
| 设计 skill 加载 | ✅ frontend-design/dev/ui-engineering |
| 7+1 维度确认 | ✅ 8个维度清单 |

**下一步:** 进入 Stage 3 Deep Analysis
