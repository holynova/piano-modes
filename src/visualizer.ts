import type { ModeSpec, ModeTheme, PieceTimeline } from './types';

interface KeyRect {
  midi: number;
  black: boolean;
  x: number;
  w: number;
  laneX: number;
  laneW: number;
}

interface PopParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

type StickerKind = 'face' | 'drop' | 'cloud' | 'moon' | 'star';

interface PopSticker {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
  theme: ModeTheme;
  kind: StickerKind;
  scale: number;
}

const MIN_MIDI = 29; // F1
const MAX_MIDI = 103; // G7
const LOOKAHEAD = 3.0;
const BLACK_PCS = new Set([1, 3, 6, 8, 10]);

const INK = '#2b2438';
const MORPH_MS = 400;

function easeOutCubic(t: number): number {
  const k = Math.max(0, Math.min(1, t));
  return 1 - (1 - k) * (1 - k) * (1 - k);
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  if (t <= 0) return hexA;
  if (t >= 1) return hexB;
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

const MODE_PALETTE: Record<ModeTheme, { fill: string; light: string; glow: string; bgTop: string; bgBot: string }> = {
  major: {
    fill: '#ffae2b',
    light: '#ffe08a',
    glow: 'rgba(255, 174, 43, 0.35)',
    bgTop: '#fffbf0',
    bgBot: '#fff2d2'
  },
  minor: {
    fill: '#4a8df8',
    light: '#a8cbff',
    glow: 'rgba(74, 141, 248, 0.32)',
    bgTop: '#f2f8ff',
    bgBot: '#dbeafe'
  },
  harmonic: {
    fill: '#6e62e8',
    light: '#b8b1ff',
    glow: 'rgba(110, 98, 232, 0.32)',
    bgTop: '#f4f3ff',
    bgBot: '#e3dfff'
  }
};

export class PianoStage {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private keys: KeyRect[] = [];
  private keyMap = new Map<number, KeyRect>();
  private w = 880;
  private h = 380;
  private dpr = 1;
  private whiteW = 20;
  private kbH = 92;
  private kbTop = 288;

  private timeline: PieceTimeline | null = null;
  private maxNoteDur = 2.0;
  private modeIndex = 0;
  private prevModeIndex = 0;
  private mode: ModeSpec | null = null;
  private prevTheme: ModeTheme = 'major';
  private morphStartMs = -9999;
  private tonicPc = 0;

  private backdropCanvas: HTMLCanvasElement | null = null;
  private backdropTheme: ModeTheme | null = null;
  private backdropDirty = true;
  private needsRedraw = true;
  private lastFrameMs = 0;

  private particles: PopParticle[] = [];
  private stickers: PopSticker[] = [];
  private lastStickerByMidi = new Map<number, number>();
  private stickerSeq = 0;
  private lastTime = -1;
  private flash: { midi: number; until: number } | null = null;
  private onKeyPress: (midi: number) => void;
  private ro: ResizeObserver;

  constructor(canvas: HTMLCanvasElement, onKeyPress: (midi: number) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.onKeyPress = onKeyPress;

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    canvas.addEventListener('pointerdown', (e) => this.handlePointer(e));
  }

  public setPiece(timeline: PieceTimeline, tonicPc: number, modeIndex: number, mode: ModeSpec) {
    this.timeline = timeline;
    let maxD = 1.0;
    for (let i = 0; i < timeline.notes.length; i++) {
      const d = timeline.notes[i].end - timeline.notes[i].start;
      if (d > maxD) maxD = d;
    }
    this.maxNoteDur = maxD;
    this.tonicPc = tonicPc;
    this.particles = [];
    this.stickers = [];
    this.lastStickerByMidi.clear();
    this.lastTime = -1;
    this.modeIndex = modeIndex;
    this.prevModeIndex = modeIndex;
    this.mode = mode;
    this.prevTheme = mode.theme;
    this.morphStartMs = -9999;
    this.backdropDirty = true;
    this.needsRedraw = true;
  }

  public setMode(modeIndex: number, mode: ModeSpec) {
    if (this.mode && (modeIndex !== this.modeIndex || mode.theme !== this.mode.theme)) {
      this.prevModeIndex = this.modeIndex;
      this.prevTheme = this.mode.theme;
      this.morphStartMs = performance.now();
    } else if (!this.mode) {
      this.prevModeIndex = modeIndex;
      this.prevTheme = mode.theme;
      this.morphStartMs = -9999;
    }
    this.modeIndex = modeIndex;
    this.mode = mode;
    this.backdropDirty = true;
    this.needsRedraw = true;
  }

  public markDirty() {
    this.needsRedraw = true;
  }

  public flashKey(midi: number, ms = 300) {
    this.flash = { midi, until: performance.now() + ms };
    this.needsRedraw = true;
    const k = this.keyMap.get(midi);
    if (k) {
      const theme = this.mode?.theme ?? 'major';
      const palette = MODE_PALETTE[theme];
      this.spawnPop(k.laneX + k.laneW / 2, this.kbTop, palette.fill, 5);
      this.spawnSticker(k.laneX + k.laneW / 2, this.kbTop, theme, midi, true);
    }
  }

  public destroy() {
    this.ro.disconnect();
  }

  private resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(300, rect.width);
    this.h = Math.max(220, rect.height);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.layoutKeys();
    this.backdropDirty = true;
    this.needsRedraw = true;
  }

  private drawBackdropTo(ctx: CanvasRenderingContext2D, bgTop: string, bgBot: string) {
    const W = this.w;
    const kbTop = this.kbTop;

    const bgGrad = ctx.createLinearGradient(0, 0, 0, kbTop);
    bgGrad.addColorStop(0, bgTop);
    bgGrad.addColorStop(1, bgBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, kbTop);

    // Subtle vertical key-lane bands
    ctx.fillStyle = 'rgba(43, 36, 56, 0.045)';
    for (const k of this.keys) {
      if (k.black) {
        ctx.fillRect(k.laneX, 0, k.laneW, kbTop);
      }
    }
    ctx.strokeStyle = 'rgba(43, 36, 56, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const k of this.keys) {
      if (!k.black && k.midi % 12 === 0) {
        ctx.moveTo(k.x, 0);
        ctx.lineTo(k.x, kbTop);
      }
    }
    ctx.stroke();

    // Soft dashed horizontal beat reference lines
    ctx.save();
    ctx.strokeStyle = 'rgba(43, 36, 56, 0.06)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let s = 1; s <= 2; s++) {
      const y = kbTop - (s / LOOKAHEAD) * kbTop;
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  private ensureBackdropCache(theme: ModeTheme) {
    const pw = Math.round(this.w * this.dpr);
    const ph = Math.max(1, Math.round(this.kbTop * this.dpr));
    if (!this.backdropCanvas) {
      this.backdropCanvas = document.createElement('canvas');
    }
    if (!this.backdropDirty && this.backdropTheme === theme && this.backdropCanvas.width === pw && this.backdropCanvas.height === ph) {
      return;
    }
    this.backdropCanvas.width = pw;
    this.backdropCanvas.height = ph;
    const bctx = this.backdropCanvas.getContext('2d');
    if (!bctx) return;
    bctx.save();
    bctx.scale(this.dpr, this.dpr);
    const pal = MODE_PALETTE[theme];
    this.drawBackdropTo(bctx, pal.bgTop, pal.bgBot);
    bctx.restore();
    this.backdropTheme = theme;
    this.backdropDirty = false;
  }

  private layoutKeys() {
    this.keys = [];
    this.keyMap.clear();

    let whites = 0;
    for (let m = MIN_MIDI; m <= MAX_MIDI; m++) {
      if (!BLACK_PCS.has(m % 12)) whites++;
    }
    const ww = this.w / whites;
    const bw = ww * 0.62;
    this.whiteW = ww;

    // Preserve authentic ~5.6:1 grand-piano white-key proportions so keys never stretch tall on mobile
    const proportionalKbH = Math.round(ww * 5.6);
    this.kbH = Math.max(46, Math.min(Math.round(this.h * 0.27), proportionalKbH));
    this.kbTop = this.h - this.kbH;

    // Give every white and black key an identical, generous falling-note width
    // centered on the key itself so D/G/A notes are never squeezed thin by neighbor black keys.
    const uniformNoteW = Math.max(5, bw);

    let wi = 0;
    for (let m = MIN_MIDI; m <= MAX_MIDI; m++) {
      const pc = m % 12;
      if (!BLACK_PCS.has(pc)) {
        const x = wi * ww;
        const laneX = x + (ww - uniformNoteW) / 2;
        const k: KeyRect = { midi: m, black: false, x, w: ww, laneX, laneW: uniformNoteW };
        this.keys.push(k);
        this.keyMap.set(m, k);
        wi++;
      } else {
        const bias = pc === 1 || pc === 6 ? -0.05 : pc === 3 || pc === 10 ? 0.05 : 0;
        const x = wi * ww - bw / 2 + bias * ww;
        const laneX = x + (bw - uniformNoteW) / 2;
        const k: KeyRect = { midi: m, black: true, x, w: bw, laneX, laneW: uniformNoteW };
        this.keys.push(k);
        this.keyMap.set(m, k);
      }
    }
  }

  private handlePointer(ev: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    if (y < this.kbTop - 4) return;

    const blackH = this.kbH * 0.62;
    if (y <= this.kbTop + blackH) {
      for (const k of this.keys) {
        if (k.black && x >= k.x && x <= k.x + k.w) {
          this.flashKey(k.midi);
          this.onKeyPress(k.midi);
          return;
        }
      }
    }
    for (const k of this.keys) {
      if (!k.black && x >= k.x && x <= k.x + k.w) {
        this.flashKey(k.midi);
        this.onKeyPress(k.midi);
        return;
      }
    }
  }

  private spawnPop(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * (0.15 + Math.random() * 0.7);
      const spd = 34 + Math.random() * 72;
      this.particles.push({
        x,
        y: y - 2,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.36 + Math.random() * 0.24,
        color,
        size: 2 + Math.random() * 2.2
      });
    }
    if (this.particles.length > 80) {
      this.particles.splice(0, this.particles.length - 80);
    }
  }

  /**
   * Pop an expressive cartoon character out of the struck piano key to celebrate/highlight
   * mode-altered notes (crying blue faces / raindrops / clouds in Natural Minor, cool moonlit
   * faces / moons / stars in Harmonic Minor, laughing sun faces / stars in Major).
   */
  private spawnSticker(x: number, y: number, theme: ModeTheme, midi: number, force = false) {
    const now = performance.now();
    const prev = this.lastStickerByMidi.get(midi) ?? 0;
    if (!force && now - prev < 180) return;
    this.lastStickerByMidi.set(midi, now);

    const pools: Record<ModeTheme, StickerKind[]> = {
      minor: ['face', 'drop', 'cloud', 'face', 'drop'],
      harmonic: ['face', 'moon', 'star', 'face', 'moon'],
      major: ['face', 'star', 'face']
    };
    const pool = pools[theme];
    const kind = pool[this.stickerSeq++ % pool.length];
    const baseScale = this.w < 520 ? 0.85 : 1.05;

    this.stickers.push({
      x: Math.max(22, Math.min(this.w - 22, x)),
      y: y - 10,
      vx: (Math.random() - 0.5) * 46,
      vy: -(96 + Math.random() * 48),
      rot: (Math.random() - 0.5) * 0.22,
      vrot: (Math.random() - 0.5) * 1.1,
      life: 0,
      maxLife: 0.95 + Math.random() * 0.25,
      theme,
      kind,
      scale: baseScale * (kind === 'face' ? 1.08 : 0.94)
    });

    if (this.stickers.length > 14) {
      this.stickers.splice(0, this.stickers.length - 14);
    }
  }

  private drawSticker(ctx: CanvasRenderingContext2D, st: PopSticker) {
    const p = st.life / st.maxLife;
    // Elastic pop-in then gentle float-fade out
    const popIn = p < 0.16 ? 0.4 + (p / 0.16) * 0.78 : p < 0.28 ? 1.18 - ((p - 0.16) / 0.12) * 0.18 : 1.0;
    const alpha = p > 0.62 ? Math.max(0, 1 - (p - 0.62) / 0.38) : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(st.x, st.y);
    ctx.rotate(st.rot);
    ctx.scale(st.scale * popIn, st.scale * popIn);

    ctx.strokeStyle = INK;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (st.kind === 'face') {
      if (st.theme === 'minor') {
        // Cute teary sad blue face popping from the minor key!
        ctx.fillStyle = '#a8cbff';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Worried brows
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-6.5, -4);
        ctx.lineTo(-3.2, -5.2);
        ctx.moveTo(6.5, -4);
        ctx.lineTo(3.2, -5.2);
        ctx.stroke();

        // Eyes
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(-4.2, -1, 1.7, 0, Math.PI * 2);
        ctx.arc(4.2, -1, 1.7, 0, Math.PI * 2);
        ctx.fill();

        // Blue teardrop
        ctx.fillStyle = '#4a8df8';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(6.6, 1.2);
        ctx.quadraticCurveTo(8.5, 4.2, 6.6, 5.4);
        ctx.quadraticCurveTo(4.7, 4.2, 6.6, 1.2);
        ctx.fill();
        ctx.stroke();

        // Sad pout
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.arc(0, 6.5, 3.6, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();
      } else if (st.theme === 'harmonic') {
        // Cool mysterious indigo moonlit face
        ctx.fillStyle = '#d8d3ff';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Half-lidded cool eyes
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(-4.3, -1, 2.2, 0, Math.PI);
        ctx.arc(4.3, -1, 2.2, 0, Math.PI);
        ctx.fill();
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(-7, -1);
        ctx.lineTo(-1.8, -1);
        ctx.moveTo(1.8, -1);
        ctx.lineTo(7, -1);
        ctx.stroke();

        // Tiny crescent forehead mark
        ctx.fillStyle = '#6e62e8';
        ctx.beginPath();
        ctx.arc(0, -6.5, 2.1, 0.3, Math.PI * 1.6);
        ctx.fill();

        // Dramatic smirk
        ctx.beginPath();
        ctx.moveTo(-3, 4.6);
        ctx.quadraticCurveTo(0.8, 5.4, 3.4, 3.6);
        ctx.stroke();
      } else {
        // Joyful laughing sunny face (when Minor -> Major!)
        ctx.fillStyle = '#ffd15c';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 130, 130, 0.75)';
        ctx.beginPath();
        ctx.ellipse(-6.2, 1.8, 2.1, 1.2, 0, 0, Math.PI * 2);
        ctx.ellipse(6.2, 1.8, 2.1, 1.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(-4.2, -1.2, 2.1, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(4.2, -1.2, 2.1, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();

        ctx.fillStyle = '#ff736a';
        ctx.beginPath();
        ctx.moveTo(-4, 2.2);
        ctx.bezierCurveTo(-2.8, 5.8, 2.8, 5.8, 4, 2.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (st.kind === 'drop') {
      // Glossy cartoon raindrop
      ctx.fillStyle = '#4a8df8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -10.5);
      ctx.bezierCurveTo(7.5, -1, 7.5, 8.5, 0, 9.5);
      ctx.bezierCurveTo(-7.5, 8.5, -7.5, -1, 0, -10.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(-2.3, 1.5, 1.4, 2.8, -0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (st.kind === 'cloud') {
      // Cute brooding mini raincloud
      ctx.fillStyle = '#dcebff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(-5.5, 1, 5.5, Math.PI * 0.5, Math.PI * 1.55);
      ctx.arc(0, -2.5, 6.5, Math.PI * 1.05, Math.PI * 1.95);
      ctx.arc(6.5, 1, 5, Math.PI * 1.45, Math.PI * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Tiny worried eyes on cloud
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-2.5, 1, 1.2, 0, Math.PI * 2);
      ctx.arc(2.8, 1, 1.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (st.kind === 'moon') {
      // Glowing indigo crescent moon
      ctx.fillStyle = '#b8b1ff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0.55, Math.PI * 1.82);
      ctx.quadraticCurveTo(-2, -1, 8.2, 4.9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // 4-point cartoon sparkle star
      ctx.fillStyle = st.theme === 'major' ? '#ffae2b' : '#6e62e8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? 10 : 4;
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  public render(time: number, playing = false, frameNowMs = performance.now()) {
    const rawMorph = this.morphStartMs > 0 ? Math.min(1, (frameNowMs - this.morphStartMs) / MORPH_MS) : 1;
    const isMorphing = rawMorph < 1;
    const hasFlash = Boolean(this.flash && frameNowMs < this.flash.until);
    if (this.flash && !hasFlash) {
      this.flash = null;
      this.needsRedraw = true;
    }

    // Skip redundant redraws when completely idle & paused
    if (!playing && !isMorphing && !hasFlash && !this.particles.length && !this.stickers.length && !this.needsRedraw && Math.abs(time - this.lastTime) < 0.0005) {
      this.lastFrameMs = frameNowMs;
      return;
    }
    this.needsRedraw = false;

    const dt = this.lastFrameMs > 0 ? Math.min(0.05, Math.max(0.001, (frameNowMs - this.lastFrameMs) / 1000)) : 1 / 60;
    this.lastFrameMs = frameNowMs;

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    const W = this.w;
    const H = this.h;
    const kbTop = this.kbTop;
    const kbH = this.kbH;
    const theme = this.mode?.theme ?? 'major';
    const morph = easeOutCubic(rawMorph);
    const prevPal = MODE_PALETTE[this.prevTheme];
    const nextPal = MODE_PALETTE[theme];
    const palette =
      morph >= 1
        ? nextPal
        : {
            fill: lerpHex(prevPal.fill, nextPal.fill, morph),
            light: lerpHex(prevPal.light, nextPal.light, morph),
            glow: nextPal.glow,
            bgTop: lerpHex(prevPal.bgTop, nextPal.bgTop, morph),
            bgBot: lerpHex(prevPal.bgBot, nextPal.bgBot, morph)
          };

    // 1. Cozy illustrated sky-paper roll backdrop (cached offscreen when settled)
    if (morph >= 1) {
      this.ensureBackdropCache(theme);
      if (this.backdropCanvas) {
        ctx.drawImage(this.backdropCanvas, 0, 0, W, kbTop);
      } else {
        this.drawBackdropTo(ctx, palette.bgTop, palette.bgBot);
      }
    } else {
      this.drawBackdropTo(ctx, palette.bgTop, palette.bgBot);
    }

    // 2. Falling cartoon jelly-bean note capsules + active keys
    // Binary-search first potentially visible note: O(log N + visible) instead of scanning from 0!
    const active = new Map<number, boolean>();
    if (this.timeline) {
      const notes = this.timeline.notes;
      const winEnd = time + LOOKAHEAD;
      const searchStart = time - this.maxNoteDur - 0.1;
      let lo = 0;
      let hi = notes.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (notes[mid].start < searchStart) lo = mid + 1;
        else hi = mid;
      }

      interface VisibleNote {
        key: KeyRect;
        drawX: number;
        origKey: KeyRect | undefined;
        yTop: number;
        yBot: number;
        barH: number;
        altered: boolean;
        wasAltered: boolean;
        ghostAlpha: number;
        fillColor: string;
        strokeWidth: number;
        sounding: boolean;
      }
      const visible: VisibleNote[] = [];

      for (let i = lo; i < notes.length; i++) {
        const n = notes[i];
        if (n.start > winEnd) break;
        if (n.end < time - 0.06) continue;

        const pitch = n.modePitches[this.modeIndex] ?? n.origPitch;
        const prevPitch = n.modePitches[this.prevModeIndex] ?? n.origPitch;
        const altered = pitch !== n.origPitch;
        const wasAltered = prevPitch !== n.origPitch;
        const key = this.keyMap.get(pitch);
        if (!key) continue;
        const prevKey = this.keyMap.get(prevPitch);
        const drawX = prevKey && morph < 1 ? prevKey.laneX + (key.laneX - prevKey.laneX) * morph : key.laneX;

        const yBot = Math.min(kbTop, kbTop - ((n.start - time) / LOOKAHEAD) * kbTop);
        const yTop = Math.max(-8, kbTop - ((n.end - time) / LOOKAHEAD) * kbTop);
        const barH = Math.max(6, yBot - yTop);
        const sounding = n.start <= time && n.end >= time;

        if (sounding && (!active.has(pitch) || altered)) {
          active.set(pitch, altered);
        }

        // Trigger sparks & lively cartoon character pop-ups when altered notes strike the keys!
        if (playing && this.lastTime >= 0 && n.start > this.lastTime && n.start <= time) {
          const cx = key.laneX + key.laneW / 2;
          this.spawnPop(cx, kbTop, altered ? palette.fill : '#7b7494', altered ? 5 : 2);
          if (altered) {
            this.spawnSticker(cx, kbTop, theme, pitch);
          }
        }

        const prevNeutral = prevKey?.black ? '#675e85' : '#8c84a8';
        const nextNeutral = key.black ? '#675e85' : '#8c84a8';
        const fromColor = wasAltered ? (sounding ? prevPal.light : prevPal.fill) : (sounding ? '#ffffff' : prevNeutral);
        const toColor = altered ? (sounding ? nextPal.light : nextPal.fill) : (sounding ? '#ffffff' : nextNeutral);
        const fillColor = morph < 1 ? lerpHex(fromColor, toColor, morph) : toColor;
        const ghostAlpha = altered && wasAltered ? 1 : altered ? morph : wasAltered ? 1 - morph : 0;

        visible.push({
          key,
          drawX,
          origKey: ghostAlpha > 0.02 ? this.keyMap.get(n.origPitch) : undefined,
          yTop,
          yBot,
          barH,
          altered,
          wasAltered,
          ghostAlpha,
          fillColor,
          strokeWidth: altered ? 1.6 : 1.3,
          sounding
        });
      }

      // Pass 1: Dashed original-pitch ghosts + shift connector (fades smoothly during mode morph)
      for (const vn of visible) {
        if (vn.ghostAlpha <= 0.02 || !vn.origKey) continue;
        const gx = vn.origKey.laneX + 0.6;
        const gw = Math.max(4.5, vn.origKey.laneW - 1.2);
        ctx.save();
        ctx.globalAlpha = vn.ghostAlpha;
        ctx.fillStyle = 'rgba(43, 36, 56, 0.07)';
        ctx.strokeStyle = 'rgba(43, 36, 56, 0.34)';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1.25;
        this.roundRect(ctx, gx, vn.yTop, gw, vn.barH, Math.min(4.5, gw / 2));
        ctx.fill();
        ctx.stroke();

        const cy = Math.min(kbTop - 4, Math.max(5, vn.yBot - Math.min(9, vn.barH / 2)));
        ctx.setLineDash([]);
        ctx.strokeStyle = palette.fill;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(vn.origKey.laneX + vn.origKey.laneW / 2, cy);
        ctx.lineTo(vn.drawX + vn.key.laneW / 2, cy);
        ctx.stroke();
        ctx.restore();
      }

      // Pass 2 & 3: Solid notes (white keys first, black keys on top — zero per-note save/restore overhead)
      ctx.strokeStyle = INK;
      const drawNoteBar = (vn: VisibleNote) => {
        const pad = 0.6;
        const bx = vn.drawX + pad;
        const bw = Math.max(4.5, vn.key.laneW - pad * 2);
        const radius = Math.min(5, bw / 2);

        ctx.fillStyle = vn.fillColor;
        ctx.lineWidth = vn.strokeWidth;
        this.roundRect(ctx, bx, vn.yTop, bw, vn.barH, radius);
        ctx.fill();
        ctx.stroke();

        if (vn.barH >= 12 && bw >= 6) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          this.roundRect(ctx, bx + 1.8, vn.yTop + 2.2, Math.max(2, bw * 0.28), Math.min(8, vn.barH - 5), 2);
          ctx.fill();
        }
      };

      for (const vn of visible) {
        if (!vn.key.black) drawNoteBar(vn);
      }
      for (const vn of visible) {
        if (vn.key.black) drawNoteBar(vn);
      }
    }

    if (hasFlash && this.flash) {
      active.set(this.flash.midi, true);
    }

    // 4. Update & draw tiny pop bubbles + expressive jumping cartoon stickers (using real display dt!)
    if (this.particles.length) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        const a = 1 - p.life / p.maxLife;
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a + 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    for (let i = this.stickers.length - 1; i >= 0; i--) {
      const st = this.stickers[i];
      st.life += dt;
      if (st.life >= st.maxLife) {
        this.stickers.splice(i, 1);
        continue;
      }
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      st.vy += 155 * dt; // Gentle buoyant hop arc
      st.rot += st.vrot * dt;
      this.drawSticker(ctx, st);
    }

    // 5. Bold storybook ink rail between waterfall & keyboard
    ctx.fillStyle = INK;
    ctx.fillRect(0, kbTop - 2.5, W, 3);

    const alteredPcs = new Set<number>();
    if (this.mode) {
      for (const [rel, delta] of Object.entries(this.mode.shiftMap)) {
        alteredPcs.add((this.tonicPc + Number(rel) + delta + 12) % 12);
      }
    }

    // 6. Proportional illustrated cartoon piano keyboard
    ctx.fillStyle = INK;
    ctx.fillRect(0, kbTop, W, kbH);

    const showOctaveLabels = this.whiteW >= 13 && kbH >= 64;
    const lipH = Math.max(2.5, Math.min(4.5, kbH * 0.05));

    // White keys
    for (const k of this.keys) {
      if (k.black) continue;
      const isAct = active.has(k.midi);
      const isAlt = active.get(k.midi) === true;
      const pc = k.midi % 12;
      const press = isAct ? Math.min(3.5, kbH * 0.05) : 0;

      ctx.fillStyle = isAct ? (isAlt ? palette.fill : palette.light) : '#fffdf8';
      this.roundRect(ctx, k.x + 0.6, kbTop + press, k.w - 1.2, kbH - 1.6 - press, Math.min(3, k.w * 0.25));
      ctx.fill();

      if (!isAct) {
        ctx.fillStyle = '#e7dfd0';
        ctx.fillRect(k.x + 1, H - lipH - 1.5, k.w - 2, lipH);
      }

      ctx.strokeStyle = INK;
      ctx.lineWidth = this.whiteW < 10 ? 0.95 : 1.25;
      this.roundRect(ctx, k.x + 0.6, kbTop + press, k.w - 1.2, kbH - 1.6 - press, Math.min(3, k.w * 0.25));
      ctx.stroke();

      if (alteredPcs.has(pc)) {
        ctx.fillStyle = isAct ? INK : palette.fill;
        this.roundRect(ctx, k.x + k.w * 0.22, H - lipH - 5, k.w * 0.56, Math.max(2.5, Math.min(4, kbH * 0.055)), 1.5);
        ctx.fill();
      } else if (pc === this.tonicPc) {
        ctx.fillStyle = isAct ? INK : 'rgba(43, 36, 56, 0.35)';
        ctx.beginPath();
        ctx.arc(k.x + k.w / 2, H - lipH - 3.5, Math.max(1.4, Math.min(2.2, k.w * 0.14)), 0, Math.PI * 2);
        ctx.fill();
      }

      if (showOctaveLabels && pc === 0) {
        ctx.fillStyle = isAct ? INK : 'rgba(43, 36, 56, 0.45)';
        ctx.font = '700 9px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`C${Math.floor(k.midi / 12) - 1}`, k.x + k.w / 2, H - lipH - 9);
      }
    }

    // Black keys
    const blackH = kbH * 0.62;
    for (const k of this.keys) {
      if (!k.black) continue;
      const isAct = active.has(k.midi);
      const isAlt = active.get(k.midi) === true;
      const pc = k.midi % 12;
      const press = isAct ? Math.min(2.5, kbH * 0.04) : 0;

      ctx.fillStyle = isAct ? (isAlt ? palette.fill : palette.light) : '#352e47';
      this.roundRect(ctx, k.x, kbTop + press, k.w, blackH - press, Math.min(2.6, k.w * 0.3));
      ctx.fill();

      if (!isAct && k.w >= 6) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(k.x + 1.5, kbTop + 2.5, Math.max(1.5, k.w * 0.25), Math.max(4, blackH - 10));
      }

      ctx.strokeStyle = INK;
      ctx.lineWidth = this.whiteW < 10 ? 0.95 : 1.35;
      this.roundRect(ctx, k.x, kbTop + press, k.w, blackH - press, Math.min(2.6, k.w * 0.3));
      ctx.stroke();

      if (alteredPcs.has(pc)) {
        ctx.fillStyle = isAct ? INK : palette.fill;
        this.roundRect(ctx, k.x + k.w * 0.2, kbTop + blackH - Math.max(4.5, blackH * 0.12), k.w * 0.6, Math.max(2.2, Math.min(3.5, blackH * 0.07)), 1.2);
        ctx.fill();
      }
    }

    this.lastTime = time;
    ctx.restore();
  }

  private roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
}
