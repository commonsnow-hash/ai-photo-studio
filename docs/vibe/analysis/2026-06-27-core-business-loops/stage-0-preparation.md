# Stage 0: Preparation - 核心业务闭环分析准备

## 分析请求
**用户请求:** 使用 vibe-analysis 认真分析系统所有的核心业务闭环

**Run ID:** 2026-06-27-core-business-loops

**分析日期:** 2026-06-27

---

## Scope 定义

### 分析范围
1. **核心业务闭环识别**
   - 手动工作流闭环：选片 → 去重 → 精修 → 调色
   - 自动工作流闭环：文件夹选择 → 7阶段流水线 → 成品输出
   - 项目管理闭环：创建 → 编辑 → 归档 → 删除

2. **关键业务模块**
   - 智能选片 (Culling) - 7阶段AI选片管线
   - 照片去重 (Arena) - 分组对决投票机制
   - 照片精修 (Retouch) - 11步精修管线
   - AI调色 (Color Grading) - 5种调色算法
   - 批量工作流 (Workflow) - P0-P6七阶段流水线

3. **跨模块数据流**
   - StateManager 全局状态管理
   - DataBridge 跨页数据传递
   - sessionStorage/localStorage 持久化策略

### Depth 设定
- **深度分析 (Deep)**: 覆盖所有核心闭环的完整路径、数据流、状态转换、异常处理

---

## 输出路径
```
docs/vibe/analysis/2026-06-27-core-business-loops/
├── stage-0-preparation.md      (本文件)
├── stage-1-macro.md            (宏观理解)
├── stage-2-classification.md  (项目分类)
├── stage-3-deep.md            (7维度深度分析)
└── stage-4-output.md          (Code Wiki 输出)
```

---

## 质量基线检查

| 检查项 | 状态 |
|--------|------|
| scope 明确 | ✅ 6个核心模块 + 跨模块数据流 |
| depth 合理 | ✅ 深度分析所有闭环 |
| 输出路径确认 | ✅ docs/vibe/analysis/ |
| 已有分析文档参考 | ✅ docs/code-wiki/08-closed-loop.md |

---

## Stage 0 完成
**进度:** (3/3) × 100 = 100%
