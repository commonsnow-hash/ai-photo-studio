# 功能规格说明 (Spec)

## 项目：AI Photo Studio 工作流贯通与体验提升

### 版本：1.0
### 日期：2026-06-26

---

## 1. 目标

解决 vibe-analysis 中发现的核心问题：
1. 消除两套逻辑并行运行的技术债务
2. 统一跨页面数据格式，减少流转 bug
3. 统一批量处理 UI 组件和交互模式
4. 增强页面流转的视觉衔接和状态反馈

---

## 2. 数据契约

### 2.1 ImageData 标准接口

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `id` | string | ✅ | 唯一标识，格式: `img-{timestamp}-{index}` |
| `filename` | string | ✅ | 文件名 |
| `src` | string | ✅ | 图片源（相对路径，用于跨页传递） |
| `previewUrl` | string | ❌ | 预览 URL（blob URL，页面内使用，不跨页传递） |
| `score` | number | ❌ | 评分（选片阶段用） |
| `metadata.width` | number | ❌ | 图片宽度 |
| `metadata.height` | number | ❌ | 图片高度 |
| `metadata.size` | number | ❌ | 文件大小（字节） |
| `status` | string | ✅ | 处理状态: `pending` / `processing` / `done` / `error` |
| `errorMessage` | string | ❌ | 错误信息 |

### 2.2 跨页传递规范

| Key | 说明 | 内容 |
|-----|------|------|
| `workflow.version` | 数据版本号 | `1` |
| `workflow.culling.selected` | 选片选中的图片 | ImageData[]（去除 previewUrl） |
| `workflow.arena.winners` | Arena 胜出的图片 | ImageData[]（去除 previewUrl） |
| `workflow.retouch.done` | 精修完成的图片 | ImageData[]（去除 previewUrl） |
| `workflow.color.done` | 调色完成的图片 | ImageData[]（去除 previewUrl） |

### 2.3 工具函数

- `ImageDataUtils.create(raw, index)` - 创建标准 ImageData
- `ImageDataUtils.toTransfer(img)` - 转换为跨页传递格式
- `ImageDataUtils.fromTransfer(data)` - 从传递格式恢复（加载 blob）
- `ImageDataUtils.validate(data)` - 校验数据格式

---

## 3. 批量处理组件 (BatchPanel)

### 3.1 组件结构

```
┌─────────────────────────────────────┐
│  批量处理  (6 张)                    │
│  ┌───────────────────────────────┐ │
│  │ ████████████████░░░░  67%    │ │
│  │ 处理中：photo-03.png · 剩余 12s│ │
│  └───────────────────────────────┘ │
│  ┌────┐┌────┐┌────┐┌────┐┌────┐    │
│  │ ✓  ││ ✓  ││ ⏳  ││ □  ││ □  │ ...│
│  └────┘└────┘└────┘└────┘└────┘    │
│                                     │
│  [ 开始批量处理 ]                    │
└─────────────────────────────────────┘
```

### 3.2 配置项

```javascript
{
  container: string,           // 容器选择器
  title: string,               // 标题
  images: ImageData[],         // 图片列表
  actionLabel: string,         // 操作按钮文字
  onStart: (images) => void,   // 开始处理回调
  onProgress: (index, img) => void,  // 单张进度回调
  onComplete: (images) => void,  // 全部完成回调
  onImageClick: (index, img) => void  // 点击缩略图回调
}
```

### 3.3 方法

| 方法 | 说明 |
|------|------|
| `setImages(images)` | 设置图片列表 |
| `start()` | 开始处理（显示进度条） |
| `updateProgress(index, status, data?)` | 更新单张图片的处理状态 |
| `complete()` | 标记全部完成 |
| `setSelectedIndex(index)` | 设置当前选中的缩略图 |
| `showNextButton(label, onClick)` | 显示「下一步」按钮 |

### 3.4 状态

- `idle` - 空闲
- `processing` - 处理中
- `done` - 已完成
- `error` - 有错误

---

## 4. 步骤指示器 (StepIndicator)

### 4.1 视觉设计

```
[ 选片 ] → [ 擂台 ] → [ 精修 ] → [ 调色 ] → [ 完成 ]
   ✓         ✓         ●         ○         ○
```

### 4.2 配置

```javascript
{
  steps: [
    { key: 'culling', label: '选片' },
    { key: 'arena', label: '擂台' },
    { key: 'retouch', label: '精修' },
    { key: 'color', label: '调色' },
    { key: 'done', label: '完成' }
  ],
  currentStep: 'retouch',  // 当前步骤
  completedSteps: ['culling', 'arena']  // 已完成步骤
}
```

### 4.3 方法

| 方法 | 说明 |
|------|------|
| `setCurrentStep(key)` | 设置当前步骤 |
| `markCompleted(key)` | 标记某步骤完成 |
| `reset()` | 重置所有步骤 |

---

## 5. 页面改造清单

### 5.1 选片页面 (culling.html)

- [ ] 数据格式统一为 ImageData
- [ ] 侧边栏「进入 Arena」按钮改为 BatchPanel 组件的完成态
- [ ] 添加步骤指示器（当前：选片）
- [ ] 跳转前确认对话框
- [ ] 删除 HTML 中的 Enhanced Logic 脚本
- [ ] 逻辑整合到 `page-logic.js` 的 `initCullingPage()`

### 5.2 Arena 页面 (arena.html)

- [ ] 数据格式统一为 ImageData
- [ ] 侧边栏 winner 列表整合到 BatchPanel 组件
- [ ] 添加步骤指示器（当前：擂台，已完成：选片）
- [ ] 跳转前确认对话框
- [ ] 跳转后加载骨架屏
- [ ] 删除 HTML 中的 Enhanced Logic 脚本
- [ ] 逻辑整合到 `page-logic.js` 的 `initArenaPage()`

### 5.3 精修页面 (retouching.html)

- [ ] 数据格式统一为 ImageData
- [ ] 左侧批量面板替换为 BatchPanel 组件
- [ ] 添加步骤指示器（当前：精修，已完成：选片+擂台）
- [ ] 跳转前确认对话框
- [ ] 跳转后加载骨架屏
- [ ] 删除 HTML 中的 Enhanced Logic 脚本
- [ ] 逻辑整合到 `page-logic.js` 的 `initRetouchingPage()`

### 5.4 调色页面 (colorgrading.html)

- [ ] 数据格式统一为 ImageData
- [ ] 左侧批量面板替换为 BatchPanel 组件
- [ ] 添加步骤指示器（当前：调色，已完成：选片+擂台+精修）
- [ ] 完成态视觉优化
- [ ] 删除 HTML 中的 Enhanced Logic 脚本
- [ ] 逻辑整合到 `page-logic.js` 的 `initColorGradingPage()`

---

## 6. 错误处理规范

| 场景 | 处理方式 | 用户反馈 |
|------|---------|---------|
| 图片加载失败 | 显示破损图标 + 重试按钮 | Toast: "图片加载失败，点击重试" |
| sessionStorage 满 | 降级到内存存储 | Toast: "存储空间不足，数据将在刷新后丢失" |
| JSON 解析失败 | 降级到默认数据 | Toast: "数据解析失败，已加载示例数据" |
| fetch 网络错误 | 显示错误状态 + 重试 | Toast: "网络错误，请检查网络后重试" |
| 批量处理中断 | 保存进度到 sessionStorage | 刷新后提示"检测到未完成的处理，是否继续？" |
