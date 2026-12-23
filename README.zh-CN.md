<p align="center">
  <img src="./assets/readme/hero-zh.svg" width="100%" alt="大调转小调 · 把熟悉的钢琴曲一键从大调变成小调" />
</p>

<p align="center">
  <strong><a href="https://piano-modes.xiaosang.cc/">立即在线体验</a></strong> ·
  <a href="https://github.com/holynova/piano-modes">GitHub 仓库</a> ·
  <a href="./README.md">English</a> ·
  <code>v1.4.0</code>
</p>

> **把熟悉的钢琴曲，一键从大调变成小调。**
> 精选 30 首中国观众耳熟能详的国民名曲与 90 轨雅马哈 C5 三角钢琴音轨（涵盖儿歌、中国民歌、游戏神曲与破圈古典名作），演奏中零延迟无缝切调，支持乐句自动切调、卡通落键反馈、中英双语切换与分享卡片。

## 演示视频：《生日快乐》自动切调实录（点击直接播放）

无需下载，直接点击下方播放并打开声音——曲子从暖阳 **C 大调**（`0:00`）出发，在乐句换气处自动切入雨夜 **C 自然小调**（`0:13`，降 `E♭ · A♭ · B♭`），随后再切至冷月 **C 和声小调**（`0:20`）：

https://github.com/user-attachments/assets/aa7c1009-4d1c-42a5-a755-1959c2fa7de8

## 桌面端与移动端实机界面

<p align="center">
  <img src="./assets/screenshot.png" width="71%" alt="大调转小调桌面端实机界面" />
  &nbsp;
  <img src="./assets/screenshot-mobile.png" width="23%" alt="大调转小调移动端实机界面，含舞台浮动换歌胶囊与底部播控栏" />
</p>

## 工作原理

<p align="center">
  <img src="./assets/readme/how-it-works-zh.svg" width="100%" alt="三步工作原理：真人演奏 MIDI 经音级映射渲染 3 轨雅马哈 C5 平行调式，在 Web Audio 中 65ms 锁步无断层切换" />
</p>

- **65ms 锁步无断层切调**：每首曲子的 3 条调式音轨在 Web Audio 中采样级同步播放，中途随时点调式按钮或按键盘 `1` / `2` / `3`，不断音、不跳拍。
- **默认开启「乐句自动切调」**：30 首曲目逐一标定乐句强拍切点，进度条上的彩色圆点即切调位置，开关状态一目了然。
- **精确键位对齐 + 落键表情**：移调音符旁保留原大调虚线轨迹，落键瞬间跳出哭脸、雨滴、小乌云与弯月贴纸，直观呈现情绪反转。
- **中英双语切换 & 分享卡片**：支持 `中 / EN` 一键双语切换与浏览器语言自动识别；点开 `音阶` 试听每个变音，并支持一键生成双语 1080×1360 卡通分享卡片与直达二维码。

## 内置 30 首国民级精选曲目（90 轨雅马哈 C5 音轨）

| 类别 | 曲目（拒绝冷门，全部保留自然呼吸与踏板延音） | 支持调式 |
| --- | --- | --- |
| **国民反差王（6 首）** | 《生日快乐》《小星星》《两只老虎》《新年好呀》《婚礼进行曲》《葬礼进行曲》 | 大调 ↔ 小调 |
| **中国国民金曲（5 首）** | 《茉莉花》《送别（长亭外）》《彩云追月》《康定情歌》《友谊地久天长》 | 大调 ↔ 小调 |
| **游戏、鬼畜与节庆神曲（6 首）** | 《超级马里奥》《俄罗斯方块》《甩葱歌》《铃儿响叮当》《欢乐颂》《拉德茨基进行曲》 | 大调 ↔ 小调 |
| **破圈古典名曲（13 首）** | 《致爱丽丝》《D 大调卡农》《土耳其进行曲》《匈牙利舞曲第五号》《山魔王的宫殿》《卡门序曲》《绿袖子》《少女的祈祷》《肖邦夜曲》《梦幻曲》《贝多芬月光第一乐章》《柴可夫斯基六月船歌》《李斯特钟》 | 大调 · 自然/和声小调 · 弗里吉亚 |

## 本地开发与导入曲目

```bash
pnpm install
pnpm run dev        # 启动本地开发服务（http://localhost:5178）
pnpm run build      # 类型检查并构建生产产物到 dist/
pnpm run deploy     # 构建并发布到 Cloudflare Workers
```

支持一键导入本地钢琴录音或 MIDI，自动识别原调并渲染三轨大小调：

```bash
pnpm run import ~/Downloads/piano.mp3 --id my_song --title "我的钢琴曲"
pnpm run build
```

## 手机扫码直达

<p align="center">
  <a href="https://piano-modes.xiaosang.cc/">
    <img src="./assets/qr.png" width="128" alt="扫码在手机上打开大调转小调" />
  </a>
</p>
