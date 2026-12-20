# Piano Modes · 大调转小调

An interactive cartoon piano studio that morphs 12 famous melodies seamlessly between Major, Natural Minor, and Harmonic Minor / Phrygian in real time—complete with Yamaha C5 concert grand audio, exact key-lane visualization, and phrase-synced automatic mode switching.

**[Open Live Demo](https://piano-modes.xiaosang.cc/)** · **[Mobile Demo Video (MP4)](https://piano-modes.xiaosang.cc/media/birthday-mobile-demo.mp4)** · **[GitHub](https://github.com/holynova/piano-modes)** · **[中文说明](README.zh-CN.md)** · `v1.0.0`

![Piano Modes desktop studio playing Happy Birthday in C Natural Minor](assets/screenshot.png)

## Mobile Demo — *Happy Birthday* Auto-Morph (30s with Audio)

Click the mobile preview below to watch the full 30-second recorded mobile walkthrough of *Happy Birthday* (`C Major` → `C Natural Minor` at `0:13` → `C Harmonic Minor` at `0:20`, rendered with Yamaha C5 grand piano audio):

<p align="center">
  <a href="https://piano-modes.xiaosang.cc/media/birthday-mobile-demo.mp4">
    <img src="assets/screenshot-mobile.png" alt="Mobile demo of Happy Birthday auto-morphing from C Major to C Natural Minor" width="290" />
  </a>
</p>

Local repository video file: [assets/birthday-mobile-demo.mp4](assets/birthday-mobile-demo.mp4)

## Highlights

- **Zero-Drift Seamless Mode Morphing**: All 3 modes of each piece play in sample-accurate Web Audio lockstep and crossfade in 65 ms—switch mid-phrase via buttons or keys `1` / `2` / `3` with no audio hiccup.
- **Phrase-Synced Auto-Morph (Default On)**: Hand-marked phrase boundaries automatically flip between sunny Major and cool Minor right on musical downbeats, shown as colored cue dots along the progress bar.
- **12 Classic Pieces (36 Yamaha C5 Tracks)**: Includes 4 authentic human concert recordings (Chopin *Nocturne Op. 9 No. 2* from MAESTRO, Horowitz *Träumerei* & Kempff *Für Elise* from ATEPP, *A Maiden's Prayer*) alongside *Happy Birthday*, *Twinkle Twinkle*, *Frère Jacques* (Mahler's D-minor funeral march), *Jingle Bells*, Mendelssohn's *Wedding March*, *Super Mario Bros.*, *Ode to Joy*, and *Canon in D*.
- **Exact Key-Lane Alignment & Animated Mood Mascots**: Non-overlapping piano key lanes show dashed ghost original notes next to shifted notes, popping out animated cartoon faces, raindrops, clouds, and crescent moons when altered notes hit the keys.
- **One-Click Share Card**: Generates a 1080×1360 cartoon PNG card with a live piano-roll snapshot, scale transformation bar, and scannable deep-link QR code.

## Local Development

```bash
pnpm install
pnpm run dev        # Start local dev server (http://localhost:5178)
pnpm run build      # Typecheck + production build into dist/
pnpm run deploy     # Build and deploy to Cloudflare Workers
```

### Import Your Own Piano Audio or MIDI

```bash
pnpm run import ~/Downloads/piano.mp3 --id my_song --title "My Song"
pnpm run build
```

## Mobile Quick Access

<a href="https://piano-modes.xiaosang.cc/"><img src="assets/qr.png" alt="Scan to open Piano Modes on mobile" width="128" /></a>
