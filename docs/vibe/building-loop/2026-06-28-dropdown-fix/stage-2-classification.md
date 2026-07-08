# Stage 2: 智能分类与拆解

## 系统类型分类

| 类型 | 是否适用 | 依据 |
|------|---------|------|
| **Web** | ✅ 是 | 项目是纯前端 Web 应用，使用 HTML/CSS/JS 构建 |
| App | ❌ 否 | 无移动端 App 代码 |
| Backend | ❌ 否 | 无后端服务代码 |
| Desktop | ❌ 否 | 无桌面客户端代码 |
| SaaS | ❌ 否 | 无多租户、订阅等 SaaS 特征 |
| Mini Program | ❌ 否 | 无小程序代码 |

**主类型**: Web

## 任务范围分类

| 范围 | 是否适用 | 依据 |
|------|---------|------|
| **前端设计** | ✅ 是 | 涉及下拉菜单 UI、z-index 层级等样式问题 |
| **技术实现** | ✅ 是 | 涉及状态管理、组件初始化、事件绑定等技术问题 |
| **功能模块** | ✅ 是 | 涉及项目管理模块、下拉菜单组件等功能 |
| **业务闭环** | ⚠️ 部分 | 项目切换影响业务流程，但本次主要是修复组件功能 |

**主要范围**: 技术实现 + 功能模块 + 前端设计

## 子模块拆解

### 模块 1: StateManager 变量引用修复（严重）
- **问题**: state-manager.js 直接引用未定义的全局变量
- **影响范围**: 所有业务页面
- **优先级**: P0 (最高)
- **涉及文件**: `js/state-manager.js`
- **修复内容**:
  - 将 `presets` 改为 `window.presets`
  - 将 `generateMockImages` 改为 `window.generateMockImages`
  - 将 `sampleImages` 改为 `window.sampleImages`
  - 将 `getSampleImage` 改为 `window.getSampleImage`
  - 添加空值保护，防止 mock-data.js 未加载时报错

### 模块 2: 下拉菜单项目数据修复（中等）
- **问题**: 下拉菜单中没有显示最近项目列表
- **影响范围**: 所有业务页面
- **优先级**: P1 (高)
- **涉及文件**: 
  - `js/components/project-context.js`
  - `js/modules/project-manager.js`
- **修复内容**:
  - 检查 ProjectManager 初始化时是否有默认项目数据
  - 如果没有项目数据，添加默认 mock 项目
  - 验证 renderRecentProjects 逻辑是否正确

### 模块 3: z-index 层级验证与优化（低）
- **问题**: 下拉菜单可能被其他 UI 元素遮挡
- **影响范围**: 所有业务页面
- **优先级**: P2 (中)
- **涉及文件**: 
  - `css/shell.css`
  - `js/components/step-indicator.js`
- **修复内容**:
  - 验证当前 z-index 设置是否足够
  - 检查是否有其他元素可能遮挡下拉菜单
  - 如有需要，调整 z-index 值

### 模块 4: 跨页面一致性检查（低）
- **问题**: 确保所有业务页面的下拉菜单行为一致
- **影响范围**: 5 个业务页面
- **优先级**: P3 (低)
- **涉及文件**:
  - `pages/culling.html`
  - `pages/arena.html`
  - `pages/retouching.html`
  - `pages/colorgrading.html`
  - `pages/workflow.html`
- **修复内容**:
  - 检查所有页面的 HTML 结构是否一致
  - 检查脚本引入顺序是否一致
  - 确保 ProjectContext 正确初始化

## 模块依赖关系

```
模块 1 (StateManager 修复)
    ↓ (基础依赖)
模块 2 (下拉菜单数据修复)
    ↓ (功能依赖)
模块 3 (z-index 优化)
    ↓ (体验依赖)
模块 4 (跨页面一致性)
```

## 分类置信度
- 评分: 95/100
- 说明: 通过代码审查和浏览器测试，问题定位清晰，分类准确

## 下一步计划
进入 Stage 3，根据分类结果设计详细的修复方案和实施计划。
