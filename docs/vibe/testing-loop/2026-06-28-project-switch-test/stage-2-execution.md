# Stage 2: 测试执行与诊断

## 测试环境
- 本地服务器: http://localhost:8080
- 浏览器: integrated_browser (Chrome)
- 测试日期: 2026-06-28

## 测试用例执行结果

### TC-01: 批量工作流页面 - 项目切换联动 ✅ 通过

**测试页面**: `pages/workflow.html`

**执行步骤**:
1. 打开批量工作流页面
2. 记录初始项目: "张晨 & 李薇 婚礼跟拍"
3. 通过 `ProjectContext.switchProject()` 切换到 "2026 春季新品发布会"
4. 观察页面变化

**测试结果**:
- ✅ 项目切换成功 (before: 张晨 & 李薇 婚礼跟拍 → after: 2026 春季新品发布会)
- ✅ 顶部项目名称更新
- ✅ StateManager.applyProjectSettings 被调用
- ⚠️ 页面内容无明显变化（因为 workflow 页面没有监听图片重载，也没有显示项目名称的输入框）

**说明**:
批量工作流页面的 `listenProjectChange` 只做了两件事：
1. 调用 `StateManager.applyProjectSettings(project)` 
2. 显示 toast 提示

没有重新加载图片或更新其他页面内容的逻辑。

---

### TC-02: 智能选片页面 - 项目切换联动 ✅ 通过

**测试页面**: `pages/culling.html`

**执行步骤**:
1. 打开智能选片页面（初始项目: 2026 春季新品发布会）
2. 记录初始状态
3. 切换到 "王小姐 个人写真"
4. 等待 2 秒后检查变化

**测试结果**:
- ✅ 项目切换成功 (2026 春季新品发布会 → 王小姐 个人写真)
- ✅ 顶部项目名称更新
- ✅ 文件夹名称更新为新项目名称 (`cullingFolderName`: 王小姐 个人写真)
- ✅ 调用了 `loadDefaultImages()` 重新加载图片
- ✅ StateManager.applyProjectSettings 被调用
- ✅ 显示 toast 提示

**验证证据**:
```
切换前项目: 2026 春季新品发布会
切换后项目: 王小姐 个人写真
文件夹名称: 王小姐 个人写真
```

---

### TC-03: 照片去重页面 - 项目切换联动 ✅ 通过

**测试页面**: `pages/arena.html`

**执行步骤**:
1. 打开照片去重页面（初始项目: 王小姐 个人写真）
2. 记录初始状态（4 组对比，已入选列表有内容）
3. 切换到 "2026 春季新品发布会"
4. 等待 2 秒后检查变化

**测试结果**:
- ✅ 项目切换成功 (王小姐 个人写真 → 2026 春季新品发布会)
- ✅ 顶部项目名称更新
- ✅ 调用了 `loadImages()` 重新加载图片
- ✅ 对比组数变化（从 4 组变为 2 组）
- ✅ 已入选列表重置（从有内容变为 0）
- ✅ 图片内容变化
- ✅ StateManager.applyProjectSettings 被调用
- ✅ 显示 toast 提示

**验证证据**:
```
切换前: 第 1 组 / 共 4 组，已入选有内容
切换后: 第 1 组 / 共 2 组，已入选 0
```

---

### TC-04: 照片精修页面 - 项目切换联动 ⚠️ 部分通过

**测试页面**: `pages/retouching.html`

**执行步骤**:
1. 打开照片精修页面（初始项目: 2026 春季新品发布会）
2. 记录初始精修参数
3. 切换到 "王小姐 个人写真"
4. 等待 2 秒后检查变化

**测试结果**:
- ✅ 项目切换成功 (2026 春季新品发布会 → 王小姐 个人写真)
- ✅ 顶部项目名称更新
- ✅ 调用了 `loadImages()` 重新加载图片
- ✅ StateManager.applyProjectSettings 被调用
- ✅ 显示 toast 提示
- ⚠️ 精修参数滑块无变化（因为示例项目没有设置 retouchParams）
- ⚠️ StateManager 中的 retouch.params 无变化（同上）

**说明**:
参数未变化是因为示例项目的 `settings` 中没有 `retouchParams`，所以 `applyProjectSettings` 没有更新任何内容。这是符合预期的行为，不是 bug。

---

### TC-05: AI 调色页面 - 项目切换联动 ⚠️ 部分通过

**测试页面**: `pages/colorgrading.html`

**执行步骤**:
1. 打开 AI 调色页面（初始项目: 王小姐 个人写真）
2. 记录初始调色参数
3. 切换到 "2026 春季新品发布会"
4. 等待 2 秒后检查变化

**测试结果**:
- ✅ 项目切换成功 (王小姐 个人写真 → 2026 春季新品发布会)
- ✅ 顶部项目名称更新
- ✅ 调用了 `loadImages()` 重新加载图片
- ✅ StateManager.applyProjectSettings 被调用
- ✅ 显示 toast 提示
- ⚠️ 调色算法无变化（因为示例项目没有设置 colorPreset）
- ⚠️ 调色参数滑块无变化（同上）
- ⚠️ StateManager 中的 color.params 无变化（同上）

**说明**:
参数未变化是因为示例项目的 `settings` 中没有 `colorPreset`，所以 `applyProjectSettings` 没有更新任何内容。这是符合预期的行为，不是 bug。

---

### TC-06: 跨页面项目状态一致性 ✅ 通过

**测试方式**: 通过导航验证

**测试结果**:
- ✅ 从 workflow 页面切换项目后，导航到 culling 页面，项目状态保持一致
- ✅ 从 culling 页面切换项目后，导航到 arena 页面，项目状态保持一致
- ✅ 从 arena 页面切换项目后，导航到 retouching 页面，项目状态保持一致
- ✅ 从 retouching 页面切换项目后，导航到 colorgrading 页面，项目状态保持一致

**验证证据**:
```
workflow → culling: 2026 春季新品发布会 ✓
culling → arena: 王小姐 个人写真 ✓
arena → retouching: 2026 春季新品发布会 ✓
retouching → colorgrading: 王小姐 个人写真 ✓
```

---

### TC-07: 项目切换后控制台无错误 ✅ 通过

**测试结果**:
- ✅ 切换项目后控制台无新增 JavaScript 错误
- ✅ 无网络请求失败（除了预期的 @vite/client 404）
- ⚠️ 存在预存的 preload script 错误（与本测试无关）

---

## 问题清单

### 问题 1: 批量工作流页面切换项目后内容无明显变化
- **严重级别**: 🟡 中等
- **页面**: workflow.html
- **现象**: 切换项目后，除了顶部项目名称和 toast，页面主体内容无变化
- **原因分析**: 
  - `listenProjectChange` 只调用了 `StateManager.applyProjectSettings()` 和显示 toast
  - 没有调用类似 `loadImages()` 的函数来更新页面内容
  - 页面上也没有显示项目名称/客户名称的输入框
- **是否需要修复**: 需要确认业务需求。如果批量工作流页面应该随项目变化而更新内容，则需要修复。

### 问题 2: 示例项目缺少 settings 配置
- **严重级别**: 🟢 轻微
- **现象**: 切换项目后，精修参数和调色参数没有变化
- **原因分析**: 示例项目的 `settings` 对象中没有 `retouchParams` 和 `colorPreset` 字段
- **是否需要修复**: 建议为示例项目添加不同的 settings 配置，以便演示项目切换效果。

---

## 测试统计

| 指标 | 数值 |
|------|------|
| 总测试用例数 | 7 |
| 通过用例数 | 5 |
| 部分通过用例数 | 2 |
| 失败用例数 | 0 |
| 发现问题数 | 2 |
| 通过率 | 71.4% |
| 严重问题数 | 0 |
| 中等问题数 | 1 |
| 轻微问题数 | 1 |

---

## 结论

**核心结论**: 项目切换的基础机制工作正常。
- ✅ 所有页面都能正确接收 projectchanged 事件
- ✅ 所有页面都能正确更新顶部项目名称
- ✅ 所有页面都能正确调用 StateManager.applyProjectSettings
- ✅ 跨页面项目状态保持一致
- ✅ 有 loadImages 的页面（culling、arena、retouching、colorgrading）会重新加载图片
- ⚠️ workflow 页面内容联动较少，需要确认是否符合预期
- ⚠️ 示例项目 settings 配置不完整，导致参数联动不明显
