# Stage 1 — Macro Understanding

## CSS 架构全景

### 文件清单（4 个 CSS 文件）
| 文件 | 职责 | 行数 |
|------|------|------|
| `colors_and_type.css` | 设计 Token (:root 变量) + 全局工具类 + 组件(Toast/Skeleton/Lightbox) | 716 |
| `css/shell.css` | 共享布局 Shell (Header/Tab/Footer/Lang Toggle) | 398 |
| `css/components.css` | 共享组件 (SectionTitle/UploadZone/Toggle/Slider/Button/Comparison) | 347 |
| `css/a11y.css` | 无障碍样式 | 未读取 |

### CSS 级联加载顺序（以 projects.html 为例）
1. `colors_and_type.css` — Token + 全局
2. `css/shell.css` — Shell 布局
3. `css/a11y.css` — 无障碍
4. `css/components.css` — 共享组件
5. 页面内 `<style>` — 页面特有样式（最高优先级）
6. JS 动态 `style=""` — 运行时内联（最高优先级）

### 样式定义分布问题
- **按钮**: 分散在 components.css (2类)、culling.html (3类)、arena.html (2类)、workflow-enhance.js (1个内联)、culling-enhance.js (1个内联)
- **状态徽章**: 重复定义在 shell.css 和 projects.html
- **类型徽章**: 仅在 projects.html 内联定义
- **Tab 激活态**: 重复定义在 colors_and_type.css:562 和 shell.css:304

### 已发现的旧色值残留
- `rgba(217, 119, 87, ...)` — 14 处 / 6 个文件
- `#d97757` — 2 处 / 2 个文件
- `#e57373` — 6 处 / 1 个文件 (client-gallery.js)

## Macro Score
- [x] Token 文件已读
- [x] Shell/Components CSS 已读
- [x] CSS 文件清单完整
- [x] 级联顺序已确认
- **Score: 100/100**
