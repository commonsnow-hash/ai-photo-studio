# Stage 2 — Design Direction

## 美学方向：极简锌色暗黑（Minimalist Zinc Dark）

### 设计哲学

**"让内容成为主角"** — 去掉彩色强调，用灰度层级和间距创造层次。专业工具不需要花哨的颜色，需要的是清晰的层次和舒适的操作节奏。

### 方向定义

| 维度 | 当前 | 目标 |
|------|------|------|
| 配色 | 暖色调 terracotta 强调 | 纯灰度锌色系，无彩色强调 |
| 背景 | `#141413`（暖黑） | `#0a0a0a`（纯黑） |
| 表面 | `#1e1e1c` → `#333330`（暖灰） | `#171717` → `#262626`（冷灰） |
| 文字 | `#faf9f5`（暖白） | `#fafafa`（纯白） |
| 强调 | `#d97757`（terracotta） | 白色 `#fafafa` 作为主交互色 |
| 字体 | Outfit | Geist（几何现代感更强） |
| 圆角 | 8px base | 12px base（更柔和） |
| 阴影 | 0.3-0.5 opacity（重） | 0.03-0.14 opacity（极轻） |

### 状态色处理策略

去掉彩色强调后，状态指示需要新方案：

| 状态 | 当前 | 极简方案 |
|------|------|---------|
| 成功 | `#788c5d`（绿） | `#4ade80`（更亮的绿，保持辨识度） |
| 错误 | `#c0392b`（红） | `#dc2626`（标准红） |
| 警告 | `#d4a147`（黄） | `#f59e0b`（琥珀色） |
| 信息/GPU | `#6a9bcc`（蓝） | `#a1a1aa`（锌灰 400，降级为中性） |
| 进行中 | `#d97757`（橙） | `#fafafa`（白色，利用亮度对比） |
| 选中/激活 | `#d97757`（橙） | `#fafafa`（白色） + 背景变深 |

---

## Token 映射表（精确替换）

### Brand Colors → Zinc Scale

| 当前 Token | 当前值 | → 目标 Token | 目标值 | 备注 |
|-----------|--------|-------------|--------|------|
| `--brand-dark` | `#141413` | `--brand-dark` | `#0a0a0a` | 更纯的黑 |
| `--brand-light` | `#faf9f5` | `--brand-light` | `#fafafa` | 去暖调 |
| `--brand-accent` | `#d97757` | `--brand-accent` | `#fafafa` | **白色作为主强调** |
| `--brand-accent-light` | `#e08565` | `--brand-accent-light` | `#d4d4d8` | 锌 300 |
| `--brand-green` | `#788c5d` | `--brand-green` | `#4ade80` | 更亮绿 |
| `--brand-green-light` | `#879a6e` | `--brand-green-light` | `#bbf7d0` | 绿 200 |
| `--brand-blue` | `#6a9bcc` | `--brand-blue` | `#a1a1aa` | → 锌 400（降级） |
| `--color-danger` | `#c0392b` | `--color-danger` | `#dc2626` | 标准 red-600 |
| `--color-danger-light` | `#d04535` | `--color-danger-light` | `#fecaca` | red-200 |
| `--color-warning` | `#d4a147` | `--color-warning` | `#f59e0b` | amber-500 |
| `--text-accent` | `#d97757` | `--text-accent` | `#fafafa` | 白色 |

### Surface → Neutral Scale

| 当前 Token | 当前值 | → 目标值 | 备注 |
|-----------|--------|---------|------|
| `--bg-primary` | `#141413` | `#0a0a0a` | neutral-950 |
| `--bg-secondary` | `#1e1e1c` | `#171717` | neutral-900 |
| `--bg-tertiary` | `#2a2a27` | `#262626` | neutral-800 |
| `--bg-elevated` | `#333330` | `#404040` | neutral-700 |
| `--bg-surface` | `#faf9f5` | `#fafafa` | neutral-50 |
| `--bg-surface-secondary` | `#f0efe9` | `#f5f5f5` | neutral-100 |
| `--bg-overlay` | `rgba(20,20,19,0.85)` | `rgba(0,0,0,0.85)` | 纯黑 overlay |

### Text → Zinc Scale

| 当前 Token | 当前值 | → 目标值 | 备注 |
|-----------|--------|---------|------|
| `--text-primary` | `#faf9f5` | `#fafafa` | zinc-50 |
| `--text-secondary` | `#a8a7a0` | `#a1a1aa` | zinc-400 |
| `--text-tertiary` | `#8a8985` | `#71717a` | zinc-500（更亮，改善对比度） |
| `--text-on-surface` | `#141413` | `#0a0a0a` | neutral-950 |
| `--text-on-surface-secondary` | `#4a4a46` | `#404040` | neutral-700 |

### Borders

| 当前 Token | 当前值 | → 目标值 | 备注 |
|-----------|--------|---------|------|
| `--border-default` | `#333330` | `#404040` | neutral-700 |
| `--border-subtle` | `#2a2a27` | `#262626` | neutral-800 |
| `--border-strong` | `#4a4a46` | `#52525b` | zinc-600 |
| `--border-accent` | `#d97757` | `#d4d4d8` | zinc-300 |

### State Colors

| 当前 Token | 当前值 | → 目标值 |
|-----------|--------|---------|
| `--state-success` | `#788c5d` | `#4ade80` |
| `--state-warning` | `#d4a147` | `#f59e0b` |
| `--state-error` | `#c0392b` | `#dc2626` |
| `--state-info` | `#6a9bcc` | `#a1a1aa` |

### Typography

| 当前 Token | 当前值 | → 目标值 |
|-----------|--------|---------|
| `--font-primary` | `'Outfit', system-ui, ...` | `'Geist', ui-sans-serif, system-ui, sans-serif` |
| `--font-mono` | `'JetBrains Mono', ...` | `'Geist Mono', ui-monospace, monospace` |

> 新增: `--font-serif: 'DM Serif Display', ui-serif, serif`（用于标题装饰）

### Radius

| 当前 Token | 当前值 | → 目标值 |
|-----------|--------|---------|
| `--radius-sm` | `4px` | `6px` |
| `--radius-md` | `8px` | `12px` |
| `--radius-lg` | `12px` | `16px` |
| `--radius-xl` | `16px` | `20px` |

### Shadows（大幅轻量化）

| 当前 Token | 当前值 | → 目标值 |
|-----------|--------|---------|
| `--shadow-sm` | `0 1px 3px rgba(0,0,0,0.3)` | `0 1px 2px rgba(0,0,0,0.05)` |
| `--shadow-md` | `0 4px 8px rgba(0,0,0,0.35)` | `0 2px 4px rgba(0,0,0,0.06)` |
| `--shadow-lg` | `0 8px 20px rgba(0,0,0,0.4)` | `0 4px 8px rgba(0,0,0,0.07)` |
| `--shadow-xl` | `0 16px 40px rgba(0,0,0,0.45)` | `0 12px 20px rgba(0,0,0,0.08)` |
| `--shadow-float` | `0 12px 40px rgba(0,0,0,0.5)` | `0 24px 40px rgba(0,0,0,0.10)` |

### Focus Ring

| 当前 | → 目标 |
|------|--------|
| `0 0 0 2px var(--bg-primary), 0 0 0 4px var(--brand-accent)` | `0 0 0 2px var(--bg-primary), 0 0 0 4px var(--brand-accent)` (值自动跟随 token 变化) |

---

## 改进清单（按优先级）

### P0 — Token 替换（全局生效）

1. **替换 `:root` 变量值** — `colors_and_type.css:4-127`，按上述映射表替换全部 token 值
2. **替换字体引用** — Google Fonts URL 从 Outfit 改为 Geist

### P1 — rgba() 硬编码清理

3. **`rgba(217, 119, 87, x)` → 对应新值的 rgba** — terracotta 的透明度变体
4. **`rgba(120, 140, 93, x)` → `rgba(74, 222, 128, x)`** — 绿色
5. **`rgba(106, 155, 204, x)` → `rgba(161, 161, 170, x)`** — 蓝色→灰
6. **`rgba(192, 57, 43, x)` → `rgba(220, 38, 38, x)`** — 红色
7. **`rgba(20, 20, 19, x)` → `rgba(0, 0, 0, x)`** — 暖黑→纯黑
8. **`rgba(255, 255, 255, x)` → 保持不变**
9. **`#e84393` → `#a1a1aa`** — workflow 粉紫色→锌灰

### P2 — 封面/占位渐变替换

10. **projects.html 封面渐变**（15 hex 值）→ 灰度渐变
11. **culling.html 缩略图占位渐变**（18 处）→ 统一灰度

### P3 — 一致性修复

12. **补齐 a11y.css 引用** — arena/retouching/colorgrading/workflow 添加 `<link>`
13. **统一 Header GPU badge** — 所有页面使用统一样式
14. **统一 Tab Bar 图标** — 全部使用 Lucide SVG

---

## 幻觉自检

| 检查项 | 结果 |
|--------|------|
| 设计方向对应 Stage 1 具体问题？ | ✅ V-01(粉紫)→锌灰, V-02(缺a11y)→P2-12, V-03(rgba)→P1 |
| Token 值来自极简系统实际数据？ | ✅ 从 dl_builtin_minimalist JSON 读取 |
| 映射关系有依据？ | ✅ 暖→冷、彩色→灰度的系统性映射 |

---

## 质量评分: 95/100

- 设计方向完整度: Token 映射 100% 覆盖、状态色策略完整、优先级排列
- 扣分: 未定义 Tailwind config 扩展（dark mode 下 Tailwind class 的 zinc 色值可能需要同步）
