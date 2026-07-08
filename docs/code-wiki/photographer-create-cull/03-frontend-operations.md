# 03 — 前端操作剧本

> 核心文档：把「摄影师」作为真实用户，从他/她的视角逐步操作 UI，并将每一步操作映射到具体的 JS 模块/函数/代码行。

---

## Part A — 建立项目（10 步操作剧本）

### 操作 1：打开项目列表

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师在浏览器输入 `http://localhost:8000/pages/projects.html` |
| **UI 行为** | 页面加载，看到顶部导航 + 搜索框 + 3 张项目卡片 + 右上角"+ 新建项目"按钮 |
| **触发事件** | DOMContentLoaded |
| **代码路径** | [projects-page.js:486-490](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L486-L490) |
| **实现细节** | `ProjectsPage.init()` → `ProjectManager.init()` → `initSampleData()` → `renderProjects()` |
| **关键文件** | [projects.html:419-432](file:///Users/blacksheep/AI/AI-studio-demo/pages/projects.html#L419-L432) 脚本加载顺序 |

```js
// projects-page.js 入口
function init() {
  renderProjects();
  bindEvents();
  updateStats();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
```

### 操作 2：点击"新建项目"按钮

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师点击右上角 "+ 新建项目" 按钮 |
| **UI 行为** | Modal 弹出，标题为"新建项目"，表单字段：项目名称、客户名称、项目类型、标签 |
| **触发事件** | `#createProjectBtn click` |
| **代码路径** | [projects-page.js:openModal](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L352-L383) |
| **实现细节** | openModal(null) → modal.classList.add('modal-visible') → focus name field |

```js
function openModal(projectId = null) {
  editingProjectId = projectId;
  const modal = $('#projectModal');
  const title = $('#modalTitle');
  // ... 新建模式：title='新建项目', statusField 隐藏
  modal.classList.add('modal-visible');
  setTimeout(() => $('#projectName').focus(), 100);
}
```

### 操作 3：填写表单

| 字段 | 必填 | 验证 | 触发 |
|------|------|------|------|
| 项目名称 | ✅ | trim() 非空 | handleSubmitProject |
| 客户名称 | ❌ | 无 | 无 |
| 项目类型 | ❌ (默认 wedding) | select 校验 | 无 |
| 标签 | ❌ | 逗号分隔 | tags.split(/[,，]/) |

### 操作 4：提交表单

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师点击"创建项目"按钮 |
| **UI 行为** | Modal 关闭，项目网格新增一张卡片 |
| **触发事件** | `#submitProjectBtn click` |
| **代码路径** | [projects-page.js:handleSubmitProject](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L390-L421) |
| **关键校验** | `if (!name) { UI.showToast('请输入项目名称', 'warning'); return; }` |
| **持久化** | `ProjectManager.createProject({ name, client, type, tags })` |

```js
function handleSubmitProject() {
  const name = $('#projectName').value.trim();
  if (!name) {
    UI.showToast('请输入项目名称', 'warning');
    $('#projectName').focus();
    return;
  }
  ProjectManager.createProject({ name, client, type, tags });
  UI.showToast('项目创建成功', 'success');
  closeModal();
  renderProjects();
  updateStats();
}
```

### 操作 5：浏览项目卡片

| 维度 | 内容 |
|------|------|
| **UI 元素** | 卡片网格（4 列响应式） |
| **卡片信息** | 类型图标 + 名称 + 客户 + 描述 + 标签 + 创建时间 + 统计（total / keepers）+ 操作按钮 |
| **代码路径** | [projects-page.js:renderProjects](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js) |
| **辅助函数** | `getTypeIconSvg(type)`, `formatDate(timestamp)` |

### 操作 6：搜索 / 筛选 / 排序

| 维度 | 内容 |
|------|------|
| **搜索框** | 按名称/客户名实时过滤（前端字符串匹配） |
| **类型筛选** | 全部分类 / wedding / portrait / event / commercial / other |
| **状态筛选** | 全部 / 进行中 / 已完成 / 已归档 |
| **代码路径** | [projects-page.js:bindEvents](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js) |
| **触发** | input/change 事件 → renderProjects() 重新渲染 |

### 操作 7：点击项目卡片

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师点击"婚纱摄影-李"卡片 |
| **UI 行为** | Toast 提示"正在打开项目..."，300ms 后跳转到 culling.html |
| **代码路径** | [projects-page.js:openProject](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L423-L431) |
| **实现细节** | `setCurrentProject(id)` → 写 localStorage → 跳 culling.html |

```js
function openProject(projectId) {
  ProjectManager.setCurrentProject(projectId);
  UI.showToast('正在打开项目...', 'info');
  setTimeout(() => {
    window.location.href = 'culling.html';
  }, 300);
}
```

### 操作 8：归档 / 取消归档

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师点击卡片右上角的"..."菜单 → 选择"归档" |
| **UI 行为** | 项目从"进行中"列表消失，可通过状态筛选"已归档"找到 |
| **代码路径** | [projects-page.js:toggleArchive](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L433-L451) |

### 操作 9：删除项目

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师选择"删除" → 弹出二次确认 Modal |
| **代码路径** | [projects-page.js:confirmDelete](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L453-L472) |
| **二次确认** | confirmCallback 闭包实现 |

```js
function confirmDelete(projectId) {
  $('#confirmTitle').textContent = '确认删除';
  $('#confirmMessage').textContent = `确定要删除项目"${name}"吗？`;
  confirmCallback = () => {
    ProjectManager.deleteProject(projectId);
    UI.showToast('项目已删除', 'success');
    renderProjects();
    updateStats();
  };
  $('#confirmModal').classList.add('modal-visible');
}
```

### 操作 10：编辑项目

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师点击"..." → "编辑" |
| **UI 行为** | Modal 复用，回填项目信息，title="编辑项目"，submitBtn="保存修改" |
| **代码路径** | openModal(projectId) → handleSubmitProject 分支判断 editingProjectId |

---

## Part B — 智能选片（15 步操作剧本）

### 操作 1：进入选片页面

| 维度 | 内容 |
|------|------|
| **用户视角** | culling.html 加载完成，摄影师看到 3 列布局 |
| **UI 布局** | 左：筛选+预设+控制；中：画廊；右：预览+评分+EXIF |
| **入口初始化** | DOMContentLoaded → 3 个并行初始化（page-logic / 内联 / enhance） |
| **顶栏注入** | ProjectContext.init() → 渲染"婚纱摄影-李" + 下拉 |

### 操作 2：浏览缩略图画廊

| 维度 | 内容 |
|------|------|
| **UI 元素** | `.gallery-grid` 容器（默认 4 列 × 4 行 = 16 张） |
| **卡片内容** | 缩略图背景 / 星标 / 文件名 / 综合评分 |
| **代码路径** | [page-logic.js:170-184](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L170-L184)（旧版）或 culling.html 内联（新版） |

```js
galleryGrid.innerHTML = images.map((img, index) => `
  <div class="gallery-thumb ${img.selected ? 'selected' : ''}" data-index="${index}">
    <div class="thumb-bg" style="background: ${img.gradient};">
      <img src="${img.sampleSrc}" alt="${img.filename}" ...>
    </div>
    ${img.starred ? '<div class="thumb-star">⭐</div>' : ''}
    <div class="thumb-overlay">
      <span class="thumb-filename">${img.filename.replace('.RAW', '')}</span>
      <span class="thumb-score ${getScoreClass(img.score)}">${img.score.toFixed(2)}</span>
    </div>
  </div>
`).join('');
```

### 操作 3：点选/取消单张图片

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师点击某张缩略图 |
| **UI 行为** | 缩略图边框高亮（selected），大图预览切换到该图 |
| **代码路径** | [page-logic.js:188-200](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L188-L200) |
| **状态更新** | `state.toggleImageSelection(state.images[index].id)` |

```js
thumb.addEventListener('click', (e) => {
  const img = images[index];
  thumb.classList.toggle('selected');
  img.selected = thumb.classList.contains('selected');
  state.toggleImageSelection(state.images[index].id);
  updateSelectedCount();
  currentPreviewIndex = index;
  updatePreview(img);
});
```

### 操作 4：双击打开 Lightbox

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师双击缩略图（或预览大图） |
| **UI 行为** | 全屏 Lightbox 打开，可左右切换 |
| **代码路径** | [page-logic.js:204-216](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L204-L216) |
| **键盘支持** | Esc 关闭 / ← → 切换 |

### 操作 5：切换预设

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师点击"人像写真"预设卡片 |
| **UI 行为** | 卡片高亮（active），Toast 提示"已切换到「人像写真」预设" |
| **代码路径** | [page-logic.js:225-235](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L225-L235) |
| **状态更新** | `state.setPreset(presetId)` |

### 操作 6：调整选取比例

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师拖动比例滑块（如 0% → 30%） |
| **UI 行为** | 实时显示比例值，状态变化 |
| **代码路径** | [page-logic.js:238-244](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L238-L244) |

```js
ratioSlider.addEventListener('input', () => {
  const value = parseInt(ratioSlider.value) / 100;
  state.setSelectRatio(value);
});
```

### 操作 7：筛选（增强功能）

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师点击"筛选与排序"展开面板，调整评分范围 |
| **UI 元素** | 双滑块（评分 min/max）、星级按钮、格式复选框、人脸下拉、排序下拉 |
| **代码路径** | [culling-enhance.js:injectFilterPanel](file:///Users/blacksheep/AI/AI-studio-demo/js/enhance/culling-enhance.js#L17-L137) |
| **应用** | `applyFilter()` → 更新 filterState / sortState |

### 操作 8：查看 EXIF

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师看右侧"拍摄参数"卡片 |
| **UI 内容** | 相机/镜头/光圈/快门/ISO/焦距/拍摄时间 |
| **代码路径** | [culling-enhance.js:injectExifPanel](file:///Users/blacksheep/AI/AI-studio-demo/js/enhance/culling-enhance.js#L139-L233) |
| **数据源** | mockExif 写死（实际未调用 ExifReader） |

### 操作 9：批量选择 — 全选

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师点击"全选"按钮 |
| **UI 行为** | 16 张全部高亮，Toast "已全选" |
| **代码路径** | [page-logic.js:264-270](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L264-L270) |

### 操作 10：批量选择 — 反选

| 维度 | 内容 |
|------|------|
| **代码路径** | [page-logic.js:272-281](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L272-L281) |
| **逻辑** | 每张 `selected = !selected` |

### 操作 11：批量选择 — 仅星标

| 维度 | 内容 |
|------|------|
| **代码路径** | [page-logic.js:283-293](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L283-L293) |
| **逻辑** | 仅选中 starred=true 的图片 |

### 操作 12：打开对比视图（增强）

| 维度 | 内容 |
|------|------|
| **用户视角** | 选 2-4 张 → 点击"对比"按钮 |
| **代码路径** | [culling-enhance.js:openCompareView](file:///Users/blacksheep/AI/AI-studio-demo/js/enhance/culling-enhance.js#L292-L304) |
| **实现** | `CompareView.open(photos, 'split_h')` |

### 操作 13：开始选片（核心）

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师点击左下角"开始选片"按钮 |
| **UI 行为** | 按钮 disabled + 文字变"选片处理中..."；进度条逐步填充；阶段名依次高亮 |
| **代码路径** | [culling.html 内联 startCulling()](file:///Users/blacksheep/AI/AI-studio-demo/pages/culling.html) |
| **核心调用** | `CullingEngine.run(images, presetId, { onProgress, onComplete })` |
| **7 阶段** | decode → prescreen → face → depthQuality → dedup → aesthetic → rank+autoSelect |

```js
// culling-engine.js:191-224
async function run(images, presetId = 'wedding', callbacks = {}) {
  isRunning = true;
  for (let i = 0; i < PHASES.length; i++) {
    currentPhase = i;
    if (i === 5) processedImages = rankImages(processedImages, presetId);
    if (i === PHASES.length - 1) processedImages = autoSelect(processedImages, presetId);
    processedImages = await simulatePhase(i, processedImages, presetId);
  }
  if (callbacks.onComplete) callbacks.onComplete(processedImages);
  return processedImages;
}
```

### 操作 14：选片完成反馈

| 维度 | 内容 |
|------|------|
| **UI 行为** | 进度条 100%；按钮恢复；Toast "选片完成！已选取 N 张" |
| **代码路径** | [page-logic.js:253-258](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L253-L258) |
| **持久化** | sessionStorage 写入 `workflow.culling.images` |

### 操作 15：进入下一步（Arena）

| 维度 | 内容 |
|------|------|
| **用户视角** | 摄影师点击顶栏 step-indicator 的"Arena对决" |
| **代码路径** | step-indicator.js 处理跳转 |
| **目标页** | arena.html |
| **数据传递** | arena 页读取 `workflow.culling.images` 初始化 ArenaManager |

---

## Part C — 功能实现映射总表

| UI 操作 | 触发元素 | 实现函数 | 代码行 |
|--------|---------|---------|--------|
| 加载示例项目 | DOMContentLoaded | `ProjectManager.init() → initSampleData()` | [project-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js) |
| 新建项目按钮 | `#createProjectBtn` | `openModal(null)` | [projects-page.js:352](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L352) |
| 提交项目表单 | `#submitProjectBtn` | `handleSubmitProject()` | [projects-page.js:390](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L390) |
| 创建项目 | data | `ProjectManager.createProject()` | [project-manager.js:60](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js#L60) |
| 打开项目 | card click | `openProject(id)` | [projects-page.js:423](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L423) |
| 搜索项目 | input | filter renderProjects() | [projects-page.js](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js) |
| 删除项目 | menu → delete | `confirmDelete(id)` | [projects-page.js:453](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L453) |
| 加载选片缩略图 | culling.html DOMContentLoaded | `initCullingPage()` / 内联 | [page-logic.js:157](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L157) |
| 切换预设 | `.preset-card` click | `state.setPreset(presetId)` | [page-logic.js:225](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L225) |
| 调整比例 | `.ratio-slider` input | `state.setSelectRatio()` | [page-logic.js:238](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L238) |
| 点选图片 | `.gallery-thumb` click | `state.toggleImageSelection()` | [page-logic.js:188](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L188) |
| 双击 Lightbox | `.gallery-thumb` dblclick | `Lightbox.open()` | [page-logic.js:208](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L208) |
| 全选 | "全选" button | `images.forEach(img => img.selected = true)` | [page-logic.js:264](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L264) |
| 反选 | "反选" button | `img.selected = !img.selected` | [page-logic.js:272](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L272) |
| 仅星标 | "仅星标" button | `img.selected = img.starred` | [page-logic.js:283](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L283) |
| 应用筛选 | "应用筛选" button | `applyFilter()` | [culling-enhance.js:258](file:///Users/blacksheep/AI/AI-studio-demo/js/enhance/culling-enhance.js#L258) |
| 对比视图 | "对比" button | `CompareView.open()` | [culling-enhance.js:292](file:///Users/blacksheep/AI/AI-studio-demo/js/enhance/culling-enhance.js#L292) |
| 开始选片 | "开始选片" button | `CullingEngine.run()` | [culling-engine.js:191](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js#L191) |
| 自动评分 | engine | `calculateCompositeScore()` | [culling-engine.js:90](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js#L90) |
| 自动选择 | engine | `autoSelect()` | [culling-engine.js:118](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js#L118) |
| 持久化 | engine complete | `sessionStorage` 写入 | [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js) |
| 跳转 Arena | step-indicator click | `window.location = 'arena.html'` | step-indicator.js |

---

## Part D — 异常处理清单（用户视角）

| 用户可能遇到的场景 | 当前行为 | 用户感受 | 是否需要改进 |
|----------------|--------|---------|------------|
| 刷新页面 | 数据从 localStorage 恢复 | ✅ 自然 | ❌ |
| 切换浏览器 | localStorage 丢失 | ⚠️ 项目没了 | ❌（Demo 可接受） |
| 选片到一半关掉 | sessionStorage 暂存 | ⚠️ 关浏览器后丢失 | ❌（Demo 可接受） |
| 双击空白处 | 无反应 | ✅ 不报错 | ❌ |
| 输入超长项目名 | 不限制长度 | ⚠️ 可能溢出 | ⚠️ 可加 maxLength |
| 选择 0 张就"开始选片" | 仍可执行 | ⚠️ 0 张完成 | ❌（行为合理） |
| 反复点击"开始选片" | `isRunning` 锁 | ✅ 防重入 | ❌ |
| 切换项目后看 culling | localStorage 更新 | ✅ 正常 | ❌ |

---

## Part E — 易混淆点澄清

| 易混淆 | 实际情况 |
|--------|---------|
| "CullingEngine 是 AI 模型吗？" | ❌ 不是。是 7 阶段管线模拟，所有评分/筛选都是前端伪随机/伪计算 |
| "ProjectContext 是什么？" | 是顶栏项目下拉组件，负责当前项目状态的持久化与 UI 注入 |
| "StateManager 和 StudioState 是什么关系？" | ⚠️ 并存双状态层，正在 vibe-engineering-loop 中统一 |
| "为什么 culling 页有两套逻辑？" | 内联新版优先，旧版 page-logic.js 作为后备（防御性设计） |
| "选片管线真的运行吗？" | ✅ 真实运行 7 阶段，但每阶段的"计算"是模拟（setInterval 随机进度） |
| "切换项目会丢失选片进度吗？" | ⚠️ sessionStorage 不主动清，可能残留 |