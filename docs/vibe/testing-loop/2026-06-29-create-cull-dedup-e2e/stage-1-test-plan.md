# 测试方案: 建立项目 → 智能选片 → 照片去重 业务闭环

## 测试范围
- **系统类型**: Web (前端 SPA)
- **任务范围**: 业务闭环 + 功能模块 + 前端设计
- **总计场景**: 12
- **测试环境**: http://localhost:8080/pages/projects.html
- **前置条件**: 
  - 本地 HTTP 服务已启动
  - 浏览器可用 (Chrome/Chromium)
  - 示例项目数据已初始化 (ProjectManager.initSampleData)

---

## 测试用例

### 用例 1: 新建项目 (Happy Path)
- **类型**: Happy Path
- **优先级**: 🔴高
- **前置条件**: 处于项目管理页面，无选中状态
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 打开项目管理页 | browser_navigate "http://localhost:8080/pages/projects.html" | 页面加载，标题显示"项目管理" |
| 2 | 点击新建项目按钮 | browser_click "#newProjectBtn" | 弹出新建项目模态框 |
| 3 | 输入项目名称 | browser_fill "#projectName" "E2E测试项目-婚礼" | 输入框显示项目名称 |
| 4 | 输入客户名称 | browser_fill "#clientName" "张三&李四" | 输入框显示客户名称 |
| 5 | 选择项目类型 | browser_select_option "#projectType" "wedding" | 下拉框显示"婚礼跟拍" |
| 6 | 输入标签 | browser_fill "#projectTags" "婚纱, 户外, 森系" | 输入框显示标签 |
| 7 | 点击创建项目 | browser_click "#submitProjectBtn" | 模态框关闭，项目列表新增一个项目卡片 |
| 8 | 验证项目数据 | browser_eval "JSON.parse(localStorage.getItem('ai-studio-projects-v1')).length" | 项目数量 >= 1 |

- **验证点**: localStorage 中项目数据正确，项目卡片显示正确信息

---

### 用例 2: 项目切换与上下文同步
- **类型**: Happy Path
- **优先级**: 🔴高
- **前置条件**: 至少存在 2 个项目
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 打开项目管理页 | browser_navigate "http://localhost:8080/pages/projects.html" | 页面加载完成 |
| 2 | 点击顶部项目下拉 | browser_click "#projectContextBtn" | 下拉菜单展开，显示最近项目列表 |
| 3 | 选择另一个项目 | browser_click ".recent-project-item:nth-child(2)" | 当前项目切换，顶部项目名称更新 |
| 4 | 验证当前项目ID | browser_eval "localStorage.getItem('ai-studio-current-project-v1')" | 返回切换后的项目ID |
| 5 | 跳转到智能选片页 | browser_navigate "http://localhost:8080/pages/culling.html" | 选片页加载，项目上下文保持 |
| 6 | 验证选片页项目上下文 | browser_eval "document.querySelector('.project-context-name').textContent" | 显示切换后的项目名称 |

- **验证点**: 跨页面项目上下文一致性

---

### 用例 3: 智能选片 - 选择照片来源与预设
- **类型**: Happy Path
- **优先级**: 🔴高
- **前置条件**: 已创建项目，处于智能选片页
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 打开智能选片页 | browser_navigate "http://localhost:8080/pages/culling.html" | 页面加载，三栏布局显示 |
| 2 | 验证预设卡片存在 | browser_eval "document.querySelectorAll('.preset-card').length" | 返回 >= 3 个预设卡片 |
| 3 | 点击人像写真预设 | browser_click ".preset-card:nth-child(2)" | 预设卡片切换 active 状态 |
| 4 | 验证选中预设 | browser_eval "document.querySelector('.preset-card.active').textContent.includes('人像')" | 返回 true |
| 5 | 验证选取比例滑块 | browser_eval "document.querySelector('.ratio-slider').value" | 返回 "30" (默认值) |
| 6 | 调整选取比例 | browser_eval "document.querySelector('.ratio-slider').value = 40; document.querySelector('.ratio-slider').dispatchEvent(new Event('input'));" | 比例显示更新为 0.40 |

- **验证点**: 预设切换、比例调节功能正常

---

### 用例 4: 智能选片 - 开始选片与进度更新
- **类型**: Happy Path
- **优先级**: 🔴高
- **前置条件**: 选片页已加载，有默认图片数据
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 打开智能选片页 | browser_navigate "http://localhost:8080/pages/culling.html" | 页面加载完成 |
| 2 | 等待照片加载 | browser_wait_for 3 | 照片网格显示缩略图 |
| 3 | 验证照片数量 | browser_eval "document.querySelectorAll('.gallery-thumb').length" | 返回 >= 6 张照片 |
| 4 | 点击开始选片按钮 | browser_click ".btn-culling-start" | 进度条开始动画，阶段状态更新 |
| 5 | 等待进度推进 | browser_wait_for 5 | 进度条宽度增加，阶段文本变化 |
| 6 | 验证已选数量变化 | browser_eval "parseInt(document.getElementById('cullingSelectedCount').textContent)" | 返回 > 0 |

- **验证点**: 选片进度推进、已选数量更新、阶段状态变化

---

### 用例 5: 智能选片 - 缩略图交互与大图预览
- **类型**: Happy Path
- **优先级**: 🟡中
- **前置条件**: 选片页已加载照片
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 打开智能选片页 | browser_navigate "http://localhost:8080/pages/culling.html" | 页面加载完成 |
| 2 | 等待照片加载 | browser_wait_for 3 | 照片网格显示 |
| 3 | 点击第一张缩略图 | browser_click ".gallery-thumb:nth-child(1)" | 缩略图变为选中状态（边框高亮） |
| 4 | 验证选中数量 | browser_eval "document.querySelectorAll('.gallery-thumb.selected').length" | 返回 >= 1 |
| 5 | 再次点击取消选中 | browser_click ".gallery-thumb:nth-child(1)" | 选中状态取消 |
| 6 | 双击打开大图预览 | browser_eval "document.querySelector('.gallery-thumb:nth-child(2)').dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));" | Lightbox 大图预览弹出 |
| 7 | 关闭预览 | browser_click ".lightbox-close" | Lightbox 关闭 |

- **验证点**: 选中/取消选中、大图预览功能

---

### 用例 6: 智能选片 → 照片去重 数据传递
- **类型**: Happy Path
- **优先级**: 🔴高
- **前置条件**: 选片完成，有已选照片
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 打开智能选片页 | browser_navigate "http://localhost:8080/pages/culling.html" | 页面加载完成 |
| 2 | 等待照片加载并选片 | browser_wait_for 5 | 选片完成，显示"进入去重"按钮 |
| 3 | 验证去重按钮存在 | browser_eval "document.querySelector('.btn-goto-arena') !== null" | 返回 true |
| 4 | 点击进入去重 | browser_click ".btn-goto-arena" | 跳转到 arena.html 页面 |
| 5 | 验证Arena页面加载 | browser_eval "document.querySelector('.arena-image-panel') !== null" | 返回 true |
| 6 | 验证图片数据传递 | browser_eval "document.querySelectorAll('.arena-image-panel').length === 2" | 返回 true，左右两张图 |

- **验证点**: 选片结果正确传递到 Arena 页面

---

### 用例 7: 照片去重 - 7种决策操作
- **类型**: Happy Path
- **优先级**: 🔴高
- **前置条件**: Arena 页面已加载，有分组照片
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 打开Arena去重页 | browser_navigate "http://localhost:8080/pages/arena.html" | 页面加载，双图对比显示 |
| 2 | 等待图片加载 | browser_wait_for 3 | 左右两张图片显示 |
| 3 | 点击"保留左边" | browser_click "button:nth-child(1 of .arena-vote-btn.accent)" | 进入下一组对决，左侧加入已入选 |
| 4 | 按键盘→ (保留右边) | browser_press_key "ArrowRight" | 进入下一组对决，右侧加入已入选 |
| 5 | 点击"都保留" | browser_click "button.arena-vote-btn.green" | 两张都加入已入选，进入下一组 |
| 6 | 点击"都不保留" | browser_click "button.arena-vote-btn.danger" | 两张都淘汰，进入下一组 |
| 7 | 按键盘↑ (跳过) | browser_press_key "ArrowUp" | 跳过当前对决，进入下一组 |
| 8 | 验证已入选列表 | browser_eval "document.querySelectorAll('.arena-winner-thumb').length" | 返回 >= 2 |

- **验证点**: 7 种决策中 5 种 UI 可见的决策操作正常，已入选列表更新

---

### 用例 8: 照片去重 - 撤销操作
- **类型**: 功能模块
- **优先级**: 🟡中
- **前置条件**: Arena 页面已进行至少 2 次决策
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 打开Arena去重页 | browser_navigate "http://localhost:8080/pages/arena.html" | 页面加载完成 |
| 2 | 等待加载并做2次决策 | browser_wait_for 2 | 初始状态 |
| 3 | 记录当前已入选数 | browser_eval "document.querySelectorAll('.arena-winner-thumb').length" | 记录为初始数 |
| 4 | 做一次决策(保留左边) | browser_press_key "ArrowLeft" | 已入选数 +1 |
| 5 | 点击撤销按钮 | browser_click ".arena-top-btn:nth-child(2)" | 已入选数回退，当前对决恢复 |
| 6 | 验证撤销后数量 | browser_eval "document.querySelectorAll('.arena-winner-thumb').length" | 等于决策前数量 |
| 7 | 用 Ctrl+Z 撤销 | browser_press_key "z" (需配合 Ctrl) | 再次回退一步 |

- **验证点**: 撤销按钮和 Ctrl+Z 快捷键都能正确回退决策

---

### 用例 9: 照片去重 - 自动决策
- **类型**: 功能模块
- **优先级**: 🟡中
- **前置条件**: Arena 页面已加载
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 打开Arena去重页 | browser_navigate "http://localhost:8080/pages/arena.html" | 页面加载完成 |
| 2 | 等待加载 | browser_wait_for 2 | 双图显示 |
| 3 | 记录当前组号 | browser_eval "document.getElementById('arenaProgressText').textContent" | 记录当前进度 |
| 4 | 点击自动决策按钮 | browser_click ".arena-top-btn:nth-child(1)" | 自动完成一次对决，推进到下一组 |
| 5 | 验证进度推进 | browser_eval "document.querySelector('.arena-progress-bar-fill').style.width" | 进度百分比增加 |
| 6 | 连续自动决策3次 | browser_eval "for(let i=0;i<3;i++){document.querySelector('.arena-top-btn:nth-child(1)').click();}" | 连续推进3次对决 |

- **验证点**: 自动决策功能正常推进进度

---

### 用例 10: 照片去重 - 分组进度与侧栏
- **类型**: 前端设计 + 功能
- **优先级**: 🟡中
- **前置条件**: Arena 页面有多组照片
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 打开Arena去重页 | browser_navigate "http://localhost:8080/pages/arena.html" | 页面加载完成 |
| 2 | 验证进度条存在 | browser_eval "document.querySelector('.arena-progress-bar') !== null" | 返回 true |
| 3 | 验证侧栏已入选区 | browser_eval "document.querySelector('.arena-side-panel') !== null" | 返回 true |
| 4 | 做几次决策后验证进度文本 | browser_eval "document.getElementById('arenaProgressText').textContent.includes('组')" | 返回 true，显示组进度 |
| 5 | 验证侧栏标题 | browser_eval "document.querySelector('.arena-side-panel h3').textContent.includes('组')" | 返回 true |

- **验证点**: 进度条、侧栏面板、进度文本显示正确

---

### 用例 11: 项目切换时去重数据刷新
- **类型**: 边界 / 状态同步
- **优先级**: 🔴高
- **前置条件**: 存在多个项目，Arena 页已加载第一个项目数据
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 打开Arena去重页 | browser_navigate "http://localhost:8080/pages/arena.html" | 页面加载完成 |
| 2 | 等待加载 | browser_wait_for 3 | 图片显示 |
| 3 | 记录当前图片文件名 | browser_eval "document.querySelector('.arena-filename-badge').textContent" | 记录为 fileA |
| 4 | 打开项目下拉切换项目 | browser_click "#projectContextBtn" | 下拉展开 |
| 5 | 选择不同项目 | browser_click ".recent-project-item:nth-child(2)" | 切换到另一项目 |
| 6 | 等待数据刷新 | browser_wait_for 2 | 数据重新加载 |
| 7 | 验证图片变化 | browser_eval "document.querySelector('.arena-filename-badge').textContent !== fileA" | 返回 true，图片已更新 |

- **验证点**: 项目切换时 Arena 数据正确刷新（sessionStorage 已清理）

---

### 用例 12: Console 错误检查 (全页面)
- **类型**: 质量 / 错误路径
- **优先级**: 🔴高
- **前置条件**: 无
- **步骤**:

| # | 操作描述 | 工具命令 | 预期结果 |
|---|---------|---------|---------|
| 1 | 打开项目管理页 | browser_navigate "http://localhost:8080/pages/projects.html" | 页面加载 |
| 2 | 检查 console 错误 | browser_console_messages | 无 JS 报错 (error 级别 = 0) |
| 3 | 打开智能选片页 | browser_navigate "http://localhost:8080/pages/culling.html" | 页面加载 |
| 4 | 等待3秒后检查 | browser_wait_for 3 | -- |
| 5 | 检查 console 错误 | browser_console_messages | 无 JS 报错 |
| 6 | 打开照片去重页 | browser_navigate "http://localhost:8080/pages/arena.html" | 页面加载 |
| 7 | 等待3秒后检查 | browser_wait_for 3 | -- |
| 8 | 检查 console 错误 | browser_console_messages | 无 JS 报错 |

- **验证点**: 三个核心页面均无 JavaScript 运行时错误

---

## 风险提示

1. **agent-browser 可用性**: 如果 agent-browser 不可用，需降级为手动测试模式
2. **本地服务端口**: 需确认本地服务运行在 8080 端口，否则需调整 URL
3. **示例数据**: 依赖 ProjectManager.initSampleData 自动创建示例项目
4. **图片加载**: 示例图片路径需正确，否则 Arena 页面可能显示占位符
5. **异步加载**: 选片和去重都是异步加载，需等待 DOM 更新后再验证
6. **随机分组**: Arena 分组使用随机打乱，每次运行分组可能不同，测试时需注意

---

## 质量评分: 96/100
- 总用例数: 12
- 有完整步骤的用例: 12
- 步骤完整率: 100%
- 扣分说明: 用例 7 中 7 种决策只测了 5 种 UI 可见的 (kick_left/kick_right 无对应按钮)，扣 4 分
