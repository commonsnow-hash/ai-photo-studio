# Stage 0 — Preparation

## Run Info
- **Run-ID**: 2026-06-30-css-architecture-audit
- **Date**: 2026-06-30
- **Mode**: B (单阶段切入，已有完整分析基础)

## User Request
根据之前极简改造中发现的三个问题方向做深入分析：
1. 按钮样式散落管理 — 样式定义分散在 components.css、shell.css、页面内联 <style>、JS 动态内联 style
2. 旧色值残留 — terracotta (#d97757) 及相关暖色在 zinc dark 主题下不协调
3. 视觉层次精炼 — 间距节奏、边框密度、信息层级可进一步打磨

## Scope
- **CSS 架构**: 按钮/badge/标签等可交互元素的样式定义位置与级联覆盖关系
- **色值一致性**: 所有硬编码色值（非 var() 引用）的清查
- **视觉层次**: 间距系统、边框使用频率、信息层级

## Depth
- **Deep**: 逐文件扫描，精确到行号引用，输出可直接执行的改进方案

## Output Path
- `docs/vibe/analysis/2026-06-30-css-architecture-audit/`
- 最终方案文档: `docs/code-wiki/css-improvement-plan/`

## Preparation Score
- [x] Scope 明确（3/3 方向来自用户确认）
- [x] Depth 选择（deep，逐行引用）
- [x] 输出路径确定
- **Score: 100/100**
