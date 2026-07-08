# Stage 3: 方案设计

> **Run ID:** 2026-06-27-user-pain-points-fix
> **日期:** 2026-06-27

---

## 概述

本方案基于用户视角优缺点分析中发现的 8 大痛点，设计 8 个功能模块的增量建设方案。所有功能均在现有架构基础上实现，保持技术栈一致性（原生 HTML/CSS/JS + Tailwind CSS + Canvas）。

---

## 技术架构原则

### 1. 模块模式延续
- 保持现有 IIFE 模块模式（如 FileManager、CullingEngine）
- 新模块统一放在 `js/modules/` 目录下
- 通过全局命名空间暴露 API

### 2. 状态管理集成
- 新功能状态统一注册到 StateManager
- 持久化通过 StateManager 的 storage 机制
- 跨页面状态通过 StateManager 订阅机制同步

### 3. UI 风格统一
- 沿用现有深色专业主题
- 沿用 shell.css 和 components.css 组件体系
- 图标使用 Lucide Icons（与现有一致）
- 保持三栏/两栏布局模式

### 4. 渐进增强
- 核心功能优先实现
- 高级功能可选启用
- 所有新功能不影响现有功能使用

---

## 模块详细设计

### 模块 1：项目管理系统（ProjectManager）

**数据结构：**
```javascript
Project {
  id: string,           // 唯一标识
  name: string,         // 项目名称
  client: string,       // 客户名称
  type: string,         // 项目类型（婚礼/人像/活动）
  createdAt: number,    // 创建时间戳
  updatedAt: number,    // 最后更新时间
  status: string,       // 状态（进行中/已完成/已归档）
  photoCount: number,   // 照片数量
  keepers: number,      // 精修数量
  coverImage: string,   // 封面图
  settings: {           // 项目设置
    cullingPreset: string,
    retouchParams: object,
    colorPreset: string
  },
  tags: string[]        // 标签
}
```

**功能清单：**
- 新增项目列表页 `pages/projects.html`
- 项目卡片展示（封面、名称、客户、进度、照片数）
- 新建项目弹窗（名称、客户、类型、标签）
- 项目删除/归档/恢复
- 最近项目快速访问（首页/顶栏下拉）
- 项目切换时自动加载对应状态
- 项目设置页面

**新增文件：**
- `js/modules/project-manager.js`
- `pages/projects.html`

**修改文件：**
- `js/state-manager.js` - 增加项目状态
- `pages/culling.html` 等 - 增加项目切换入口

---

### 模块 2：EXIF 元数据系统（ExifReader）

**功能清单：**
- 轻量级 JPEG EXIF 解析器（自研，无外部依赖）
- 解析字段：相机品牌/型号、光圈、快门、ISO、焦距、拍摄时间、GPS
- 右侧详情面板集成 EXIF 展示区
- 支持批量读取缓存
- 选片页面可按 EXIF 筛选（如光圈范围、ISO 范围）

**技术实现：**
- 读取 JPEG 文件头 APP1 标记
- 解析 TIFF IFD 结构
- 解析 Exif IFD、GPS IFD
- 缓存已解析的 EXIF 数据（Map 结构）

**新增文件：**
- `js/modules/exif-reader.js`

**修改文件：**
- `pages/culling.html` - 右侧详情面板增加 EXIF 区
- `js/state-manager.js` - 增加 EXIF 缓存状态

---

### 模块 3：快捷键系统（ShortcutManager）

**功能清单：**
- 全局快捷键注册中心
- 页面级快捷键（按页面注册/注销）
- 快捷键速查面板（按 `?` 显示）
- 3 套预设方案：Lightroom 风格 / Capture One 风格 / 默认
- 自定义快捷键（本地保存）
- 快捷键冲突检测和提示

**快捷键设计（默认方案）：**

| 功能 | 快捷键 | 适用页面 |
|------|--------|---------|
| 导入照片 | Cmd/Ctrl + O | 全局 |
| 开始智能选片 | Cmd/Ctrl + Enter | 选片 |
| 标记保留 | P / 1 | 选片 |
| 标记删除 | X / 3 | 选片 |
| 标记待定 | U / 2 | 选片 |
| 下一张 | → / Space | 选片 |
| 上一张 | ← | 选片 |
| 放大查看 | Z / 双击 | 选片 |
| 对比视图 | C | 选片 |
| 左图胜出 | ← / A | Arena |
| 右图胜出 | → / D | Arena |
| 都保留 | ↑ / W | Arena |
| 都删除 | ↓ / S | Arena |
| 撤销 | Cmd/Ctrl + Z | 全局 |
| 重做 | Cmd/Ctrl + Shift + Z | 全局 |
| 全屏预览 | F | 全局 |
| 快捷键帮助 | ? | 全局 |

**新增文件：**
- `js/modules/shortcut-manager.js`

**修改文件：**
- `js/state-manager.js` - 增加快捷键配置状态
- 所有页面 - 集成快捷键

---

### 模块 4：多图对比视图（CompareView）

**功能清单：**
- 2 图对比（左右分割 / 上下分割 / 叠加模式）
- 4 图对比（2x2 网格）
- Survey 模式（选中照片并排显示）
- 100% 同步放大（鼠标移动所有图同步）
- 放大镜工具
- 全屏对比模式
- 支持从选片页面直接进入

**交互设计：**
- 选 2 张图 → 按 C → 进入对比视图
- 鼠标悬停显示 100% 区域
- 滚轮缩放所有图同步
- 拖拽平移所有图同步
- 按 ESC 退出

**新增文件：**
- `js/modules/compare-view.js`

**修改文件：**
- `pages/culling.html` - 增加对比视图入口
- `css/components.css` - 增加对比视图样式

---

### 模块 5：高级筛选排序（FilterSort）

**功能清单：**
- 筛选条件：
  - 评分范围（滑块）
  - 星级（1-5星）
  - 标签（多选）
  - 格式（RAW/JPG/PNG）
  - 是否有人脸
  - 拍摄时间范围
- 排序方式：
  - 文件名
  - 拍摄时间
  - 综合评分
  - 文件大小
  - 随机
- 筛选条件保存为预设
- 左侧筛选面板（可折叠）

**新增文件：**
- `js/modules/filter-sort.js`

**修改文件：**
- `pages/culling.html` - 左侧增加筛选面板

---

### 模块 6：参考图预设库（ReferencePresets）

**功能清单：**
- 内置 8 种风格预设：
  - 电影感（暗调青橙）
  - 日系小清新
  - 复古胶片
  - 婚礼暖调
  - 黑白胶片
  - 清新通透
  - 港风复古
  - 商业冷调
- 用户自定义参考图上传
- 参考图分类管理
- 一键应用到调色模块
- 参考图预览网格

**新增文件：**
- `js/modules/reference-presets.js`

**修改文件：**
- `pages/colorgrading.html` - 增加参考图预设库面板

---

### 模块 7：水印/Logo 添加（WatermarkTool）

**功能清单：**
- 文字水印：
  - 文字内容、字体、大小
  - 颜色、不透明度
  - 9 宫格位置选择
  - 边距调整
- 图片 Logo：
  - 上传 Logo 图片
  - 缩放比例
  - 不透明度
  - 9 宫格位置
- 平铺水印模式
- 实时预览
- 批量添加到导出

**新增文件：**
- `js/modules/watermark-tool.js`

**修改文件：**
- `pages/workflow.html` - 增加水印设置
- `pages/retouching.html` - 增加水印预览

---

### 模块 8：客户选片导出（ClientGalleryExport）

**功能清单：**
- 生成单文件 HTML 客户选片页面
- 画廊展示（网格布局）
- 客户操作：喜欢 / 不喜欢 / 标记需修改
- 评论功能（每张图可加评论）
- 密码保护（可选）
- 导出为 ZIP（HTML + 图片）
- 选片结果可导回系统（JSON 格式）

**技术实现：**
- 模板字符串生成 HTML
- 内嵌 CSS/JS 到单文件
- 图片压缩生成缩略图
- 使用 Blob + URL.createObjectURL 下载
- ZIP 打包（自研轻量 ZIP，或纯文件下载）

**新增文件：**
- `js/modules/client-gallery.js`
- `js/templates/client-gallery-template.js`

**修改文件：**
- `pages/workflow.html` - 增加客户选片导出
- `pages/culling.html` - 增加导出入口

---

## 实施优先级和路线图

### 第一批（高价值，快速见效）
1. ✅ 项目管理系统（P0，核心缺失）
2. ✅ 高级筛选排序（P1，选片效率提升明显）
3. ✅ EXIF 元数据展示（P1，专业度提升）

### 第二批（中价值，体验优化）
4. ✅ 快捷键系统（P2，效率工具）
5. ✅ 多图对比视图（P1，选片必备）
6. ✅ 参考图预设库（P2，调色体验）

### 第三批（完善闭环）
7. ✅ 水印/Logo 添加（P2，交付前）
8. ✅ 客户选片导出（P0，补全交付）

---

## 风险评估

| 风险 | 影响 | 概率 | 应对措施 |
|------|------|------|---------|
| EXIF 解析兼容性 | 中 | 中 | 只解析常见格式，异常降级 |
| 对比视图性能 | 中 | 低 | 大图懒加载，Canvas 渲染优化 |
| 快捷键冲突 | 低 | 中 | 冲突检测 + 可自定义 |
| 单文件 HTML 体积 | 中 | 低 | 图片压缩，缩略图模式 |
| localStorage 容量限制 | 中 | 中 | 大对象用 IndexedDB，配额检测 |

---

## Spec 完整度评估

**评分: 90 / 100**

✅ 已覆盖：
- 8 个模块的功能清单
- 技术架构和实现思路
- 数据结构设计
- 优先级和路线图
- 风险评估

⚠️ 待细化：
- 具体 UI 设计细节（实施阶段逐步完善）
- 部分边缘用例处理
- 性能指标基线
