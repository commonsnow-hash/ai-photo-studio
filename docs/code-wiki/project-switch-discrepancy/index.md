# 项目切换内容不一致问题分析

## 一句话总结

**只有智能选片页面的内容会跟随项目变化，其他页面不会的根因是：arena/retouching/colorgrading 页面的 `loadImages()` 函数优先从 sessionStorage 加载数据，而 sessionStorage 中的数据与当前项目无关，导致切换项目时页面内容不更新。**

---

## 问题现象

| 页面 | 切换项目时内容变化吗？ | 原因 |
|------|----------------------|------|
| 智能选片 (culling) | ✅ 变化 | 直接从项目图片库加载 |
| 照片去重 (arena) | ❌ 不变化 | 优先从 sessionStorage 加载 |
| 照片精修 (retouching) | ❌ 不变化 | 优先从 sessionStorage 加载 |
| AI 调色 (colorgrading) | ❌ 不变化 | 优先从 sessionStorage 加载 |
| 批量工作流 (workflow) | ⚠️ 变化不明显 | 没有图片展示区域 |

---

## 根因详解

### 1. 智能选片页面（正常）

**加载逻辑**:
```
切换项目 → projectchanged 事件 → loadDefaultImages()
    ↓
ProjectImages.getCurrentLibrary() → 获取当前项目的 imageLibrary
    ↓
加载并渲染图片 + 更新文件夹名称
    ↓
✅ 页面内容变化
```

**文件**: [culling.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/culling.html#L1403-L1421)

---

### 2. 去重/精修/调色页面（有问题）

**加载逻辑**:
```
切换项目 → projectchanged 事件 → loadImages()
    ↓
┌─ 检查 sessionStorage ────────────────────────┐
│  1. workflow.arena.images 有数据吗？            │
│     ↓ 有（>=2 张）                              │
│     使用 sessionStorage 数据                    │
│     ❌ 不调用 loadDefaultImages()               │
│     ❌ 页面内容不变化                           │
│                                                │
│  2. sessionStorage 为空？                       │
│     ↓ 是                                        │
│     调用 loadDefaultImages()                    │
│     ✅ 从项目图片库加载                          │
└───────────────────────────────────────────────┘
```

**文件**:
- [arena.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L690-L724)
- [retouching.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/retouching.html#L579-L616)
- [colorgrading.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/colorgrading.html#L803-L840)

---

### 3. 为什么 sessionStorage 会有数据？

sessionStorage 中的数据通常来自**批量工作流**：
- 用户在 workflow 页面启动批量处理
- 每个步骤的结果会保存到 sessionStorage 对应的 key 中
- key 格式：`workflow.{step}.images`

**问题在于**：这些 sessionStorage 的 key **不包含项目 ID**，所以切换项目后仍然会加载旧项目的数据。

---

## 涉及的关键模块

| 模块 | 文件 | 作用 |
|------|------|------|
| ProjectContext | [project-context.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js) | 项目下拉菜单，触发 projectchanged 事件 |
| ProjectManager | [project-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/project-manager.js) | 项目数据管理，包含 imageLibrary |
| ProjectImages | [project-images.js](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/project-images.js) | 根据当前项目返回图片库 |
| ImageDataUtils | [image-data.js](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js) | sessionStorage 读写工具 |
| StateManager | [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js) | 全局状态管理 |

---

## 解决方案

### 方案 A：切换项目时清空 sessionStorage（推荐）

**思路**: 在 `projectchanged` 事件中，清空当前页面的 sessionStorage 数据，然后重新加载。

**修改位置**: 每个页面的 `listenProjectChange()` 函数

**优点**:
- 改动小，逻辑清晰
- 符合直觉：换项目了，之前的工作流数据就不适用了
- 确保切换项目后必然从项目图片库加载

**缺点**:
- 可能丢失未保存的工作进度

### 方案 B：sessionStorage 按项目隔离

**思路**: 将 sessionStorage 的 key 改为包含项目 ID，例如 `workflow.{projectId}.arena.images`

**优点**:
- 每个项目有独立的工作流进度
- 切换项目后自动恢复对应项目的数据

**缺点**:
- 改动大，需要修改所有涉及 sessionStorage 的地方
- 存储数据量增加

### 方案 C：增加"是否项目切换"标志

**思路**: 在 `loadImages()` 中增加参数，如果是项目切换触发的，就跳过 sessionStorage 检查。

**优点**:
- 保留 sessionStorage 数据
- 比较灵活

**缺点**:
- 逻辑更复杂
- 需要传递额外参数

---

## 设计意图 vs 实际问题

### 设计意图（推测）
```
批量工作流 → 选片 → 去重 → 精修 → 调色
   ↓         ↓      ↓      ↓      ↓
 配置参数   选结果  去重结果 精修结果 调色结果
   ↓
保存到 sessionStorage
```

工作流模式下，每个步骤的结果应该从上一步来，而不是从项目图片库重新加载。这就是为什么 arena/retouching/colorgrading 优先从 sessionStorage 加载。

### 实际问题
用户可以**直接访问**这些页面，而不是通过工作流进入。在这种情况下：
- sessionStorage 可能为空 → 正常从项目图片库加载 ✅
- sessionStorage 可能有旧数据 → 展示的内容和当前项目无关 ❌
- 切换项目时，sessionStorage 不会清空 → 内容不变化 ❌

---

## 建议的修复优先级

1. **P0（高）**: 修复 arena/retouching/colorgrading 切换项目时内容不变化的问题
   - 推荐方案 A：切换项目时清空对应 sessionStorage

2. **P1（中）**: 改进 workflow 页面，显示项目相关信息
   - 显示项目名称、客户名称
   - 可能的话加载项目图片预览

3. **P2（低）**: 长期考虑 sessionStorage 按项目隔离
   - 需要更多设计和改动

---

## 验证方法

修复后，按以下步骤验证：

1. 打开 arena 页面
2. 打开浏览器控制台，执行 `sessionStorage.clear()`
3. 刷新页面
4. 切换项目，观察图片是否变化
5. 如果变化了，说明修复有效
