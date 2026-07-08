# Workflow Automation Spec

## 项目概述

AI Photo Studio 工作流自动化功能：用户选择照片文件夹后，系统自动完成「选片→擂台→精修→调色→输出」全流程。

## 架构设计

### 四层架构
- **UI Layer**：工作流页面、选片页面（增强）
- **Business Logic**：WorkflowEngine（增强）、FileManager（新增）、Navigation（新增）
- **State & Data**：StateManager（扩展）
- **Infrastructure**：File API、Canvas、localStorage

### 核心模块
1. **FileManager** — 文件选择、预览生成、内存管理
2. **WorkflowEngine** — 7 阶段流水线引擎（增强）
3. **Navigation** — 页面导航、跨页数据传递
4. **Workflow UI** — 工作流页面重设计

## 功能规格

### 1. 文件导入
- 支持点击选择文件夹（`<input webkitdirectory>`）
- 支持拖拽文件夹上传
- 自动过滤图片格式（JPG/PNG/WEBP/RAW）
- 生成预览缩略图（ObjectURL）
- 显示文件数量和总大小

### 2. 7 阶段工作流
| 阶段 | 名称 | 说明 |
|------|------|------|
| P0 | 扫描解码 | 读取文件夹、生成预览 |
| P1 | 智能选片 | AI 自动选片（模拟 CullingEngine） |
| P2 | Arena 对决 | 相似组自动对决（模拟 ArenaManager） |
| P3 | 高清解码 | 全分辨率解码（模拟） |
| P4 | 人像精修 | 11 步 AI 精修（模拟 RetouchEngine） |
| P5 | AI 调色 | 颜色转移（模拟 ColorEngine） |
| P6 | 渲染输出 | 格式转换、导出（模拟） |

### 3. 实时进度展示
- 顶部阶段总进度条（7 阶段）
- 当前阶段详细进度
- 缩略图网格实时预览
- 统计面板（耗时、速度、成功/失败数）

### 4. 控制功能
- 开始 / 暂停 / 继续 / 停止
- 重新开始
- 选择其他文件夹

## 数据模型

### WorkflowImage
```
{
  id, filename, file, previewUrl, size, width, height,
  stages: { scan, cull, arena, decode, retouch, color, render },
  retouchedUrl, colorGradedUrl, finalUrl
}
```

### WorkflowState
```
{
  engineState: IDLE|RUNNING|PAUSED|COMPLETED|ERROR,
  currentStage, overallProgress,
  stages: { ... },
  stats: { total, success, failed, skipped },
  images: { all, selected, winners, retouched, colorGraded, final },
  results, failures
}
```

## UI 设计

### 工作流页面布局
- 顶部：标题 + 控制按钮（选择文件夹/开始/暂停）
- 上部：阶段进度条（P0-P6）
- 中部：当前阶段详情 + 实时预览网格
- 底部：统计面板

## 技术约束

- 纯前端实现，无后端
- 使用 File API 读取本地文件
- 使用 Canvas 进行图像处理（可选，用于模拟效果）
- 使用 localStorage 持久化状态
- 兼容现代浏览器（Chrome/Edge/Safari/Firefox）
