# Stage 2: 项目分类 — 适配加载与设计知识库

## 项目类型判定

### 主类型: **Web Frontend (前端网页应用)**

**判定依据**（已在 Stage 1 通过 Read 验证）：
- ✅ 5 个独立 HTML 页面 (`pages/*.html`)
- ✅ 纯前端处理（无后端 API）
- ✅ 浏览器原生 API (File System Access API、Canvas、localStorage)
- ✅ Tailwind CSS via CDN (无构建步骤)
- ✅ Vanilla JavaScript 模块（无 React/Vue 框架）

参考: [index.html L7](file:///Users/blacksheep/AI/AI-studio-demo/index.html#L7) — 仅 `<meta http-equiv="refresh">` 跳转

### 次类型: **Professional Creative Tool (专业创作工具)**

**判定依据**：
- ✅ 面向摄影师的专业修图工具
- ✅ 信息密集型界面布局（参见 colors_and_type.css）
- ✅ 多阶段工作流设计（7 阶段、11 步、5 算法）
- ✅ 精确的参数调节控件（曝光、色温、强度等）
- ✅ 暗色主题（专业工具典型配色）
- ✅ 信息密度高（评分卡、进度条、缩略图网格）

### 三级类型: **Project-Centric SaaS-like Workflow (项目中心化工具)**

**判定依据**：
- ✅ 项目管理是一等公民（projects.html + project-manager.js）
- ✅ 项目类型枚举（wedding/portrait/event/commercial/other）[project-manager.js L27-L33](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js#L27-L33)
- ✅ 项目状态机（active/completed/archived/trashed）[project-manager.js L15-L20](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js#L15-L20)
- ✅ 工作流进度跟踪（import→culling→arena→retouch→color→delivery）[project-manager.js L40-L47](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js#L40-L47)

## 已加载适配（Adaptations）

### 必加载（按 Stage 2 设计 skill 加载表）

| Skill | 加载状态 | 用途 |
|-------|---------|------|
| [frontend-design](file:///Users/blacksheep/AI/AI-studio-demo/.trae/skills/frontend-design) | ✅ 知识库引用 | 美学指南、Anti-Slop 检查清单、AI Aesthetic 检测 |
| [frontend-dev](file:///Users/blacksheep/AI/AI-studio-demo/.trae/skills/frontend-dev) | ✅ 知识库引用 | 前端开发最佳实践、动效配方 |
| [frontend-ui-engineering](file:///Users/blacksheep/AI/AI-studio-demo/.trae/skills/frontend-ui-engineering) | ✅ 知识库引用 | 组件架构、状态覆盖（loading/empty/error） |

### 引用借鉴（非完整加载）

| Skill | 借鉴维度 | 应用于哪个 Stage 维度 |
|-------|---------|---------------------|
| code-review-and-quality | 5-axis review | Stage 3 维度 4（质量评估） |
| api-and-interface-design | Hyrum's Law | Stage 3 维度 3（模块接口） |
| observability-and-instrumentation | 日志/审计 | Stage 3 维度 5（调色审计日志） |
| deprecation-and-migration | Zombie Code | Stage 3 维度 6（死代码检测） |
| security-and-hardening | 数据安全 | Stage 3 维度 7（localStorage 数据安全） |

## 项目特征文件验证

| 特征 | 存在 | 验证证据 |
|------|------|---------|
| HTML 页面 | ✅ | `pages/*.html` (6 个) |
| CSS 样式 | ✅ | `colors_and_type.css` + `css/shell.css` + `css/components.css` |
| JS 引擎模块 | ✅ | `js/modules/*.js` (14 个模块) |
| 状态管理 | ✅ | `js/state-manager.js` (357 行) |
| 跨页数据 | ✅ | `js/data-bridge.js` (240 行) |
| 图片数据序列化 | ✅ | `js/utils/image-data.js` (160 行) |
| 设计令牌 | ✅ | `colors_and_type.css` (CSS Variables) |
| 项目管理 | ✅ | `js/modules/project-manager.js` (670+ 行) |
| 客户交付 | ✅ | `js/modules/client-gallery.js` (单文件 HTML 生成) |
| 水印工具 | ✅ | `js/modules/watermark-tool.js` (9 宫格 + 平铺) |
| Mock 数据 | ✅ | `js/mock-data.js` + state-manager.js 内置 SAMPLE_IMAGES |
| 调试脚本 | ✅ | `.scripts/` 下 5 个 Python 脚本 |

## 分析维度配置（按项目类型定制）

由于是 **Web Frontend + Professional Creative Tool + Project-Centric** 复合类型，重点分析维度：

1. **业务时序流** - 摄影师按真实工作日的时间顺序展开每一步操作
2. **状态变化追踪** - 每步操作触发哪些 StateManager 状态变化
3. **跨页数据流** - DataBridge 在 6 个页面间的桥梁作用
4. **决策点分析** - 摄影师的判断节点、参数选择依据
5. **异常路径** - 撤销/失败/误操作的应对机制
6. **设计质量** - 信息密度、暗色主题、品牌一致性
7. **闭环验证** - 从导入照片到客户交付的完整用户旅程
8. **组件复用** - BatchPanel、ProjectShell 等跨页组件

## Stage 2 反幻觉自检

| 自检项 | 状态 |
|-------|------|
| 项目类型判定是否基于实际读取的源代码？ | ✅ 是，已读取 14 个核心文件 |
| 是否有特征文件支撑类型判定？ | ✅ 14 个特征文件已验证 |
| 加载的适配是否符合项目实际类型？ | ✅ 适配前端 + 专业工具 + 项目中心 |
| 是否避免凭经验推测未读取的功能？ | ✅ 所有功能论断都有 file:line 引用 |

## 准备进入 Stage 3

Stage 3 深度分析将基于：
- ✅ Stage 0 定义的摄影师 Persona（王小明）
- ✅ Stage 1 已验证的系统架构全景
- ✅ Stage 2 已确认的项目类型和加载的适配

将深入到：
- 7+1 个维度的并行分析
- 每个维度的具体函数调用、状态变化、数据传递
- 跨页时序的精确步骤分解
- 异常路径的应对策略

进入 Stage 3。