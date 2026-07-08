# Stage 1: 宏观认知

**日期**: 2026-06-25
**Run ID**: 2026-06-25-real-image-pipeline

## 项目宏观结构

```
AI-studio-demo/
├── index.html              # 首页 / Landing page
├── partials/               # 公共组件（shell.html 等）
├── pages/                  # 5 个功能页面
│   ├── culling.html        # 智能选片
│   ├── arena.html          # Arena 擂台
│   ├── retouching.html     # 人像精修
│   ├── colorgrading.html   # AI 调色
│   └── workflow.html       # 批量工作流
├── assets/                 # 图片资源
│   ├── hero-studio-dark.jpg
│   ├── portrait-sample.jpg
│   └── wedding-scene.jpg
└── js/                     # 交互逻辑
    ├── mock-data.js
    └── page-logic.js
```

## 各页面图片现状

| 页面 | 图片展示方式 | 数量 | 问题 |
|------|------------|------|------|
| culling.html | CSS 渐变背景 + 相机 SVG 占位 | 16 个缩略图 | 无真实图片，无大图预览 |
| arena.html | 渐变背景 + SVG 占位 | 2 张对比图 | 无真实图片对比 |
| retouching.html | `<img>` 引用 portrait-sample.jpg | 1 张（前后对比共用） | 有真实图但只有1张，前后对比无差异 |
| colorgrading.html | CSS 渐变占位 | 2 张（前后对比） | 无真实图片 |
| workflow.html | CSS 渐变背景 | 8 张输出画廊 | 无真实图片 |

## 测试图片资源

- **位置**: /Users/blacksheep/Downloads/test/
- **数量**: 80+ 张 JPG
- **规格**: 4000 x 6000 像素（人像竖图），约 14-15MB/张
- **内容**: 人像写真照片（适合做人像精修/调色 demo）
- **命名**: 3O9Axxxx.jpg 格式（序列编号）

## 现有资源

assets/ 目录已有 3 张图：
- portrait-sample.jpg - 已在 retouching 页面使用
- wedding-scene.jpg - 首页 hero 使用
- hero-studio-dark.jpg - 首页使用

## 评分

信息完整度: 90/100
