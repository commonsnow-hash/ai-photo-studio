# 07 - 质量与风险评估

> **范围：** 错误处理、安全、性能、代码质量、改进建议

---

## 1. 总体评价

| 维度 | 评分 | 一句话 |
|------|------|--------|
| **功能完整性** | ⭐⭐⭐⭐⭐ | 5 步手动 + 7 阶段自动 + 横向增强全闭环 |
| **错误处理** | ⭐⭐ | ErrorHandler 0 引用是最大遗憾 |
| **安全性** | ⭐⭐⭐ | XSS 中等风险，无 CSP |
| **性能** | ⭐⭐⭐ | lazy+cache+debounce 基础好，无虚拟滚动 |
| **代码质量** | ⭐⭐ | 无测试无文档无 CI |
| **可维护性** | ⭐⭐ | shell 复制 + mock 重复 + 缓存版本分散 |

---

## 2. 错误处理（最大弱点）

### 2.1 ErrorHandler 设计（**完整但未集成**）

**位置**：`js/error-handler.js` (222 行)

**设计完整度**：⭐⭐⭐⭐⭐

```js
// 1. 自定义错误类
class WorkflowError extends Error {
  constructor(type, details = {}) { ... }
  toJSON() { ... }
}

// 2. 错误类型枚举（9 种）
const ErrorTypes = {
  FILE_READ_ERROR, FILE_TYPE_ERROR, MEMORY_ERROR,
  PROCESSING_ERROR, NETWORK_ERROR, STORAGE_ERROR,
  VALIDATION_ERROR, TIMEOUT_ERROR, UNKNOWN_ERROR
};

// 3. 错误处理器
const ErrorHandler = {
  handle(err, context, options),     // 统一入口
  showUserFeedback(error),            // 4 级降级显示
  reportToAnalytics(error, context),  // 埋点（fetch 注释）
  create(type, details),              // 工厂
  wrapPromise(promise, context),      // Promise 包装
  wrapAsync(fn, context),             // async 函数包装
  getErrorMessage(error),             // 中文化错误信息
  getErrorType(error),                // UI 类型（warning/error）
};
```

**4 级降级链**（showUserFeedback L97-106）：
```js
window.Feedback?.toast(...)         // 1st: 全局 Feedback
?? window.UI?.showToast(...)        // 2nd: ui-components Toast
?? window.showToast(...)             // 3rd: 全局 showToast
?? console.warn(...)                 // 4th: 降级到 console
```

### 2.2 实际集成情况（**0 引用**）

```bash
$ grep -rn "ErrorHandler\." js/
(0 results)

$ grep -rn "WorkflowError\|ErrorTypes\." js/ | grep -v error-handler.js
(0 results)
```

**业务代码中所有 catch 块**都直接 `console.warn`：

```js
// state-manager.js:345, 380, 522, 613, 647
console.warn('State persist failed:', e);
console.warn('State restore failed:', e);
console.warn('Failed to save project context:', e);
console.warn('Cross-page sync failed:', err);
console.warn('Failed to restore project context:', e);

// mock-data.js:258, 278
console.warn('localStorage not available');

// image-data.js:59, 109, 124, 134
console.warn('Failed to load image from src:', data.src, e);
```

### 2.3 风险

| 场景 | 实际行为 | 应该有 |
|------|---------|--------|
| localStorage 满 5MB | `console.warn` 静默 | Toast: "存储空间不足" |
| 跨页 storage 解析失败 | `console.warn` 静默 | Toast: "同步失败" |
| 图片 fetch 404 | `console.warn` 静默 | Toast: "图片加载失败" |
| File System Access 用户拒绝 | catch 静默 | Toast: "需要授权文件夹" |
| Arena 决策冲突 | console 静默 | Toast: "决策异常" |

**结论**：⚠ **ErrorHandler 集成是 P0 改进**。

### 2.4 改进方案

```js
// 1. 全局接入 ErrorHandler
window.addEventListener('error', (e) => {
  ErrorHandler.handle(e.error, 'global', { showToast: true });
});

window.addEventListener('unhandledrejection', (e) => {
  ErrorHandler.handle(e.reason, 'unhandled-promise', { showToast: true });
});

// 2. 替换所有 console.warn catch
// 旧：
try { persist(); } catch (e) { console.warn('persist failed:', e); }
// 新：
try { persist(); } catch (e) { ErrorHandler.handle(e, 'state.persist', { showToast: true }); }
```

---

## 3. 安全性

### 3.1 XSS 风险评估

**47 处 `innerHTML` 使用**，按风险分类：

| 风险等级 | 位置 | 来源 | 风险原因 |
|---------|------|------|---------|
| ✅ 安全 | `ui-components.js:76` | 静态 SVG | 字符串硬编码 |
| ✅ 安全 | `page-logic.js:186, 918, 1076, 1137, 1184, 1227, 1246` | `mock-data.js` 静态数据 | mock 不含用户输入 |
| ⚠ **中风险** | `components/project-context.js:134` | `projects.map(p => \`...${p.name}...\``)` | **p.name 来自 localStorage** — 攻击者可注入 `<img onerror>` |
| ⚠ **中风险** | `ui-components.js:248` `body.innerHTML = content` | showModal 接受任意 HTML | 调用方责任 |
| ⚠ **中风险** | `enhance/culling-enhance.js:24+` | 注入子 panel 字符串模板 | 拼接用户可控字段 |

### 3.2 攻击向量

**project-context.js:134 XSS 路径**：

```
1. 攻击者诱导用户访问 https://attacker.com/evil.html
2. evil.html 执行：
   localStorage.setItem('ai-studio-projects-v1', JSON.stringify([
     { name: '<img src=x onerror=alert(document.cookie)>', type: 'wedding', ... }
   ]));
3. 用户打开 AI Photo Studio → projects.html
4. projects-page.js → ProjectManager.getAllProjects()
5. project-context.js:134 innerHTML 渲染
6. XSS 触发
```

**等级**：中（需要攻击者已能写目标 localStorage）

### 3.3 缓解方案

```js
// 1. 替换 innerHTML 为 DOM 创建
// components/project-context.js
projects.forEach(p => {
  const item = document.createElement('div');
  item.className = 'project-item';
  const name = document.createElement('span');
  name.textContent = p.name;  // textContent 自动转义
  item.appendChild(name);
  // ...
});

// 2. 或用 sanitize 库
import DOMPurify from 'dompurify';
list.innerHTML = DOMPurify.sanitize(projects.map(p => `<div>${p.name}</div>`).join(''));
```

### 3.4 其他安全

| 项 | 状态 | 说明 |
|----|------|------|
| **CSP** | ❌ 无 meta | 加 `Content-Security-Policy` 防 XSS |
| **HTTPS** | N/A | 纯静态 |
| **CORS** | ✅ 正确（crossOrigin='anonymous'） | image-processor.js:16 |
| **localStorage 加密** | ❌ 无 | 实际不存敏感数据，可接受 |
| **API Key** | N/A | 无后端 |
| **CSRF** | N/A | 无后端 |
| **Clickjacking** | ⚠ 无 X-Frame-Options | 加 meta `X-Frame-Options: DENY` |

---

## 4. 性能

### 4.1 资源规模

| 项 | 数量 | 单项 | 总大小 |
|----|------|------|--------|
| 真实样片（PNG） | 20 | 2.8-6.6 MB | ~60 MB |
| Mock 图元数据 | 152 | ~500 B | ~80 KB |
| JS 源码 | 30 个 | ~10 KB/个 | ~300 KB |
| CSS | 3 个 | 100-715 行 | ~30 KB |
| **localStorage** | 152 张 ID | ~500 B | ~80 KB |
| **sessionStorage** | 5 个键 | 视数据 | ~200 KB |

### 4.2 性能瓶颈

| 风险 | 位置 | 影响 | 优先级 |
|------|------|------|--------|
| **5 个 page init 全跑** | `page-logic.js:35-45` | 启动慢（即使在 projects.html 也跑完 culling/arena/retouch/color/workflow 5 个 init） | 🟡 P1 |
| **152 张图同步 DOM 渲染** | `page-logic.js:186` `galleryGrid.innerHTML = images.map(...)` | 一次 innerHTML 拼 152 节点 | 🟡 P1 |
| **Canvas 重复绘制** | `image-processor.js:47-67` applyRetouch 每次创建 2 个 canvas | 高频操作 GC 抖动 | 🟢 P2 |
| **无虚拟滚动** | — | 152 张图一次全显示 | 🟢 P2 |
| **无图片分页** | — | 同上 | 🟢 P2 |
| **无 Web Worker** | — | 152 张图评分/精修同步阻塞 UI | 🟢 P2 |
| **Tailwind 实时编译** | CDN | 首次加载慢 | 🟡 P1 (生产改构建) |

### 4.3 性能优势

| 优化 | 位置 |
|------|------|
| ✅ `loading="lazy"` 视口外懒加载 | `pages/retouching.html:680`, `culling.html:1519`, `colorgrading.html:894`, `page-logic.js:191` |
| ✅ `imageCache` Map 缓存 | `image-processor.js:9, 18-20` |
| ✅ `schedulePersist` 500ms debounce | `state-manager.js:301-306` |
| ✅ `requestAnimationFrame` 扫描动画 | `image-processor.js:174`, `compare-view.js:99` |
| ✅ ExifReader LRU cache 200 条 | `modules/exif-reader.js:5` |
| ✅ `DeepClone` 避免引用共享 | `state-manager.js:255-265` |
| ✅ blob URL 内存管理 | `file-manager.js:??` |

### 4.4 模拟性能（demo 性质）

`image-processor.js:190-194` `processBatch` 用 `setTimeout(r, 200+Math.random()*300)` 伪造处理时间（500ms 假延迟） — 演示用，**可以接受**。

---

## 5. 代码质量（Five-Axis Review）

### 5.1 Correctness（正确性）— 4/5

| 项 | 状态 |
|----|------|
| 5 步业务闭环工作 | ✅ |
| 状态机 ENGINE_STATES 定义清晰 | ✅ |
| 旧 `StudioState` 与新 `StateManager` 并存 | ⚠ Source of truth 模糊 |
| `mock-data.js:288` 挂 `window.mockImages` + `state-manager.js:685` 挂 `getSampleImages()` | ⚠ 多入口 |

### 5.2 Readability（可读性）— 3/5

| 项 | 状态 |
|----|------|
| IIFE 模块边界清晰 | ✅ |
| 中文注释充分 | ✅ |
| `page-logic.js` 1383 行单文件管 5 个页面 | ⚠ 过于密集 |
| `page-logic.js:1285-1290` 注释掉的旧 DOMContentLoaded listener | ⚠ 未删除 |
| 命名不一致（mockImages / sampleImages / StateManager.getSampleImages） | ⚠ |

### 5.3 Maintainability（可维护性）— 3/5

| 项 | 状态 |
|----|------|
| 模块化（30 个 js 文件） | ✅ |
| 设计 tokens 集中 | ✅ |
| 6 页面 shell 复制 690 行 | ⚠ 严重 DRY 违反 |
| 缓存破坏 `?v=20260627-3/4/5/6` 4 个版本共存 | ⚠ 缺统一版本管理 |
| `data-dom-id="tab-culling-back-2"` 等奇怪命名残留 | ⚠ 设计稿迁移未清理 |
| 无 README.md / 无 ARCHITECTURE.md / 无 ADR | ❌（这次补 08-decision-log） |

### 5.4 Testability（可测试性）— 1/5

| 项 | 状态 |
|----|------|
| 无 `test/` 目录 | ❌ |
| 无单测 | ❌ |
| 无 E2E | ❌ |
| 无 CI | ❌ |
| 大量 IIFE 私有 state 不可测 | ⚠ |
| `window.*` 强耦合，无 DI | ⚠ |

### 5.5 Security（安全）— 3.5/5

| 项 | 状态 |
|----|------|
| File System Access API 需用户授权 | ✅ |
| Canvas crossOrigin 正确 | ✅ |
| `project-context.js:134` XSS | ⚠ 中风险 |
| `ui-components.js:248` showModal 接受任意 HTML | ⚠ 中风险 |
| 无 CSP meta tag | ❌ |

---

## 6. 架构债清单（合并自 Stage 1 + Stage 3）

| 类别 | 位置 | 描述 | 影响 |
|------|------|------|------|
| **重复数据** | `mock-data.js:123-148` + `state-manager.js:17-42` | PRESETS 重复 | 改一处忘另一处 |
| **重复数据** | `mock-data.js:9-30` + `state-manager.js:47-68` | SAMPLE_IMAGES 重复 | 同上 |
| **老状态残留** | `mock-data.js:153-281` + `page-logic.js:179,407` | StudioState 旧状态仍被读 | Source of truth 模糊 |
| **死代码** | `mock-data.js:288` 挂 `window.mockImages` | `page-logic.js:408,889` 仍读 `window.sampleImages` | 老全局与新 StateManager 共存 |
| **空 Partial** | `partials/project-shell.html` (169L) | 早期尝试抽 partial，**未运行引入** | 误导新读者 |
| **页重复** | 6 HTML 各重复 ~95 行 shell | 690 行纯复制 | 改一处要改 6 处 |
| **空功能** | 6 HTML 的 lang radio (中/EN) | 视觉存在，**无 JS 行为** | UI 误导 |
| **死模板** | 6 HTML 的 GPU badge `RTX 4090` | 完全硬编码，无 JS 引用 | 静态装饰 |
| **ErrorHandler 0 引用** | `error-handler.js` (222L) | 完美设计但完全未集成 | 错误反馈缺失 |
| **缓存版本分散** | `?v=20260627-3/4/5/6` 4 版本 | 45+29+1+10 = 85 处 | 缺统一版本管理 |

---

## 7. 改进建议（按 ROI 排序）

### P0 — 立即做（影响大 / 成本小）

| # | 改进 | 工作量 | 收益 |
|---|------|--------|------|
| 1 | 集成 ErrorHandler 到所有 catch 块 + window error/unhandledrejection | 1-2h | 错误可感知（最大弱点）|
| 2 | 抽 shell 到 `partials/shell.html`（含 JS 复用） | 2h | 删 690 行重复 |
| 3 | 删 `StudioState` 旧状态，全部走 StateManager | 1h | Source of truth 单一 |
| 4 | mock-data 删 PRESETS/SAMPLE_IMAGES 重复，统一从 state-manager 取 | 30min | 改一处生效 |
| 5 | XSS 防护：project-context.js:134 改 textContent 或加 DOMPurify | 30min | 安全基线 |
| 6 | 加 CSP meta tag | 5min | 安全基线 |

### P1 — 半年内做

| # | 改进 | 工作量 | 收益 |
|---|------|--------|------|
| 7 | GPU badge 接 `navigator.gpu` 或显示"本地模式" | 1h | 真实化 |
| 8 | lang radio 接 i18next | 2h | 国际化基础 |
| 9 | 删 `data-dom-id` 残留 | 30min | 清洁度 |
| 10 | 统一 localStorage 前缀为 `ai-studio_`（含迁移） | 1h | 一致性 |
| 11 | page-logic.js 拆分（每个 page init 一个文件） | 2h | 可维护性 |
| 12 | Esc 关闭模态框 | 30min | 键盘用户日常痛点 |
| 13 | 加 Skip navigation link | 15min | 可访问性 |

### P2 — 长期演进

| # | 改进 | 工作量 | 收益 |
|---|------|--------|------|
| 14 | 引入 Vite + 构建 | 大 | 性能 + 现代 |
| 15 | 引入 TypeScript | 大 | 类型安全 |
| 16 | 加 Jest 单测覆盖 14 engine 核心方法 | 大 | 可测试性 |
| 17 | 加 Playwright E2E | 大 | 端到端 |
| 18 | 加 GitHub Actions CI | 中 | 自动化 |
| 19 | 改用 IndexedDB 存图片元数据 | 中 | 5MB 限制绕过 |
| 20 | 加暗/亮主题切换 | 中 | 现代化 |
| 21 | 引入 ESM（import/export） | 大 | 现代模块化 |

---

## 8. 风险等级排序

| 风险 | 当前等级 | 上线后等级 |
|------|---------|----------|
| 错误反馈缺失 | 🟡 中（demo 可接受） | 🔴 高（用户感知）|
| XSS（project-context） | 🟢 低（攻击难度大） | 🟡 中（公开部署）|
| 6 页面 shell 重复 | 🟡 中（维护成本） | 🔴 高（迭代慢）|
| 无测试/CI | 🟢 低（demo 阶段） | 🔴 高（上线必填）|
| mock 重复 | 🟢 低（数据静态） | 🟡 中（动态数据时）|
| 缓存版本分散 | 🟢 低 | 🟡 中（多环境部署）|
| 5 个 page init 全跑 | 🟢 低（JS 小） | 🟡 中（功能多后）|
| 无 CSP | 🟢 低（无 user input） | 🟡 中（用户内容多时）|
| 无 Skip nav | 🟢 低 | 🟡 中（无障碍要求）|

---

## 9. 关键风险

### 9.1 最高风险：ErrorHandler 集成

**为什么是最高**：
- 错误处理是**所有其他风险的总闸**
- 修复这一个，能同时缓解：localStorage 满、跨页同步失败、图片 404、File System 拒绝、Canvas 错误等
- **ROI 极高**：1-2 小时工作 → 整体错误可感知

### 9.2 第二风险：shell DRY

**为什么第二**：
- 任何 tab 文案、active 样式、新增 tab 都要改 6 处
- 团队规模越大越痛
- 抽 partial 标准化后，未来加 i18n、加新页面成本骤降

### 9.3 第三风险：XSS

**为什么第三**：
- 当前攻击向量需要先写 localStorage
- 但**未来添加真实用户上传**（如客户图）时风险骤升
- 现在 30min 修好，未来可能要花 1 周

---

## 10. 评分小结

| 维度 | 评分 | 评价 |
|------|------|------|
| 错误处理 | 2/5 | ErrorHandler 0 引用，最大遗憾 |
| 安全 | 3/5 | XSS 中风险，无 CSP |
| 性能 | 3/5 | lazy+cache+debounce 基础好，无虚拟滚动 |
| 代码质量 | 3/5 | 无测试无文档无 CI |
| 可维护性 | 3/5 | shell 复制 + mock 重复 + 缓存版本分散 |
| **总评** | **2.8 / 5** | **demo 够用，上线需大幅补** |
