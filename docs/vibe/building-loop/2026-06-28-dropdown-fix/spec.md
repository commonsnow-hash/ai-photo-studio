# 项目下拉菜单修复方案 Spec

## 背景
修复顶部导航栏项目下拉菜单在照片去重、照片精修、AI调色、批量工作流页面中均无任何效果的问题。

## 问题清单

### P0 - 严重
1. **StateManager 变量引用错误**
   - state-manager.js 直接引用 presets、generateMockImages 等未定义变量
   - 导致控制台报错，可能影响 StateManager 初始化

### P1 - 高
2. **业务页面无项目数据**
   - ProjectManager 在业务页面中没有初始化示例项目
   - 导致下拉菜单只显示"管理所有项目"，无最近项目列表

### P2 - 中
3. **事件机制一致性**
   - 确保下拉菜单的打开/关闭事件在所有页面行为一致

### P3 - 低
4. **z-index 层级验证**
   - 确保下拉菜单不会被其他 UI 元素遮挡
5. **跨页面一致性**
   - 确保所有业务页面的下拉菜单功能一致

## 技术方案

### 1. StateManager 修复
- 将所有 mock-data 变量引用改为 window.xxx 形式
- 添加空值保护
- 不改变任何业务逻辑

### 2. ProjectManager 示例数据
- 将 initSampleData() 方法集成到 project-manager.js 的 init() 中
- 保持与 projects-page.js 中相同的示例数据
- 确保幂等性（已有数据时不重复创建）

### 3. 事件机制
- 统一使用 mousedown + contains() 检测方式
- 确保 stopPropagation 正确使用

## 验收标准
- 所有业务页面下拉菜单可正常打开/关闭
- 显示最近项目列表（至少 3 个）
- 项目切换功能正常
- 无控制台错误
- 项目管理页面不受影响
