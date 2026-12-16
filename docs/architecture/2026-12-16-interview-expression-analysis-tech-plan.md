# 访谈「表达节奏」分析应用 · 可上线技术方案

> 日期：2026-12-16
> 角色：架构师
> 仓库：ai-photo-studio（纯静态 HTML5 + CSS3 + ES6+，无构建、无框架、无后端）
> 目标：复刻「多模态访谈分析」类产品的交互形态，在浏览器端完成视频帧 + 音频特征提取，可选接入多模态大模型生成叙述性分析，并产出可导出的报告。
> 定位约束：**演示与自我观察工具**，不做科学测谎、不对真实人物做真伪判断。

---

## 0. 结论摘要（ADR 速览）

| 决策点 | 推荐方案 | 一句话理由 |
|---|---|---|
| 落地形态 | 仓库内新建独立子应用 `interview-insight/`，同源子路径部署，不接入现有 `pages/` 与 `StateManager` | 领域、生命周期、依赖体积、测试隔离都与修图工作流正交，硬接入会同时污染状态、导航和 CI |
| 前端组织 | 原生 ES Modules，无打包；仅复用设计令牌 `colors_and_type.css` | 满足「无构建」约束，同时获得显式依赖图 |
| 视频帧抽取 | P0 用 `HTMLVideoElement` + seek 采样；P2 增补 WebCodecs + mp4box 顺序解码 | seek 零依赖、兼容面最广；WebCodecs 解决长视频耗时但复杂度高，分期引入 |
| 面部特征 | MediaPipe Face Landmarker（`@mediapipe/tasks-vision`），自托管 wasm + `.task` 模型，GPU 委托，主线程按采样率调用 | 唯一在纯前端、Apache-2.0、可离线可商用范围内稳定拿到 478 点 + 52 blendshape 的方案 |
| 音频特征 | `decodeAudioData`（16 kHz 单声道）→ YIN 基频 / RMS 能量 / VAD / 停顿 / 音节核近似语速 | Web Audio 原生能力即可覆盖需求，无需 ASR |
| 对齐 | 统一 100 ms 时间网格，面部按「保持+置信度」上采样，音频按窗聚合，缺失通道标记 `null` | 单一网格让绘图、分段、LLM 输入三处共用一套索引 |
| 模型接入 | `provider-registry` + 适配器（OpenAI 兼容 / Anthropic / Gemini / Mock），响应做 schema 校验，失败自动降级 Mock 且界面显式标注 | 模型可配置、无密钥可用，演示链路永不空白 |
| 报告导出 | 自包含单文件 HTML（内联 CSS/SVG/JSON）+ JSON + CSV + 浏览器打印 PDF | 零第三方库，离线可读，便于归档和法务留痕 |
| CDN | 新应用 **零 CDN**：手写 CSS + 内联 SVG 图标 + 自托管 MediaPipe；旧应用另行分期内置化 | 新代码不再复制断网即失效的既有技术债 |
| 部署 | 沿用 Pages + Actions，增加 `_site` 暂存步骤，只发布运行时文件 | 避免把 tests/docs/60 MB 样片一起推到 Pages |

---

## 1. 现状评估（方案的事实基础）

| 维度 | 现状 | 对本方案的影响 |
|---|---|---|
| 页面 | `pages/` 6 个单文件页面，每页内联脚本 1000–2500 行，公共 shell 手写重复约 95 行/页 | 新应用若照抄，会再造 6 处重复；应采用「壳 + 模块」结构 |
| 状态 | `StateManager` 单例，localStorage key `ai-studio-demo-state-v2`，整棵状态 `deepClone` 后广播 | 视频特征序列体量大、更新频率高，**不能**放进 StateManager / localStorage |
| 模块 | `js/modules/` 14 个业务引擎，全部是全局脚本，靠 `<script>` 顺序加载 | 新应用不复用这些引擎，避免加载顺序耦合 |
| 运行时依赖 | Tailwind CSS Browser 4.3.1（jsDelivr）+ Lucide 1.8.0（unpkg） | 断网丢样式与图标；新应用不引入 |
| 测试 | Playwright 1.42，仅 Chromium，`workers: 1`，`testDir: ./tests/e2e`，19 例（业务闭环 9 + A11y 10） | 新用例可同目录新增 `@insight` 标签；需提供不加载 4 MB 模型的测试注入口 |
| 部署 | `.github/workflows/deploy.yml` 用 `upload-pages-artifact` 上传 `.`（全仓） | 新增子目录自动发布；但需要 `_site` 暂存以排除非运行时文件 |
| 遗留 | `deploy.sh` 写死 `/Users/blacksheep/AI/AI-studio-demo`、含交互式 `read -p`、明文 git 身份 | 与 CI 冲突、不可在 CI 运行，应重写为无交互或删除 |
| 数据 | 全部 `mock-data.js` 内存/Mock，无后端、无鉴权 | 新应用同样纯前端；密钥只能由使用者自备（BYOK） |

**由此得到的三条硬约束**：

1. GitHub Pages **不能自定义响应头**，因此没有 `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy`，`SharedArrayBuffer` 不可用 → 排除 ffmpeg.wasm 多线程构建（单线程版约 31 MB，也不适合首屏）。
2. 无构建 → 不能依赖 npm 包在运行时的 bare import；第三方库必须整包 vendoring 到 `assets/vendor/`。
3. 无后端 → 大模型请求由浏览器直连，密钥暴露面、CORS 可用性都必须在方案里显式处理。

---

## 2. 落地形态：独立子应用，而非新页面组

### 2.1 方案对比

| 维度 | A. 新建独立子应用 `interview-insight/`（推荐） | B. 接入 `pages/` 成为第 7 个标签页 |
|---|---|---|
| 领域内聚 | 高：视频/音频/时间轴，与「修图」无共享实体 | 低：项目管理、选片、Arena 数据模型全部用不上 |
| 状态耦合 | 零：独立命名空间 `insight:*`，不加载 `StateManager` | 需扩展 `defaultState`，并 reroute `persist()`，高风险 |
| 首屏体积 | 独立页面，只加载自己的 ~120 KB JS | 需同时兼容 6 页共享脚本加载顺序 |
| 依赖体积 | MediaPipe wasm 3.5 MB + 模型 3.7 MB，按需懒加载，仅本应用承担 | 若挂在共享页，模型加载会拖累既有页面指标 |
| 测试隔离 | 新 spec + `@insight` 标签，注入式 fixture，不触碰 19 例基线 | 新增 tab 会改变既有导航断言，基线需同步改 |
| 导航语义 | 独立入口（README/首页卡片/可选顶栏外链），不稀释「修图工作站」主线 | 顶栏已有 6 项，第 7 项语义断裂 |
| 样式 | 复用 tokens，自写 300–500 行 CSS，无 Tailwind 运行时 | 必须沿用 Tailwind Browser，CDN 风险被继承 |
| 部署成本 | 子路径 `/ai-photo-studio/interview-insight/`，Actions 无需改结构 | 与 A 相同 |

**结论：选 A。** 依据是「正交性 + 故障隔离 + 体积隔离」，不是审美偏好：本应用的运行时依赖（WASM、WebGL、WebCodecs）与既有应用完全不重叠，任何共享都会把 WASM 加载失败、GPU 不可用这类故障传染给修图主流程。

### 2.2 导航与入口策略

- 不做第 7 个 tab。在 `README.md` 增加一行入口，并在 `pages/projects.html` 页脚或「更多」区放一个文本链接「访谈表达观察台（实验）」。
- 子应用自带极简顶栏：返回「AI Photo Studio」链接使用相对路径 `../pages/projects.html`，**不使用** 根绝对路径（Pages 部署在 `/ai-photo-studio/` 子路径下，绝对路径会 404）。
- 子应用与主应用**不共享 localStorage**；跨应用只允许通过 URL 传递无敏感参数（如 `?demo=1`）。

### 2.3 目录结构

```
interview-insight/
├── index.html                     # 单页应用壳：上传 → 进度 → 结果 → 导出（4 个视图态）
├── css/
│   ├── insight.css                # 布局 + 组件 + 时间轴，复用 ../colors_and_type.css 的 tokens
│   └── print.css                  # @media print，报告打印/另存 PDF
├── js/
│   ├── main.js                    # 入口：装配依赖、绑定视图切换、注册全局错误处理
│   ├── core/
│   │   ├── pipeline.js            # 管线状态机：编排 + 进度 + 取消 + 降级
│   │   ├── app-state.js           # 应用内轻量状态（订阅 + 内存，不落 localStorage）
│   │   ├── events.js              # 进度/错误事件总线
│   │   ├── config.js              # 采样率、上限、超时、grid 常量
│   │   └── errors.js              # 错误码与用户可读文案映射
│   ├── media/
│   │   ├── media-probe.js         # 文件校验、时长/分辨率/音轨探测、objectURL 生命周期
│   │   ├── frame-sampler.js       # seek 采样（P0）/ rVFC 采样（可选）/ 供 WebCodecs 接入的接口
│   │   ├── audio-extractor.js     # 音轨 → 16 kHz 单声道 PCM，含大文件降级
│   │   └── face-detector.js       # MediaPipe Face Landmarker 封装（懒加载、GPU/CPU 委托切换）
│   ├── features/
│   │   ├── face-features.js       # blendshape → 描述性面部指标序列
│   │   ├── audio-features.js      # 能量 / 停顿 / 语速 / 音高统计编排
│   │   ├── pitch.js               # YIN 基频估计（纯函数，可单测）
│   │   ├── vad.js                 # 自适应噪声底 + 迟滞 VAD（纯函数）
│   │   └── aligner.js             # 统一 100 ms 网格、重采样、平滑、分段聚合
│   ├── ai/
│   │   ├── provider-registry.js   # 读配置 → 选适配器 → 超时/重试/降级
│   │   ├── prompt-builder.js      # 只发聚合特征 + 中性表述系统提示
│   │   ├── insight-schema.js      # 响应契约校验（手写，无依赖）
│   │   └── adapters/
│   │       ├── openai-compatible.js
│   │       ├── anthropic.js
│   │       ├── gemini.js
│   │       └── mock.js            # 与真实响应字段完全一致
│   ├── report/
│   │   ├── report-builder.js      # 会话 + 特征 + 洞察 → ReportDocument
│   │   ├── export-json.js
│   │   ├── export-csv.js
│   │   └── export-html.js         # 自包含单文件（内联 CSS/SVG/JSON）
│   ├── storage/
│   │   └── session-store.js       # IndexedDB：会话元数据 / 特征 / 报告 / 检查点
│   └── ui/
│       ├── upload-panel.js
│       ├── progress-panel.js
│       ├── timeline-chart.js      # Canvas 2D 多轨时间轴 + 缩放 + 无障碍表格回退
│       ├── segment-list.js
│       ├── insight-panel.js
│       ├── settings-panel.js      # 模型配置、采样档位、隐私开关
│       └── disclaimer.js          # 免责声明与用词约束的单一出口
├── assets/
│   ├── vendor/mediapipe/0.10.x/   # vision_wasm_internal.{js,wasm}（含 nosimd 回退）
│   ├── models/face_landmarker.task
│   └── demo/                      # 可选：≤3 MB 授权样片，供无素材时体验
└── tests-fixtures/                # 仅测试用合成特征 JSON（体积 < 50 KB）
```

**模块契约（关键几条）**：

| 模块 | 输入 | 输出 | 约束 |
|---|---|---|---|
| `pipeline.run(file, options, signal)` | File、选项、AbortSignal | `AnalysisSession` | 唯一编排者；任何阶段失败都要产出可展示的部分结果或结构化错误 |
| `frame-sampler.sample(video, {fps, maxFrames, signal}, onFrame)` | video 元素 | 逐帧回调（ImageBitmap/Canvas） | 同一时刻只持有一帧像素；回调返回后立即释放 |
| `face-detector.detect(source, timestampMs)` | 图像源 + 单调时间戳 | 478 点 + 52 blendshape + 置信度 | VIDEO 模式时间戳必须递增；模型懒加载，只加载一次 |
| `audio-extractor.decode(file, signal)` | File | Float32Array（16 kHz 单声道）+ 时长 | 解码后立即丢弃容器副本；超限走降级路径 |
| `aligner.align(faceSeries, audioSeries, gridMs)` | 两条序列 | `AlignedSeries` | 纯函数，便于单测；缺失通道填 `null` 而非 0 |
| `provider-registry.analyze(request)` | 聚合摘要 + 配置 | `InsightResult`（`source: 'model' \| 'mock'`） | 必须通过 schema 校验；失败不得抛出到 UI |
| `export-html.build(report)` | ReportDocument | Blob | 产物不得包含任何 `http(s)://` 外部引用 |

### 2.4 加载顺序

采用 ES Module 静态依赖图，`index.html` 仅一个入口：

```html
<script type="module" src="./js/main.js"></script>
```

- 首屏不加载 MediaPipe：`face-detector` 内部 `await import('../assets/vendor/mediapipe/.../vision_bundle.mjs')`，在用户点击「开始分析」且视频含人脸时才拉取。
- `face_landmarker.task` 与 wasm 走同源静态资源，`Cache-Control` 由 Pages 决定（默认 10 分钟），因此用**版本化目录**（`vendor/mediapipe/0.10.x/`）保证升级不被旧缓存命中。
- 代价：`file://` 直接打开会因 CORS 失败。这是可接受的——本地开发与 CI 均通过 `python3 -m http.server 8000` 访问，与现有 Playwright `webServer` 配置一致。

---

## 3. 系统架构与数据流

### 3.1 分层

```
┌──────────────────────────── 浏览器标签页（interview-insight）────────────────────────────┐
│  UI 层        upload-panel │ progress-panel │ timeline-chart │ insight-panel │ settings   │
│               （只读 AppState，不直接触碰媒体/模型）                                        │
├──────────────────────────────────────────────────────────────────────────────────────────┤
│  编排层       pipeline.js（状态机 + 进度 + 取消 + 降级决策）                                │
├───────────────────────────┬───────────────────────────────┬──────────────────────────────┤
│  媒体层                    │  特征层                        │  智能层                       │
│  media-probe               │  face-features                 │  provider-registry            │
│  frame-sampler ──► 帧      │  audio-features (pitch/vad)    │   ├─ openai-compatible        │
│  audio-extractor ──► PCM   │  aligner ──► AlignedSeries     │   ├─ anthropic / gemini       │
│  face-detector (WASM/WebGL)│                                │   └─ mock（结构一致）          │
├───────────────────────────┴───────────────────────────────┴──────────────────────────────┤
│  存储层       session-store（IndexedDB：元数据 / 特征 TypedArray / 检查点 / 报告）          │
│  导出层       export-json │ export-csv │ export-html（自包含） │ print.css                   │
└──────────────────────────────────────────────────────────────────────────────────────────┘
                              ▲ 仅用户显式点击时出站：聚合特征 JSON（≈ 200 KB 上限）
```

### 3.2 管线状态机

```
IDLE → VALIDATE → PROBE → AUDIO_DECODE → AUDIO_FEATURES → FRAME_SAMPLE(+FACE) → ALIGN
     → SYNTHESIZE(可选) → REPORT → DONE
                                  ↘ CANCELLED / FAILED（带阶段与错误码）
```

- 每个阶段声明 `required` 与 `degradable`：
  - `AUDIO_DECODE` 失败但视频可用 → 进入「仅面部」模式，报告 `completeness.voice = false`，顶部横幅提示。
  - `FACE` 全程未检出人脸（如纯背景空镜）→ 进入「仅声音」模式，`completeness.face = false`。
  - `SYNTHESIZE` 失败 → 用 `mock` 结果填充，`source = 'mock'` 并用徽标标注「模拟数据（未调用模型）」。
- 取消：单一 `AbortController` 贯穿全部阶段，帧循环每帧检查 `signal.aborted`；已产生的特征写入检查点，允许「继续上次分析」。
- 进度：`{stage, stageProgress, overall, etaHint}`，UI 只消费事件，不轮询。

### 3.3 数据流（一次分析的完整链路）

1. 用户选择文件 → `media-probe` 校验并读取 `duration / videoWidth / videoHeight / 是否有音轨`。
2. `audio-extractor` 解码为 16 kHz 单声道 PCM → 立即计算 10 ms 帧级特征 → 释放 PCM。
3. `frame-sampler` 按 2 fps（默认）seek → 回调中把帧画到 224×224 画布 → `face-detector` 推理 → 只保留数值特征。
4. `aligner` 把两条序列映射到 100 ms 网格 → 计算 2 s / 10 s 窗口聚合 → 生成 `AlignedSeries`。
5. 用户点击「生成解读」→ `prompt-builder` 生成聚合摘要（不含原始音视频）→ `provider-registry` 调用 → schema 校验。
6. `report-builder` 组装 `ReportDocument` → UI 渲染时间轴与分段叙述 → 导出。

---

## 4. 分析管线详细方案

### 4.1 输入校验与探测

| 项 | 规则 | 越界处理 |
|---|---|---|
| 容器/编码 | 优先 MP4(H.264/AAC)、WebM(VP8/VP9/Opus)；以 `<video>` 能否 `loadedmetadata` 为准 | 不支持则提示「请转为 MP4/H.264」并给出本地转码建议 |
| 时长 | 默认建议 ≤ 20 min；硬上限 60 min（可配置） | 超过时强制进入「区间选择」或自动降至 1 fps |
| 文件大小 | 建议 ≤ 300 MB；硬上限 1 GB | 超过提示压缩/裁剪（受 `decodeAudioData` 峰值内存约束，见 §7） |
| 分辨率 | 建议 ≤ 1080p | 更高分辨率仍可用，但帧采样会先缩放到 224×224，仅增加解码内存 |
| 音轨 | 允许缺失 | 进入仅面部模式 |
| 安全上下文 | 需 HTTPS 或 localhost | `isSecureContext === false` 时禁用分析并说明原因 |

探测本身用隐藏 `<video preload="metadata">`，`loadedmetadata` 后读取属性，随后 `removeAttribute('src') + load()` 释放解码器。

### 4.2 视频帧抽取：三条路径与取舍

| 路径 | 原理 | 优点 | 缺点 | 结论 |
|---|---|---|---|---|
| A. `currentTime` + `seeked` 采样 | 逐点跳转并 `drawImage` | 零依赖、兼容 Chrome/Safari/Firefox、可按任意时间点抽帧 | 每次 seek 约 30–120 ms（受关键帧间隔影响），长视频耗时线性增长 | **P0 默认** |
| B. `requestVideoFrameCallback` 播放采样 | 以 1x/2x 播放，按时间间隔抓帧 | 帧时间戳精确，无 seek 抖动 | 耗时 ≈ 视频时长（2x 播放 30 min 视频仍需 15 min），不可接受 | 仅用于「实时预览/短片段」 |
| C. WebCodecs `VideoDecoder` + mp4box 解封装 | 顺序解码，跳帧丢弃 | 吞吐可达数百 fps，长视频最优 | 需 vendoring mp4box（~200 KB）、处理关键帧/时间基、兼容性窄 | **P2 增强**，接口在 P0 预留 |

**P0 采样算法要点**：

- 采样时刻按 `gridMs × k` 生成，避免累计误差；末帧不足则跳过。
- 每次 seek 后等待 `seeked`，再 `requestAnimationFrame` 一帧确保画面就绪，然后 `drawImage` 到离屏画布。
- 画布 224×224，`imageSmoothingQuality: 'low'`，仅用于推理，不进报告（除非用户显式开启「报告含截图」）。
- 单帧生命周期：`drawImage` → `detect` → 立即丢弃，不缓存 `ImageBitmap`。
- 默认采样档位：**1 fps（长/低配）/ 2 fps（默认）/ 5 fps（短片段高精度）**，UI 明示「采样越密，耗时越长」。

### 4.3 面部特征：MediaPipe Face Landmarker 可行性评估

| 评估项 | 结论 |
|---|---|
| 能力匹配 | 478 个 3D 关键点、52 个 ARKit 风格 blendshape 系数、可选 4×4 变换矩阵；`runningMode: 'VIDEO'` 支持逐帧检测 |
| 运行环境 | WebAssembly + WebGL2（GPU 委托）；无 GPU 时回退 CPU 委托，单帧约慢 3–5 倍 |
| 体积 | wasm 约 3.5 MB（SIMD）+ 模型 `face_landmarker.task` 约 3.7 MB；必须懒加载并显示「首次加载模型」进度 |
| 许可 | 代码 Apache-2.0；模型随 MediaPipe 分发，引入时需在 `THIRD_PARTY_NOTICES` 记录版本与来源 |
| 稳定性 | VIDEO 模式要求时间戳严格递增；`detectForVideo` 同步返回，会占用主线程 5–20 ms/帧 |
| Worker 化 | 理论可行（module worker + `OffscreenCanvas`/`ImageBitmap`），但受 WebGL 上下文与浏览器实现差异影响，需 PoC；**P0 不做承诺**，P2 作为可选优化 |
| 替代方案 | face-api.js（体积更小但停更、精度低）/ TFJS 自训练（成本高）/ 云端 API（破坏纯前端与隐私承诺）→ 均不选 |
| 多脸处理 | 默认 `numFaces: 1`，取画面中面积最大的脸；检测到多脸时提示「当前仅分析主体人脸」 |

**面部指标定义（全部为描述性，不做情绪/人格推断）**：

| 指标 | 计算 | 说明 |
|---|---|---|
| `mouthOpen` | blendshape `jawOpen` 及其邻域的加权和 | 说话活跃度的近似 |
| `smileActivity` | `mouthSmileLeft/Right` 均值 | 面部动作活跃度，不等同「开心」 |
| `browActivity` | `browInnerUp`、`browDownLeft/Right` 的绝对值之和 | 眉毛动作强度 |
| `gazeStability` | 虹膜中心相对眼裂中心的位移方差（滑动窗） | 视线稳定度（近似） |
| `headMotion` | 变换矩阵旋转分量的一阶差分 | 头部动作强度 |
| `faceConfidence` | 关键点可见度均值 | 用于对齐时的权重与「不可靠区间」标记 |

> **必须写进文案与文档的红线**：blendshape 是 ARKit 风格的回归系数，**不是** FACS 动作单元（AU）测量，也不等价于任何经过验证的情绪状态。UI 中一律使用「面部动作活跃度（描述性）」而非「微表情识别」「情绪识别」。

### 4.4 音频特征（Web Audio，无 ASR）

**解码路径（按优先级）**：

| 路径 | 说明 | 峰值内存 | 采用 |
|---|---|---|---|
| `OfflineAudioContext(1, len, 16000).decodeAudioData(arrayBuffer)` | 直接解码并重采样到 16 kHz；兼容性最好 | 容器副本 + 解码 PCM（30 min ≈ 115 MB 单声道） | **P0 主路径** |
| WebCodecs `AudioDecoder` + mp4box 分片 | 流式解码，内存平稳 | 数十 MB | P2（大文件专用） |
| 用户另附 WAV/M4A | 兜底，提示明确 | 小 | P0 兜底 |

**特征定义**：

| 特征 | 算法 | 帧率 | 备注 |
|---|---|---|---|
| 能量 | 20 ms 窗 / 10 ms 跳的 RMS → dBFS | 100 Hz | 后续聚合到 100 ms |
| 基频 F0 | YIN（差分函数 + 累积均值归一化，阈值 0.15），搜索 60–400 Hz | 10 ms 帧 | 输出 `f0` 与 `voicedProb`，清音帧置 `null` |
| 音高变化 | 滑动窗内 voiced 帧 F0 的半音标准差 | 1 s 窗 | 命名「音高波动（半音）」 |
| VAD | 能量 10 分位作噪声底，+6 dB 起始 / −6 dB 结束（迟滞） | 10 ms | 输出布尔序列 |
| 停顿 | 连续静音 ≥ 300 ms 记一次停顿；分 0.3–1 s / >1 s 两档 | 事件 | 统计停顿次数、总时长、占比 |
| 语速（近似） | 300–2500 Hz 带通包络上的峰检测（最小间隔 120 ms），得音节核数；输出「音节/分钟」与「发音速率」（仅计 voiced 时长） | 10 s 窗 | 文案必须写「近似语速（音节核计数，非 ASR）」 |
| 语音占比 | voiced 帧数 / 总帧数 | 10 s 窗 | 与停顿互补 |

**为什么不做 ASR**：转写会把「原始语音内容」带出浏览器，隐私等级从「特征」跃升为「内容」；且 ASR 模型体积与延迟都超出静态站预算。方案预留 `transcript` 字段，允许用户手动粘贴字幕/SRT 作为可选上下文（显式同意后才发给模型）。

### 4.5 时间轴对齐

| 规则 | 设计 |
|---|---|
| 网格 | `gridMs = 100`，索引 `i` 对应 `[i×100, (i+1)×100)` ms |
| 面部 → 网格 | 采样点之间「保持」填充（零阶保持），并携带 `faceConfidence`；无有效帧则 `null` |
| 音频 → 网格 | 10 ms 帧级特征按均值聚合到 100 ms；`f0` 只对 voiced 帧求均值 |
| 平滑 | 面部指标 5 点中值滤波去抖；能量做 300 ms 滑动均值；平滑后仍保留原始序列用于导出 |
| 分段 | 分析窗 2 s（滑窗 1 s）+ 叙述窗 10 s；窗口内输出均值/方差/极值/有效样本率 |
| 缺口 | 任何 `null` 不参与统计，但计入 `validRatio`；`validRatio < 0.5` 的窗口在报告中标注「数据不足」 |
| 精度声明 | 所有时间戳以毫秒整数存储；seek 抖动会带来 ±1 帧（±500 ms @2 fps）误差，报告中注明 |

### 4.6 多模态大模型适配层

**接口契约**：

```js
// 所有适配器实现同一签名
async function analyze(request, signal) -> InsightResult
// request = { sessionMeta, windows, segmentsHint, locale }
// InsightResult.source ∈ 'model' | 'mock'
```

**配置项**（`settings-panel` 暴露，存 `sessionStorage`；勾选「在本机保存」才落 `localStorage`）：

| 字段 | 说明 |
|---|---|
| `provider` | `mock`（默认）/ `openai-compatible` / `anthropic` / `gemini` |
| `baseUrl` | 兼容自建网关、One-API、vLLM 等 |
| `model` | 自由文本，不内置白名单 |
| `apiKey` | 默认只存 session；清空按钮常驻 |
| `timeoutMs` / `maxTokens` | 默认 60 000 / 2 048 |
| `sendTranscript` | 默认关闭 |

**各适配器要点**：

| Provider | 端点 | 鉴权/CORS 注意 |
|---|---|---|
| OpenAI 兼容 | `POST {baseUrl}/chat/completions` | `Authorization: Bearer`；建议 `response_format: {type:'json_object'}`；部分网关不支持则去掉重试 |
| Anthropic | `POST {baseUrl}/v1/messages` | 需 `anthropic-version` 与 `anthropic-dangerous-direct-browser-access: true` 才能在浏览器直连 |
| Gemini | `POST /v1beta/models/{model}:generateContent` | 密钥走查询参数；`generationConfig.responseMimeType = 'application/json'` |
| Mock | 本地 | 基于真实特征生成确定性文本，字段与真实响应 100% 一致 |

**请求内容（隐私边界）**：只发送 10 s 窗口聚合数值（均值/方差/极值/validRatio）、会话元信息（时长、采样率、通道完整度）与可选转写；**永不发送原始视频、音频、逐帧人脸关键点**。发送前提供「查看将发送的内容」折叠面板（JSON 预览），这是可信度的关键设计。

**响应契约与降级**：

```json
{
  "schemaVersion": "1.0",
  "source": "model",
  "provider": "openai-compatible",
  "model": "gpt-4o-mini",
  "generatedAt": "2026-12-16T08:00:00.000Z",
  "summary": { "headline": "…", "overview": "…" },
  "segments": [
    {
      "startMs": 12000, "endMs": 30000,
      "label": "语速提升、停顿减少",
      "observations": [
        { "channel": "voice", "statement": "…", "intensity": 0.62,
          "evidenceRefs": ["audio.rate.spm", "audio.energy.rms"] }
      ]
    }
  ],
  "highlights": [
    { "startMs": 42000, "endMs": 51000, "title": "…", "why": "…", "metrics": { "pauseRatio": 0.31 } }
  ],
  "caveats": ["…"],
  "disclaimerVersion": "v1"
}
```

校验规则（`insight-schema.js`，手写约 120 行）：
- 必填字段缺失 / 类型不符 / `segments` 时间越界 / `evidenceRefs` 指向不存在的指标 → 判为无效。
- 无效或超时（`AbortController`）→ 降级 Mock，`source='mock'`，UI 顶部黄色徽标「模拟数据（模型未返回有效结果）」，并保留「重试」按钮。
- 模型输出中的自然语言文本一律用 `textContent` 渲染，禁止 `innerHTML`；导出 HTML 时做 HTML 转义（防提示注入 → XSS）。

**密钥与 CORS 风险（必须写进用户须知）**：

1. 静态站无法隐藏密钥，本方案采用 **BYOK（用户自备）**，密钥仅存在用户浏览器；文档明确「请使用可随时吊销、限额最小的密钥」。
2. 部分供应商不允许浏览器直连（CORS 拒绝）。方案不承诺全部可用，失败时给出明确错误码 `NETWORK_CORS` 与替代建议。
3. 若后续要求「开箱即用、密钥不出服务端」，唯一合规路径是加一个薄代理（Cloudflare Worker / Vercel Function），这会把项目从「纯静态」变成「静态 + 边缘函数」，属于范围变更，需单独决策（见 §12 待确认项）。

---

## 5. 数据模型

### 5.1 实体

```text
AnalysisSession
  id                string            // crypto.randomUUID()
  createdAt         ISO8601
  appVersion        string
  media             MediaMeta
  options           { faceFps, gridMs, rangeStartMs, rangeEndMs, maxFrames }
  completeness      { face: boolean, voice: boolean, transcript: boolean }
  status            'draft'|'running'|'done'|'failed'|'cancelled'
  errorCode         string|null
  metricsVersion    string            // 特征算法版本，保证报告可复现

MediaMeta
  fileName, mimeType, sizeBytes
  durationMs, width, height, hasAudio
  containerGuess    'mp4'|'webm'|'unknown'   // 仅探测结果，不作为承诺

FeatureSeries                       // 全部为 TypedArray，便于 IndexedDB 直存
  gridMs            100
  length            number
  face:  { mouthOpen, smileActivity, browActivity, gazeStability,
           headMotion, confidence }   // Float32Array，缺失为 NaN
  voice: { energyDb, f0, voicedProb, isVoiced,
           rateSpm, pauseRatio }      // Float32Array/Uint8Array，缺失为 NaN

AlignedSeries
  windows2s[]   { startMs, endMs, validRatio, <聚合统计> }
  windows10s[]  同上
  pauses[]      { startMs, endMs, durationMs }
  faceCoverage  number
  voiceCoverage number

InsightResult                       // 见 §4.6 契约
  source 'model'|'mock'

ReportDocument
  sessionId, generatedAt
  title, subjectLabel                // 默认「未命名访谈」，不推断姓名/身份
  summary, segments, highlights, caveats
  charts:  { kind, seriesRef, yLabel }[]   // 只存引用，导出时再渲染 SVG
  disclaimer: { version, text, placements[] }
  provenance: { metricsVersion, featureHash, modelInfo }
```

### 5.2 存储分区与容量

| 存储 | 内容 | 容量预算 | 生命周期 |
|---|---|---|---|
| 内存（AppState） | 当前会话的特征与 UI 状态 | ≤ 10 MB | 页面关闭即释放 |
| IndexedDB `insight-db` | `sessions` / `features` / `reports` / `checkpoints` | 单会话 ≈ 2–4 MB；保留最近 10 个会话上限 | 用户手动删除或超限 LRU 清理 |
| `sessionStorage` | 模型配置（含密钥，默认） | < 4 KB | 标签页关闭即清除 |
| `localStorage` | 仅 UI 偏好（采样档位、语言、「保存密钥」开关） | < 4 KB | 持久 |
| **不使用** `StateManager` | — | — | 避免与修图应用的状态键冲突与大对象广播 |

> `featureHash`：对 `FeatureSeries` 做一次轻量校验和（如 FNV-1a），用于「同一视频 + 同一算法版本」的报告可复现校验，不用于安全用途。

---

## 6. 报告与导出

### 6.1 报告结构（页面与导出共用同一 `ReportDocument`）

1. **封面/元信息**：标题（默认「访谈表达节奏观察」）、时长、采样参数、生成时间、算法版本、模型标识（或「模拟数据」）。
2. **免责声明区（常驻，不可折叠到「更多」里）**：见 §10 文案。
3. **总览**：3–5 条中性摘要 + 通道完整度徽标（面部/声音/转写）。
4. **多轨时间轴**：能量、停顿、近似语速、面部动作活跃度，叠加分段色块与高亮区间；支持框选缩放。
5. **分段观察**：按 10 s 窗口归并的 `segments`，每条含时间码、描述性表述、证据指标名（可点回时间轴定位）。
6. **高亮片段**：最多 6 条，含「为什么值得回看」的中性说明。
7. **方法与局限**：采样率、seek 误差、blendshape 非 AU、无 ASR、非诊断性。
8. **附录**：完整指标表（可折叠）+ 导出按钮组。

### 6.2 导出格式

| 格式 | 实现 | 体积 | 用途 |
|---|---|---|---|
| 自包含 HTML | 模板字符串 + 内联 `<style>` + 内联 SVG + 内联 JSON | 200–500 KB | 归档、发给同事、离线打开；**禁止任何外链**（可用「无 `http` 子串」断言测试） |
| JSON | `ReportDocument` + 可选 `FeatureSeries`（Base64 Float32） | 1–4 MB | 二次分析、回归比对 |
| CSV | 每通道一个 sheet（能量/音高/停顿/面部），100 ms 一行 | 1–3 MB | Excel 复核 |
| PDF | `window.print()` + `print.css`（`@page`、分页、去交互） | 由浏览器决定 | 交付客户；零依赖，不做像素级保证 |

**截图开关**：默认不把任何视频帧写入报告（人脸属于生物特征，出站风险高）。开启后每份报告最多 6 张 320 px JPEG，且在报告元信息中标注「含视频截图」。

---

## 7. 性能与内存约束

### 7.1 预算表

| 项 | 目标 | 说明 |
|---|---|---|
| 首屏 JS（不含模型） | ≤ 120 KB（gzip） | 手写模块，无框架 |
| 首次模型加载 | wasm 3.5 MB + 模型 3.7 MB，仅一次 | 显示进度与「后续将走缓存」提示 |
| 单帧推理 | GPU 5–20 ms / CPU 30–90 ms | 决定长视频耗时上限 |
| 默认采样 | 面部 2 fps、音频 10 ms 帧 | 可降至 1 fps |
| 10 min 视频总耗时 | 约 40–120 s（GPU，seek 主导） | 与设备强相关，用进度条而非精确 ETA |
| 30 min 视频总耗时 | 约 3–8 min | 超过 20 min 时提示可切换 1 fps |
| 峰值内存 | ≤ 400 MB | 主要来自视频解码 + 音频 PCM |
| 特征体量 | 30 min ≈ 1.5 MB（Float32） | 可安全进 IndexedDB |
| 时间轴渲染 | ≤ 16 ms/帧，≤ 2 数据点/像素 | 超采样先降采样再绘制 |

### 7.2 大文件的关键约束与对策

| 风险 | 触发条件 | 对策 |
|---|---|---|
| `decodeAudioData` 峰值内存 | 文件 > 300 MB 或时长 > 30 min | 硬上限 + 区间选择 + 「仅分析音轨片段」（P2 WebCodecs 流式） |
| seek 耗时线性增长 | 时长 > 20 min | 自动降采样率、限制 `maxFrames`（默认 4 000）、优先分析选中区间 |
| 视频解码器缓存 | 4K 素材 | 建议 ≤1080p；帧先缩放再推理，避免保留原始帧 |
| 主线程阻塞 | 面部推理 + 绘图 | 每帧后 `await` 一次宏任务（`scheduler.yield()` 或 `setTimeout(0)` 回退），保证进度条与取消可响应 |
| 长任务导致页面假死 | 特征聚合循环 | 特征计算按 5 000 点分块并让出主线程 |
| 内存泄漏 | 多次分析同一页面 | objectURL 必须 `revokeObjectURL`；video 置空 `src` 并 `load()`；`face-detector.close()` 释放 WASM/WebGL |
| IndexedDB 配额 | 会话累积 | 最多保留 10 个会话，LRU 清理 + 「清除全部本机数据」按钮 |

### 7.3 性能护栏（上线必检）

- 分析期间对「上传新文件」按钮加禁用态，避免并行解码。
- 首次加载模型失败（网络/WebGL 不可用）→ 明确降级为「仅声音分析」，而不是整页报错。
- 提供「性能自检」入口：检测 `WebGL2`、`VideoDecoder`、`AudioDecoder`、`requestVideoFrameCallback` 支持情况，展示为能力矩阵，便于用户理解为何某些功能不可用。

---

## 8. 浏览器兼容与降级矩阵

| 能力 | Chrome / Edge 111+ | Safari 17+ | Firefox 120+ | 降级策略 |
|---|---|---|---|---|
| ES Modules / `import()` | ✅ | ✅ | ✅ | 无 |
| `<video>` seek 抽帧 | ✅ | ✅ | ✅ | 无 |
| `decodeAudioData`（MP4/AAC） | ✅ | ✅ | ⚠️ 依赖系统解码器 | 失败时提示改用 WAV/M4A |
| WebGL2（MediaPipe GPU） | ✅ | ⚠️ 需实测 | ⚠️ 常回退 CPU | 自动切 CPU 委托 + 提示变慢 |
| MediaPipe CPU 委托 | ✅ | ✅ | ✅ | 可用但慢 3–5 倍 |
| `requestVideoFrameCallback` | ✅ | ✅ | ⚠️ 较新版本 | 仅用于可选路径，不影响 P0 |
| WebCodecs `VideoDecoder`/`AudioDecoder` | ✅ | ⚠️ 部分 | ⚠️ 部分 | P2 功能做特性检测，不支持则回退 seek |
| `SharedArrayBuffer` | ⛔ Pages 无 COOP/COEP | ⛔ | ⛔ | 明确不依赖（排除 ffmpeg.wasm 多线程） |
| 移动端 | 可用但内存/发热风险高 | 同 | 同 | 显示「建议桌面端使用」提示，不阻断 |

**支持口径（写进 README 与页面帮助）**：
- 一等公民：Chrome / Edge 最新两个大版本，桌面端，≥ 8 GB 内存。
- 基础可用：Safari 17+、Firefox 120+（面部可能走 CPU，耗时长）。
- 不承诺：移动端浏览器、`file://` 直接打开、IE/旧版 Edge。

---

## 9. 上线路径（GitHub Pages + Actions）

### 9.1 部署形态

- 站点根：`https://<owner>.github.io/ai-photo-studio/`
- 新应用：`https://<owner>.github.io/ai-photo-studio/interview-insight/`
- **所有资源用相对路径**（`./js/...`、`../colors_and_type.css`），禁止根绝对路径。

### 9.2 `deploy.yml` 改造（建议）

现状 `path: '.'` 会把 `tests/`、`docs/`、`assets/samples`（约 60 MB）、`playwright-report` 一并发布。建议增加一个无构建的暂存步骤：

```yaml
- name: Stage runtime files
  run: |
    mkdir -p _site
    rsync -a --exclude '.git' --exclude 'node_modules' --exclude 'tests' \
      --exclude 'docs' --exclude 'playwright-report' --exclude '测试照片' \
      --exclude '*.md' --exclude 'deploy.sh' --exclude '.github' \
      ./ _site/
- uses: actions/upload-pages-artifact@v3
  with:
    path: '_site'
```

影响与收益：
- 发布体积从「全仓」降到「运行时」，缩短 Pages 构建/上传时间，减少误发布（测试报告、内部文档）风险。
- `_site` 需加入 `.gitignore`。
- 不引入打包器，仍是「无构建」，只是文件选择。

### 9.3 缓存与版本化

| 资源 | 策略 |
|---|---|
| 本地 JS/CSS | 沿用仓库既有约定，URL 加 `?v=YYYYMMDD-n`（见现有页面） |
| wasm / `.task` 模型 | 目录版本化 `vendor/mediapipe/0.10.x/`，文件名不变即可长期缓存 |
| HTML | 不缓存（Pages 默认短缓存，足够） |

### 9.4 CDN 内置化的影响评估

| 对象 | 现状 | 内置化方案 | 影响 |
|---|---|---|---|
| Tailwind CSS Browser（旧应用 6 页） | `cdn.jsdelivr.net` 运行时编译 | 阶段 1：下载同名 bundle 放 `assets/vendor/tailwind/` 并改 6 处 `<script src>`；阶段 2：改为预编译 CSS（需引入构建） | 阶段 1 风险低、收益「断网可用」；阶段 2 收益是首屏 −300 KB 与无运行时编译，但需构建链与 6 页视觉回归 |
| Lucide（旧应用） | `unpkg.com` | 只保留实际用到的图标，内联 SVG 或本地 sprite | 低风险；顺带减少一次 DNS/TLS |
| **新应用** | 无 CDN | 手写 CSS + 内联 SVG + 自托管 MediaPipe | 零外部请求，断网可用，隐私可声明「不向第三方发请求」（模型调用除外，且由用户触发） |
| 模型/网关 | 用户配置 | 不内置任何默认密钥或默认端点 | 避免「演示站偷偷调用第三方」的合规风险 |

**结论**：新应用上线时即做到零 CDN；旧应用的 Tailwind/Lucide 内置化**不在本方案范围内**，作为独立小任务排期（见 §12）。

### 9.5 `deploy.sh` 整改

现状问题：写死 `/Users/blacksheep/AI/AI-studio-demo`、`read -p` 交互、把 git 身份写进脚本、在已存在 `origin` 时 `git remote add` 会失败。

建议（三选一，推荐 A）：
- **A. 删除**：部署已完全由 Actions 承担，脚本无价值且误导。
- B. 重写为无交互的本地预览脚本（`python3 -m http.server 8000` + 打开浏览器）。
- C. 重写为「同步远端」的幂等脚本（`git remote set-url`、无 `read`、不在脚本内设 `user.*`）。

---

## 10. 合规与中性表述设计（硬边界）

### 10.1 产品定位与禁用表述

**允许的定位**：「访谈表达节奏观察（演示）」「多模态音视频特征的描述性可视化」。

**绝对禁用（写进代码常量并被测试断言）**：

| 禁用词/表述 | 原因 |
|---|---|
| 测谎、谎言、说谎、欺骗、真伪、诚实度、可信度评分 | 伪科学主张，且涉及对真实人物的判断 |
| 撒谎概率、 deception、lie detection、truth score | 同上 |
| 情绪识别、心理诊断、人格分析、抑郁/焦虑倾向 | 医疗/心理诊断边界 |
| 微表情识别（作为能力宣称） | blendshape ≠ AU，且「微表情」缺乏可操作定义 |
| 紧张度、攻击性、可信度（作为对个人的结论性标签） | 对个人的推断性判断 |

**推荐替代表述**：

| 场景 | 推荐用词 |
|---|---|
| 面部 | 面部动作活跃度、嘴部开合度、眉部动作强度、视线稳定度（均标注「描述性指标」） |
| 声音 | 语音能量、音高波动、停顿分布、近似语速（音节核计数） |
| 综合 | 表达节奏变化、语段切换、可回看的片段 |
| 结论 | 「观察到的模式」而非「说明他/她在……」 |

### 10.2 免责声明文案（可直接落地）

**上传前（必须勾选，未勾选禁用「开始分析」）**：

> 本工具仅对您主动上传的音视频做**描述性特征可视化**（如语音能量、停顿分布、面部动作活跃度），用于自我复盘与演示。
> 它**不进行测谎、不判断真伪、不评估心理状态、不构成任何专业诊断**，结果不能作为对他人评价或决策的依据。
> 请确保您拥有该素材的处理授权，并已取得出镜人的同意。所有分析默认在您的浏览器内完成，原始音视频不会上传。

**结果页常驻横幅**：

> 以下内容由算法特征与（可选的）大语言模型生成，属于**描述性观察**，可能存在误差，不构成对任何人的判断或结论。

**报告封面与页脚**：

> 本报告为技术演示产物。指标为信号层面的近似测量（面部为 blendshape 系数、语音为声学统计），非临床或心理测量工具。禁止用于测谎、招聘筛选、司法取证或对个人品行的评价。

**模型系统提示（摘要，须写入 `prompt-builder`）**：

> 你是音视频特征的解释助手。只描述数据中出现的模式，使用中性、可验证的表述；不得推断情绪、人格、诚实度或任何心理状态；不得给出对个人的评价性结论；每个结论必须引用提供的指标名；不确定时明确说明数据不足。

### 10.3 可执行约束（不只靠自觉）

| 约束 | 落地方式 |
|---|---|
| 禁用词不出现 | `js/ui/disclaimer.js` 导出 `FORBIDDEN_TERMS`；Playwright 扫描页面可见文本、导出 JSON、导出 HTML，命中即失败 |
| 模型输出不越界 | 响应校验后再做一次术语过滤：命中禁用词 → 该条 `observation` 丢弃并记 `caveats`，UI 标注「已过滤不当中性表述」 |
| 免责声明不可绕过 | 结果区顶部横幅无关闭按钮；导出文件必含 `disclaimer` 字段；缺少该字段视为构建失败（测试断言） |
| 不推断身份 | 不采集姓名、不做人脸识别、不生成人脸 embedding、不上传关键点序列 |
| 默认不上传媒体 | 请求体只含聚合特征；「查看将发送的内容」可预览；`sendRawMedia` 选项不存在于代码中 |
| 真实公众人物素材 | 仓库内不预置任何真实人物访谈片段；`assets/demo` 只允许自制/授权素材并附 `LICENSE.md` 说明 |

---

## 11. 风险登记与关键取舍

### 11.1 风险表

| # | 风险 | 概率 | 影响 | 缓解措施 | 触发信号 |
|---|---|---|---|---|---|
| R1 | 长视频 seek 太慢，用户流失 | 高 | 高 | 时长上限 + 区间选择 + 1 fps 档 + P2 WebCodecs | 20 min 视频 > 10 min 仍未完成 |
| R2 | MediaPipe 首载 7 MB 失败/超时 | 中 | 高 | 懒加载 + 进度 + 失败降级「仅声音」 | 模型请求 30 s 未完成 |
| R3 | 部分环境 WebGL2 不可用 | 中 | 中 | 自动 CPU 委托 + 明示变慢 | 初始化抛错 |
| R4 | `decodeAudioData` 大文件 OOM | 中 | 高 | 文件/时长上限、分阶段释放、P2 流式解码 | 页面白屏/崩溃 |
| R5 | 浏览器直连 LLM 被 CORS 拒绝 | 中 | 中 | 明确错误码 + 建议网关 + Mock 兜底 | `NETWORK_CORS` |
| R6 | 用户密钥泄露（共享设备） | 中 | 中 | 默认仅 sessionStorage + 常驻清除 + 提示用限额密钥 | — |
| R7 | 模型输出越界/伪科学表述 | 中 | 高 | 系统提示 + schema 校验 + 术语过滤 + 测试断言 | 禁用词扫描命中 |
| R8 | 他人误读为「测谎产品」 | 中 | 高 | 命名、常驻横幅、报告页脚、README 声明 | 用户反馈/评审批注 |
| R9 | Pages 发布体积膨胀 | 低 | 中 | `_site` 暂存 + 排除非运行时文件 | artifact > 200 MB |
| R10 | 与旧应用共享 tokens 后被误改 | 低 | 中 | tokens 只读引用，新增变量放 `insight.css`，禁止改 `colors_and_type.css` | 旧页面视觉回归失败 |
| R11 | Safari 兼容差异导致体验割裂 | 中 | 低 | 能力自检 + 明确支持口径 | Safari 用例失败 |
| R12 | 提示注入（转写文本含恶意指令）导致 XSS | 低 | 高 | 全量 `textContent` + 导出转义 + 禁止 `innerHTML` | 安全测试注入 `<img onerror>` |

### 11.2 关键取舍一览

| 取舍 | 选项 | 推荐 | 理由 |
|---|---|---|---|
| 体积 vs 精度（面部） | MediaPipe 全量模型 vs 轻量关键点 | 全量 + 懒加载 | 只有它同时给关键点与 blendshape；懒加载消解首屏代价 |
| 简洁 vs 速度（抽帧） | seek vs WebCodecs | 先 seek，后 WebCodecs | 先保证「能跑、能演示」，再优化长视频 |
| 隐私 vs 效果（模型输入） | 发原始媒体 vs 发聚合特征 | 聚合特征 | 原始媒体出站是不可逆的合规风险 |
| 便利 vs 安全（密钥） | localStorage vs sessionStorage | session 默认 | 演示站共享设备场景更常见 |
| 一致性 vs 独立（样式） | 复用 Tailwind 运行时 vs 手写 CSS | 手写 CSS + tokens | 去除 CDN 依赖，避免运行时编译 |
| 一致 vs 隔离（状态） | 复用 StateManager vs 独立 AppState | 独立 | 大数组 + 高频更新不适合 `deepClone` + localStorage |
| 保真 vs 简洁（PDF） | jsPDF vs `window.print` | print | 零依赖，避免再引入 200 KB 库 |

---

## 12. 分阶段实施建议

> 每阶段以「可演示 + 可验收」为出口，不以工时计。

### P0 · 骨架与可演示闭环（最小可上线形态）

**交付物**
1. `interview-insight/` 目录、ESM 入口、单页四视图（上传/进度/结果/导出）。
2. `media-probe` + `audio-extractor` + `audio-features`（能量、VAD、停顿、YIN 音高、近似语速）。
3. `aligner` + Canvas 多轨时间轴 + 无障碍表格回退。
4. `mock` 适配器 + `provider-registry`（仅 mock 与 openai-compatible）+ schema 校验 + 降级。
5. `export-json` / `export-csv` / `export-html` + 打印样式。
6. 免责声明组件、禁用词常量、上传前同意勾选。
7. `tests/e2e/insight.spec.js`（`@insight`）与 `tests/unit/*.test.js`（`node --test`，覆盖 pitch/vad/aligner/schema）。

**验收标准**
- 上传 5 min MP4，无模型密钥时完整产出「声音 + 模拟解读」报告，耗时 < 60 s。
- 断网状态下除「调用模型」外全流程可用（无外部请求）。
- 页面可见文本、导出 JSON、导出 HTML 均不含 `FORBIDDEN_TERMS`（自动化断言通过）。
- 导出 HTML 在 `file://` 下可离线打开，`grep -c 'https\\?://' = 0`。
- 既有 19 例 Playwright 用例保持全绿。

### P1 · 面部通道与真实特征

**交付物**
- 自托管 MediaPipe（wasm + 模型）与 `face-detector`、`face-features`。
- 帧采样三档（1/2/5 fps）+ `maxFrames` 护栏 + 取消响应。
- 通道降级（仅声音 / 仅面部）与 `completeness` 展示。
- 能力自检面板（WebGL2 / WebCodecs / rVFC）。
- 性能护栏：分块让出主线程、objectURL 释放、模型关闭。

**验收标准**
- 10 min 1080p 访谈片，默认 2 fps，GPU 环境 < 3 min 完成，峰值内存 < 400 MB（DevTools Performance 记录）。
- 无脸视频自动进入「仅声音」且有横幅说明，不报错。
- 取消操作在 1 s 内停止并保留已完成特征。

### P2 · 长视频与体验加固

**交付物**
- WebCodecs + mp4box 流式解码路径（特性检测 + 回退）。
- IndexedDB 检查点与「继续上次分析」。
- 区间选择（起止时间）与「仅分析选中片段」。
- Worker PoC 结论（若不可行，输出结论文档并关闭该项）。

**验收标准**
- 30 min 视频可完成分析；WebCodecs 可用环境较 seek 路径耗时下降 ≥ 50%。
- 中断后刷新页面可继续，且不重复计算已完成区间。
- 关闭 Worker PoC 时给出明确的兼容性结论，不留半成品代码。

### P3 · 模型接入与报告成熟度

**交付物**
- Anthropic / Gemini 适配器；「查看将发送的内容」；发送前二次确认。
- 模型术语过滤 + 过滤记录进 `caveats`。
- 报告高亮片段、截图开关（默认关）、`provenance`（算法版本 + 特征哈希）。
- 多会话管理（最近 10 个）与「清除本机数据」。

**验收标准**
- 三家适配器在同一 `InsightResult` 契约下均可渲染，无 provider 专属字段泄漏到 UI。
- 任一 provider 超时/无效 JSON/CORS 失败，均能 30 s 内呈现 Mock 结果并标注来源。
- 注入恶意文本（含 `<img onerror>` 与越权指令）不产生 DOM 注入、不改变产品措辞。

### P4 · 上线与治理

**交付物**
- `_site` 暂存步骤、Pages 部署验证、README 入口与支持口径。
- `THIRD_PARTY_NOTICES`（MediaPipe 版本与许可）、`assets/demo/LICENSE.md`。
- 浏览器矩阵手工验证记录（Chrome / Edge / Safari / Firefox）。
- `deploy.sh` 整改（推荐删除）。

**验收标准（上线 DoD）**
- Pages 线上 URL 可完成「上传 → 分析 → 导出」全链路（含模型与不含模型各一次）。
- 线上无任何第三方 CDN 请求（除用户主动触发的模型调用域名）。
- `@insight` + 既有 19 例 + unit 测试在 CI 全绿；`workers: 1` 与串行约束不变。
- 报告与页面均包含免责声明，且「模拟数据」来源标识在 UI 与导出中一致可见。

---

## 13. 测试策略（在现有基线上增量）

| 层 | 工具 | 覆盖 | 隔离手段 |
|---|---|---|---|
| 纯函数单测 | `node --test`（Node ≥18，零依赖） | YIN、VAD、对齐重采样、schema 校验、禁用词过滤 | 无 DOM，秒级 |
| E2E 合成特征 | Playwright `@insight` | 上传 → mock 管线 → 时间轴 → 报告 → 导出 | `?fixture=synthetic` 注入 `AlignedSeries`，**不加载 4 MB 模型** |
| E2E 真实媒体（可选） | Playwright | 真实 MP4 抽帧 + 音频解码 | `test.skip(!process.env.INSIGHT_MEDIA)`，不进默认 CI |
| 无障碍 | `@axe-core/playwright` | 结果页、导出预览、时间轴表格回退 | 沿用现有 `a11y.spec.js` 模式与标签 |
| 静态断言 | Node 脚本 | 导出 HTML 无外链、无禁用词、含 disclaimer | 作为 E2E 的后置断言 |

**测试注入口设计**（避免为测试改产品逻辑）：
- `main.js` 读取 `new URLSearchParams(location.search).get('fixture')`；值为 `synthetic` 时，`pipeline` 用内置合成数据替换媒体阶段。
- 生产构建无开关，注入路径仅由 query 触发，且不加载模型 → CI 稳定、快速（目标 < 30 s）。

---

## 14. 待确认决策（需产品/用户拍板）

| # | 问题 | 选项 | 建议 |
|---|---|---|---|
| Q1 | 应用对外的产品名与文案口径 | 「访谈表达节奏观察」/「沟通节奏实验室」 | 选前者，最中性、不易被误读为测谎 |
| Q2 | 是否必须「开箱即用」（内置密钥/代理） | 纯 BYOK / 加边缘函数代理 | 演示阶段选 BYOK；若面向公众开放再评估代理（会改变「纯静态」定位） |
| Q3 | 是否需要转写（ASR） | 不做 / 用户手动粘贴字幕 / 浏览器内置 ASR | 先做「手动粘贴 SRT」，零模型体积、隐私可控 |
| Q4 | 长视频优先级 | P0 就上 WebCodecs / 延后到 P2 | 延后；P0 用区间选择兜底 |
| Q5 | 旧应用 CDN 内置化是否同期做 | 同期 / 独立任务 | 独立任务，避免与新应用同批上线放大回归面 |
| Q6 | 是否允许在报告内嵌视频截图 | 默认关 / 允许开 | 默认关，提供显式开关并标注 |

---

## 15. 明确不做（Out of Scope）

- 不做说谎/真伪/可信度判定，不出「风险分数」。
- 不做人脸识别、身份匹配、人脸 embedding 存储。
- 不默认上传原始音视频，不做云端存储与多用户协作。
- 不做实时摄像头/麦克风分析（仅文件输入）。
- 不做移动端适配承诺，不追求 `file://` 直开。
- 不引入打包器、框架、状态库、CSS 框架；不修改旧应用 6 页的结构与脚本加载顺序。
- 不预置任何真实人物访谈素材。

---

## 附录 A · 关键常量建议

| 常量 | 建议值 | 位置 |
|---|---|---|
| `GRID_MS` | 100 | `core/config.js` |
| `FACE_FPS` 档位 | 1 / 2 / 5（默认 2） | `core/config.js` |
| `MAX_FACE_SAMPLES` | 4000 | `core/config.js` |
| `MAX_DURATION_MS` | 3 600 000（60 min，硬上限） | `core/config.js` |
| `WARN_DURATION_MS` | 1 200 000（20 min） | `core/config.js` |
| `MAX_FILE_BYTES` | 1 GB（硬）/ 300 MB（建议） | `core/config.js` |
| `YIN_THRESHOLD` | 0.15 | `features/pitch.js` |
| `PITCH_RANGE_HZ` | 60–400 | `features/pitch.js` |
| `PAUSE_MIN_MS` | 300 | `features/audio-features.js` |
| `LLM_TIMEOUT_MS` | 60 000 | `core/config.js` |
| `LLM_MAX_PAYLOAD_KB` | 200 | `ai/prompt-builder.js` |
| `SCHEMA_VERSION` | `1.0` | `ai/insight-schema.js` |
| `DISCLAIMER_VERSION` | `v1` | `ui/disclaimer.js` |

## 附录 B · 文案检查清单（上线前逐项打勾）

- [ ] 页面标题、按钮、空态、错误文案中无禁用词。
- [ ] 上传前同意勾选不可跳过，未勾选时「开始分析」为禁用态。
- [ ] 结果页顶部常驻免责横幅，无关闭入口。
- [ ] 报告封面、页脚、JSON `disclaimer` 字段、HTML 导出页脚四者一致。
- [ ] 「模拟数据」在 UI 徽标、报告元信息、JSON `source` 三处一致。
- [ ] 面部指标全部标注「描述性」，无「情绪」「微表情识别」字样。
- [ ] 模型系统提示包含中性表述与「不得推断」条款。
- [ ] README 写明支持范围、隐私边界与「非测谎」声明。
