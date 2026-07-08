# Stage 2: 规矩重塑 - 图片接入实施

**Run ID**: `2026-06-27-project-images-integration`
**日期**: 2026-06-27

---

## 一、修改清单

### 🔴 P0 修复项

| ID | 问题 | 修复方式 | 文件 |
|----|------|---------|------|
| **P0-1** | 项目数据无图片库字段 | 为3个 sample 项目添加 `imageLibrary` + `coverImage` 字段 | [projects-page.js:48-75](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L48-L75) |
| **P0-2** | 业务页面硬编码全局样本图 | 4个页面 `loadDefaultImages()` 改用 `ProjectImages.loadImagesFromLibrary()` | 见下方详细 |
| **P0-3** | 已生成的40张真实图片未被使用 | 通过图片库映射接入 | - |

### 🟡 P1 修复项

| ID | 问题 | 修复方式 | 文件 |
|----|------|---------|------|
| **P1-1** | 项目封面图为空 | 各项目设置实际的 `coverImage` 路径 | [projects-page.js:48-75](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L48-L75) |
| **P1-2** | 项目类型与图片库无映射 | 引入 `ProjectImages` 工具，根据项目返回对应图片库 | [project-images.js](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/project-images.js) |
| **P1-3** | 切换项目时不刷新图片 | `listenProjectChange` 添加 `loadImages()` 调用 | 4个页面的事件监听 |

---

## 二、新增文件

### `js/utils/project-images.js`
- 根据 `ProjectManager.getCurrentProject()` 返回项目专属图片库
- 提供 `loadImagesFromLibrary()` 异步加载图片库中的所有图片为图片对象
- 内置降级机制：项目没有 `imageLibrary` 时自动使用全局样本图

---

## 三、修改详情

### 3.1 数据层

**文件**: [projects-page.js](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L41-L96)

为3个 sample 项目添加了 `imageLibrary` 和 `coverImage`：

| 项目 | coverImage | imageLibrary |
|------|-----------|-------------|
| 张晨 & 李薇 婚礼跟拍 | `assets/samples/photo-01.png` | 20张 samples (保持婚礼主题) |
| 王小姐 个人写真 | `assets/projects/portrait-wang/portrait-01.jpg` | 20张 人像写真 |
| 2026 春季新品发布会 | `assets/projects/event-2026-spring/event-01.jpg` | 20张 发布会现场 |

新增 `upgradeExistingProjects()` 函数，为已存在的项目补齐缺失的 `imageLibrary` 和 `coverImage` 字段。

### 3.2 工具层

**文件**: [project-images.js](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/project-images.js)

核心 API：

```js
// 获取当前项目的图片库列表
ProjectImages.getCurrentLibrary()  → string[]

// 异步加载图片库为图片对象数组
ProjectImages.loadImagesFromLibrary(library, options)  → Promise<ImageData[]>

// 获取项目封面
ProjectImages.getCurrentCover()  → string
```

### 3.3 视图层

**culling.html** ([loadDefaultImages](file:///Users/blacksheep/AI/AI-studio-demo/pages/culling.html#L1388-L1400)):
- 从 `ProjectImages.getCurrentLibrary()` 获取图片库
- 通过 `loadImagesFromLibrary` 批量加载，最多100张（循环使用20张）
- 选中项目名作为文件夹名称
- **切换项目时**：`loadDefaultImages()` 重新加载项目专属图片

**arena.html** ([loadDefaultImages](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L753-L769)):
- 从图片库加载8张用于 Arena 对比
- 添加随机评分
- **切换项目时**：重新加载图片

**retouching.html** ([loadDefaultImages](file:///Users/blacksheep/AI/AI-studio-demo/pages/retouching.html#L645-L656)):
- 从图片库加载6张用于精修预览
- **切换项目时**：重新加载图片

**colorgrading.html** ([loadDefaultImages](file:///Users/blacksheep/AI/AI-studio-demo/pages/colorgrading.html#L869-L880)):
- 从图片库加载6张用于调色预览
- **切换项目时**：重新加载图片

### 3.4 组件层

**project-context.js** ([renderRecentProjects](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js#L124-L150)):
- 封面缩略图：优先显示 `coverImage`，降级使用 CSS 渐变

**shell.css** ([recent-project-cover](file:///Users/blacksheep/AI/AI-studio-demo/css/shell.css#L190-L204)):
- 封面图支持 `background-size: cover; background-position: center`
- 添加 CSS 变量 `--cover-gradient-*` 作为降级方案

---

## 四、工程规范

### 4.1 新增项目图片库规范

当用户通过 `ProjectManager.createProject()` 创建新项目时，建议：

```js
const project = ProjectManager.createProject({
  name: '项目名',
  imageLibrary: ['path/to/image1.jpg', 'path/to/image2.jpg', ...],
  coverImage: 'path/to/cover.jpg'
});
```

### 4.2 降级策略

业务页面图片加载优先级：
1. 项目 `imageLibrary`（项目专属图片）
2. 全局 `assets/samples/photo-*.png`（通用样本）

封面图渲染优先级：
1. 项目 `coverImage`（实际封面）
2. CSS 渐变 `--cover-gradient-{type}`（类型色块）

---

**Stage 2 完成。产物已保存到 `docs/vibe/engineering-loop/2026-06-27-project-images-integration/stage-2-rectification.md`**

请选择:
- 回复 `继续` → 进入 Stage 3 完美交付（验证、检查）
- 回复 `修改` + 具体意见 → 返工本阶段
- 回复 `停止` → 保存当前状态，退出流程