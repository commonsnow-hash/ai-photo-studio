# Stage 2 — 规矩重塑

## 修复日志

### 🔴 严重问题修复

| # | 问题 | 修复内容 | 文件 | 状态 |
|---|------|---------|------|------|
| E-01 | Tab 图标不统一 | projects + arena 的"照片去重"Tab SVG 从四宫格替换为缩放裁切（与 culling 等 4 页一致） | projects.html:109, arena.html:108 | ✅ |
| E-02 | projects 缺 components.css | 添加 `<link rel="stylesheet" href="../css/components.css">` | projects.html:22 | ✅ |

### 🟡 中等问题修复

| # | 问题 | 修复内容 | 文件 | 状态 |
|---|------|---------|------|------|
| E-03 | Project Context HTML 不统一 | projects 的内联 style+Tailwind 版本替换为 CSS class 版本（与 culling 等 5 页一致） | projects.html:42-70 | ✅ |
| E-04 | data-dom-id 命名混乱 | 统一为 `tab-{pageName}` 格式，移除 `-back-*` 后缀。6 页面共 28 处替换 | 全部 6 页 | ✅ |
| E-05 | colorgrading Tab SVG 多余 span | 去掉 5 个 tab icon 的 `<span class="text-sm">` 包裹 | colorgrading.html:102-118 | ✅ |
| E-06 | projects 缺 Skeleton Loading | 插入标准 Skeleton HTML（与 arena 等一致） | projects.html:128 | ✅ |

### 🟢 提示问题修复

| # | 问题 | 修复内容 | 文件 | 状态 |
|---|------|---------|------|------|
| E-07 | GPU Badge 样式方式 | culling/workflow 的内联 style 替换为 Tailwind class | culling.html:72, workflow.html:71 | ✅ |
| E-08 | workflow Footer "Esc 返回" | **保留不改**（符合业务逻辑，workflow 是最终页面） | — | N/A |
| E-09 | Skeleton a11y 不一致 | arena/retouching/colorgrading/workflow 添加 `role="status"` + `sr-only` | 4 文件 | ✅ |

---

## 工程规范

### Shell HTML 一致性规范（防再犯）

1. **Tab 图标**: 所有 Tab 使用统一的 Lucide SVG icon，不允许使用 emoji 或自绘 SVG
2. **data-dom-id**: 格式固定为 `tab-{pageName}`（projects/culling/arena/retouching/colorgrading/workflow），active tab 不设置 data-dom-id
3. **CSS 引用**: 所有页面必须包含三件套 — `colors_and_type.css` + `shell.css` + `components.css` + `a11y.css`
4. **Project Context Dropdown**: 使用 CSS class 版本（由 shell.css 定义），不允许内联 style + Tailwind class
5. **GPU Badge**: 使用 `text-secondary-font` class，不允许内联 `color`/`font-family` style
6. **Skeleton Loading**: 所有页面必须包含，且必须带 `role="status" aria-label="加载中" aria-busy="true"` + `sr-only` 文本
7. **Tab SVG 包裹**: SVG icon 直接放在 `<a>` 内，不允许 `<span>` 包裹

### 防错设计

| 检查项 | 防错手段 |
|--------|---------|
| CSS 引用完整性 | 可在 Playwright 测试中验证所有页面包含 4 个 CSS link |
| Tab 图标一致性 | 可用 `data-dom-id` 选择器截图对比 |
| data-dom-id 命名 | 可用 Grep 验证无 `-back` 后缀 |

---

## 幻觉自检

| 检查项 | 结果 |
|--------|------|
| 修复基于 Stage 1 诊断？ | ✅ |
| 未改动业务逻辑？ | ✅ 仅改 HTML 结构 |
| E-08 保留决定有依据？ | ✅ workflow 是最终页面，Esc 返回是合理快捷操作 |

## 质量评分: (8/8) × 100 = 100%

修复率: 8 修复 / 8 可修复（E-08 保留不计入）
