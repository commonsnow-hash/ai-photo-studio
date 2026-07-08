# Stage 1 — Visual Audit

## 模式: 代码级审计（截图工具超时降级）

## 高优先级发现

### H1. 装饰性边框滥用 — 60% 的 321 处 border 可去除
- 统计卡片已有 bg-secondary 背景区分，border 冗余
- 工具栏按钮组已用 rounded + bg-tertiary，border 冗余
- 侧栏按钮 border 冗余

### H2. 三套间距体系混用
- Tailwind gap-*/p-*/m-* 与 CSS var(--space-*) 与硬编码 px 值混用
- 同类元素间距不一致（面板 gap 分别为 20/16/12px）
- 非标准间距值（5px, 6px, 10px）不在 token 系统中

### H3. --text-tertiary 对比度不足
- #71717a 在 #262626 背景上对比度约 3.2:1，低于 WCAG AA 4.5:1

## 中优先级发现

### M1. --border-subtle 与 --bg-tertiary 色值相同（均为 #262626）
- 导致 tertiary 背景上的边框不可见

### M2. 相邻卡片同时使用 gap + border
- 20px gap 已提供足够分离，border 视觉冗余

### M3. 深色背景层级亮度差 < 16
- primary→secondary 差值 13, secondary→tertiary 差值 15

## 审计评分
- 严重×3 + 中等×5 + 提示×6 = 100 - 45 - 25 - 12 = 18 (需要改进)
