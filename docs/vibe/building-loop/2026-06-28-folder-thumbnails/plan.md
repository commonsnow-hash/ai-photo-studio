# 文件夹缩略图预览 - 实施计划 (Plan)

## 任务清单

| 序号 | 任务 | 预估工作量 | 优先级 |
|------|------|-----------|--------|
| 1 | HTML 结构改造 — 在 wfFolderInfo 中添加缩略图区域 | 30min | P0 |
| 2 | CSS 样式编写 — 缩略图卡片、网格、悬停效果 | 40min | P0 |
| 3 | JS: renderFolderThumbnails() 核心函数 | 30min | P0 |
| 4 | JS: 修改 processFiles() 集成预览生成 | 20min | P0 |
| 5 | JS: openFolderLightbox() 复用 Lightbox | 30min | P1 |
| 6 | JS: 内存管理 — 释放预览 URL | 15min | P1 |
| 7 | 更换文件夹按钮功能 | 15min | P1 |
| 8 | 测试与调试 | 30min | P0 |

**总预估工作量**: 约 3.5 小时

## 实施顺序

```
Step 1: HTML 结构改造
   ↓
Step 2: CSS 样式编写
   ↓
Step 3: renderFolderThumbnails() 核心函数
   ↓
Step 4: 集成到 processFiles()
   ↓
Step 5: Lightbox 大图预览
   ↓
Step 6: 内存管理 + 更换按钮
   ↓
Step 7: 测试验证
```

## 修改文件

| 文件 | 修改类型 |
|------|---------|
| `pages/workflow.html` | HTML + CSS + JS |

## 质量标准

- ✅ 缩略图加载流畅，无明显卡顿
- ✅ 悬停效果丝滑，符合现有设计风格
- ✅ 点击缩略图能正确打开大图预览
- ✅ 内存正确释放，无泄漏
- ✅ 与现有 UI 风格完全一致
- ✅ 无控制台错误
