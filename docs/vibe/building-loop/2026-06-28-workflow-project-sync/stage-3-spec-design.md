# Stage 3: 方案设计

## 总体方案

### 实现目标
批量工作流页面切换项目时，配置参数、图片加载、页面状态都要随之更新。

### 设计原则
1. **最小可用版本**：优先实现 P0/P1，P2 可选
2. **参数映射**：项目设置和 UI 选项不直接对应时，做合理的映射转换
3. **单向同步**：项目设置 → UI（用户可以修改，但不保存回项目）
4. **与其他页面一致**：参考 culling 页面的实现模式

---

## 详细方案

### 模块 1: 配置参数同步（P0）

#### 1.1 选片保留比例滑块
- **UI 控件**: `#wfSelectRatio` (range, 10-80, 默认 30)
- **项目设置**: `settings.cullingPreset` (字符串: 'score-based', 'portrait-optimized', 'commercial')
- **映射策略**: 根据预设名称映射到默认比例
  - 'score-based' → 30%
  - 'portrait-optimized' → 25%
  - 'commercial' → 40%
  - 其他 → 30%（默认）

#### 1.2 精修预设下拉框
- **UI 控件**: `#wfRetouchPreset` (select, 选项: natural/portrait/wedding)
- **项目设置**: `settings.retouchParams` (参数对象) + `project.type` (项目类型)
- **映射策略**: 根据项目类型映射
  - 'wedding' → 'wedding'
  - 'portrait' → 'portrait'
  - 其他 → 'natural'

#### 1.3 调色风格下拉框
- **UI 控件**: `#wfColorPreset` (select, 选项: auto/warm_portrait/cinematic/film/clean)
- **项目设置**: `settings.colorPreset` (字符串: 'warm', 'soft', 'vibrant')
- **映射策略**:
  - 'warm' → 'warm_portrait'
  - 'soft' → 'film'
  - 'vibrant' → 'cinematic'
  - 其他 → 'auto'

#### 实现函数
```javascript
function applyProjectSettingsToUI(project) {
  if (!project) return;
  
  // 1. 选片比例
  const cullingRatioMap = {
    'score-based': 30,
    'portrait-optimized': 25,
    'commercial': 40
  };
  const ratio = cullingRatioMap[project.settings?.cullingPreset] || 30;
  const ratioSlider = $('#wfSelectRatio');
  if (ratioSlider) ratioSlider.value = ratio;
  
  // 2. 精修预设
  const retouchPresetMap = {
    'wedding': 'wedding',
    'portrait': 'portrait',
    'commercial': 'natural',
    'event': 'natural',
    'other': 'natural'
  };
  const retouchPreset = retouchPresetMap[project.type] || 'natural';
  const retouchSelect = $('#wfRetouchPreset');
  if (retouchSelect) retouchSelect.value = retouchPreset;
  
  // 3. 调色风格
  const colorPresetMap = {
    'warm': 'warm_portrait',
    'soft': 'film',
    'vibrant': 'cinematic'
  };
  const colorPreset = colorPresetMap[project.settings?.colorPreset] || 'auto';
  const colorSelect = $('#wfColorPreset');
  if (colorSelect) colorSelect.value = colorPreset;
}
```

---

### 模块 2: 默认加载项目图片库（P1）

#### 实现思路
- 参考 culling 页面的 `loadDefaultImages()` 实现
- 页面初始化时，如果项目有 imageLibrary，直接加载
- 用户仍然可以手动选择文件夹覆盖

#### 实现函数
```javascript
async function loadDefaultImages() {
  if (!window.ProjectImages) return false;
  
  const library = ProjectImages.getCurrentLibrary();
  if (!library || library.length === 0) return false;
  
  const project = window.ProjectManager ? ProjectManager.getCurrentProject() : null;
  const folderName = project ? project.name : '项目图片库';
  
  const defaultImages = await ProjectImages.loadImagesFromLibrary(library, {
    limit: 50,
    includeMetadata: true
  });
  
  if (defaultImages.length > 0) {
    images = defaultImages;
    updateFolderInfo(folderName, defaultImages.length);
    showConfigPanel();
    updateStartButton();
    return true;
  }
  
  return false;
}
```

---

### 模块 3: 页面状态重置（P1）

#### 重置内容
- 清空 images 数组
- 重置文件夹信息显示
- 隐藏配置面板，显示选择文件夹面板
- 重置处理进度
- 清空预览图片

#### 实现思路
在 `listenProjectChange` 中，切换项目时先重置状态，再加载新项目的内容。

---

### 模块 4: 项目信息展示增强（P2）

#### 展示内容
- 客户名称
- 项目类型（中文标签）
- 照片总数

#### 实现方式
在项目名称标签旁增加小标签，或在配置面板中增加项目信息卡片。

---

## 实施计划

| 序号 | 任务 | 优先级 | 预估改动量 |
|------|------|--------|-----------|
| 1 | 添加 applyProjectSettingsToUI 函数 | P0 | 小 |
| 2 | 修改 applyProjectSettingsOnLoad 调用参数同步 | P0 | 小 |
| 3 | 修改 listenProjectChange 增加参数同步 | P0 | 小 |
| 4 | 添加 loadDefaultImages 函数 | P1 | 中 |
| 5 | 修改 init 调用 loadDefaultImages | P1 | 小 |
| 6 | 修改 listenProjectChange 增加状态重置 + 重新加载图片 | P1 | 中 |
| 7 | 项目信息展示增强 | P2 | 中 |
| 8 | 浏览器测试验证 | P0 | 中 |

---

## 风险评估

| 风险 | 影响 | 概率 | 应对措施 |
|------|------|------|---------|
| 参数映射不准确 | 中 | 中 | 做合理的默认映射，用户可以手动调整 |
| 图片加载性能问题 | 中 | 低 | 限制加载数量（50张），只加载缩略图 |
| 状态重置不彻底 | 低 | 低 | 列出所有需要重置的状态，逐一核对 |
| 与现有逻辑冲突 | 中 | 低 | 保留手动选择文件夹的功能，默认加载只是初始值 |

---

## 验收标准

1. ✅ 切换项目时，选片保留比例滑块更新
2. ✅ 切换项目时，精修预设下拉框更新
3. ✅ 切换项目时，调色风格下拉框更新
4. ✅ 进入页面时，默认加载项目图片库
5. ✅ 切换项目时，图片内容更新
6. ✅ 切换项目时，页面状态重置
7. ✅ 用户仍然可以手动选择文件夹
8. ✅ 不影响工作流的正常执行
