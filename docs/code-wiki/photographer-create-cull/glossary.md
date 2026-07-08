# 术语表（Glossary）

> 业务术语与技术术语对照表，方便不同背景的读者理解。

---

## 业务术语

| 术语 | 中文 | 定义 |
|------|------|------|
| **Project** | 项目 | 摄影师为一次拍摄任务建立的容器，绑定客户、类型、标签 |
| **Client** | 客户 | 项目的委托方（如"李先生"） |
| **Image** | 图片 / 照片 | 项目内的单张照片 |
| **Culling** | 选片 | 从大量照片中筛选最佳照片的过程 |
| **Arena** | 对决 | 多张照片两两对比，由摄影师选择胜出的工作流 |
| **Retouch** | 精修 | 对照片进行磨皮/美白/瑕疵修复等美化处理 |
| **Color Grading** | 调色 | 应用 AI 算法或 LUT 进行色彩调整 |
| **Workflow** | 批量工作流 | 一站式执行 culling → arena → retouch → color 的流水线 |
| **Keeper** | 保留张数 | 项目中最终保留的照片数量 |
| **Starred** | 星标 | 用户手动标记的高优先级照片 |
| **Phase** | 阶段 | AI 管线的单步处理单元（如"人脸检测"） |
| **Preset** | 预设 | 针对不同场景（婚礼/人像/活动）的权重配置 |
| **EXIF** | 拍摄参数 | 相机的元数据（光圈/快门/ISO 等） |
| **RAW** | 原始格式 | 相机的无损原始数据格式（NEF/CR3/ARW/DNG） |
| **LUT** | 查找表 | 用于色彩映射的预定义表（.cube 文件） |
| **ROI** | 感兴趣区域 | 调色时只对图像特定区域生效 |
| **Watermark** | 水印 | 防止盗用的版权标识 |
| **Step Indicator** | 步骤指示器 | 顶栏中显示当前业务流程阶段的 UI 组件 |

---

## 技术术语

| 术语 | 解释 |
|------|------|
| **IIFE** | Immediately Invoked Function Expression，立即执行函数表达式，用于模块隔离 |
| **window namespace** | 通过 `window.X = X` 把模块暴露到全局 |
| **CustomEvent** | DOM 自定义事件，用于模块间解耦 |
| **localStorage** | 浏览器永久存储（10MB 量级） |
| **sessionStorage** | 浏览器会话级存储（关页面失效） |
| **Blob URL** | `URL.createObjectURL(file)` 创建的临时图片 URL |
| **相对路径** | `../assets/samples/photo-01.png`，相对于当前页面 |
| **CSS Variables** | `--brand-accent` 等，可在 CSS 中定义变量 |
| **DOMContentLoaded** | HTML 解析完成后触发的事件 |
| **readyState** | 文档加载状态，可能为 `loading` / `interactive` / `complete` |
| **Static Server** | 静态文件服务器（如 `python3 -m http.server`） |
| **SPA** | Single Page Application，单页应用 |
| **State Manager** | 状态管理模块（本项目特指 StateManager） |
| **Studio State** | 老状态层（StudioState），与 StateManager 并存 |
| **Project Context** | 顶栏项目上下文组件 |
| **Lightbox** | 全屏图片预览组件 |
| **Compare View** | 多图对比视图 |

---

## 业务 → 技术映射

| 业务概念 | 技术实现 |
|---------|---------|
| 建立项目 | ProjectManager.createProject() + localStorage 持久化 |
| 选择项目 | ProjectManager.setCurrentProject() + 跳转 |
| 浏览选片 | gallery-grid 渲染 + 缩略图点击事件 |
| 配置预设 | CullingEngine.PRESETS + state.setPreset() |
| 调整比例 | state.setSelectRatio(value) |
| 开始选片 | CullingEngine.run() 异步 7 阶段 |
| 自动评分 | CullingEngine.calculateCompositeScore() |
| 自动选择 | CullingEngine.autoSelect() |
| 全选/反选 | CullingEngine.selectAll/invertSelection |
| 跨页传递 | sessionStorage + workflowImages 结构 |
| 归档项目 | ProjectManager.archiveProject() |
| 删除项目 | confirmDelete Modal + ProjectManager.deleteProject() |
| Toast 提示 | UI.showToast() 或全局 showToast() |
| EXIF 显示 | culling-enhance.js 注入的 EXIF 卡片 |
| 筛选 | CullingPageEnhance.applyFilter() |
| 对比 | CullingPageEnhance.openCompareView() |
| Lightbox | page-logic.js#Lightbox.open() |

---

## 预设类型对照

| 业务类型 | 预设 ID | 含义 | 权重偏向 |
|---------|---------|------|---------|
| 婚礼跟拍 | `wedding` | 婚礼当天拍摄 | 人脸 0.35 + 画质 0.25 |
| 人像写真 | `portrait` | 个人/写真 | 人脸 0.40 + 画质 0.30 |
| 活动记录 | `event` | 会议/活动 | 唯一性 0.30 + 人脸 0.25 |

---

## 文件命名约定

| 类型 | 命名 | 示例 |
|------|------|------|
| 业务页 | `pages/<name>.html` | `pages/culling.html` |
| 页面逻辑 | `js/pages/<name>-page.js` | `js/pages/projects-page.js` |
| 模块 | `js/modules/<name>.js` | `js/modules/culling-engine.js` |
| 组件 | `js/components/<name>.js` | `js/components/project-context.js` |
| 工具 | `js/utils/<name>.js` | `js/utils/image-data.js` |
| 增强 | `js/enhance/<name>-enhance.js` | `js/enhance/culling-enhance.js` |
| Mock 数据 | `js/mock-data.js` | 单一文件 |
| 状态层 | `js/state-manager.js` | 单一文件 |
| 样例图片 | `assets/samples/photo-XX.png` | XX 为两位数 |

---

## 已知缺陷速查

| 缺陷 | 严重度 | 文档位置 |
|------|--------|---------|
| 状态层双轨未统一 | Critical | [decision-log.md](decision-log.md) ADR-005 |
| 跨项目切换 sessionStorage 残留 | Required | [02-business-flow.md §5.3](02-business-flow.md) |
| A11y 键盘导航缺失 | Required | [05-design-quality.md §3](05-design-quality.md) |
| Error state 普遍缺失 | Required | [05-design-quality.md §4](05-design-quality.md) |
| Project status 无 complete API | Optional | [decision-log.md Q1](decision-log.md) |
| ExifReader 被绕过 | Optional | [decision-log.md Q2](decision-log.md) |