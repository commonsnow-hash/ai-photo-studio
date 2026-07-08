# Stage 0: Preparation — 批量工作流文件夹选择功能分析

> **分析目标:** 摄影师操作系统 - 批量工作流 - 选择照片文件夹的所有操作、功能实现、业务流程
> **Run ID:** 2026-06-28-folder-selection
> **创建时间:** 2026-06-28
> **分析师:** vibe-analysis skill

---

## 1. 分析背景

根据 memory context 和历史分析记录，本项目已进行过多次分析：
- `2026-06-28-batch-workflow` - 批量工作流整体分析
- `2026-06-28-folder-thumbnails` - 文件夹缩略图预览功能分析
- `2026-06-27-photographer-persona-flow` - 摄影师Persona流程分析

用户本次要求聚焦分析**选择照片文件夹**功能：
- 所有操作
- 功能实现
- 业务流程

## 2. 分析范围 (Scope)

**核心分析对象:**
- 批量工作流页面 (`pages/workflow.html`)
- 文件管理器模块 (`js/modules/file-manager.js`)
- 文件夹选择相关逻辑

**关注的子功能:**
1. 文件夹选择（两种API）
2. 拖拽上传
3. 文件过滤
4. 预览生成
5. 缩略图展示
6. Lightbox大图预览
7. 内存管理

## 3. 输出路径

```
docs/vibe/analysis/2026-06-28-folder-selection/
├── stage-0-preparation.md   ← 本文件
├── stage-1-macro.md
├── stage-2-classification.md
├── stage-3-deep.md
└── stage-4-output.md
```

## 4. Stage 0 评分

**评分:** (3/3) × 100 = 100%

| 检查项 | 状态 |
|--------|------|
| scope基于用户明确表述 | ✅ "选择照片文件夹的所有操作、功能实现、业务流程" |
| Run-ID生成规则正确 | ✅ 2026-06-28-folder-selection |
| 输出目录已确定 | ✅ |

**下一步:** 进入 Stage 1 Macro Understanding
