# Stage 1: 宏观理解

## 问题现象
用户反馈：顶部导航栏项目下拉菜单更换项目时，只有智能选片（culling）tab 页面的内容会变化，其他 tab（去重 arena、精修 retouching、调色 colorgrading、批量工作流 workflow）都不会变化，所展示的内容和选择的项目无关。

## 涉及页面
1. `pages/culling.html` - 智能选片（✅ 正常）
2. `pages/arena.html` - 照片去重（❌ 不随项目变化）
3. `pages/retouching.html` - 照片精修（❌ 不随项目变化）
4. `pages/colorgrading.html` - AI 调色（❌ 不随项目变化）
5. `pages/workflow.html` - 批量工作流（❌ 不随项目变化）

## 各页面项目切换处理概览

### 共同点
- 所有页面都有 `listenProjectChange()` 函数监听 `projectchanged` 事件
- 所有页面都会调用 `StateManager.applyProjectSettings(project)`
- 所有页面都会显示 toast 提示

### 关键差异

| 页面 | 切换项目时调用 | 图片加载逻辑 |
|------|--------------|-------------|
| culling.html | `loadDefaultImages()` | 直接从项目图片库加载 |
| arena.html | `loadImages()` | 三级 fallback（见下） |
| retouching.html | `loadImages()` | 三级 fallback（见下） |
| colorgrading.html | `loadImages()` | 三级 fallback（见下） |
| workflow.html | （无） | 不加载图片 |

### 三级 fallback 逻辑（arena/retouching/colorgrading）
```
1. 从 ImageDataUtils.loadFromStorage('workflow.xxx.images') 加载
   ↓（如果不够）
2. 从 sessionStorage.getItem('xxxImages') 加载（旧格式）
   ↓（如果不够）
3. 调用 loadDefaultImages() 从项目图片库加载
```

### 初步假设
**根因假设**：arena/retouching/colorgrading 的 `loadImages()` 优先从 sessionStorage 加载数据，而不是从当前项目的图片库加载。当 sessionStorage 中有数据时（例如之前使用过批量工作流），切换项目不会触发从项目图片库重新加载，因此页面内容不会变化。

**验证点**：
- 检查 sessionStorage 中是否有 `workflow.arena.images`、`workflow.retouch.images`、`workflow.color.images`
- 清除 sessionStorage 后，切换项目是否会变化
- culling 没有这个问题，因为它直接调用 loadDefaultImages()
