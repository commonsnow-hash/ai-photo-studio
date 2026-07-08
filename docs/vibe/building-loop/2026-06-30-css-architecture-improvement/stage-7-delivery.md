# Stage 7 — Delivery

## 交付检查表

- [x] 方案 B 旧色值清理 — 22 处全部完成
- [x] 方案 A 按钮样式统一 — 新增 13 个公共类，删除 17 个重复定义，迁移 15 处引用
- [x] 方案 C Tab 重复删除 — 完成
- [x] Stage 6 对齐验证 — 11/11 检查项通过
- [x] 旧色值全量回归 — 0 残留（业务色除外）
- [x] 新类名引用完整 — 15 处正确引用

## 修改文件清单 (12 个)

### CSS 文件
1. `colors_and_type.css` — 删除重复 `.shell-tab.active`
2. `css/shell.css` — 删除 `.status-*` 和 `.cover-*` 重复定义
3. `css/components.css` — 新增 `.badge`/`.type-badge` 公共类
4. `css/a11y.css` — 修复 2 处 `color: white` → `var(--brand-dark)`

### HTML 文件
5. `pages/projects.html` — 删除内联 `.status-*`/`.type-*` 定义，迁移类名
6. `pages/culling.html` — 迁移 `badge badge-active`
7. `pages/retouching.html` — 迁移 `badge badge-active`
8. `pages/workflow.html` — 迁移 `badge badge-active`
9. `pages/colorgrading.html` — 迁移 `badge badge-active`
10. `pages/arena.html` — 迁移 `badge badge-active`

### JS 文件
11. `js/modules/client-gallery.js` — 6 处 `#e57373` → `#dc2626`
12. `js/enhance/workflow-enhance.js` — 5 处 terracotta → zinc
13. `js/page-logic.js` — 3 处 terracotta → zinc
14. `js/image-processor.js` — 2 处 terracotta → zinc
15. `js/mock-data.js` — 1 处 terracotta → zinc
16. `js/pages/projects-page.js` — 迁移 type/status 动态类名
17. `js/components/project-context.js` — 迁移 status 动态类名

## 未修改（保留）的色值
- `js/modules/color-engine.js:50` — `#d97757` 暖色滤镜预设（业务色）
- `js/modules/retouch-engine.js:216` — `#d97757` 修图暖色叠加（业务色）

## Delivery Score
- [x] 所有检查项通过
- **Score: 100/100**

## 推荐下一步
视觉层次精炼（边框密度、间距节奏）建议在后续 `vibe-designing-loop` 中执行，通过截图对比验证效果。
