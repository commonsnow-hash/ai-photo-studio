# 2026-06-28-photographer-system-analysis - Stage 3 Deep Analysis

## 3.1 项目管理模块 (ProjectManager)

### 3.1.1 项目状态机

```
  新建 ──→ active ──→ completed
              │           │
              │           ↓
              └─────→ archived
                          │
                  active/archived
                          ↓
                      trashed ──→ 恢复 → active / 永久删除
```

### 3.1.2 项目类型 (5 种)

- wedding (婚礼跟拍)
- portrait (人像写真)
- event (活动记录)
- commercial (商业)
- other (其他)

### 3.1.3 ProjectManager 完整 API

**CRUD:** createProject, getProject, updateProject, deleteProject, purgeProject, restoreProject, getAllProjects, getTrashedProjects

**状态:** setCurrentProject, getCurrentProject, archiveProject, unarchiveProject, togglePinned

**工作流:** updateWorkflowProgress, getWorkflowProgress

**批量:** batchDelete, batchArchive, batchUpdateTags

**导入导出:** exportProject, exportAllProjects, importProject, duplicateProject

**搜索:** searchProjects

---

## 3.2 状态管理层 (StateManager)

### State 数据结构

- culling: 选片状态 (preset, ratio, images, stats)
- arena: 对决状态 (groups, winners, losers, undo/redo)
- retouch: 精修状态 (params, steps, compareMode)
- color: 调色状态 (algorithm, params, auditLog)
- workflow: 工作流状态 (config, stages, results, failures)
- workflowImages: 跨页图片传递 (culling, arena, retouch, color)

---

## 3.3 业务模块详解

### 选片 (Culling) - 7 阶段管线
decode → prescreen → face → depthQuality → dedup → aesthetic → rank

### Arena 对决 - 7 种决策
left, right, both_keep, both_drop, kick_left, kick_right, skip

### 精修 - 11 步
import, blemish, skin_smooth, whitening, face_enhance, codeformer, white_balance, exposure, color_correct, sharpness, split_tone

### 调色 - 5 算法 + 6 预设
算法: auto, reinhard, histogram3d, ot1d, mkl
预设: warm_portrait, cool_film, vintage, cinematic, 日系清新, bw_classic

### 批量工作流 P0-P6
scan(5%) → cull(15%) → arena(12%) → decode(8%) → retouch(25%) → color(20%) → render(15%)

---

## 3.4 关键发现

1. **项目管理完整:** 5 种类型 × 4 种状态 × 完整 CRUD + 归档 + 回收站
2. **工作流进度追踪:** 每个项目记录 6 阶段进度
3. **双状态系统共存:** ProjectManager (localStorage) + StateManager (sessionStorage)
4. **跨页数据传递:** 依赖 sessionStorage，关 tab 数据丢失
5. **无断点续传:** Workflow 中断后需重头来
