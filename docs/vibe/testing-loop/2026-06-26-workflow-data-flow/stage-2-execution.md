# Stage 2: 测试执行与诊断

**Run ID:** 2026-06-26-workflow-data-flow  
**测试时间:** 2026-06-26  
**测试环境:** http://localhost:8080

---

## 测试执行结果汇总

| 用例 | 描述 | 结果 | 严重级别 |
|------|------|------|----------|
| TC-01 | 智能选片页面初始加载 | ✅ 通过 | - |
| TC-02 | 智能选片执行 & Arena跳转按钮 | ✅ 通过 | - |
| TC-03 | 选片 → Arena 数据传递 | 🟡 部分通过 | 中等 |
| TC-04 | Arena投票 & 精修跳转按钮 | 🔴 失败 | 严重 |
| TC-05 | Arena → 精修 数据传递 | 🔴 未完整测试 | 严重 |
| TC-06 | 人像精修批量处理 & 调色跳转 | 🟡 部分通过 | 中等 |
| TC-07 | 精修 → 调色 数据传递 | ⚠️ 待验证 | - |
| TC-08 | AI调色批量处理 & 完成状态 | ✅ 通过 | - |

---

## 问题清单

### 🔴 问题 #1: Blob URL 跨页面失效（严重）
**位置:** 页面间数据传递（culling → arena → retouching → colorgrading）

**现象:**
- 控制台出现大量 `net::ERR_FILE_NOT_FOUND blob:http://...` 错误
- 从选片页跳转到 Arena 页后，虽然有 2 张图片能显示，但后续的图片加载失败
- `URL.createObjectURL()` 创建的 blob URL 在页面跳转后失效

**原因分析:**
- Blob URL 的生命周期绑定到创建它的文档（document）
- 页面跳转/刷新后，旧文档被销毁，所有 blob URL 自动失效
- 当前方案：选片页创建 blob URL → 存入 sessionStorage → Arena 页读取 → 无法访问

**影响:**
- 页面间图片数据传递完全失败
- 整个工作流数据流转中断

---

### 🔴 问题 #2: Arena 擂台锦标赛逻辑异常（严重）
**位置:** [pages/arena.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html)

**现象:**
- 6 张图片参赛，只进行了 4 次投票就完成了所有轮次
- 进度条只到 41.67% 时，「进入人像精修」按钮就已出现
- 预期应该有多轮淘汰制比赛

**原因分析:**
- `setupTournament()` 和 `handleVote()` 中的轮次计算逻辑有问题
- `nextPair()` 函数筛选剩余图片的逻辑可能不正确
- 可能第一轮结束就错误地触发了 `completeArena()`

---

### 🟡 问题 #3: Arena 侧边栏「已入选」列表静态化（中等）
**位置:** [pages/arena.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html)

**现象:**
- 初始状态下列表显示 4 个静态占位项（IMG_4501.CR3 等）
- 数据是从选片页传入的，但侧边栏没有根据实际数据动态渲染
- 实际投票过程中，winner 列表更新逻辑可能只更新已有 DOM，不动态增减

**影响:**
- 视觉上误导用户，以为已有 4 张入选
- 当实际 winners 数量 > 4 时，无法全部显示

---

### 🟡 问题 #4: 精修页面默认图片数量不足（中等）
**位置:** [pages/retouching.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/retouching.html)

**现象:**
- 无传入数据时，默认只加载 1 张图片（`loadDefaultImages` 中 count=1？）
- 调色页面默认加载 6 张，两者不一致
- 不利于展示批量处理功能

**预期:**
- 默认加载 6 张示例图片，与调色页面保持一致
- 确保批量处理功能的视觉效果

---

## 根因总结

核心问题是 **Blob URL 无法跨页面传递**。这是一个架构层面的问题：

1. **当前方案的问题:**
   - 通过 `sessionStorage` 传递包含 `previewUrl: "blob:..."` 的数据
   - Blob URL 随页面销毁而失效
   - 新页面无法访问旧页面创建的 blob

2. **可行的解决方案:**
   - **方案 A（推荐）:** 传递图片的相对路径（如 `../assets/samples/photo-01.png`），每个页面自己重新加载
   - **方案 B:** 使用 IndexedDB 存储 File 对象
   - **方案 C:** 单页应用（SPA）架构，不做真实页面跳转

对于 mock/demo 场景，方案 A 最简单可靠 - 传递文件名和路径，每个页面自己从 assets 加载图片。

---

## 下一步计划

进入 Stage 3 进行修复：

1. 🔴 修复 Blob URL 跨页面传递问题 - 改为传递文件路径，各页面自行加载
2. 🔴 修复 Arena 锦标赛逻辑 - 确保多轮投票正确进行
3. 🟡 修复 Arena 侧边栏 - 动态渲染 winner 列表
4. 🟡 修复精修页面默认图片数量 - 统一为 6 张
