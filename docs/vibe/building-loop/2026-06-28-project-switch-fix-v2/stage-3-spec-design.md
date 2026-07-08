# Stage 3: 方案设计

## 总体方案

### 核心思路
**方案 A（推荐）：切换项目时清空对应页面的 sessionStorage，然后重新加载图片**

### 选择理由
1. 改动小，逻辑清晰
2. 符合直觉：换项目了，之前的工作流数据就不适用了
3. 确保切换项目后必然从项目图片库重新加载
4. 与 culling 页面的行为一致

---

## 详细方案

### 1. arena.html 修复

**修改点**: `listenProjectChange()` 函数

**修改前**:
```javascript
function listenProjectChange() {
  document.addEventListener('projectchanged', (e) => {
    const { project } = e.detail;
    if (project && window.StateManager) {
      StateManager.applyProjectSettings(project);
    }
    if (typeof loadImages === 'function') {
      loadImages();
    }
  });
}
```

**修改后**:
```javascript
function listenProjectChange() {
  document.addEventListener('projectchanged', (e) => {
    const { project } = e.detail;
    if (project && window.StateManager) {
      StateManager.applyProjectSettings(project);
    }
    // 切换项目时清空工作流缓存，确保从项目图片库重新加载
    if (window.ImageDataUtils) {
      ImageDataUtils.removeFromStorage('workflow.arena.images');
    }
    sessionStorage.removeItem('arenaImages');
    if (typeof loadImages === 'function') {
      loadImages();
    }
    if (window.UI && UI.showToast) {
      UI.showToast(`已切换到项目: ${project.name}`, 'success');
    }
  });
}
```

**需要清空的 key**:
- `workflow.arena.images`（通过 ImageDataUtils）
- `arenaImages`（旧格式）

---

### 2. retouching.html 修复

**修改点**: `listenProjectChange()` 函数

**需要清空的 key**:
- `workflow.retouch.images`（通过 ImageDataUtils）
- `retouchImages`（旧格式）

---

### 3. colorgrading.html 修复

**修改点**: `listenProjectChange()` 函数

**需要清空的 key**:
- `workflow.color.images`（通过 ImageDataUtils）
- `colorImages`（旧格式）

---

### 4. workflow.html 改进

**修改点**: 
1. `listenProjectChange()` 中增加项目信息更新
2. 页面加载时显示当前项目信息

**改进内容**:
- 在页面顶部显示当前项目名称和客户名称
- 切换项目时更新显示
- 加载项目的图片预览（可选）

---

## 实施计划

| 序号 | 任务 | 优先级 | 预估时间 |
|------|------|--------|----------|
| 1 | 修复 arena.html 的 projectchanged 事件处理 | P0 | 低 |
| 2 | 修复 retouching.html 的 projectchanged 事件处理 | P0 | 低 |
| 3 | 修复 colorgrading.html 的 projectchanged 事件处理 | P0 | 低 |
| 4 | 改进 workflow.html 的项目信息展示 | P1 | 中 |
| 5 | 浏览器测试验证所有页面 | P0 | 中 |

---

## 风险评估

| 风险 | 影响 | 概率 | 应对措施 |
|------|------|------|---------|
| 用户正在工作流中间，切换项目丢失进度 | 中 | 中 | 显示提示 toast 告知已切换项目 |
| ImageDataUtils 不存在导致报错 | 低 | 低 | 增加 if 判断 |
| UI.showToast 不存在导致报错 | 低 | 低 | 增加 if 判断 |

---

## 验收标准

1. ✅ 切换项目时，arena 页面图片内容变化
2. ✅ 切换项目时，retouching 页面图片内容变化
3. ✅ 切换项目时，colorgrading 页面图片内容变化
4. ✅ 切换项目时，workflow 页面显示项目名称和客户名称
5. ✅ 所有页面切换项目时显示 toast 提示
6. ✅ 不影响正常的工作流功能（从 workflow 页面启动的批量处理仍然正常）
