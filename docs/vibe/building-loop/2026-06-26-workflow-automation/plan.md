# Workflow Automation Plan

## 实施阶段

### Phase 1：核心价值 — 一键工作流（2.5-3 天）

#### 任务 1.1：创建 FileManager 模块
- **文件**：`js/modules/file-manager.js`
- **内容**：
  - 文件夹选择（input webkitdirectory）
  - 拖拽上传处理
  - 图片文件过滤
  - ObjectURL 预览生成
  - 内存管理（及时释放）
- **验收**：能选择文件夹并显示图片预览网格

#### 任务 1.2：增强 WorkflowEngine
- **文件**：`js/modules/workflow-engine.js`
- **内容**：
  - 7 阶段流水线（scan/cull/arena/decode/retouch/color/render）
  - 状态机管理（IDLE/RUNNING/PAUSED/COMPLETED/ERROR）
  - 进度追踪（总进度 + 各阶段进度）
  - 回调系统（onProgress/onStageChange/onComplete/onError）
  - 暂停/继续/停止控制
  - 调用各子引擎（CullingEngine/ArenaManager/RetouchEngine/ColorEngine）
  - 结果汇总
- **验收**：能跑完 7 阶段，状态和进度正确更新

#### 任务 1.3：重设计工作流页面
- **文件**：`pages/workflow.html` + `js/page-logic.js`
- **内容**：
  - 文件夹选择区域 UI
  - 阶段进度条（7 阶段横向进度）
  - 当前阶段详情（进度条 + 统计）
  - 实时预览网格（缩略图 + 状态标记）
  - 统计面板（耗时、速度、成功/失败）
  - 控制按钮（开始/暂停/继续/停止/重新开始）
  - 完成结果展示
- **验收**：UI 完整，状态切换正确

#### 任务 1.4：集成测试
- 端到端测试：选文件夹 → 一键运行 → 查看结果
- 测试各种状态切换（暂停/继续/停止/重新开始）
- 测试大量图片（50+ 张）的性能
- 修复发现的 bug

---

### Phase 2：页面间自动流转（1.2 天）

#### 任务 2.1：创建 Navigation 模块
- **文件**：`js/navigation.js`
- **内容**：
  - 页面路径映射
  - navigateTo(page, data) 方法
  - getNavData(page) 方法
  - sessionStorage 数据传递
- **验收**：能跨页面传递数据

#### 任务 2.2：选片 → Arena 自动跳转
- **文件**：`js/page-logic.js` + `js/modules/culling-engine.js`
- **内容**：
  - CullingEngine 增加完成回调
  - 选片完成后显示 Toast
  - 1.5 秒后自动跳转到 Arena 页
  - Arena 页接收选片结果数据
- **验收**：选片完成自动跳 Arena

#### 任务 2.3：Arena → 精修自动跳转
- **文件**：`js/page-logic.js` + `js/modules/arena-manager.js`
- **内容**：
  - ArenaManager 增加完成回调
  - 擂台完成后显示 Toast
  - 1.5 秒后自动跳转到精修页
  - 精修页接收胜出图片
- **验收**：擂台完成自动跳精修

#### 任务 2.4：精修 → 调色自动跳转
- **文件**：`js/page-logic.js` + `js/modules/retouch-engine.js`
- **内容**：
  - RetouchEngine 增加批量完成回调
  - 精修完成后显示 Toast
  - 自动跳转到调色页
- **验收**：精修完成自动跳调色

#### 任务 2.5：各页面导航栏
- **文件**：各页面 HTML
- **内容**：
  - 增加「上一步/下一步」按钮
  - 显示当前进度位置
- **验收**：能手动前后跳转

---

## 里程碑

| 里程碑 | 说明 | 验收标准 |
|--------|------|---------|
| M1 | FileManager 完成 | 能选择文件夹并显示预览 |
| M2 | WorkflowEngine 完成 | 能模拟跑完 7 阶段 |
| M3 | 工作流页面 UI 完成 | 界面完整，状态切换正确 |
| M4 | Phase 1 完成 | 一键工作流端到端可用 |
| M5 | Phase 2 完成 | 页面间自动流转可用 |

## 风险与缓解

| 风险 | 影响 | 缓解措施 |
|------|------|---------|
| 大量图片内存占用 | 浏览器卡顿/崩溃 | 限制预览数量、及时释放 ObjectURL、虚拟滚动 |
| RAW 格式无法显示 | 用户体验差 | 显示占位图标 + 文件信息 |
| 模拟效果不够真实 | Demo 感太强 | 增加随机延迟、非匀速进度、真实 Canvas 处理 |
| 页面刷新状态丢失 | 用户体验差 | localStorage 持久化关键状态 |
