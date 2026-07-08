# Stage 3 — Design Implementation

## 变更记录

### D1. --border-subtle 调亮
- `colors_and_type.css:36` — `#262626` → `#333333`
- 效果: tertiary 背景上的边框现在可辨识

### D2. --text-tertiary 调亮
- `colors_and_type.css:29` — `#71717a` → `#8a8a93`
- 效果: WCAG AA 对比度达标

### D3. 项目卡片去掉默认 border
- `pages/projects.html:641` — `border: 1px solid var(--border-subtle)` → `border: 1px solid transparent`
- hover 态保留 `border-color: rgba(255,255,255,0.50)`

### D4. --card-gap 增大
- `colors_and_type.css:121` — `12px` → `16px`

### D5. --text-accent 删除
- `colors_and_type.css:32` — 删除 `--text-accent: #fafafa`
- `colors_and_type.css:140` — 删除 `.text-accent` 工具类

## 实施评分
- 5/5 项完成
- **Score: 100/100**
