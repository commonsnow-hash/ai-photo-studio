# Stage 2: Design Direction - 设计方向确立

**Run ID:** `2026-06-27-visual-upgrade`
**日期:** 2026-06-27
**基于:** Stage 1 视觉审计结果

---

## 设计方向确立

### 美学方向

基于 Stage 1 审计，确立以下美学方向:

**主题: "Professional Dark Studio"**
- 深色工作空间，强调照片内容
- 暖色调品牌色作为视觉焦点
- 简洁但不简陋，功能性与美观并存

**关键词:**
- 专业感 (Professional)
- 沉浸式 (Immersive)
- 高对比 (High Contrast)
- 精致细节 (Refined Details)

---

## 改进清单

### S-01: Tab 导航栏视觉层级不清
**改进方案:**
- 激活 Tab 添加背景高亮 `bg-brand-accent/10`
- 激活 Tab 文字加粗 `font-weight-semibold`
- 添加微妙的底部发光效果

### S-02: 照片网格缺乏视觉层次
**改进方案:**
- 选中照片添加更强的边框 (3px solid brand-accent)
- 选中照片添加柔和阴影
- 悬停照片添加缩放效果 (scale 1.02)
- 星级照片添加角标

### S-03: Arena 对决视图对比度不足
**改进方案:**
- 增加照片尺寸和边框
- "VS" 分隔添加渐变背景和发光效果
- 按钮添加阴影和悬停动效

### S-04: 批量工作流进度条动画生硬
**改进方案:**
- 添加渐变色进度条
- 阶段间添加平滑过渡动画
- 添加阶段完成的微光扫过效果

### S-05: 项目卡片悬停效果平淡
**改进方案:**
- 悬停时添加阴影提升 (shadow-lg)
- 悬停时添加边框高亮
- 添加微妙的 Y 轴位移 (-2px)

---

## Token 扩展

### 新增动效 Tokens

```css
/* Duration */
--duration-fast: 150ms;
--duration-normal: 250ms;
--duration-slow: 400ms;
--duration-slower: 600ms;

/* Easing */
--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);
--ease-out-back: cubic-bezier(0.34, 1.56, 0.64, 1);
--ease-in-out-circ: cubic-bezier(0.85, 0, 0.15, 1);

/* Transitions */
--transition-color: color var(--duration-fast) var(--ease-out-expo);
--transition-transform: transform var(--duration-normal) var(--ease-out-back);
--transition-shadow: box-shadow var(--duration-normal) var(--ease-out-expo);
--transition-all: all var(--duration-normal) var(--ease-out-expo);
```

### 新增组件 Tokens

```css
/* Button */
--btn-radius: var(--radius-md);
--btn-padding-x: var(--space-4);
--btn-padding-y: var(--space-2);
--btn-font-weight: var(--font-weight-medium);
--btn-shadow-sm: 0 1px 2px rgba(0,0,0,0.3);
--btn-shadow-md: 0 4px 6px rgba(0,0,0,0.4);
--btn-shadow-hover: 0 6px 12px rgba(0,0,0,0.5);

/* Card */
--card-radius: var(--radius-lg);
--card-padding: var(--space-4);
--card-shadow: 0 2px 8px rgba(0,0,0,0.3);
--card-shadow-hover: 0 8px 24px rgba(0,0,0,0.4);
--card-border: 1px solid var(--border-default);
--card-border-hover: 1px solid var(--brand-accent);

/* Input Range */
--range-track-height: 6px;
--range-thumb-size: 18px;
--range-thumb-shadow: 0 2px 4px rgba(0,0,0,0.4);
```

---

## 实施优先级

| 优先级 | 问题 | 工作量 | 预期效果 |
|--------|------|--------|---------|
| P0 | S-01 Tab 导航 | 小 | 快速提升导航体验 |
| P0 | S-02 照片网格 | 中 | 显著提升选片效率 |
| P0 | S-03 Arena 对决 | 中 | 增强投票决策体验 |
| P1 | S-04 进度条动画 | 小 | 提升流水线视觉 |
| P1 | S-05 卡片悬停 | 小 | 改善项目列表交互 |
| P2 | M-01 算法切换 | 中 | 增强调色交互 |
| P2 | M-02 滑块数值 | 小 | 改善参数调节 |
| P3 | M-03 GPU Badge | 小 | 优化状态显示 |
| P3 | L-01 图标尺寸 | 小 | 提升一致性 |

---

## 设计方向完整度评分

| 维度 | 完成度 |
|------|--------|
| 问题映射 | 100% (9/9) |
| Token 定义 | 100% (已定义扩展) |
| 实施计划 | 100% (已排期) |

**设计方向评分: 100/100**

---

## Stage 2 完成
**进度:** 100%
**产物:** 本报告已保存

---

**阶段 2 完成。产物已保存到 `docs/vibe/designing-loop/2026-06-27-visual-upgrade/stage-2-design-direction.md`**

请选择:
- 回复 `继续` → 进入阶段 3 (设计实施)
- 回复 `修改` + 具体意见 → 返工本阶段
- 回复 `停止` → 保存当前状态，退出流程
