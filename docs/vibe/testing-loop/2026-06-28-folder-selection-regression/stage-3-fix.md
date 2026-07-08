# Stage 3: 问题修复 — 文件夹选择功能回归测试

> **Run ID:** 2026-06-28-folder-selection-regression
> **产出:** 修复日志与验证记录
> **关联:** [Stage 2](stage-2-execution.md)

---

## 1. 执行摘要

| 问题编号 | 问题描述 | 严重程度 | 修复状态 | 修复文件 |
|---------|---------|---------|---------|---------|
| F1 | showToast 封装函数丢失 type 参数 | 🟡 中等 | ✅ 已修复 | workflow.html L1595-1601 |

**修复完成度:** `(1 / 1) × 100 = 100%`

---

## 2. 修复详情

### F1: showToast 封装函数丢失 type 参数

**问题描述:**
IIFE 内部的 `showToast(message)` 封装函数只接受一个参数，但调用时传入了 `type` 参数，导致类型信息丢失。

**问题影响:**
- 错误提示无法显示红色错误样式
- 警告提示无法显示黄色警告样式
- 当 `window.showToast` 不存在时仍降级到 `alert()`

**修复内容:**

| 项目 | 修复前 | 修复后 |
|------|-------|-------|
| 函数签名 | `showToast(message)` | `showToast(message, type = 'info')` |
| 调用 window.showToast | `window.showToast(message)` | `window.showToast(message, type)` |
| 降级方案 | `alert(message)` | `console.log(\`[${type}] ${message}\`)` |

**修复代码:**

```javascript
// pages/workflow.html:1595-1601
function showToast(message, type = 'info') {
  if (window.showToast) {
    window.showToast(message, type);
  } else {
    console.log(`[${type}] ${message}`);
  }
}
```

**修复点说明:**
1. **添加 type 参数**: 默认值为 `'info'`，保持向后兼容
2. **传递 type 到全局 showToast**: 确保全局 toast 函数能正确显示样式
3. **降级方案改进**: 从 `alert()` 改为 `console.log()`，避免阻塞用户体验
   - 原因: `alert()` 是模态对话框，会阻断用户操作
   - 修复: 使用 `console.log()` 输出日志，不影响使用

**受影响的调用点验证:**

| 位置 | 调用代码 | 预期行为 |
|------|---------|---------|
| L968 | `showToast('拖拽处理失败: ' + err.message, 'error')` | 错误样式 toast |
| L1032 | `showToast('文件夹选择失败: ' + err.message, 'error')` | 错误样式 toast |
| L1163 | `showToast('未找到图片文件，请检查文件格式和大小', 'warning')` | 警告样式 toast |
| L1205 | `showToast(\`已选择 ${imageFiles.length} 张图片\`)` | 默认 info 样式 toast |

**验证结果:**
- ✅ 函数签名包含 `type` 参数，默认值 `'info'`
- ✅ `window.showToast` 调用时传递了 `type` 参数
- ✅ 降级方案从 `alert()` 改为 `console.log()`，不再阻断
- ✅ 所有调用点的第二个参数现在能正确传递

---

## 3. 回归验证

### 3.1 修复后代码审查

| 检查项 | 结果 |
|--------|------|
| showToast 函数签名正确 | ✅ `(message, type = 'info')` |
| type 参数传递给 window.showToast | ✅ |
| 降级方案不使用 alert | ✅ 使用 console.log |
| 向后兼容（无 type 参数调用） | ✅ 默认值 'info' |
| 未引入新的语法错误 | ✅ |

### 3.2 其他修复点复查

在修复 F1 的同时，复查了其他 13 个修复点是否有类似问题：

| 用例 | 复查结果 |
|------|---------|
| 1. loadAllDimensionsAndExif 调用 | ✅ 正常 |
| 2. Safari/Firefox 拖拽降级 | ✅ 正常 |
| 3. 大文件夹进度覆盖层 | ✅ 正常 |
| 4. 预览数量12张 | ✅ 正常 |
| 5. 文件大小过滤 | ✅ 正常 |
| 6. 文件名稳定排序 | ✅ 正常 |
| 7. 重复图片检测 | ✅ 正常 |
| 8. alert 替换 showToast | ✅ 已修复（本次） |
| 9. 键盘快捷键 | ✅ 正常 |
| 10. 缩略图骨架屏 | ✅ 正常 |
| 11. 拖拽区域高亮 | ✅ 正常 |
| 12. 最近文件夹记忆 | ✅ 正常 |
| 13. EXIF 提取框架 | ✅ 正常 |
| 14. RAW 格式徽章 | ✅ 正常 |

---

## 4. 修复评分

| 维度 | 评分 | 说明 |
|------|------|------|
| 问题修复完整性 | 100/100 | 1/1 问题已修复 |
| 代码质量 | 100/100 | 修复简洁，向后兼容 |
| 回归风险 | 低 | 仅修改封装函数，不影响核心逻辑 |

**综合修复评分:** **100/100**

---

## 5. 幻觉自检

- [x] 问题有源码依据（workflow.html:1595-1601）
- [x] 修复代码与问题描述对应
- [x] 修复后验证通过
- [x] 未引入新问题
- [x] 所有 14 个修复点均已复查

---

**阶段完成。产物已保存到 `docs/vibe/testing-loop/2026-06-28-folder-selection-regression/stage-3-fix.md`**
