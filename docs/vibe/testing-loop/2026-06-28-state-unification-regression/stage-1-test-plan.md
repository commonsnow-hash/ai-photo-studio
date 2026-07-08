# Stage 1: 测试方案设计 — 状态层整改回归

> Run-ID: `2026-06-28-state-unification-regression`
> 系统类型：Web（Vanilla 多页面 Demo）
> 任务范围：业务闭环（建立项目 → 智能选片）
> agent-browser：未配置，降级为手动模式 + 文档验证

---

## 1. 测试目标

验证 [`2026-06-28-state-unification-final`](../engineering-loop/2026-06-28-state-unification-final/) 工程的整改效果，确保：

1. ✅ page-logic.js 中 `window.StudioState` 直接引用已消除（仅保留 fallback 兜底）
2. ✅ StateManager 新增 API（`setCullingPreset` / `setSelectRatio` / `getSelectRatio`）可正常调用
3. ✅ 选片 UI 操作（点选/批量/预设/比例）走 StateManager，不走 StudioState
4. ✅ 业务闭环（建立项目 → 选片 → 传递）端到端可用

---

## 2. 测试用例（10 个）

### 测试组 A：状态层 API 完整性（4 用例）

| 用例 | 操作步骤 | 预期结果 | 验证方式 |
|------|---------|---------|---------|
| **T-01** StateManager.setCullingPreset | DevTools console: `StateManager.setCullingPreset('portrait')` | 返回 true，state.culling.selectedPreset 变为 'portrait' | DevTools 手动验证 |
| **T-02** StateManager.setSelectRatio | `StateManager.setSelectRatio(0.5)` | 返回 0.5（已裁剪），state.culling.selectRatio 为 0.5 | DevTools 手动验证 |
| **T-03** setSelectRatio 范围裁剪 | `StateManager.setSelectRatio(1.5)` | 返回 1.0（裁剪到上限） | DevTools 手动验证 |
| **T-04** getSelectRatio 一致性 | 先 `setSelectRatio(0.7)` 再 `getSelectRatio()` | 返回 0.7 | DevTools 手动验证 |

### 测试组 B：page-logic.js 残留扫描（2 用例）

| 用例 | 操作步骤 | 预期结果 | 验证方式 |
|------|---------|---------|---------|
| **T-05** page-logic.js 无 StudioState 直接调用 | `grep -n "window\.StudioState" js/page-logic.js` | 仅 1 处（fallback 兜底） | grep 文档验证 |
| **T-06** page-logic.js 无 setPreset/setSelectRatio 旧调用 | `grep -n "state\.setPreset\|state\.setSelectRatio[^A-Za-z]" js/page-logic.js` | 0 处直接调用 | grep 文档验证 |

### 测试组 C：UI 交互回归（3 用例）

| 用例 | 操作步骤 | 预期结果 | 验证方式 |
|------|---------|---------|---------|
| **T-07** culling.html 缩略图点选 | 打开 culling.html → 点击任意缩略图 | 缩略图 selected 高亮，StateManager.culling.selectedCount +1 | 手动 + DevTools 验证 |
| **T-08** culling.html 预设切换 | 点击「人像写真」预设卡 | active 高亮 + Toast 提示 + StateManager.culling.selectedPreset='portrait' | 手动 + DevTools 验证 |
| **T-09** culling.html 比例滑块 | 拖动比例滑块到 30% | StateManager.culling.selectRatio=0.30 | 手动 + DevTools 验证 |

### 测试组 D：业务闭环（1 用例）

| 用例 | 操作步骤 | 预期结果 | 验证方式 |
|------|---------|---------|---------|
| **T-10** 端到端业务闭环 | projects.html 创建项目 → 打开 → culling.html 点选/调参 → 开始选片 → Toast 完成 | 全程无 JS 报错；选中状态正确写入 StateManager；sessionStorage 持久化 workflow.culling.images | 手动 + DevTools 验证 |

---

## 3. 工具与方法

### 3.1 验证手段

| 手段 | 适用用例 |
|------|---------|
| **grep 文档验证** | T-05、T-06（静态代码扫描） |
| **DevTools Console 手动** | T-01 ~ T-04（API 单元验证） |
| **手动 UI 操作** | T-07 ~ T-10（端到端流程） |
| **localStorage 检查** | T-10（持久化验证） |
| **sessionStorage 检查** | T-10（跨页传递验证） |

### 3.2 测试环境

```
- 静态服务器: python3 -m http.server 8000
- 浏览器: Chrome / Safari 最新版
- 起始 URL: http://localhost:8000/
- 清空存储: localStorage.clear() + sessionStorage.clear() 后刷新
```

---

## 4. 通过标准

| 标准 | 阈值 |
|------|------|
| API 完整性 (T-01~T-04) | 4/4 通过 |
| 代码残留 (T-05~T-06) | 0 处旧 API |
| UI 交互 (T-07~T-09) | 3/3 通过 |
| 业务闭环 (T-10) | 1/1 通过 |
| **总体** | **10/10 = 100%** |

---

## 5. 风险与依赖

| 风险 | 影响 | 缓解 |
|------|------|------|
| agent-browser 未配置 | 无法自动化截图 | 降级为手动验证 |
| mock-data.js 改动可能影响 fallback | T-05 失败 | 保留 fallback，mock-data.js 暂不动 |
| 浏览器缓存 | 旧代码生效 | 强制刷新（Ctrl+Shift+R）|

---

## 6. 质量评分

| 维度 | 计算 |
|------|------|
| 用例总数 | 10 |
| 有操作步骤的用例 | 10 |
| **覆盖率** | (10/10) × 100 = **100%** |

---

**阶段 1 完成。产物已保存到 `docs/vibe/testing-loop/2026-06-28-state-unification-regression/stage-1-test-plan.md`**

请选择:
- 回复 `继续` → 进入阶段 2（测试执行）
- 回复 `修改` + 具体意见 → 返工本阶段
- 回复 `停止` → 保存当前状态，退出流程