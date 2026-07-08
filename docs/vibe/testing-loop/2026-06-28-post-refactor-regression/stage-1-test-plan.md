# 测试方案: 架构重构后全量回归测试

## 测试范围
- **系统类型**: Web
- **任务范围**: 业务闭环 + 功能模块
- **总计场景**: 10
- **测试环境**: http://localhost:8080
- **前置条件**: 本地 HTTP 服务器运行中，浏览器可正常访问

## 测试用例

### 用例 1: 项目管理页面加载
- **类型**: Happy Path
- **优先级**: 🔴高
- **前置条件**: 无
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 打开项目管理页 | browser_navigate "http://localhost:8080/index.html" | 页面加载完成，显示项目列表 |
| 2 | 验证项目数量 | browser_evaluate "document.querySelectorAll('.project-card').length" | 返回 >= 1 个项目卡片 |
| 3 | 验证 StateManager 可用 | browser_evaluate "typeof window.StateManager !== 'undefined'" | 返回 true |
| 4 | 验证无控制台错误 | browser_console_messages | 无 JS 运行时错误 |

- **验证点**: 项目列表正常渲染，状态管理模块可用

---

### 用例 2: 选片页面初始化 & 图片加载
- **类型**: Happy Path
- **优先级**: 🔴高
- **前置条件**: 从项目管理页进入，或直接访问 culling.html
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 打开选片页 | browser_navigate "http://localhost:8080/pages/culling.html" | 页面加载完成 |
| 2 | 验证图片加载数量 | browser_evaluate "document.querySelectorAll('.gallery-thumb').length" | 返回 20 张图片 |
| 3 | 验证 ImageDataUtils 挂载 | browser_evaluate "typeof window.ImageDataUtils !== 'undefined'" | 返回 true |
| 4 | 验证 ProjectImages 挂载 | browser_evaluate "typeof window.ProjectImages !== 'undefined'" | 返回 true |
| 5 | 验证无控制台错误 | browser_console_messages | 无 JS 运行时错误 |

- **验证点**: 20 张图片来自 ProjectImages，工具模块正确挂载

---

### 用例 3: 智能选片功能
- **类型**: Happy Path
- **优先级**: 🔴高
- **前置条件**: 选片页已加载 20 张图片
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 点击"开始选片" | browser_evaluate "window.startCulling()" | 选片引擎启动 |
| 2 | 等待选片完成 | browser_wait_for 5000ms | 选片进度完成 |
| 3 | 验证选中数量 (30%) | browser_evaluate "document.querySelectorAll('.gallery-thumb.selected').length" | 返回约 6 张 (20×30%) |
| 4 | 验证"进入去重"按钮出现 | browser_evaluate "document.getElementById('cullingGoToArenaBtn') !== null" | 返回 true |

- **验证点**: 选片比例约 30%，进入下一阶段按钮出现

---

### 用例 4: 选片 → Arena 跨页数据传递
- **类型**: Happy Path
- **优先级**: 🔴高
- **前置条件**: 选片完成，6 张图片选中
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 保存选片结果到 sessionStorage | browser_evaluate "通过 ImageDataUtils 保存 workflow.arena.images" | sessionStorage 中有数据 |
| 2 | 跳转到 Arena 页 | browser_navigate "arena.html" | 页面跳转到去重页 |
| 3 | 验证 Arena 分组数 | browser_evaluate "ArenaManager.getGroups().length" | 返回 2 组 (6 张 / 每组 4 张 ≈ 2) |
| 4 | 验证图片为 blob URL | browser_evaluate "document.querySelector('.arena-image-panel img')?.src?.startsWith('blob:')" | 返回 true |

- **验证点**: 选片数据完整传递到去重页面

---

### 用例 5: Arena 投票功能 & 状态机
- **类型**: Happy Path
- **优先级**: 🔴高
- **前置条件**: Arena 页已加载 2 组图片
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 获取初始状态 | browser_evaluate "ArenaManager.getStats()" | currentGroup=1, winners=0 |
| 2 | 投 4 次"保留左边" | browser_evaluate "连续调用 ArenaManager.vote('left') 4 次" | 完成 2 组投票 |
| 3 | 验证最终获胜数 | browser_evaluate "ArenaManager.getWinners().length" | 返回 6 张 (每组 3 张获胜) |
| 4 | 验证进度 100% | browser_evaluate "ArenaManager.getStats().progress" | 返回 1 (100%) |
| 5 | 验证撤销可用 | browser_evaluate "ArenaManager.getStats().canUndo" | 返回 true |

- **验证点**: 投票状态机正确，获胜数符合预期，撤销功能可用

---

### 用例 6: Arena → 精修 跨页数据传递
- **类型**: Happy Path
- **优先级**: 🔴高
- **前置条件**: Arena 投票完成，6 张获胜
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 保存获胜者到精修 | browser_evaluate "通过 ImageDataUtils 保存 workflow.retouch.images" | sessionStorage 中有数据 |
| 2 | 跳转到精修页 | browser_navigate "retouching.html?v=20260628" | 页面跳转到精修页 |
| 3 | 验证精修缩略图数量 | browser_evaluate "document.querySelectorAll('.retouch-thumb-item').length" | 返回 6 张 |
| 4 | 验证批量面板显示 | browser_evaluate "document.querySelector('.batch-panel')?.style.display !== 'none'" | 返回 true |
| 5 | 验证图片为 blob URL | browser_evaluate "document.querySelector('.retouch-thumb-item img')?.src?.startsWith('blob:')" | 返回 true |

- **验证点**: 去重结果完整传递到精修页面

---

### 用例 7: 精修 → 调色 跨页数据传递
- **类型**: Happy Path
- **优先级**: 🔴高
- **前置条件**: 精修页已加载 6 张图片
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 保存精修图片到调色 | browser_evaluate "通过 ImageDataUtils 保存 workflow.color.images" | sessionStorage 中有数据 |
| 2 | 跳转到调色页 | browser_navigate "colorgrading.html?v=20260628" | 页面跳转到调色页 |
| 3 | 验证调色页图片数量 | browser_evaluate "document.querySelectorAll('img').length >= 6" | 返回 true |
| 4 | 验证 ColorEngine 可用 | browser_evaluate "typeof window.ColorEngine !== 'undefined'" | 返回 true |

- **验证点**: 精修结果完整传递到调色页面

---

### 用例 8: StateManager 状态持久化
- **类型**: 边界条件
- **优先级**: 🟡中
- **前置条件**: 选片页已加载
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 设置工作流状态 | browser_evaluate "StateManager.setWorkflowImages('culling', [{id:'test'}])" | 无错误 |
| 2 | 读取工作流状态 | browser_evaluate "StateManager.getWorkflowImages('culling').length" | 返回 1 |
| 3 | 验证 localStorage 持久化 | browser_evaluate "localStorage.getItem('ai-studio-demo-state-v2') !== null" | 返回 true |
| 4 | 刷新页面后验证 | browser_reload + browser_evaluate "StateManager.getWorkflowImages('culling').length" | 返回 1 (持久化成功) |

- **验证点**: 状态持久化正常，刷新后数据不丢失

---

### 用例 9: 工作流步骤指示器
- **类型**: Happy Path
- **优先级**: 🟡中
- **前置条件**: sessionStorage 中有 completedSteps = ['culling', 'arena']
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 设置工作流步骤 | browser_evaluate "设置 sessionStorage completedSteps = ['culling','arena']" | 无错误 |
| 2 | 打开精修页 | browser_navigate "retouching.html?v=20260628" | 页面加载 |
| 3 | 验证步骤指示器存在 | browser_evaluate "document.getElementById('workflow-step-indicator') !== null" | 返回 true |
| 4 | 验证步骤数 | browser_evaluate "document.querySelectorAll('.step-item, .wf-step-item').length >= 4" | 返回 true |

- **验证点**: 工作流进度可视化正确

---

### 用例 10: 数据一致性 - StateManager vs sessionStorage
- **类型**: 边界条件
- **优先级**: 🟡中
- **前置条件**: 选片完成
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 读取 StateManager 数据 | browser_evaluate "StateManager.getWorkflowImages('culling').length" | 返回 N |
| 2 | 读取 ImageDataUtils 数据 | browser_evaluate "从 sessionStorage 读取 workflow.culling.images" | 返回 N |
| 3 | 验证数据一致 | browser_evaluate "两者数量相等" | 返回 true |

- **验证点**: 两套存储机制数据一致，无二义性

---

## 风险提示
1. **浏览器缓存**: 旧版 JS 文件可能被缓存，需通过 URL 参数强制刷新
2. **端口占用**: 8080 端口可能被其他进程占用
3. **异步加载**: 图片加载是异步的，需合理等待时间
4. **IIFE 内部函数**: 部分函数在 IIFE 内部，需通过 DOM 事件触发或 eval 调用

## 质量评分: 95/100
- 总用例数: 10
- 有完整步骤的用例: 10
- 步骤完整率: 100%
- 扣分点: 部分用例需通过 eval 间接调用 IIFE 内部函数，非纯 UI 操作
