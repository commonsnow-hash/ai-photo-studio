# Plan: 真实图片处理与流转实施计划

## Phase 1: 资源准备
- [ ] 从 test 目录选取 12 张图片，复制到 assets/samples/
- [ ] 更新 mock-data.js，添加真实图片路径

## Phase 2: 基础图片替换
- [ ] culling.html: 缩略图替换为真实图片 + 大图预览
- [ ] arena.html: 左右对比图替换 + 投票切换
- [ ] workflow.html: 输出画廊真实图片

## Phase 3: Canvas 实时处理
- [ ] 创建 js/image-processor.js (Canvas 图像处理工具)
- [ ] retouching.html: 精修前后对比 + 滑块联动
- [ ] colorgrading.html: 调色算法切换 + 强度调节

## Phase 4: 数据流转与优化
- [ ] 页面间图片数据共享
- [ ] 图片预加载优化
- [ ] 交互细节打磨
