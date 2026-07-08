# Stage 2 — Design Direction

## 改进范围（聚焦安全可执行的项）

基于 Stage 1 审计，筛选出**仅通过修改 CSS Token/全局样式**即可完成的改进（不动 HTML 结构和业务逻辑）：

### D1. 调亮 --border-subtle（修复 M1）
- `--border-subtle: #262626` → `#333333`
- 确保 tertiary 背景上的边框可辨识

### D2. 调亮 --text-tertiary（修复 H3 可访问性）
- `--text-tertiary: #71717a` → `#8a8a93`
- 在 --bg-primary 上对比度从 4.8:1 提升到约 5.5:1
- 在 --bg-tertiary 上对比度从 3.2:1 提升到约 4.5:1

### D3. 项目卡片去掉默认 border（修复 H1 + M2）
- `.project-card { border: none; }` 
- 保留 hover 态 border（已有定义）
- 卡片已通过 bg-secondary 背景与 bg-primary 区分

### D4. 统一 --card-gap 使用（修复 H2）
- `--card-gap: 12px` → `--card-gap: 16px` (更好的视觉分离)
- projects.html 的 `gap-5` 改为引用 `var(--card-gap)`

### D5. 删除 --text-accent 重复 Token（修复低优先级）
- `--text-accent: #fafafa` 与 `--text-primary` 完全相同，移除

### 不在本次范围
- HTML 结构变更（装饰性边框逐个去除 — 工作量大，建议后续）
- 硬编码 px 间距统一 — 涉及 JS 内联 style，风险较高
- 背景层级亮度差调整 — 需要全页面视觉验证

## Token 变更清单

| Token | 当前值 | 新值 | 原因 |
|-------|--------|------|------|
| `--border-subtle` | `#262626` | `#333333` | 与 bg-tertiary 区分 |
| `--text-tertiary` | `#71717a` | `#8a8a93` | WCAG AA 对比度 |
| `--card-gap` | `12px` | `16px` | 更好的卡片分离 |
| `--text-accent` | `#fafafa` | (删除) | 与 text-primary 重复 |
