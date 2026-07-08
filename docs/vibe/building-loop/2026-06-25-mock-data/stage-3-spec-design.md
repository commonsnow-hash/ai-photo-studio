# Stage 3: 方案设计

**日期**: 2026-06-25
**Run ID**: 2026-06-25-mock-data

## 技术方案

### 文件结构

```
js/
├── mock-data.js     # Mock 数据层
└── page-logic.js    # 页面逻辑
```

### Mock 数据模型

```javascript
// 图片数据
const mockImages = [
  {
    id: 'DSC_4521',
    filename: 'DSC_4521.RAW',
    path: '/婚礼/2024-06/RAW/',
    width: 6000,
    height: 4000,
    size: '28.4 MB',
    format: 'NEF (RAW)',
    score: 0.92,
    qualityScore: 0.82,
    faceScore: 0.91,
    uniqueness: 0.75,
    aestheticScore: 0.68,
    selected: true,
    starred: true,
    phaseResults: {...}
  },
  // ... 152 images
]

// 预设配置
const presets = [
  { id: 'wedding', name: '婚礼跟拍', description: '保留仪式、情感、细节' },
  { id: 'portrait', name: '人像写真', description: '优选表情、构图、光线' },
  { id: 'event', name: '活动记录', description: '覆盖场景、人物、关键时刻' }
]

// Arena 数据
const arenaState = {
  currentGroup: 3,
  totalGroups: 12,
  currentRound: 1,
  winners: [],
  groups: [...]
}
```

### 页面逻辑实现

1. **culling.html**
   - 点击缩略图切换选中状态
   - 预设卡片切换
   - 滑块实时更新数值
   - 开始选片按钮触发动画
   - 进度条模拟更新

2. **arena.html**
   - 投票按钮更新状态
   - 组别进度更新
   - 撤销操作
   - 自动决策模拟

3. **retouching.html**
   - 滑块值实时显示
   - 开关状态切换
   - 处理动画模拟
   - 导出提示

4. **colorgrading.html**
   - 算法单选高亮
   - 参数滑块联动
   - 审计日志时间动态

5. **workflow.html**
   - 阶段开关切换
   - 批量处理进度模拟
   - 管线状态更新

### 数据持久化

使用 localStorage 实现页面间数据共享：
- 已选中的图片列表
- Arena 投票结果
- 用户设置

## 实施计划

1. 创建 `js/mock-data.js` - Mock 数据层
2. 创建 `js/page-logic.js` - 页面逻辑
3. 修改 5 个 HTML 页面，引入 JS 并添加交互

## 评分

Spec 完整度: 85/100
