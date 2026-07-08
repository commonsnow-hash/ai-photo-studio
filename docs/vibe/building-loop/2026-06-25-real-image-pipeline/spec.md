# Spec: 真实图片处理与流转

## 目标

用真实测试图片 + Canvas 实时处理，让 AI Photo Studio demo 有真实的图片处理和流转感觉。

## 资源

- 来源: /Users/blacksheep/Downloads/test/
- 数量: 12 张
- 目标路径: assets/samples/portrait-01.jpg ~ portrait-12.jpg

## 功能清单

### Culling 选片
- [x] 缩略图真实图片
- [x] 点击大图预览
- [x] 选中/星标交互
- [x] 评分标签

### Arena 擂台
- [x] 左右真实对比图
- [x] 投票后切换下一组
- [x] 进度更新
- [x] 已入选列表

### Retouching 精修
- [x] 前后对比滑块（Canvas 实时）
- [x] 磨皮/美白/去瑕疵效果
- [x] 滑块参数联动
- [x] 处理动画

### Color Grading 调色
- [x] 前后对比滑块（Canvas 实时）
- [x] 5 种调色算法切换
- [x] 强度滑块
- [x] 审计日志动态

### Workflow 工作流
- [x] 输出画廊真实图片
- [x] 批量处理进度
- [x] 管线状态更新

### 数据流转
- [x] 统一图片池
- [x] localStorage 持久化
- [x] 页面间状态共享

## 技术实现

- Canvas API: 实时图像处理
- CSS filter: 简单效果 fallback
- localStorage: 状态持久化
- 纯前端，无后端依赖
