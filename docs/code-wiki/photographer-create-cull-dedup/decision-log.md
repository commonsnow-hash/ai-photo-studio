# 架构决策日志（Decision Log）

> 记录照片去重环节的关键架构决策，按时间倒序排列。

---

## ADR-002：照片去重的双重身份（隐式 + 显式）

**状态**：已识别，是项目设计的核心特征

**背景**：摄影师对照片去重的需求多样：
1. **算法粗筛**：自动找出疑似重复（节省时间）
2. **人工精筛**：摄影师最终决策保留谁（保证质量）

**决策**：
- **隐式去重**（CullingEngine 第 5 阶段）：自动感知哈希、相似聚类，前端模拟
- **显式去重**（Arena 对决）：7 种决策的人工对决

**理由**：
- 自动化与人机协同结合
- 摄影师掌握最终决定权

**依据**：
- 隐式：[culling-engine.js:13](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/culling-engine.js#L13)
- 显式：[arena.html](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html) + [arena-manager.js](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js)

---

## ADR-001：7 种决策而非 2 种

**状态**：✅ 已采纳

**背景**：传统"二选一"对决（A/B 测试）太简单，无法满足专业摄影师的多样化需求。

**决策**：提供 7 种决策：
1. LEFT/RIGHT - 单边保留
2. BOTH_KEEP/BOTH_DROP - 双边同时决策
3. KICK_LEFT/KICK_RIGHT - 单边踢出（不与另一个对决）
4. SKIP - 跳过本轮

**理由**：
- 摄影师常常"两张都好/都差"，需要 BOTH_KEEP/DROP
- 某些照片明显不该进入对决（曝光/构图），用 KICK 直接踢出
- SKIP 让摄影师暂时不决策

**依据**：[arena-manager.js:8-26](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L8-L26)

**代价**：
- UI 上有 5 个按钮（LEFT/RIGHT/BOTH_KEEP/BOTH_DROP/SKIP），可能让新用户困惑
- 决策复杂度上升（学习曲线）

---

## ADR-003：撤销/重做的完整状态快照模式

**状态**：✅ 已采纳

**背景**：撤销/重做有多种实现模式：
- 增量 diff（记录每步变化）
- 完整快照（每次保存完整状态）

**决策**：完整快照模式。

**理由**：
- 实现简单（直接 push 完整 state）
- 撤销逻辑直接（restore）
- 4 张/组的图片数量小，性能影响可忽略

**代价**：
- 内存占用略高（每个快照约 1KB，100 次撤销约 100KB）
- ⚠️ 当前未限制撤销栈大小

**改进建议**：增加最大栈深度（建议 50），超过则丢弃最早。

**依据**：[arena-manager.js:84-97](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L84-L97)

---

## ADR-004：键盘 ←→↑↓ 全键盘可达

**状态**：✅ 已采纳

**决策**：
- ← = LEFT（保留左边）
- → = RIGHT（保留右边）
- ↑ = SKIP
- ↓ = BOTH_KEEP
- Ctrl/Cmd+Z = UNDO

**理由**：
- 专业摄影师效率需求
- A11y 强制要求
- 与摄影行业的"光标键移动"直觉一致

**代价**：
- BOTH_DROP 与 KICK_LEFT/RIGHT 无快捷键（需要鼠标）
- 重做无快捷键

**改进建议**：
- 添加 Ctrl+Shift+Z = REDO
- 添加 BOTH_DROP 的快捷键（如 B）
- 添加 KICK_LEFT/RIGHT 的快捷键（如 < / >）

**依据**：[arena.html:882-909](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L882-L909)

---

## ADR-005：autoDecide 的 4 分支决策树

**状态**：✅ 已采纳

**决策**：

```
diff < 0.05?
  ├ Yes → 两者都 > threshold? → BOTH_KEEP : SKIP
  └ No  → 两者都 < threshold? → BOTH_DROP : 保留高分
```

**理由**：
- 评分接近时人工难判断 → 都留/都跳
- 评分差距大时容易判断 → 保留高分

**阈值选择**：
- `threshold = 0.7`（默认）
- `diff < 0.05` 视为接近

**依据**：[arena-manager.js:289-307](file:///Users/blacksheep/AI/AI-studio-demo/js/modules/arena-manager.js#L289-L307)

**改进建议**：
- 让阈值可配置（用户偏好）
- 增加"自动决策当前组所有 pair" 的批量 API

---

## 待澄清的架构疑问

### Q1：ArenaManager 的 winners 为何不实时同步到 StateManager？

**现象**：`completeArena` 时一次性写入 retouchImages，期间没有同步 StateManager.arena.winners。

**可能原因**：
- ArenaManager 是纯函数模块，不直接依赖 StateManager
- 数据通过 sessionStorage 中转

**建议**：每完成一组 winners/losers 时同步 StateManager.arena，避免刷新丢失。

### Q2：redo 功能为什么没有 UI？

**现象**：ArenaManager.redo() 存在，但 UI 没有按钮。

**可能原因**：
- 历史原因（早期版本）
- 用户体验考虑（避免用户过度依赖 redo）

**建议**：增加 redo 按钮 + Ctrl+Shift+Z 快捷键。

### Q3：图片数 < 2 时的行为？

**依据**：[arena.html:700-712](file:///Users/blacksheep/AI/AI-studio-demo/pages/arena.html#L700-L712)

如果 ImageDataUtils 和 arenaImages 都没有，回退到 ProjectImages 加载默认 8 张。

⚠️ **观察**：如果用户希望快速测试，可能希望支持"自定义几张图"。

---

## ADR 模板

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