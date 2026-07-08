# AI Photo Studio

> 智能修图工作站 - 面向专业摄影师的 AI 辅助修图工具

## 功能特性

- **📂 项目管理** - 项目 CRUD、回收站、5种类型、置顶收藏
- **📸 智能选片** - 7阶段 AI 管线（解码→预检→人脸→深度→去重→审美→排序）
- **⚔️ 照片去重** - Arena 对决 + 7种决策 + Undo/Redo + 自动决策
- **✨ 照片精修** - 11步精修（磨皮/美白/去瑕疵等）+ 对比视图
- **🎨 AI 调色** - 5种算法 + 6种预设 + LUT 导出
- **🔄 批量工作流** - P0-P6 一键 7阶段自动处理

## 技术栈

- **前端**: HTML5 + CSS3 + JavaScript (ES6+)
- **状态管理**: StateManager + localStorage/sessionStorage
- **图像处理**: Canvas API
- **部署**: GitHub Pages

## 快速开始

```bash
# 本地运行
python3 -m http.server 8000
# 访问 http://localhost:8000
```

## 项目结构

```
AI Photo Studio/
├── index.html          # 入口页面
├── pages/              # 业务页面
│   ├── projects.html   # 项目管理
│   ├── culling.html    # 智能选片
│   ├── arena.html      # 照片去重
│   ├── retouching.html # 照片精修
│   ├── colorgrading.html # AI 调色
│   └── workflow.html   # 批量工作流
├── js/                 # JavaScript 模块
│   ├── state-manager.js      # 全局状态管理
│   ├── mock-data.js          # Mock 数据
│   ├── modules/              # 业务模块
│   ├── utils/                # 工具函数
│   └── components/           # UI 组件
├── css/                # 样式文件
└── assets/             # 静态资源
    ├── samples/        # 样片图片
    └── projects/       # 项目图片
```

## License

MIT