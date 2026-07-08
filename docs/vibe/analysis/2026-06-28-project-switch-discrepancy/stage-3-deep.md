# Stage 3: 深度分析

## 一、问题根因分析

### 核心问题
**为什么只有智能选片页面的内容会变化，其他页面不会？**

### 答案：图片加载策略的差异

---

## 二、各页面图片加载逻辑对比

### 1. culling.html（智能选片）✅ 正常

**`loadDefaultImages()` 函数**（第 1403 行）:
```javascript
async function loadDefaultImages() {
  const library = ProjectImages.getCurrentLibrary();  // 直接从当前项目获取图片库
  const project = window.ProjectManager ? ProjectManager.getCurrentProject() : null;
  const folderName = project ? project.name : '测试照片';
  
  const defaultImages = await ProjectImages.loadImagesFromLibrary(library, { ... });
  
  if (defaultImages.length > 0) {
    setImages(defaultImages);
    updateFolderInfo(folderName, defaultImages.length);  // 更新文件夹名称显示
  }
}
```

**特点**:
- ✅ 直接从 `ProjectImages.getCurrentLibrary()` 获取当前项目的图片库
- ✅ 没有 sessionStorage 缓存
- ✅ 每次切换项目都会重新从项目图片库加载
- ✅ 会更新文件夹名称显示为项目名

---

### 2. arena.html（照片去重）❌ 有问题

**`loadImages()` 函数**（第 690 行）:
```javascript
async function loadImages() {
  let images = [];

  // 第一级：从 sessionStorage（工作流数据）加载
  if (window.ImageDataUtils) {
    const result = await ImageDataUtils.loadFromStorage('workflow.arena.images');
    if (result.images && result.images.length >= 2) {
      images = result.images;
    }
  }

  // 第二级：从 sessionStorage（旧格式）加载
  if (images.length < 2) {
    try {
      const stored = sessionStorage.getItem('arenaImages');
      if (stored) {
        const oldFormat = JSON.parse(stored);
        images = await loadImagesFromPath(oldFormat);
      }
    } catch (e) {}
  }

  // 第三级：才从项目图片库加载
  if (images.length < 2) {
    images = await loadDefaultImages();
  }

  // ... 渲染逻辑
}
```

**问题**:
- ❌ 优先从 sessionStorage 加载 `workflow.arena.images`
- ❌ 只要 sessionStorage 中有 >= 2 张图片，就不会调用 `loadDefaultImages()`
- ❌ sessionStorage 中的数据和当前项目无关
- ❌ 切换项目时，sessionStorage 不会自动清空
- ❌ 因此切换项目不会导致图片变化

---

### 3. retouching.html（照片精修）❌ 有问题

**`loadImages()` 函数**（第 579 行）:
```javascript
async function loadImages() {
  let images = [];

  // 第一级：从 sessionStorage（工作流数据）加载
  if (window.ImageDataUtils) {
    const result = await ImageDataUtils.loadFromStorage('workflow.retouch.images');
    if (result.images && result.images.length > 0) {
      images = result.images;
    }
  }

  // 第二级：从 sessionStorage（旧格式）加载
  if (images.length === 0) {
    try {
      const stored = sessionStorage.getItem('retouchImages');
      if (stored) {
        const oldFormat = JSON.parse(stored);
        images = await loadImagesFromPath(oldFormat);
      }
    } catch (e) {}
  }

  // 第三级：才从项目图片库加载
  if (images.length === 0) {
    images = await loadDefaultImages();
  }

  // ... 渲染逻辑
}
```

**问题**: 和 arena 一样，优先从 sessionStorage 加载。

---

### 4. colorgrading.html（AI 调色）❌ 有问题

**`loadImages()` 函数**（第 803 行）:
```javascript
async function loadImages() {
  let images = [];

  // 第一级：从 sessionStorage（工作流数据）加载
  if (window.ImageDataUtils) {
    const result = await ImageDataUtils.loadFromStorage('workflow.color.images');
    if (result.images && result.images.length > 0) {
      images = result.images;
    }
  }

  // 第二级：从 sessionStorage（旧格式）加载
  if (images.length === 0) {
    try {
      const stored = sessionStorage.getItem('colorImages');
      if (stored) {
        const oldFormat = JSON.parse(stored);
        images = await loadImagesFromPath(oldFormat);
      }
    } catch (e) {}
  }

  // 第三级：才从项目图片库加载
  if (images.length === 0) {
    images = await loadDefaultImages();
  }

  // ... 渲染逻辑
}
```

**问题**: 和 arena、retouching 一样。

---

### 5. workflow.html（批量工作流）❌ 不加载图片

**`listenProjectChange()` 函数**（第 1003 行）:
```javascript
function listenProjectChange() {
  document.addEventListener('projectchanged', (e) => {
    const { project } = e.detail;
    if (project && window.StateManager) {
      StateManager.applyProjectSettings(project);
      if (window.UI && UI.showToast) {
        UI.showToast(`已切换到项目: ${project.name}`, 'success');
      }
    }
    // 注意：没有调用任何加载图片的函数！
  });
}
```

**说明**:
- workflow 页面本身没有图片展示区域
- 它的主要功能是配置和启动批量处理
- 所以切换项目时内容变化不明显是可以理解的
- 但它也没有更新项目名称等显示

---

## 三、数据流程图对比

### culling 页面（正常）
```
切换项目
    ↓
projectchanged 事件
    ↓
loadDefaultImages()
    ↓
ProjectImages.getCurrentLibrary() → 获取当前项目的 imageLibrary
    ↓
加载并渲染图片
    ↓
✅ 页面内容变化
```

### arena/retouching/colorgrading 页面（有问题）
```
切换项目
    ↓
projectchanged 事件
    ↓
loadImages()
    ↓
┌─ 检查 sessionStorage ──────────────────┐
│  workflow.arena.images 有数据吗？       │
│  ↓ 有                                    │
│ 使用 sessionStorage 中的数据            │
│  ↓                                      │
│ ❌ 不调用 loadDefaultImages()           │
│ ❌ 页面内容不变化                       │
└────────────────────────────────────────┘
    ↓（只有 sessionStorage 为空时才会走到这里）
loadDefaultImages()
    ↓
ProjectImages.getCurrentLibrary()
    ↓
✅ 页面内容变化
```

---

## 四、为什么 culling 页面没有这个问题？

**关键区别**:
1. culling 的 `loadDefaultImages()` 是**直接调用**的，没有 sessionStorage 前置检查
2. arena/retouching/colorgrading 的 `loadImages()` 有**三级 fallback**，sessionStorage 优先
3. 设计意图可能是：
   - culling 是"入口页"，展示项目的原始图片
   - arena/retouching/colorgrading 是"工作流中间页"，应该展示上一步处理后的结果
   - 但这个设计在用户直接访问这些页面时就有问题了

---

## 五、更深层的问题：设计意图 vs 实际行为

### 设计意图（推测）
```
批量工作流 → 选片(culling) → 去重(arena) → 精修(retouching) → 调色(colorgrading)
     ↓              ↓            ↓              ↓                ↓
  配置参数      选择照片      去重结果      精修结果         调色结果
     ↓                                                              
  保存到 sessionStorage（工作流数据）
```

### 实际问题
1. 用户可以**直接访问** arena/retouching/colorgrading 页面
2. 页面使用 sessionStorage 中的数据，但 sessionStorage 数据**和项目无关**
3. 切换项目时，sessionStorage 不会清空或更新
4. 导致页面展示的内容和当前选择的项目完全脱节

---

## 六、影响范围

| 页面 | 受影响程度 | 表现 |
|------|-----------|------|
| culling.html | 无 | 正常跟随项目变化 |
| arena.html | 🔴 严重 | sessionStorage 有数据时完全不变化 |
| retouching.html | 🔴 严重 | sessionStorage 有数据时完全不变化 |
| colorgrading.html | 🔴 严重 | sessionStorage 有数据时完全不变化 |
| workflow.html | 🟡 中等 | 无图片展示，项目信息显示不足 |

---

## 七、解决方案建议

### 方案 A：切换项目时清空相关 sessionStorage（推荐）
在 `projectchanged` 事件处理中，清空对应页面的 sessionStorage 数据，然后重新加载。

**优点**:
- 改动小，逻辑清晰
- 切换项目后必然重新从项目图片库加载
- 符合直觉：换了项目，之前的工作流数据就不适用了

**缺点**:
- 可能丢失未保存的工作进度

### 方案 B：在 loadDefaultImages 中也考虑项目切换
在 `loadImages()` 函数中增加判断：如果是因为项目切换触发的加载，就跳过 sessionStorage 检查。

**优点**:
- 保留 sessionStorage 数据
- 更灵活

**缺点**:
- 需要传递"是否项目切换"的标志
- 逻辑更复杂

### 方案 C：sessionStorage 按项目隔离
将 sessionStorage 的 key 改为包含项目 ID，例如 `workflow.{projectId}.arena.images`。

**优点**:
- 每个项目有独立的工作流数据
- 切换项目后自动加载对应项目的数据

**缺点**:
- 改动较大
- 需要修改所有涉及 sessionStorage 的地方
- 数据存储量会增加

---

## 八、关于 workflow 页面的补充

workflow 页面切换项目时没有明显的内容变化，这可能是设计如此，但也可能需要改进：
- 可以在页面上显示当前项目的名称和客户名称
- 可以根据项目设置更新默认参数
- 可以加载项目的图片预览

但这是次要问题，主要问题还是 arena/retouching/colorgrading 页面的图片加载逻辑。
