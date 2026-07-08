# Spec: Mock Data and Operations

## 目标

为 AI Photo Studio demo 添加 mock 数据和交互操作，使其看起来像可用的系统。

## 数据模型

### 图片数据 (mockImages)
- 152 张图片
- 每张包含: id, filename, score, selected, starred, phaseResults
- 分布在 12 个 Arena 组

### Arena 状态
- 当前组 / 总组数
- 每组 4 张候选图
- 已入选列表
- 投票历史

### 工作流状态
- P0-P7 管线阶段
- 每个阶段的: 状态(waiting/active/completed/error)、耗时
- 输入/输出路径
- 阶段开关

## 交互操作

### culling.html
- [x] 点击缩略图选中/取消
- [x] 预设切换
- [x] 滑块调节比例
- [x] 开始选片动画
- [x] 进度条更新

### arena.html
- [x] 投票操作
- [x] 撤销功能
- [x] 组别进度
- [x] 自动决策

### retouching.html
- [x] 滑块实时值
- [x] 开关切换
- [x] 处理动画
- [x] 导出提示

### colorgrading.html
- [x] 算法选择
- [x] 参数滑块
- [x] 参考图上传
- [x] 审计日志

### workflow.html
- [x] 阶段开关
- [x] 批量处理模拟
- [x] 画廊更新
- [x] 失败记录

## 技术实现

- 纯 JavaScript，无框架依赖
- localStorage 持久化
- CSS 动画处理
- 模块化代码结构
