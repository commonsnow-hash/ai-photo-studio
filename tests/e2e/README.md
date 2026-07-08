# AI Photo Studio - Playwright E2E 测试

> 自动化回归测试套件，覆盖业务闭环 + A11y 自动化

## 测试结构

```
tests/e2e/
├── helpers/
│   └── setup.js                 # 通用辅助函数
├── business-closed-loop.spec.js  # 业务闭环 (9 用例)
└── a11y.spec.js                  # A11y 自动化 (10 用例)
```

## 安装与运行

### 1. 安装依赖

```bash
cd /Users/blacksheep/AI/AI-studio-demo
npm install
npx playwright install chromium
```

### 2. 启动测试

```bash
# 运行全部
npm test

# 仅运行业务闭环
npm run test:business

# 仅运行 A11y
npm run test:a11y

# 显示 HTML 报告
npm run test:report

# 调试（headed 模式）
npm run test:headed
```

### 3. 单独运行某个用例

```bash
npx playwright test -g "T-A06"
```

## 测试覆盖矩阵

| 类别 | 用例数 | 通过标准 |
|------|--------|---------|
| 业务闭环 @business | 9 | 全部通过 |
| A11y 自动化 @a11y | 10 | 全部通过 |

## 关键验证项

### 业务闭环（9 用例）

- T-B01 首页加载
- T-B02 示例项目自动种入
- T-B03 创建新项目
- T-B04 打开项目跳转
- T-B05 缩略图点选 + StateManager 同步
- T-B06 预设切换触发 StateManager
- T-B07 比例滑块触发 StateManager
- T-B08 开始选片 7 阶段进度（aria-valuenow 同步）
- T-B09 跨项目隔离

### A11y 自动化（10 用例）

- T-A01 axe 扫描 projects.html（critical/serious = 0）
- T-A02 axe 扫描 culling.html（critical/serious = 0）
- T-A03 缩略图 tabindex / role
- T-A04 缩略图键盘 Enter
- T-A05 缩略图键盘 Space
- T-A06 焦点轮廓可见
- T-A07 进度条 role="progressbar" + aria-value*
- T-A08 Toast role="alert"
- T-A09 Modal ARIA 属性
- T-A10 Esc 关闭 Modal

## 配置说明

- **baseURL**: `http://localhost:8000`
- **webServer**: 自动启动 `python3 -m http.server 8000`
- **workers**: 1（串行避免 localStorage 污染）
- **screenshot**: 仅失败时截图
- **video**: 失败时保留视频

## 故障排查

| 现象 | 排查 |
|------|------|
| 启动超时 | 检查 8000 端口占用 |
| StateManager 为 undefined | 检查脚本加载顺序，state-manager.js 必须在使用前 |
| axe violations 不为空 | 查看报告中具体违反规则 |
| Tab 键测试失败 | 检查 css/a11y.css 是否引入 |