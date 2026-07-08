# Stage 1 — Diagnosis

## 引用来源
vibe-designing-loop Stage 1 视觉审计报告 (2026-06-30-visual-hierarchy-refine)

## 问题清单

### 高优先级

#### H1. 装饰性 border 去除
| 位置 | 当前 | 建议 |
|------|------|------|
| projects.html 统计卡片 (168-176) | `border: 1px solid var(--border-subtle)` | 去除（bg-secondary 已区分） |
| projects.html 侧栏操作按钮 (566-579) | border | 去除 |
| projects.html 搜索框 | border | 保留（表单元素需要） |
| projects.html 模态框 | border | 保留（浮动层级） |

#### H2. 非标准间距值统一
| 文件:行号 | 当前值 | 应改为 |
|----------|--------|--------|
| projects.html:711,754,809 | `gap: 5px` | `gap: var(--space-1)` (4px) |
| projects.html:895,1195 | `gap: 6px` | `gap: var(--space-1)` (4px) |
| projects.html:744 | `gap: 8px` | `gap: var(--space-2)` |
| culling.html:932 | `gap: 10px` | `gap: var(--space-3)` (12px) |

### 中优先级

#### M1. 工具类改用 Token
| 文件:行号 | 当前 | 应改为 |
|----------|------|--------|
| colors_and_type.css:214 | `.gap-xs { gap: 4px }` | `gap: var(--space-1)` |
| colors_and_type.css:215 | `.gap-sm { gap: 8px }` | `gap: var(--space-2)` |
| colors_and_type.css:216 | `.gap-md { gap: 16px }` | `gap: var(--space-4)` |
| colors_and_type.css:217 | `.gap-lg { gap: 24px }` | `gap: var(--space-6)` |
| colors_and_type.css:220 | `.p-card { padding: 16px }` | `padding: var(--space-4)` |

#### M2. components.css 硬编码 padding
| 行号 | 当前 | 应改为 |
|------|------|--------|
| 171 | `padding: 10px 20px` | `padding: var(--space-2.5) var(--space-5)` 或 `var(--space-3) var(--space-5)` |
| 197 | `padding: 8px 16px` | `padding: var(--space-2) var(--space-4)` |

## 评分
- 高: 2 × 15 = 30
- 中: 2 × 5 = 10
- Score: 100 - 30 - 10 = 60
