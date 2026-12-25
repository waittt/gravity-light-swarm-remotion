# 引力光群 · 原创 03 — Remotion 复刻

用 **Remotion + React + Canvas 2D** 制作的程序化粒子动画，对 Motionface 动效片段 `39810e8a-b99c-479b-aca8-3400132ace14`（标题“引力光群 · 原创 03”）进行视觉复刻。

![开场帧](docs/poster.jpg)

> 参考页面：[Motionface · 引力光群 · 原创 03](https://motionface.cc/?recording=39810e8a-b99c-479b-aca8-3400132ace14)  
> 代码仓库：[waittt/gravity-light-swarm-remotion](https://github.com/waittt/gravity-light-swarm-remotion)

## 成片规格

| 项目 | 参考视频 | 本复刻 |
| --- | --- | --- |
| 分辨率 | 1280 × 720 | 1280 × 720 |
| 帧率 | 30 fps | 30 fps |
| 帧数 / 时长 | 240 帧 / 8.04 s | 240 帧 / 8.00 s |
| 视频编码 | H.264, yuvj420p | H.264, yuv420p |
| 音频 | AAC 立体声，音量 −91 dB（数字静音） | 无音轨（与原片听感一致） |
| 可见文字 / 字体 | 无文字、无字体元素 | 无文字、无字体元素 |

成片输出为 `out/gravity-light-swarm.mp4`（已被 `.gitignore` 忽略，可用下方命令重新生成）。仓库内 `docs/` 保存了海报、全片联系表和参考/复刻并排对照图。

## 画面与节奏分析

参考视频是一段无 UI、无字幕的暗场粒子动画：暖琥珀色与冷蓝灰色光点组成倾斜的旋涡星系，在约 2 秒开始向内收缩、沿左下到右上的对角线压成一颗发光的“珍珠”，随后重新舒展成缓慢转动的圆形星群。

| 时间 | 关键帧 | 画面与运动 |
| --- | --- | --- |
| 0.00 – 1.80 s | 0, 30, 54 | 横向椭圆星群；暖色集中在上半弧，冷色集中在下方；星点由快慢两层本动组成，带短拖尾；星群缓慢顺时针转动并开始收缩。 |
| 1.80 – 2.70 s | 54, 70, 81 | 收缩加速，暖色区移到画面右上方，云团仍保留可辨认的旋臂。 |
| 2.70 – 3.50 s | 81, 90, 105 | 星群被快速压向对角线（主轴约 −40°），背景出现暖桃色渐晕，星点向中心聚拢。 |
| 3.50 – 4.50 s | 105, 120, 135 | 坍缩核心：长轴约 220–260 px、短轴约 70–100 px 的斜向亮核；金橙在上、冷蓝在下，中心混合成奶油白。 |
| 4.50 – 6.00 s | 135, 150, 165, 180 | 核心沿短轴迅速回弹，再沿两个方向展开，约 5.3 s 恢复为近圆形；暖色区继续转至右侧与下方。 |
| 6.00 – 8.00 s | 180, 210, 239 | 舒展的圆形星群，约 400–450 px 的 95% 粒子半径；星点仍快速闪烁、游走，背景回到冷蓝灰色。 |

### 颜色

- 背景：边角约 `#181f29`，中心冷色辉光约 `#415a6a`；坍缩时中心被暖光抬到约 `rgb(192, 173, 159)`。
- 暖色光点：`#ffd098` 亮核 → `#e8a06c` 中段 → `#b98a6d` 外晕。
- 冷色光点：`#cae2f6` 亮核 → `#8ab7d4` 中段 → `#4b7d9b` 外晕。
- 奶白光点：`#fae2c9` → `#d0b7a0` → `#7b6d61`。
- 参考视频使用轻微压缩与泛光，星核并非锐利圆点；复刻用柔化径向渐变精灵、运动拖尾和 `lighter` 叠加来还原这种柔和质感。

### 运动数据

- 232 颗种子星的位置与初始亮度，来自参考视频第 0 帧的局部亮度峰值；颜色按暖/冷扇区重新归类，保证开场 16:9 画面中金橙与冷蓝的分布和参考一致。
- 49 个宏观关键帧（每 5 帧一个，另含最后一帧）记录中心、协方差矩阵 `cxx / cyy / cxy` 和暖色扇区方向。运行时用协方差矩阵的对称平方根把单位粒子云映射成该帧的椭圆尺度与倾角，因此收缩、斜向坍缩、回弹和旋转都跟随实测轨迹。
- 每颗星叠加两组个人本轮（不同频率与相位）和一个共享微弱波动；位置是时间的**纯函数**，没有帧间随机状态，因此 Remotion Studio 任意拖动、渲染器并行抓帧和重渲染都完全确定。

## 实现结构

```text
gravity-light-swarm-remotion/
├─ src/
│  ├─ index.ts                       # registerRoot 入口
│  ├─ Root.tsx                       # 1280×720 / 30 fps / 240 帧 Composition
│  ├─ GravityLightSwarm.tsx          # 主场景与轻微暗角层
│  ├─ components/
│  │  └─ StarfieldCanvas.tsx         # 背景渐变、坍缩光晕、拖尾、星点、亮核
│  ├─ lib/
│  │  └─ motion.ts                   # 关键帧 Hermite 插值、协方差开方、粒子轨道
│  └─ data/
│     ├─ seedStars.json              # 232 颗种子星
│     └─ macroKeyframes.json         # 49 个宏观运动关键帧
├─ scripts/
│  └─ render-frames.cjs              # 单次打包渲染多张关键帧（核对用）
├─ docs/                             # 海报、联系表、并排对照图
├─ package.json
├─ package-lock.json                 # 固定依赖锁
├─ remotion.config.ts                # H.264 / CRF 15 / yuv420p
└─ tsconfig.json
```

渲染层完全由 Canvas 2D 完成：先铺蓝灰径向背景，再按当前坍缩能量叠加斜向的桃金色光晕和紧凑亮核，然后以 `lighter` 混合模式依次画 5 层渐隐拖尾、柔化主星点和坍缩期才出现的紧凑高光。没有使用参考视频像素作为成片素材，参考视频本身也不在仓库中。

## 运行与渲染

需要 Node.js 20+（本项目在 Node.js 24.11.1 / npm 11.6.2 / Remotion 4.0.551 上验证）。

```bash
npm ci
npm start                 # 打开 Remotion Studio 实时预览
npm run typecheck         # TypeScript 严格模式检查
npm run render            # 渲染 240 帧到 out/gravity-light-swarm.mp4
npm run still             # 渲染第 0 帧到 out/poster.jpg
node scripts/render-frames.cjs 0 90 120 150 239   # 关键帧核对图
```

若 Windows 沙箱阻止 `esbuild` 的安装脚本，可用 `npm ci --ignore-scripts`（`@esbuild/win32-x64` 已随可选依赖安装；本机即以此方式完成验证）。若 Remotion 没找到浏览器，设置 `CHROME_PATH` 或在命令末尾加 `--browser-executable="C:\Program Files\Google\Chrome\Application\chrome.exe"`。

完整渲染命令（等价于 `npm run render`）：

```bash
npx remotion render src/index.ts GravityLightSwarm out/gravity-light-swarm.mp4
```

## 已完成的验证

- `npm run typecheck` 通过（TypeScript strict，0 个错误）。
- FFprobe 验证成片：`h264`、`1280×720`、`30/1 fps`、`240` 帧、`8.000 s`。
- 从成片按 2 fps / 4 fps 抽帧生成联系表，逐段核对：由舒展星群 → 收缩 → 斜向亮核 → 回弹 → 圆形星群，整体节奏与参考一致。
- 对 8 个关键时间点的亮度分位数、径向背景色和暖冷扇区方向进行了数值对照；成片与参考的全局均值亮度误差约在 0–2.8 个灰阶内。
- 参考第 0 帧与复刻第 0 帧使用同一组星核位置，暖色占比、椭圆方差和 95% 粒子半径基本一致。

### 并排对照（上：参考视频；下：Remotion 复刻）

![参考与复刻并排对照](docs/comparison.jpg)

### 全片联系表

![复刻全片联系表](docs/contact-sheet.jpg)

## 说明与已知差异

- 本片是依据参考视频分析的**视觉复刻**，不是原始工程源码恢复；粒子的逐帧精确位置并非逐颗追踪复制，尤其是坍缩中段粒子的个体排列会不同。
- 参考视频的粒子在每帧间快速游走、成对重叠，复刻保留了相同的星点数量级、暖冷分区、宏观形变、光晕色温和节奏。
- 参考视频带一条音量 −91 dB 的 AAC 静音轨；复刻只输出视频流，播放时听感一致。
- 如后续对照需要，可调整 `src/data/macroKeyframes.json` 的宏观轨迹，或在 `StarfieldCanvas.tsx` 中调整 `spriteStops`、`TRAIL_SAMPLES` 和坍缩亮度曲线。

## License

代码以 MIT License 发布（见 [LICENSE](LICENSE)）。参考视频及原动画创意归其原作者 / Motionface 所有；本仓库仅包含基于公开参考页面进行的独立复刻代码与分析数据。
