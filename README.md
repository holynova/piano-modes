<p align="center">
  <img src="./assets/readme/hero-en.svg" width="100%" alt="Piano Modes — Flip familiar piano classics seamlessly between Major and Minor" />
</p>

<p align="center">
  <strong><a href="https://piano-modes.xiaosang.cc/">Open Live Demo</a></strong> ·
  <a href="https://github.com/holynova/piano-modes">GitHub</a> ·
  <a href="./README.zh-CN.md">中文说明</a> ·
  <code>v1.5.0</code>
</p>

> **Flip familiar piano classics seamlessly between Major and Minor.**
> Pick from 30 household-name melodies—Chinese folk favorites, viral game/festive tunes, and iconic classical hits (90 Yamaha C5 grand piano tracks)—and hear sunny tunes turn rainy and melancholic, or dark minor hits turn radiant, in real time.

## Watch *Happy Birthday* Auto-Morph (Inline with Sound)

Play directly below—the piece starts in sunny **C Major** (`0:00`), flips on the phrase downbeat into rainy **C Natural Minor** (`0:13`, flattening `E♭ · A♭ · B♭`), and shifts into midnight **C Harmonic Minor** (`0:20`) with live Yamaha C5 grand piano audio:

https://github.com/user-attachments/assets/aa7c1009-4d1c-42a5-a755-1959c2fa7de8

## Desktop & Mobile

<p align="center">
  <img src="./assets/screenshot.png" width="71%" alt="Piano Modes desktop studio playing Happy Birthday in C Major" />
  &nbsp;
  <img src="./assets/screenshot-mobile.png" width="23%" alt="Piano Modes mobile layout with floating song switcher and bottom transport controls" />
</p>

## How It Works

<p align="center">
  <img src="./assets/readme/how-it-works-en.svg" width="100%" alt="Three-stage pipeline: Human MIDI score to 3 parallel Yamaha C5 mode tracks to 65ms lockstep Web Audio crossfade" />
</p>

- **65 ms Lockstep Crossfade**: All 3 modes of each piece run in sample-accurate Web Audio sync—click a mode tab or press `1` / `2` / `3` mid-phrase with zero tempo hiccup.
- **Phrase-Synced Auto-Morph**: Hand-verified phrase cues appear as colored dots along the progress bar and flip automatically on musical breaths (toggle anytime).
- **Exact Key-Lane Alignment**: Dashed ghost bars show each note's original pitch beside the flattened key, popping cartoon faces, raindrops, clouds, and moons on altered strikes.
- **5 Global Timbres with Smart Per-Piece Defaults**: Switch live anytime between **Grand Piano** (Yamaha C5), **Chinese Guzheng**, **Chamber Strings**, **Mechanical Music Box**, and **8-Bit Chiptune** (or press `I`), while each piece automatically picks its most fitting default timbre.
- **Bilingual UI (EN / 中文) & Share Card**: Auto-detects browser language with one-click `EN / 中` switching; open the `Scale` chip to audition degrees (`♭3 · ♭6 · ♭7`), or export a localized 1080×1360 cartoon PNG share card with QR code.

## 30 Built-In Household-Name Pieces (90 Yamaha C5 Tracks)

| Category | Pieces | Modes Included |
| --- | --- | --- |
| **Everyday & Contrast Kings (6)** | *Happy Birthday*, *Twinkle Twinkle*, *Frère Jacques*, *Happy New Year*, *Wedding March*, *Funeral March* (ATEPP) | Major ↔ Minor |
| **Chinese Classics & Folk Favorites (5)** | *Jasmine Flower*, *Farewell (Songbie)*, *Colorful Clouds*, *Kangding Love Song*, *Auld Lang Syne* | Major ↔ Minor |
| **Games, Memes & Festive Marches (6)** | *Super Mario Bros.*, *Tetris (Korobeiniki)*, *Ievan Polkka*, *Jingle Bells*, *Ode to Joy*, *Radetzky March* | Major ↔ Minor |
| **Iconic Classical Hits (13)** | *Für Elise*, *Canon in D*, *Turkish March*, *Hungarian Dance No.5*, *Mountain King*, *Carmen Overture*, *Greensleeves*, *A Maiden's Prayer*, *Nocturne Op.9*, *Träumerei*, *Moonlight Sonata I*, *June: Barcarolle*, *La Campanella* | Major · Natural/Harmonic Minor / Phrygian |

## Local Development

```bash
pnpm install
pnpm run dev        # Start local dev server (http://localhost:5178)
pnpm run build      # Typecheck + production build into dist/
pnpm run deploy     # Build and deploy to Cloudflare Workers
```

Import any local piano MP3/WAV or MIDI file to automatically detect its key and render 3 synchronized mode tracks:

```bash
pnpm run import ~/Downloads/piano.mp3 --id my_song --title "My Song"
pnpm run build
```

## Scan on Mobile

<p align="center">
  <a href="https://piano-modes.xiaosang.cc/">
    <img src="./assets/qr.png" width="128" alt="Scan QR code to open Piano Modes on mobile" />
  </a>
</p>
