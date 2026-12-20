# 大调转小调 · Piano Modes

一款手绘卡通风格的钢琴大小调实时转换演示站：内置 12 首耳熟能详的经典钢琴曲与 36 轨雅马哈 C5 三角钢琴音轨，支持演奏中零延迟无缝切换大调、自然小调与和声小调，并默认开启「乐句自动切调」。

**[在线体验](https://piano-modes.xiaosang.cc/)** · **[移动端《生日快乐》演示视频 (MP4)](https://piano-modes.xiaosang.cc/media/birthday-mobile-demo.mp4)** · **[GitHub 仓库](https://github.com/holynova/piano-modes)** · **[English](README.md)** · `v1.0.0`

![大调转小调桌面端演奏《生日快乐》C 自然小调实时界面](assets/screenshot.png)

## 移动端演示：《生日快乐》自动切调录屏（30 秒含原声）

点击下方手机预览图，观看 30 秒完整移动端实录——自动从 **C 大调**（`0:00` 暖阳笑脸）在乐句换段处无缝切入 **C 自然小调**（`0:13` 雨夜哭脸 + 落键弹出雨滴与哭脸小团子），再切至 **C 和声小调**（`0:20` 冷月极夜）：

<p align="center">
  <a href="https://piano-modes.xiaosang.cc/media/birthday-mobile-demo.mp4">
    <img src="assets/screenshot-mobile.png" alt="移动端《生日快乐》自动切调至 C 自然小调演示截图" width="290" />
  </a>
</p>

仓库内视频文件：[assets/birthday-mobile-demo.mp4](assets/birthday-mobile-demo.mp4)

## 核心亮点

- **演奏中 65ms 无缝切调**：每首曲子的 3 轨调式在 Web Audio 中采样级锁步播放，演奏中途随时点击调式按钮或按键盘 `1` / `2` / `3`，不断音、不跳拍、无音量落差。
- **默认开启「乐句自动切调」**：为 12 首曲目逐一标定乐句呼吸与强拍切点，在进度条上以彩色圆点预览，播到换段处自动完成大调与冷色小调的情绪变形。
- **12 首名曲 × 雅马哈 C5 三角钢琴**：包含 4 首大师/现场真人实录（MAESTRO 肖邦《夜曲 Op.9 No.2》、ATEPP 霍洛维茨《梦幻曲》与肯普夫《致爱丽丝》、《少女的祈祷》），以及《生日快乐》《小星星》《两只老虎》（马勒第一交响曲 D 小调葬礼版）、《铃儿响叮当》、门德尔松《婚礼进行曲》、《超级马里奥》、《欢乐颂》与《D 大调卡农》。
- **精确键位通道 + 落键动态卡通形象**：白键与黑键拥有互不重叠的精确下落轨道与原音虚线轨迹；移调音符落键瞬间会弹性跳出哭脸、雨滴、小乌云、弯月或笑脸，直观放大调式情绪反差。
- **移动端原生音乐 App 布局 + 分享卡片**：手机端采用拇指热区底部播控栏与底部歌单抽屉；支持一键生成 1080×1360 卡通 PNG 分享卡片与直达当前曲目/调式的二维码。

## 本地开发与导入曲目

```bash
pnpm install
pnpm run dev        # 启动本地开发服务（http://localhost:5178）
pnpm run build      # 类型检查并构建静态产物到 dist/
pnpm run deploy     # 构建并发布到 Cloudflare Workers
```

支持一键导入本地钢琴录音或 MIDI，自动识别原调并渲染三轨大小调：

```bash
pnpm run import ~/Downloads/piano.mp3 --id my_song --title "我的钢琴曲"
pnpm run build
```

## 手机扫码直达

<a href="https://piano-modes.xiaosang.cc/"><img src="assets/qr.png" alt="扫码打开大调转小调" width="128" /></a>
