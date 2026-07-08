# Stage 1: 测试方案设计

**Run ID**: 2026-06-28-project-dropdown-full-test

**测试目标**: 验证顶部导航栏项目下拉菜单与各页面Tab功能的互动机制、技术实现和业务流程闭环

**系统类型**: Web（前端多页面应用）

**任务范围**: 业务闭环 + 功能模块 + 技术实现

---

## 测试用例清单

### TC-01: 项目下拉菜单显示与隐藏

**优先级**: 🔴 高  
**前置条件**: 浏览器已打开 retouching.html 页面

**操作步骤**:
1. 打开 http://localhost:8090/pages/retouching.html?v=test1
2. 点击左上角"未选择项目 请选择"下拉按钮
3. 观察下拉菜单是否显示
4. 点击页面其他区域
5. 观察下拉菜单是否隐藏

**预期结果**:
- 点击下拉按钮后，菜单从上方滑入显示（含"最近项目"、"管理所有项目"）
- 点击外部区域后，菜单淡出隐藏
- 菜单显示位置正确，不被其他元素遮挡

---

### TC-02: 下拉菜单 z-index 层级验证

**优先级**: 🔴 高  
**前置条件**: 页面已加载，StepIndicator 可见

**操作步骤**:
1. 打开 retouching.html 页面
2. 点击项目下拉按钮展开菜单
3. 截图验证菜单与 StepIndicator 的层级关系
4. 用 JS 检查各元素 z-index 值：
   - header: `getComputedStyle(document.querySelector('.shell-header')).zIndex`
   - step-indicator: `getComputedStyle(document.querySelector('.step-indicator')).zIndex`
   - project-context-menu: `getComputedStyle(document.querySelector('.project-context-menu')).zIndex`

**预期结果**:
- Header z-index >= 100
- StepIndicator z-index = 30
- 下拉菜单 z-index = 200
- 视觉上菜单完整显示，不被 StepIndicator 遮挡

---

### TC-03: 最近项目列表渲染

**优先级**: 🟡 中  
**前置条件**: localStorage 中有至少 1 个项目

**操作步骤**:
1. 打开 projects.html
2. 创建一个测试项目（如"测试项目A"）
3. 跳转至 retouching.html
4. 点击下拉按钮
5. 检查最近项目列表是否包含"测试项目A"

**预期结果**:
- 最近项目列表最多显示 5 个项目
- 项目按更新时间降序排列
- 每个项目显示名称和状态

---

### TC-04: 项目切换功能

**优先级**: 🔴 高  
**前置条件**: localStorage 中有至少 2 个项目

**操作步骤**:
1. 打开 projects.html
2. 创建"测试项目A"和"测试项目B"
3. 点击"测试项目A"设为当前项目
4. 跳转至 retouching.html
5. 点击下拉按钮，选择"测试项目B"
6. 观察是否触发 projectchanged 事件
7. 检查 header 显示的项目名是否更新

**预期结果**:
- 切换后 header 显示新项目名称
- 触发 projectchanged CustomEvent
- Toast 提示"已切换到项目: 测试项目B"
- StateManager 状态同步更新

---

### TC-05: 项目切换后预设应用

**优先级**: 🟡 中  
**前置条件**: 两个项目有不同的选片预设

**操作步骤**:
1. 打开 culling.html
2. 确认当前项目的选片预设
3. 切换到另一个预设不同的项目
4. 检查选片预设是否自动切换
5. 检查选片比例是否更新

**预期结果**:
- 切换项目后，选片预设自动应用
- 选片比例滑块值更新
- 页面内容根据新项目配置刷新

---

### TC-06: StepIndicator 步骤显示

**优先级**: 🟡 中  
**前置条件**: 页面已加载

**操作步骤**:
1. 打开 culling.html
2. 检查 StepIndicator 是否显示"1 选片"为当前步骤
3. 打开 arena.html
4. 检查 StepIndicator 是否显示"1 ✓ 2 去重"
5. 打开 retouching.html
6. 检查 StepIndicator 是否显示"1 ✓ 2 ✓ 3 精修"
7. 打开 colorgrading.html
8. 检查 StepIndicator 是否显示"1 ✓ 2 ✓ 3 ✓ 4 调色"

**预期结果**:
- 每个页面对应的步骤高亮显示
- 已完成步骤显示勾选标记
- 步骤顺序正确：选片→去重→精修→调色→完成

---

### TC-07: StepIndicator 点击导航

**优先级**: 🟡 中  
**前置条件**: 在 retouching.html 页面

**操作步骤**:
1. 打开 retouching.html
2. 点击 StepIndicator 中的"选片"步骤
3. 检查是否跳转到 culling.html
4. 返回 retouching.html
5. 点击"调色"步骤
6. 检查是否跳转到 colorgrading.html

**预期结果**:
- 点击已完成步骤可跳转到对应页面
- 点击当前步骤无跳转（或无变化）
- 跳转后页面正确加载

---

### TC-08: Tab 导航栏切换

**优先级**: 🔴 高  
**前置条件**: 任意页面已加载

**操作步骤**:
1. 打开 culling.html
2. 点击顶部 Tab "照片精修"
3. 检查是否跳转到 retouching.html
4. 点击 Tab "批量工作流"
5. 检查是否跳转到 workflow.html
6. 点击 Tab "项目管理"
7. 检查是否跳转到 projects.html

**预期结果**:
- 所有 Tab 点击后正确跳转
- 当前页面对应的 Tab 高亮显示
- 跳转后页面正常加载

---

### TC-09: 跨页数据传递 - 选片到 Arena

**优先级**: 🔴 高  
**前置条件**: culling.html 中有选片结果

**操作步骤**:
1. 打开 culling.html
2. 选择文件夹（或 mock 数据）
3. 设置选片比例，生成选片结果
4. 保存 workflowImages.culling
5. 点击跳转 Arena（或通过 DataBridge.navigate）
6. 在 arena.html 中检查是否加载了选片结果

**预期结果**:
- Arena 页面正确加载选片结果图片
- StateManager.workflowImages.arena 有数据
- 图片数量与选片结果一致

---

### TC-10: 跨页数据传递 - Arena 到精修

**优先级**: 🔴 高  
**前置条件**: arena.html 中有胜出图片

**操作步骤**:
1. 打开 arena.html（已加载选片结果）
2. 完成几组 Arena 对决
3. 保存 winners 到 workflowImages.arena
4. 跳转至 retouching.html
5. 检查精修页是否加载了胜出图片

**预期结果**:
- 精修页正确加载 Arena 胜出图片
- StateManager.workflowImages.retouch 有数据
- 图片数量与胜出数量一致

---

### TC-11: DataBridge restoreWorkflowState

**优先级**: 🟡 中  
**前置条件**: sessionStorage 中有各阶段数据

**操作步骤**:
1. 在 culling.html 设置 cullingImages 到 sessionStorage
2. 跳转至 arena.html
3. 调用 DataBridge.restoreWorkflowState('arena')
4. 检查返回值是否包含正确的图片数据
5. 验证 StateManager.workflowImages 是否同步

**预期结果**:
- restoreWorkflowState 返回正确的图片数组
- StateManager 中的 workflowImages 同步更新
- 空数据时返回空数组 []

---

### TC-12: 项目管理页创建项目

**优先级**: 🟡 中  
**前置条件**: 空状态

**操作步骤**:
1. 打开 projects.html
2. 点击"新建项目"
3. 输入项目名称、客户名称
4. 选择项目类型
5. 点击创建
6. 检查项目是否出现在列表中
7. 检查是否设为当前项目

**预期结果**:
- 项目创建成功并显示在列表中
- 新项目自动设为当前项目
- localStorage 中 ai-studio-projects-v1 包含新项目

---

### TC-13: projectchanged 事件监听

**优先级**: 🟡 中  
**前置条件**: 有多个项目

**操作步骤**:
1. 打开 retouching.html
2. 在控制台添加事件监听：
   ```javascript
   document.addEventListener('projectchanged', (e) => {
     window.__lastProjectChange = e.detail;
   });
   ```
3. 通过下拉菜单切换项目
4. 检查 window.__lastProjectChange 是否存在
5. 验证 detail 包含 project 和 previousProject

**预期结果**:
- 切换项目时触发 projectchanged 事件
- event.detail 包含 project（新项目）和 previousProject（旧项目）
- 各页面监听器正确响应

---

### TC-14: StateManager 跨页同步

**优先级**: 🟡 中  
**前置条件**: 打开两个标签页

**操作步骤**:
1. 标签页 A: 打开 culling.html
2. 标签页 B: 打开 culling.html
3. 标签页 A: 修改选片比例为 50%
4. 切换到标签页 B
5. 检查选片比例是否同步更新

**预期结果**:
- 两个标签页的 StateManager 状态同步
- storage 事件正确触发
- 状态变更后自动持久化到 localStorage

---

### TC-15: 错误处理 - localStorage 异常

**优先级**: 🟡 中  
**前置条件**: 正常加载页面

**操作步骤**:
1. 打开页面
2. 在控制台模拟 localStorage 异常：
   ```javascript
   const originalSetItem = localStorage.setItem;
   localStorage.setItem = function() { throw new Error('Quota exceeded'); };
   ```
3. 尝试切换项目或修改状态
4. 检查是否有错误捕获和降级处理

**预期结果**:
- 错误被 try-catch 捕获
- console.warn/error 输出错误信息
- 页面不崩溃，保持可用状态

---

### TC-16: 无障碍 - ARIA 属性检查

**优先级**: 🟢 低  
**前置条件**: 页面已加载

**操作步骤**:
1. 检查 StepIndicator 的 role 和 aria-label
2. 检查 progressbar 的 aria-valuemin/max/now
3. 检查 batch-live-region 的 aria-live
4. 检查按钮的 aria-label

**预期结果**:
- StepIndicator: role="navigation", aria-label="工作流步骤导航"
- 进度条: role="progressbar", aria-* 属性正确
- Live region: aria-live="polite", aria-atomic="true"
- 按钮有适当的 aria-label

---

### TC-17: 批量工作流页面下拉菜单

**优先级**: 🟡 中  
**前置条件**: workflow.html 已加载

**操作步骤**:
1. 打开 workflow.html
2. 点击项目下拉按钮
3. 检查下拉菜单是否正常显示
4. 切换项目
5. 检查工作流配置是否更新

**预期结果**:
- workflow.html 也有项目下拉菜单
- 切换项目后工作流配置同步更新
- z-index 层级正确，不被 BatchPanel 遮挡

---

## 测试环境

- **服务器**: http://localhost:8090
- **浏览器**: Chrome DevTools Protocol (integrated_browser)
- **测试数据**: Mock 数据 + localStorage 临时数据

## 严重级别定义

| 级别 | 图标 | 说明 |
|------|------|------|
| 严重 | 🔴 | 主流程阻塞、数据丢失、页面崩溃 |
| 中 | 🟡 | 功能异常但有 workaround、UI 显示问题 |
| 低 | 🟢 | 体验优化、边界情况、无障碍 |

---

**阶段 1 完成。产物已保存到 `docs/vibe/testing-loop/2026-06-28-project-dropdown-full-test/stage-1-test-plan.md`**

请选择:
- 回复 `继续` → 进入阶段 2（测试执行）
- 回复 `修改` + 具体意见 → 返工本阶段
- 回复 `停止` → 保存当前状态，退出流程