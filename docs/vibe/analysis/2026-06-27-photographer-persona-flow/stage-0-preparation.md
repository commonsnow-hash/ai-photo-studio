# Stage 0: 准备阶段 — 摄影师 Persona 全功能业务闭环分析

## 基本信息

| 项 | 值 |
|---|---|
| **Run ID** | 2026-06-27-photographer-persona-flow |
| **分析日期** | 2026-06-27 |
| **项目路径** | /Users/blacksheep/AI/AI-studio-demo |
| **分析目标** | 以「摄影师」Persona 为视角，串演 AI Photo Studio 系统所有功能模块的完整业务流程闭环 |
| **分析视角** | Persona-driven (Persona: 王小明 — 中型摄影工作室主理人) |
| **分析深度** | 深度 — 包含每步操作、状态变化、数据持久化点、跨页流转 |

## Persona 定义

### 基本档案

| 属性 | 值 |
|---|---|
| **姓名** | 王小明 (Wang Xiaoming) |
| **角色** | 独立摄影师 / 中型摄影工作室主理人 |
| **业务类型** | 婚礼跟拍、人像写真、活动记录 |
| **典型项目规模** | 婚礼 800-1500 张 RAW; 人像 100-300 张; 活动 200-500 张 |
| **每日工作流程** | 拍摄 → 导入 → 选片 → 精修 → 调色 → 交付 (8-12 小时) |
| **痛点** | 重复劳动多、选片效率低、跨页数据丢失、客户选片难管控 |
| **使用系统** | AI Photo Studio (本项目) |

### 核心诉求

1. **效率**：把重复性的初筛、对决、精修、调色交给 AI，自己专注于审美判断
2. **质量**：保留对最终成品的完全控制权（参数可调、决策可撤销）
3. **可追溯**：每张照片的处理历史、参数、决策都可追溯，便于二次返工
4. **客户交付**：能生成客户选片页面、可加水印、可批量打包

## 分析范围

### 包含的功能模块 (全功能覆盖)

按业务发生顺序展开：

1. **项目管理** (projects.html + project-manager.js)
   - 项目创建、切换、归档、删除
   - 项目进度跟踪、状态管理
   - 搜索、筛选、置顶
   - 上下文下拉切换

2. **智能选片** (culling.html + culling-engine.js)
   - 7 阶段 AI 选片管线
   - 3 种预设（婚礼跟拍 / 人像写真 / 活动记录）
   - 选片比例可调
   - 评分可视化

3. **照片去重** (arena.html + arena-manager.js)
   - 4 张分组对决
   - 7 种决策（LEFT/RIGHT/BOTH_KEEP/BOTH_DROP/KICK_LEFT/KICK_RIGHT/SKIP）
   - Undo/Redo 栈
   - 自动决策

4. **照片精修** (retouching.html + retouch-engine.js)
   - 11 步精修管线
   - 单图/批量两种模式
   - Canvas 实时预览
   - 前后对比

5. **AI 调色** (colorgrading.html + color-engine.js)
   - 5 种算法（Auto / Reinhard / Histogram 3D / OT1D / MKL）
   - 参考预设（6 种风格）
   - ROI 蒙版
   - LUT 导出

6. **批量工作流** (workflow.html + workflow-engine.js)
   - 7 阶段全自动流水线
   - 暂停/继续/取消
   - 失败重试

### 辅助模块（贯穿全程）

- **FileManager** — 文件夹选择、拖拽上传
- **StateManager** — 全局状态 + localStorage 持久化
- **DataBridge** — 跨页数据传递 (sessionStorage)
- **ImageDataUtils** — 图片数据序列化
- **ExifReader** — EXIF 元数据读取
- **FilterSort** — 图片列表过滤排序
- **CompareView** — 前后对比视图
- **ShortcutManager** — 快捷键管理
- **ClientGallery** — 客户选片 HTML 生成
- **WatermarkTool** — 文字/图片水印
- **ReferencePresets** — 调色参考预设

## 分析维度

1. **业务时序**：按真实工作日的时间顺序展开每一步操作
2. **状态变化**：每步操作触发哪些 StateManager 状态变化
3. **数据流转**：跨页数据如何传递（DataBridge + sessionStorage）
4. **用户决策点**：摄影师在哪里需要做判断、参数怎么调
5. **闭环验证**：起点（导入照片）→ 终点（客户交付）是否完整
6. **异常路径**：出错时（撤销/失败/误操作）的应对机制

## 输出形式

- 多文件 Code Wiki
- 包含：
  - Photographer Persona Journey Map（旅程地图）
  - State State Machine（状态机）
  - Cross-Page Data Flow Diagram（跨页数据流图）
  - Decision Points Catalog（决策点清单）
  - Exception Paths Catalog（异常路径清单）

## 反幻觉承诺

- 每个论断必须有 file:line 引用
- 不夸大功能，所有功能描述以代码为依据
- 不杜撰 Persona 行为，所有操作必须可在 UI 中找到入口