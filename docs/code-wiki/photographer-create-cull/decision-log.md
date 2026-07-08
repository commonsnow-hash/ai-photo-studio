# 架构决策日志（Decision Log）

> 记录从代码中推断的关键架构决策，按时间倒序排列。

---

## ADR-005：状态层双轨制渐进迁移

**状态**：已识别，正在统一（vibe-engineering-loop 进行中）

**背景**：项目早期使用 `window.StudioState` 作为业务状态层，定义在 page-logic.js 中。随着复杂度提升，新增了 `state-manager.js` 作为统一状态层。两层并存导致同步问题。

**决策**：保留旧层作为后备，新代码逐步迁移到 StateManager。最终目标：消除 StudioState。

**权衡**：
- ✅ 不破坏现有测试和 UI
- ⚠️ 短期增加代码冗余

**依据**：[page-logic.js:163](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L163) + [state-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/state-manager.js)

---

## ADR-004：内联新版 + 旧版后备的双保险机制

**状态**：✅ 已采纳

**背景**：culling.html 在多次 vibe-engineering-loop 整改中持续演化，内联了新版 `startCulling()`。为防止脚本加载失败导致功能失效，page-logic.js 中保留了 `initCullingPage()` 作为后备。

**决策**：内联新版优先；旧版通过 `shouldSkipCullingInit()` 检测避免重复绑定。

**实现**：

```js
function shouldSkipCullingInit() {
  if (window._cullingInlineInit) return true;
  if (typeof window.startCulling === 'function') return true;
  if (document.getElementById('cullingPickFolderBtn')) return true;
  // ...
  return false;
}
```

**依据**：[page-logic.js:147-155](file:///Users/blacksheep/AI/AI-studio-demo/js/page-logic.js#L147-L155)

---

## ADR-003：localStorage + sessionStorage 分工

**状态**：✅ 已采纳

**决策**：

| 存储 | 数据 |
|------|------|
| localStorage | 项目（永久）、当前项目 ID（永久）、workflowImages（理论上永久） |
| sessionStorage | 各阶段传递的 images（会话级） |

**理由**：
- 项目级数据需长期保留 → localStorage
- 跨页工作流数据会话级即可 → sessionStorage

**已知问题**：切换项目时 sessionStorage 残留导致内容不更新（已在 vibe-engineering-loop 2026-06-28 中部分修复）

---

## ADR-002：跨页图片用相对路径而非 Blob URL

**状态**：✅ 已采纳

**背景**：Blob URL 在新页面会过期失效，导致跨页传递后图片无法显示。

**决策**：跨页传递图片时使用相对路径 `../assets/samples/photo-XX.png`，每页重新 fetch。

**依据**：[image-data.js](file:///Users/blacksheep/AI/AI-studio-demo/js/utils/image-data.js) + project_memory 经验教训

---

## ADR-001：纯原生 JS + IIFE + window 挂载

**状态**：✅ 已采纳

**决策**：项目采用纯原生 HTML + CSS + JavaScript，零外部依赖。所有模块用 IIFE 封装后挂载到 window。

**理由**：
- 演示 / 教学场景零安装
- 跨页面共享模块简单
- 无版本冲突、无供应链风险

**代价**：
- 无 tree-shaking，体积偏大
- 无类型检查（无 TypeScript）
- 无模块作用域隔离（全局污染风险）

---

## 待澄清的架构疑问

### Q1：Project status 缺主动完成路径

`ProjectManager` 有 `archive/unarchive/delete/update`，但**没有 `completeProject()`**。
`active → completed` 只能通过 `updateProject({status:'completed'})` 手动触发。

**建议**：新增 `completeProject(id)` API，在 workflow 完成后自动调用。

### Q2：culling-enhance 绕过 ExifReader

[culling-enhance.js:193-205](file:///Users/blacksheep/AI/AI-studio-demo/js/enhance/culling-enhance.js#L193-L205) 使用 mockExif 写死，未调用 `ExifReader.read()`。

**可能原因**：EXIF 解析需真实图片文件，mock 环境下未实现。后续可补充 mock EXIF 解析。

### Q3：状态层统一的边界

StateManager 与 StudioState 何时合并？是否完全替换？

**建议**：分阶段合并，先将 culling state 迁移，再处理 workflow 全局，最后清理 StudioState。

---

## 已记录的 ADR 模板（待补全）

每个未来重大架构决策应按以下模板记录：

```markdown
## ADR-NNN：决策标题

**状态**：Proposed / Accepted / Deprecated / Superseded by ADR-XXX
**日期**：YYYY-MM-DD
**背景**：什么问题？
**决策**：做了什么选择？
**理由**：为什么这样选？
**权衡**：替代方案与代价
**影响**：受影响的模块
**依据**：代码引用 (file:line)
```