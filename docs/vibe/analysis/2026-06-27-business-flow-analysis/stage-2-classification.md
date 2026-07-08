# Stage 2: 项目分类

## 项目类型判定

### 主类型: Web Frontend (前端网页应用)
**判定依据:**
- 纯 HTML/CSS/JavaScript 前端项目
- 使用 Tailwind CSS CDN 进行样式管理
- 无后端服务，所有处理在浏览器端完成
- 5个独立页面通过 URL 导航切换

### 次类型: Professional Tool (专业工具类)
**判定依据:**
- 面向摄影师的专业修图工具
- 信息密集型界面布局
- 多阶段工作流设计
- 精确的参数调节控件

## 已加载适配

### 前端设计知识库
- ✅ frontend-design - 美学指南、反模式表
- ✅ frontend-dev - 前端开发最佳实践
- ✅ web-design-guidelines - Web 界面设计规范

### 设计系统参考
- 暗色主题设计规范
- 专业工具信息密度设计
- 品牌设计令牌 (Design Tokens) 体系

## 项目特征文件验证

| 特征 | 存在 | 文件 |
|------|------|------|
| HTML 页面 | ✅ | pages/*.html (5个页面) |
| CSS 样式 | ✅ | colors_and_type.css, css/shell.css |
| JS 模块 | ✅ | js/modules/*.js (6个核心模块) |
| 状态管理 | ✅ | js/state-manager.js |
| 组件系统 | ✅ | js/components/*.js |
| 设计令牌 | ✅ | colors_and_type.css (CSS变量) |
| Mock 数据 | ✅ | js/mock-data.js |
| 工作流引擎 | ✅ | js/modules/workflow-engine.js |

## 分析维度配置

由于是前端专业工具项目，重点分析维度：
1. **业务流程** - 5个功能模块的输入/处理/输出
2. **数据流** - 图片数据在各模块间的传递机制
3. **状态管理** - StateManager + sessionStorage + DataBridge
4. **模块依赖** - 各 JS 模块的调用关系
5. **闭环路径** - 从选片到最终输出的完整用户旅程
6. **UI 组件** - 可复用组件的设计与使用
7. **设计质量** - 界面设计一致性与可用性
