# Stage 2: 分类

> **Run ID:** 2026-06-27-projects-tab-analysis
> **日期:** 2026-06-27

---

## 项目类型判定

### 判定结果

| 维度 | 类型 | 置信度 | 依据 |
|------|------|--------|------|
| **系统类型** | Web 前端应用 | 100% | HTML/CSS/JS 纯前端项目 |
| **应用类型** | 专业工具软件 | 95% | 专业摄影软件 UI 风格 |
| **架构类型** | SPA 单页应用 | 90% | 多页面但共享状态 |
| **数据类型** | 本地优先 | 100% | localStorage 持久化 |

---

## 分类依据

### 1. Web 前端应用 ✅

**特征文件**:
- `pages/projects.html`: HTML 页面结构
- `colors_and_type.css`: 全局样式
- `css/shell.css`: Shell 组件样式
- Tailwind CSS CDN 引入
- Lucide Icons 图标库

**判定依据**: 纯 HTML/CSS/JS 实现，无服务端渲染

---

### 2. 专业工具软件风格 ✅

**特征**:
- 固定顶栏 + 固定底栏布局
- 三栏/两栏专业布局（参数 + 主视图 + 详情）
- 暗色专业主题（#141413 等深色）
- GPU 状态显示徽章
- 快捷键支持
- 进度条和状态指示器

**判定依据**: UI 风格与 Lightroom/Capture One 一致

---

### 3. 本地优先架构 ✅

**特征**:
- `localStorage` 数据持久化
- 无后端 API 调用
- 照片本地处理
- 隐私优先提示

**判定依据**: 所有数据存储在浏览器本地

---

## 设计类型

### 判定结果

| 维度 | 类型 | 依据 |
|------|------|------|
| **设计风格** | 专业工具软件风格 | 深色主题、密集信息布局 |
| **设计系统** | Tailwind CSS + 自定义 CSS | Tailwind CDN + CSS 变量 |
| **图标系统** | Lucide Icons | 统一的线性图标 |
| **布局模式** | Shell + Content | Header + Nav + Main + Footer |

---

## 项目管理模块特性分析

### 功能模块拆解

```
项目管理模块
├── 项目列表管理
│   ├── 项目卡片渲染
│   ├── 项目搜索
│   ├── 项目筛选（状态）
│   └── 项目统计
├── 项目 CRUD
│   ├── 创建项目
│   ├── 编辑项目
│   ├── 删除项目
│   └── 归档/恢复
├── 项目上下文
│   ├── 当前项目切换
│   ├── 项目数据加载
│   └── 项目状态同步
└── 数据持久化
    ├── 保存到 localStorage
    └── 从 localStorage 加载
```

### 数据结构

```javascript
Project {
  id: string,           // 唯一标识 "proj-{timestamp}-{random}"
  name: string,         // 项目名称
  client: string,       // 客户名称
  type: string,         // 项目类型：wedding/portrait/event/commercial/other
  createdAt: number,    // 创建时间戳
  updatedAt: number,    // 更新时间戳
  status: string,       // 状态：active/completed/archived
  photoCount: number,   // 照片数量
  keepers: number,      // 精修数量
  coverImage: string,   // 封面图 URL
  settings: {           // 项目设置
    cullingPreset: string,
    retouchParams: object,
    colorPreset: string
  },
  tags: string[]        // 标签
}
```

### 操作逻辑

#### 创建项目流程

```
用户点击"新建项目"
    │
    ▼
打开新建项目弹窗
    │
    ├──→ 填写表单
    │   ├── 项目名称 (必填)
    │   ├── 客户名称 (可选)
    │   ├── 项目类型 (必填)
    │   └── 标签 (可选)
    │
    ▼
点击"创建项目"
    │
    ▼
生成项目 ID (timestamp + random)
    │
    ▼
调用 ProjectManager.createProject(data)
    │
    ├──→ 保存到 localStorage
    ├──→ 如果没有当前项目 → 设为当前项目
    └──→ 通知订阅者
    │
    ▼
关闭弹窗 → 刷新项目列表
    │
    ▼
跳转到选片页面（可选）
```

#### 打开项目流程

```
用户点击项目卡片"打开"
    │
    ▼
调用 ProjectManager.setCurrentProject(id)
    │
    ├──→ 保存当前项目 ID 到 localStorage
    └──→ 通知订阅者
    │
    ▼
跳转 culling.html
    │
    ▼
页面加载时
    │
    ├──→ 获取当前项目 ID
    ├──→ 加载项目照片数据
    └──→ 应用项目设置（选片预设等）
```

#### 删除项目流程

```
用户点击项目卡片"删除"
    │
    ▼
打开确认删除弹窗
    │
    ▼
用户确认删除
    │
    ▼
调用 ProjectManager.deleteProject(id)
    │
    ├──→ 从数组中移除项目
    ├──→ 如果删除的是当前项目 → 切换到第一个项目
    └──→ 保存到 localStorage
    │
    ▼
关闭弹窗 → 刷新项目列表
```

---

## 业务闭环分析

### 项目生命周期

```
┌─────────────┐
│   创建项目   │ ← 用户主动创建
└──────┬──────┘
       │
       ▼
┌─────────────┐
│   进行中    │ ← 状态：active
└──────┬──────┘
       │
       ├──→ 智能选片
       │
       ├──→ Arena 去重
       │
       ├──→ 照片精修
       │
       ├──→ AI 调色
       │
       ├──→ 水印设置
       │
       └──→ 客户选片
              │
              ▼
       ┌─────────────┐
       │   已完成    │ ← 用户手动标记
       └──────┬──────┘
              │
              ▼
       ┌─────────────┐
       │   已归档    │ ← 用户主动归档
       └─────────────┘
```

### 工作流闭环

```
项目创建
    │
    ▼
照片导入
    │
    ▼
智能选片 (CullingEngine)
    │
    ├──→ 7阶段AI评分
    ├──→ 用户筛选
    └──→ 标记保留/删除
    │
    ▼
Arena 去重 (ArenaManager)
    │
    ├──→ 相似组对决
    ├──→ 最终筛选
    └──→ 确定精修候选
    │
    ▼
照片精修 (RetouchEngine)
    │
    ├──→ 11步AI精修
    ├──→ 6个处理开关
    └──→ 5个强度参数
    │
    ▼
AI 调色 (ColorEngine)
    │
    ├──→ 5种调色算法
    ├──→ 4个调整参数
    └──→ 参考图预设
    │
    ▼
水印设置 (WatermarkTool)
    │
    ├──→ 文字/图片水印
    ├──→ 位置和透明度
    └──→ 实时预览
    │
    ▼
客户选片导出 (ClientGallery)
    │
    ├──→ 生成HTML页面
    ├──→ 密码保护
    └──→ 选片结果JSON
    │
    ▼
项目完成 → 归档
```

---

## 模块依赖关系

### 项目管理模块的依赖

```
ProjectManager
    │
    ├── 依赖：无
    │   (完全独立的模块)
    │
    └── 被依赖：
        ├── projects.html (UI 渲染)
        ├── StateManager (间接集成)
        ├── CullingEngine (项目设置)
        ├── ArenaManager (数据隔离)
        ├── RetouchEngine (项目设置)
        ├── ColorEngine (项目设置)
        └── WorkflowEngine (项目数据)
```

### 模块间调用关系

```
projects.html (用户界面)
    │
    ├──→ 直接调用 ProjectManager
    │
    ▼
culling.html
    │
    ├──→ 读取 ProjectManager.getCurrentProject()
    ├──→ 应用项目设置 (cullingPreset)
    └──→ 项目数据作为照片源
    │
    ▼
arena.html
    │
    └──→ 使用项目照片数据
    │
    ▼
retouching.html
    │
    ├──→ 读取项目精修参数
    └──→ 保存到项目设置
    │
    ▼
colorgrading.html
    │
    ├──→ 读取项目调色预设
    └──→ 应用调色参数
    │
    ▼
workflow.html
    │
    ├──→ 读取项目照片
    ├──→ 应用水印设置
    └──→ 生成客户选片
```

---

## 跨模块关系矩阵

| 模块 | 与项目管理的关系 | 数据流向 |
|------|-----------------|---------|
| CullingEngine | 应用项目选片预设 | PM → CG |
| ArenaManager | 使用项目照片数据 | PM → AM |
| RetouchEngine | 读写项目精修参数 | PM ↔ RE |
| ColorEngine | 读写项目调色预设 | PM ↔ CE |
| WorkflowEngine | 使用项目照片 + 设置 | PM → WE |
| WatermarkTool | 集成在工作流中 | WE → WM |
| ClientGallery | 集成在工作流中 | WE → CG |
| FilterSort | 被选片页面使用 | CG → FS |
| CompareView | 被选片页面使用 | CG → CV |
| ReferencePresets | 被调色页面使用 | CE → RP |
| ExifReader | 被选片页面使用 | CG → ER |
| ShortcutManager | 全局可用 | - |

---

## 分类置信度

**综合分类置信度：95%**

| 分类维度 | 置信度 | 说明 |
|---------|--------|------|
| Web 前端应用 | 100% | 纯前端项目 |
| 专业工具软件 | 95% | UI 风格高度一致 |
| SPA 架构 | 90% | 多页面但共享状态 |
| 本地优先 | 100% | localStorage 持久化 |

---

## 下一步

进入 Stage 3：深度分析，进行 7+1 维度的详细分析。
