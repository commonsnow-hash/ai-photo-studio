# Stage 0: 准备

## 分析目标
分析批量工作流（workflow）页面上，哪些内容应该随着项目切换而更新，目前哪些还没有更新。

## 背景
- 已修复 arena/retouching/colorgrading 页面的项目切换问题
- 已在 workflow 页面添加了项目名称标签显示
- 用户反馈：workflow 页面上的"相关部分"也需要随着项目切换更新

## 分析范围
- 文件: `pages/workflow.html`
- 相关模块: ProjectManager, StateManager, ProjectImages
- 关注点: 页面上所有与项目相关的内容

## 深度
- 中等深度：聚焦 workflow 页面的项目相关内容
- 不需要分析整个系统，只分析 workflow 页面

## 已确认项
1. ✅ 分析目标明确
2. ✅ 范围明确（workflow 页面）
3. ✅ 有上下文（之前已做过项目切换问题分析）

## 评分: 100/100
