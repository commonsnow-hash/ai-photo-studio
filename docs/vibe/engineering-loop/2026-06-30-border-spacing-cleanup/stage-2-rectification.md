# Stage 2 — Rectification

## 修复日志

### M1. 工具类改用 Token ✅
- colors_and_type.css: `.gap-xs/sm/md/lg` 4处 → `var(--space-*)`
- colors_and_type.css: `.p-card-lg`, `.mb-card` 2处 → `var(--space-*)`

### M2. components.css 硬编码 padding ✅
- `.btn-primary-accent`: `padding: 10px 20px` → `var(--space-3) var(--space-5)`
- `.btn-secondary`: `padding: 8px 16px` → `var(--space-2) var(--space-4)`

### H2. 非标准间距值统一 ✅
- projects.html: 16 处 `<style>` 块内 gap 值替换为 Token
- culling.html: 15 处 `<style>` 块内 gap/padding 值替换为 Token

### H1. 装饰性 border 去除 ✅
- projects.html: 3 个统计卡片去除 `border: 1px solid var(--border-subtle)`
- projects.html: 项目卡片 `.project-card` 默认 border 改为 transparent (上一轮已完成)

### 保留不动的 border
- 表单 input/select/textarea — 结构必需
- 模态框容器 — 浮动层级必需
- 搜索框 — 表单元素必需
- 侧栏按钮、工作流步骤圆圈 — 风险较高，本轮不动

## 修改文件
- colors_and_type.css (6处)
- css/components.css (2处)
- pages/projects.html (19处)
- pages/culling.html (15处)
- 共计 42 处修改

## 评分
- 高: 2/2 修复
- 中: 2/2 修复
- Score: (4/4) × 100 = 100%
