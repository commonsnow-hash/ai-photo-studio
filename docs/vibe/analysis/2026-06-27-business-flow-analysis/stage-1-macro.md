# Stage 1: 宏观认知

## 项目概览

**项目名称:** AI Photo Studio - 智能修图工作站
**项目类型:** 前端 Web 应用 / 专业摄影师工具
**技术栈:** 原生 HTML/CSS/JavaScript + Tailwind CSS
**设计风格:** 暗色主题 + 暖珊瑚色品牌色 + 信息密集型专业工具界面

## 项目结构

```
AI-studio-demo/
├── index.html                      # 入口页（重定向到智能选片）
├── colors_and_type.css             # 品牌设计令牌 (Design Tokens)
├── assets/
│   └── samples/                    # 20张样例照片 (photo-01 ~ photo-20)
├── pages/                          # 5个功能页面
│   ├── culling.html               # 智能选片
│   ├── arena.html                 # 照片去重 (原 Arena 擂台)
│   ├── retouching.html            # 照片精修
│   ├── colorgrading.html          # AI 调色
│   └── workflow.html              # 批量工作流
├── partials/
│   └── project-shell.html         # 项目外壳 (头部/导航/底部)
├── js/
│   ├── state-manager.js           # 全局状态管理
│   ├── data-bridge.js             # 跨页数据传递
│   ├── page-logic.js              # 页面交互逻辑
│   ├── image-processor.js         # Canvas 图像处理
│   ├── mock-data.js               # Mock 数据层
│   ├── error-handler.js           # 错误处理
│   ├── ui-components.js           # UI 组件
│   ├── constants.js               # 常量定义
│   ├── modules/                   # 核心业务模块
│   │   ├── culling-engine.js      # 选片引擎 (7阶段管线)
│   │   ├── arena-manager.js       # Arena 对决管理器
│   │   ├── retouch-engine.js      # 精修引擎 (11步管线)
│   │   ├── color-engine.js        # 调色引擎 (5种算法)
│   │   ├── workflow-engine.js     # 工作流引擎 (7阶段)
│   │   └── file-manager.js        # 文件管理模块
│   ├── components/                # UI 组件
│   │   ├── batch-panel.js         # 批量处理面板
│   │   └── step-indicator.js      # 步骤指示器
│   └── utils/
│       └── image-data.js          # 图片数据工具
└── css/
    └── shell.css                  # 外壳样式
```

## 核心功能模块

| 模块 | 文件 | 核心职责 |
|------|------|---------|
| 智能选片 | culling-engine.js | 7阶段AI选片管线、预设管理、评分算法 |
| 照片去重 | arena-manager.js | 分组对决、7种决策、撤销/重做 |
| 照片精修 | retouch-engine.js | 11步精修管线、Canvas实时效果 |
| AI调色 | color-engine.js | 5种调色算法、ROI蒙版、LUT导出 |
| 批量工作流 | workflow-engine.js | 7阶段流水线、批量处理、进度追踪 |
| 文件管理 | file-manager.js | 文件夹选择、拖拽上传、预览生成 |
| 状态管理 | state-manager.js | 全局状态、订阅、持久化 |
| 数据桥梁 | data-bridge.js | 跨页数据传递、sessionStorage |

## 页面导航结构

```
智能选片 (culling.html)
    ↓ (进入照片去重按钮)
照片去重 (arena.html)
    ↓ (进入照片精修按钮)
照片精修 (retouching.html)
    ↓ (进入AI调色按钮)
AI调色 (colorgrading.html)

批量工作流 (workflow.html)  ← 独立入口，自动化全流程
```

## 数据流概览

1. **输入:** 本地图片文件夹 / 拖拽上传 / Mock 数据
2. **处理:** 选片 → 去重 → 精修 → 调色
3. **输出:** 处理后图片 / LUT 文件
4. **状态传递:** sessionStorage + ImageDataUtils + DataBridge

## 设计系统

- **品牌色:** #d97757 (暖珊瑚色)
- **辅助色:** #788c5d (绿), #6a9bcc (蓝)
- **字体:** Outfit (Google Fonts)
- **主题:** 暗色模式 (dark theme)
- **布局:** 信息密集型专业工具界面
