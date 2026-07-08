# Stage 1: 深度排查报告 - 项目图片接入

**Run ID**: `2026-06-27-project-images-integration`
**日期**: 2026-06-27
**目标**: 将 `assets/projects/event-2026-spring/`（20张服装发布会）和 `assets/projects/portrait-wang/`（20张人像写真）接入到业务页面与项目数据中

---

## 一、项目类型 & 任务范围识别

| 维度 | 判定 | 依据 |
|------|------|------|
| **系统类型** | Web（SPA） | `pages/*.html` 多页 + `js/state-manager.js` 中心化状态 |
| **任务范围** | 功能模块 + 业务闭环 | 涉及项目数据模型、业务页面、跨页面图片流转 |
| **技术栈** | 原生 JS（无框架） | 模块化 IIFE 模式 + localStorage/sessionStorage |

---

## 二、当前图片资源现状

### 2.1 已生成的真实场景图片（用户最新创建）

| 项目目录 | 文件数 | 尺寸 | 主题 |
|---------|--------|------|------|
| [assets/projects/event-2026-spring/](file:///Users/blacksheep/AI/AI-studio-demo/assets/projects/event-2026-spring/) | 20 张 | 1200×800 横版 | 2026 春季新品发布会 |
| [assets/projects/portrait-wang/](file:///Users/blacksheep/AI/AI-studio-demo/assets/projects/portrait-wang/) | 20 张 | 800×1200 竖版 | 王小姐 个人写真 |

**验证结果**（来自 Stage 1 实际执行）：
- 所有40个文件均为有效 JPEG 格式（progressive, 含 EXIF 元数据）
- 文件大小范围 40KB - 240KB，总计 4.7MB

### 2.2 现有图片资源

| 资源 | 位置 | 用途 |
|------|------|------|
| `assets/samples/photo-01.png ~ photo-20.png` | [assets/samples/](file:///Users/blacksheep/AI/AI-studio-demo/assets/samples/) | 全局样本图（婚礼主题） |
| `assets/hero-studio-dark.jpg` | [assets/](file:///Users/blacksheep/AI/AI-studio-demo/assets/) | 营销 hero |
| `assets/portrait-sample.jpg` | [assets/](file:///Users/blacksheep/AI/AI-studio-demo/assets/) | 营销肖像 |
| `assets/wedding-scene.jpg` | [assets/](file:///Users/blacksheep/AI/AI-studio-demo/assets/) | 营销婚礼 |

---

## 三、图片接入现状深度排查

### 3.1 项目数据模型（mock/sample 数据）

📍 [projects-page.js:41-72](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L41-L72)

`initSampleProjects()` 初始化了3个项目，但只有 `photoCount` 数字，没有 `imageLibrary`/`coverImage` 字段与真实图片资源关联：

```js
{
  name: '2026 春季新品发布会',
  client: '风尚服饰有限公司',
  type: 'commercial',
  photoCount: 892,  // ← 纯数字，无图片
  coverImage: ''    // ← 空
}
```

### 3.2 业务页面图片加载（5个页面）

所有业务页面都使用**硬编码**方式加载样本图片（来自全局 `assets/samples/photo-*.png`），**不感知当前项目**：

| 页面 | 函数 | 加载路径 |
|------|------|---------|
| [culling.html:1388](file:///Users/blacksheep/AI/AI-studio-demo/pages/culling.html#L1388) | `loadDefaultImages()` | `../assets/samples/photo-XX.png` |
| [arena.html:753](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L753) | `loadDefaultImages()` | `../assets/samples/photo-XX.png` |
| [retouching.html:645](file:///Users/blacksheep/AI/AI-studio-demo/pages/retouching.html#L645) | `loadDefaultImages()` | `../assets/samples/photo-XX.png` |
| [colorgrading.html:869](file:///Users/blacksheep/AI/AI-studio-demo/pages/colorgrading.html#L869) | `loadDefaultImages()` | `../assets/samples/photo-XX.png` |
| workflow.html | N/A | 无图片加载（用户自选文件夹） |

**问题表现**：
- 切换"2026 春季新品发布会"项目 → 业务页面仍显示婚礼图片 ❌
- 切换"王小姐 个人写真"项目 → 业务页面仍显示婚礼图片 ❌
- 项目数据脱节，无项目专属图片库

### 3.3 项目封面图渲染

📍 [project-context.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js) 中 `renderRecentProjects()` 引用了 `cover-${p.type}` CSS class，但项目数据中 `coverImage` 字段为空。

### 3.4 图片数据流转

📍 [image-data.js](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js) 提供了 `createDefaultImage(src, index)` 工具，可用于从 src 创建图片对象，但目前没有项目维度的图片库管理。

---

## 四、问题清单（按严重度）

### 🔴 P0 - 严重（必须修复）

| ID | 问题 | 位置 | 影响 |
|----|------|------|------|
| **P0-1** | 项目数据无图片库字段 | [projects-page.js:41-72](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js#L41-L72) | 业务页面无法加载项目专属图片 |
| **P0-2** | 业务页面硬编码全局样本图 | 5个页面的 `loadDefaultImages()` | 项目切换不生效，UX 体验断裂 |
| **P0-3** | 已生成的40张真实图片未被使用 | `assets/projects/*` | 测试资源浪费，无法验证项目上下文 |

### 🟡 P1 - 中等

| ID | 问题 | 位置 | 影响 |
|----|------|------|------|
| **P1-1** | 项目封面图为空 | `coverImage: ''` | 项目卡片、下拉菜单无视觉识别 |
| **P1-2** | 项目类型与图片库无映射 | `initSampleProjects` | 切换不同类型项目应加载不同主题图片 |
| **P1-3** | 切换项目时业务页面不刷新图片 | `listenProjectChange()` 仅更新 StateManager | 用户体验不完整 |

### 🟢 P2 - 提示（建议）

| ID | 问题 | 位置 | 影响 |
|----|------|------|------|
| **P2-1** | 项目图片库缓存策略缺失 | 各页面 `loadFromStorage()` | 切换项目时加载慢 |

---

## 五、设计方案（Stage 2 实施）

### 方案总览

建立 **"项目 → 图片库"映射**，使业务页面在切换项目时加载对应的真实图片集：

```
项目（type/ID）  ──→  项目图片库（imageLibrary[]）  ──→  业务页面（culling/arena/...）
   ↓                          ↓                                ↓
真实图片资源            photoSrc[]                       替换 loadDefaultImages()
```

### 5.1 数据层改造

**目标文件**：[projects-page.js](file:///Users/blacksheep/AI/AI-studio-demo/js/pages/projects-page.js)

为每个 sample 项目添加 `imageLibrary` 字段（图片 src 列表），并通过 `ProjectManager.updateProject()` 持久化。

### 5.2 业务页面接入

**目标文件**：5个业务页面的 `loadDefaultImages()` 函数

改造逻辑：
1. 检测当前项目（`ProjectManager.getCurrentProject()`）
2. 如果项目有 `imageLibrary` → 加载项目专属图片
3. 否则降级到全局样本

### 5.3 项目切换响应

**目标文件**：[project-context.js](file:///Users/blacksheep/AI/AI-studio-demo/js/components/project-context.js)

派发 `projectchanged` 事件时，业务页面除了应用 StateManager 设置，还应重新加载图片。

---

## 六、Stage 1 自检

| 自检项 | 结果 |
|--------|------|
| 所有论断有文件路径证据 | ✅ 通过 |
| 已用 Read/Grep 实际读取源码 | ✅ 通过 |
| 无猜测内容 | ✅ 通过 |
| 问题清单分级合理 | ✅ 通过 |

---

**Stage 1 完成。产物已保存到 `docs/vibe/engineering-loop/2026-06-27-project-images-integration/stage-1-diagnosis.md`**

请选择:
- 回复 `继续` → 进入 Stage 2 规矩重塑
- 回复 `修改` + 具体意见 → 返工本阶段
- 回复 `停止` → 保存当前状态，退出流程