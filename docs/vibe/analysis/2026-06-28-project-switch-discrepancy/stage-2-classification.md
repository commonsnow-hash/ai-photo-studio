# Stage 2: 分类

## 项目类型
- **类型**: Web 前端应用
- **技术栈**: 原生 JavaScript + HTML + CSS
- **框架**: 无（Vanilla JS）
- **状态管理**: 自定义 StateManager + localStorage/sessionStorage
- **UI 模式**: 多页面应用（MPA），每个功能一个独立 HTML 页面

## 分析范围类型
- **功能模块**: 项目切换联动
- **业务闭环**: 跨页面状态同步
- **技术实现**: 数据加载策略对比

## 关键模块
1. **ProjectContext** - 项目下拉菜单组件
2. **ProjectManager** - 项目数据管理
3. **StateManager** - 全局状态管理
4. **ProjectImages** - 项目图片库工具
5. **ImageDataUtils** - 图片数据存储工具
6. **各业务页面** - culling/arena/retouching/colorgrading/workflow
