<p align="center">
  <img src="./assets/readme/hero-zh.svg" width="100%" alt="大调转小调 · 把熟悉的钢琴曲一键从大调变成小调" />
</p>

<p align="center">
  <strong><a href="https://piano-modes.xiaosang.cc/">立即在线体验</a></strong> ·
  <a href="https://github.com/holynova/piano-modes">GitHub 仓库</a> ·
  <a href="./README.md">English</a> ·
  <code>v1.2.0</code>
</p>

> **把熟悉的钢琴曲，一键从大调变成小调。**
> 内置 12 首耳熟能详的经典钢琴曲与 36 轨雅马哈 C5 三角钢琴音轨，演奏中零延迟无缝切调，支持乐句自动切调、卡通落键反馈与分享卡片。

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
- **默认开启「乐句自动切调」**：12 首曲目逐一标定乐句强拍切点，进度条上的彩色圆点即切调位置，开关状态一目了然。
- **精确键位对齐 + 落键表情**：移调音符旁保留原大调虚线轨迹，落键瞬间跳出哭脸、雨滴、小乌云与弯月贴纸，直观呈现情绪反转。
- **中英双语切换 & 分享卡片**：支持 `中 / EN` 一键双语切换与浏览器语言自动识别；点开 `音阶` 试听每个变音，并支持一键生成双语 1080×1360 卡通分享卡片与直达二维码。

## 内置 12 首经典曲目（36 轨雅马哈 C5 音轨）

| 曲目 | 音源 / 特点 | 支持调式 |
| --- | --- | --- |
| 《生日快乐》《小星星》《铃儿响叮当》《欢乐颂》 | 富有呼吸感的独奏钢琴 | 大调 · 自然小调 · 和声小调 |
| 《两只老虎》（马勒葬礼版）《婚礼进行曲》《超级马里奥》《D 大调卡农》 | 经典大调转小调名场面 | 大调 · 自然小调 · 和声小调 |
| 肖邦《夜曲 Op.9 No.2》 | MAESTRO 音乐会真人实录 | E♭ 大调 · E♭ 自然小调 · E♭ 和声小调 |
| 舒曼《梦幻曲》· 贝多芬《致爱丽丝》 | ATEPP 霍洛维茨 / 肯普夫实录 | 原调 · 平行小调/大调 · 和声小调/弗里吉亚 |
| 《少女的祈祷》 | 浪漫派经典抒情钢琴编配 | E♭ 大调 · E♭ 自然小调 · E♭ 和声小调 |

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
