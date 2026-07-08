# Stage 1: 测试方案设计 - 图片接入集成测试

**Run ID**: `2026-06-27-images-integration-test`
**日期**: 2026-06-27
**系统类型**: Web (SPA)
**任务范围**: 功能模块 + 业务闭环
**测试引擎**: agent-browser

---

## 测试范围

覆盖所有图片接入相关的改动：
1. **ProjectImages 工具** - 图片库加载功能
2. **数据层** - 项目 imageLibrary / coverImage 字段
3. **culling.html** - loadDefaultImages 加载项目专属图片
4. **arena.html** - loadDefaultImages 加载项目专属图片
5. **retouching.html** - loadDefaultImages 加载项目专属图片
6. **colorgrading.html** - loadDefaultImages 加载项目专属图片
7. **项目切换** - 切换项目时重新加载图片
8. **下拉菜单** - 封面图显示
9. **升级迁移** - 已有项目的兼容性

---

## 测试用例

### TC01: 项目管理页 - 项目卡片显示封面图
| 项目 | 内容 |
|------|------|
| **步骤** | 1. 打开 `/pages/projects.html` |
| **预期** | 3个项目卡片显示封面图（不再为空占位） |
| **验证** | 截图 + 检查 coverImage 路径 |

### TC02: 项目下拉菜单 - 封面缩略图显示
| 项目 | 内容 |
|------|------|
| **步骤** | 1. 打开 `/pages/culling.html` → 2. 点击顶部项目下拉菜单 |
| **预期** | 下拉菜单中每个项目显示对应的封面缩略图 |
| **验证** | 截图 |

### TC03: culling 页 - 切换到发布会项目加载发布会图片
| 项目 | 内容 |
|------|------|
| **步骤** | 1. 打开 culling.html → 2. 切换到"2026春季新品发布会" |
| **预期** | 图片源是 `assets/projects/event-2026-spring/event-*.jpg` |
| **验证** | 检查图片 src 路径、截图 |

### TC04: culling 页 - 切换到写真项目加载写真图片
| 项目 | 内容 |
|------|------|
| **步骤** | 1. 切换到"王小姐 个人写真" |
| **预期** | 图片源是 `assets/projects/portrait-wang/portrait-*.jpg` |
| **验证** | 检查图片 src 路径 |

### TC05: arena 页 - 项目切换时重载图片
| 项目 | 内容 |
|------|------|
| **步骤** | 1. 打开 arena.html → 2. 使用 evaluate 切换项目 |
| **预期** | arena 对比图片更新为对应项目的图片 |
| **验证** | 检查图片 src 路径 |

### TC06: retouching 页 - 项目切换时重载图片
| 项目 | 内容 |
|------|------|
| **步骤** | 1. 打开 retouching.html → 2. 使用 evaluate 切换项目 |
| **预期** | 精修缩略图更新为对应项目的图片 |
| **验证** | 检查缩略图 src 路径 |

### TC07: colorgrading 页 - 项目切换时重载图片
| 项目 | 内容 |
|------|------|
| **步骤** | 1. 打开 colorgrading.html → 2. 使用 evaluate 切换项目 |
| **预期** | 调色缩略图更新为对应项目的图片 |
| **验证** | 检查缩略图 src 路径 |

### TC08: 项目数据 - imageLibrary 字段完整性
| 项目 | 内容 |
|------|------|
| **步骤** | 1. 通过 evaluate 调用 `ProjectManager.getAllProjects('all')` |
| **预期** | 3个项目都有 imageLibrary 数组（各20项） |
| **验证** | 检查 JS 数据 |

### TC09: 降级策略 - 项目无 imageLibrary 时使用全局样本
| 项目 | 内容 |
|------|------|
| **步骤** | 1. 创建一个无 imageLibrary 的新项目 → 2. 打开 culling |
| **预期** | 降级加载 `assets/samples/photo-*.png` |
| **验证** | 检查图片 src 路径 |

### TC10: 图片资源可达性
| 项目 | 内容 |
|------|------|
| **步骤** | 1. 对每个图片文件执行 HTTP GET |
| **预期** | 所有 40 张图片返回 200 |
| **验证** | HTTP 状态码 |

---

## 评分标准
- 有步骤的用例: 10/10 = 100%

---
**Stage 1 完成。产物已保存到 `docs/vibe/testing-loop/2026-06-27-images-integration-test/stage-1-test-plan.md`**

请选择:
- 回复 `继续` → 进入 Stage 2 测试执行与诊断
- 回复 `修改` + 具体意见 → 返工本阶段
- 回复 `停止` → 保存当前状态，退出流程