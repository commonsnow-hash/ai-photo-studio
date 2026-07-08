# Stage 3: 方案设计

## 一、设计原则

1. **渐进式改进**：在现有基础上逐步优化，不做破坏性重构
2. **向后兼容**：现有功能不能受影响，新功能以增强方式加入
3. **统一优先**：先解决「两套逻辑」问题，再做体验优化
4. **可验证**：每个阶段都有明确的可验证产出

---

## 二、统一数据契约（Data Contract）

### 2.1 ImageData 接口定义

```typescript
interface ImageData {
  id: string;                    // 唯一标识，格式: img-{timestamp}-{index}
  filename: string;              // 文件名，如 photo-01.png
  src: string;                   // 图片源（相对路径，用于跨页传递）
  previewUrl?: string;           // 预览 URL（blob URL，页面内使用）
  thumbnail?: string;            // 缩略图（可选）
  score?: number;                // 评分（选片阶段用）
  metadata: {                    // 元数据
    width?: number;
    height?: number;
    size?: number;
  };
  status: 'pending' | 'processing' | 'done' | 'error';  // 处理状态
  errorMessage?: string;         // 错误信息
}
```

### 2.2 跨页传递规范

- **存储位置**：sessionStorage
- **Key 命名**：`workflow.{stage}.images`
  - `workflow.culling.selected` - 选片选中的图片
  - `workflow.arena.winners` - Arena 胜出的图片
  - `workflow.retouch.done` - 精修完成的图片
  - `workflow.color.done` - 调色完成的图片
- **数据内容**：只传 `id`, `filename`, `src`, `score`, `metadata`（不传 previewUrl/blob URL）
- **版本号**：`workflow.version = 1`，用于未来兼容性

### 2.3 工具函数

提取到 `js/utils/image-data.js`：
- `createImageData(rawImage, index)` - 创建标准 ImageData 对象
- `toTransferFormat(imageData)` - 转换为跨页传递格式（去除 blob URL）
- `fromTransferFormat(data)` - 从传递格式恢复（重新创建 blob URL）
- `validateImageData(data)` - 校验数据格式

---

## 三、批量处理组件（BatchPanel）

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

### 3.2 组件 API

```javascript
// 创建批量处理面板
const batchPanel = new BatchPanel({
  container: '#batch-panel-container',
  title: '批量精修',
  images: [],           // ImageData 数组
  actionLabel: '开始批量精修',
  onStart: (images) => {
    // 开始处理
  },
  onProgress: (index, image) => {
    // 单张处理完成回调
  },
  onComplete: (images) => {
    // 全部完成回调
  },
  onImageClick: (index, image) => {
    // 点击缩略图回调
  }
});

// 方法
batchPanel.setImages(images);    // 设置图片
batchPanel.start();              // 开始处理
batchPanel.updateProgress(index, status, data);  // 更新单张进度
batchPanel.setSelectedIndex(index);  // 设置当前选中
```

### 3.3 状态

- **idle**：空闲，显示开始按钮
- **processing**：处理中，显示进度条和当前处理信息
- **done**：全部完成，显示完成状态和下一步按钮
- **error**：有错误，显示错误信息和重试按钮

---

## 四、架构整合方案

### 4.1 当前问题

```
HTML 页面
  ├─ page-logic.js (initCullingPage / initArenaPage / ...)
  └─ <script> IIFE (Enhanced Logic)
        ↓
      两套逻辑都在操作同一个 DOM，状态分散
```

### 4.2 目标架构

```
HTML 页面
  └─ page-logic.js (单一入口)
        ├─ 页面初始化 (initCullingPage / ...)
        ├─ 组件层 (BatchPanel / StepIndicator / ...)
        ├─ 工具层 (ImageData utils / Storage utils / ...)
        └─ 状态层 (StateManager)
```

### 4.3 整合策略

1. **功能迁移**：将各页面 HTML 中的 Enhanced Logic 功能迁移到 `page-logic.js` 对应函数
2. **状态统一**：所有页面状态统一到 StateManager，页面内部变量只是本地引用
3. **组件提取**：批量处理面板、步骤指示器等提取为可复用组件
4. **渐进删除**：迁移完成后，删除 HTML 中的 IIFE 脚本

---

## 五、页面流转视觉衔接

### 5.1 步骤指示器（StepIndicator）

顶部固定显示工作流进度：

```
[ 选片 ] → [ 擂台 ] → [ 精修 ] → [ 调色 ] → [ 完成 ]
   ✓         ✓         ●         ○         ○
```

- 组件名：`StepIndicator`
- 位置：页面顶部，固定或随滚动隐藏
- 当前步骤高亮，已完成步骤打勾

### 5.2 加载骨架屏

页面跳转后，图片加载过程中显示骨架屏：

```
┌─────────────────────────────────┐
│  正在加载 6 张图片...            │
│  ┌────┐┌────┐┌────┐┌────┐      │
│  │░░░░││░░░░││░░░░││░░░░│ ...  │
│  └────┘└────┘└────┘└────┘      │
└─────────────────────────────────┘
```

### 5.3 跳转确认

跳转前弹出确认对话框：

```
┌──────────────────────────────┐
│  确认进入 Arena 擂台？         │
│                              │
│  已选择 6 张图片               │
│  将进入擂台对决模式             │
│                              │
│      [ 取消 ]  [ 确认进入 ]   │
└──────────────────────────────┘
```

---

## 六、实施计划

### 阶段 1：基础建设（P1）
1. 创建 `js/utils/image-data.js` - 统一数据契约和工具函数
2. 创建 `js/components/batch-panel.js` - 批量处理面板组件
3. 创建 `js/components/step-indicator.js` - 步骤指示器组件

### 阶段 2：架构整合（P1）
4. 改造选片页面 - 使用新组件 + 整合逻辑到 page-logic.js
5. 改造 Arena 页面 - 使用新组件 + 整合逻辑到 page-logic.js
6. 改造精修页面 - 使用新组件 + 整合逻辑到 page-logic.js
7. 改造调色页面 - 使用新组件 + 整合逻辑到 page-logic.js

### 阶段 3：体验优化（P2）
8. 添加页面加载骨架屏
9. 添加跳转确认对话框
10. 完善错误处理和状态反馈

### 阶段 4：收尾验证
11. 端到端测试完整工作流
12. 清理冗余代码
13. 验证控制台无错误

---

## 七、文件结构变更

```
js/
  ├── utils/
  │   └── image-data.js        (新增)
  ├── components/
  │   ├── batch-panel.js       (新增)
  │   └── step-indicator.js    (新增)
  ├── state-manager.js         (保持)
  ├── workflow-engine.js       (保持)
  ├── culling-engine.js        (保持)
  ├── arena-manager.js         (保持)
  ├── retouch-engine.js        (保持)
  ├── color-engine.js          (保持)
  └── page-logic.js            (改造，整合所有页面逻辑)

pages/
  ├── culling.html             (删除 Enhanced Logic script)
  ├── arena.html               (删除 Enhanced Logic script)
  ├── retouching.html          (删除 Enhanced Logic script)
  ├── colorgrading.html        (删除 Enhanced Logic script)
  └── workflow.html            (删除 Enhanced Logic script)
```

---

## 八、Spec 完整度自评

| 维度 | 评分 | 说明 |
|------|------|------|
| 数据契约 | 90/100 | 接口定义清晰，有版本号机制 |
| 组件设计 | 85/100 | API 定义清晰，状态明确 |
| 架构方案 | 80/100 | 整合策略清晰，但具体迁移细节需实施中调整 |
| 实施计划 | 85/100 | 四个阶段，有明确依赖关系 |
| 可验证性 | 90/100 | 每个阶段都有可验证的产出 |

**综合评分：86/100**
