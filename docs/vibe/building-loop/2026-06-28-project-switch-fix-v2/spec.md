# 项目切换内容不一致修复 - 方案规格

## 问题
切换项目时，只有智能选片页面内容变化，arena/retouching/colorgrading 页面不变化。

## 根因
这些页面的 `loadImages()` 优先从 sessionStorage 加载，sessionStorage 数据与项目无关。

## 方案
切换项目时，清空对应页面的 sessionStorage，然后重新加载图片。

## 修改文件
1. `pages/arena.html` - 修复 listenProjectChange
2. `pages/retouching.html` - 修复 listenProjectChange
3. `pages/colorgrading.html` - 修复 listenProjectChange
4. `pages/workflow.html` - 增加项目信息展示

## 验收标准
- [ ] arena 页面切换项目时图片变化
- [ ] retouching 页面切换项目时图片变化
- [ ] colorgrading 页面切换项目时图片变化
- [ ] workflow 页面显示项目名称和客户名称
- [ ] 切换项目时有 toast 提示
