import type { Piece } from './types';

interface LoadedAudio {
  buffers: AudioBuffer[];
  duration: number;
}

/**
 * Sample-accurate multi-mode Yamaha C5 grand piano player.
 * Plays all 3 mode renders in parallel lockstep and crossfades in 65ms on mode switch.
 */
export class PianoEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private cache = new Map<string, LoadedAudio>();
  private loadingId: string | null = null;

  private pieceId: string | null = null;
  private modeIndex = 0;
  private sources: AudioBufferSourceNode[] = [];
  private gains: GainNode[] = [];

  private playing = false;
  private startCtxTime = 0;
  private visualAnchorMs = 0;
  private offset = 0;
  private duration = 0;
  private onEndedCb: (() => void) | null = null;

  public onEnded(cb: () => void) {
    this.onEndedCb = cb;
  }

  private ensureCtx(): AudioContext {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.92;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public async load(piece: Piece): Promise<void> {
    this.stop();
    this.pieceId = piece.id;
    this.duration = piece.duration;
    this.offset = 0;
    if (this.cache.has(piece.id)) return;

    this.loadingId = piece.id;
    const ctx = this.ensureCtx();
    const buffers = await Promise.all(
      piece.modes.map(async (mode) => {
        const res = await fetch(`/${mode.audio}`);
        if (!res.ok) throw new Error(`Failed to load ${mode.audio}`);
        return ctx.decodeAudioData(await res.arrayBuffer());
      })
    );
    this.cache.set(piece.id, { buffers, duration: buffers[0]?.duration ?? piece.duration });
    if (this.loadingId === piece.id) this.loadingId = null;
  }

  public isLoaded(id: string): boolean {
    return this.cache.has(id);
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public getTime(): number {
    if (!this.playing || !this.ctx) return this.offset;
    const t = this.offset + Math.max(0, this.ctx.currentTime - this.startCtxTime);
    if (this.duration > 0 && t >= this.duration) {
      this.stop();
      this.onEndedCb?.();
      return 0;
    }
    return t;
  }

  /**
   * Smooth display-refresh-locked playback clock for 60Hz/120Hz waterfall animation.
   * AudioContext.currentTime updates in discrete hardware audio quanta (~10–21ms), which causes
   * visible staircase micro-stutter on smooth displays. We drive animation from rAF's monotonic
   * display timestamp and phase-lock (PLL) gently to AudioContext.currentTime (< 2ms accuracy).
   */
  public getVisualTime(frameNowMs: number): number {
    if (!this.playing || !this.ctx) return this.offset;
    const audioTime = this.offset + Math.max(0, this.ctx.currentTime - this.startCtxTime);
    if (this.duration > 0 && audioTime >= this.duration) {
      this.stop();
      this.onEndedCb?.();
      return 0;
    }

    let smooth = this.offset + Math.max(0, (frameNowMs - this.visualAnchorMs) / 1000);
    const drift = audioTime - smooth;
    if (Math.abs(drift) > 0.08) {
      // Tab resumed or audio buffer jumped — resync anchor cleanly
      this.visualAnchorMs = frameNowMs - Math.max(0, audioTime - this.offset) * 1000;
      smooth = audioTime;
    } else if (Math.abs(drift) > 0.002) {
      // Gentle phase-locked drift correction (~5% per frame) — imperceptible, zero jitter
      this.visualAnchorMs -= drift * 1000 * 0.05;
      smooth = this.offset + Math.max(0, (frameNowMs - this.visualAnchorMs) / 1000);
    }
    return Math.min(this.duration > 0 ? this.duration : smooth, Math.max(0, smooth));
  }

  public setMode(index: number) {
    this.modeIndex = index;
    if (!this.playing || !this.ctx || !this.gains.length) return;
    const now = this.ctx.currentTime;
    this.gains.forEach((g, i) => {
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(i === index ? 1 : 0, now + 0.065);
    });
  }

  public play(atSec?: number) {
    if (!this.pieceId) return;
    const loaded = this.cache.get(this.pieceId);
    if (!loaded) return;

    const ctx = this.ensureCtx();
    this.clearSources();

    const pos = Math.max(0, Math.min(loaded.duration - 0.05, atSec ?? this.offset));
    const startAt = ctx.currentTime + 0.02;

    this.sources = [];
    this.gains = [];
    loaded.buffers.forEach((buf, i) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, startAt);
      gain.gain.linearRampToValueAtTime(i === this.modeIndex ? 1 : 0, startAt + 0.025);
      src.connect(gain).connect(this.master!);
      src.start(startAt, pos);
      this.sources.push(src);
      this.gains.push(gain);
    });

    this.offset = pos;
    this.startCtxTime = startAt;
    this.visualAnchorMs = performance.now() + (startAt - ctx.currentTime) * 1000;
    this.duration = loaded.duration;
    this.playing = true;
  }

  public pause() {
    if (!this.playing) return;
    this.offset = this.getTime();
    this.clearSources();
    this.playing = false;
  }

  public stop() {
    this.clearSources();
    this.playing = false;
    this.offset = 0;
  }

  public seek(sec: number) {
    const pos = Math.max(0, Math.min(Math.max(0, this.duration - 0.05), sec));
    if (this.playing) this.play(pos);
    else this.offset = pos;
  }

  private clearSources() {
    const now = this.ctx?.currentTime ?? 0;
    this.gains.forEach((g) => {
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(g.gain.value, now);
        g.gain.linearRampToValueAtTime(0, now + 0.02);
      } catch {
        // ignore
      }
    });
    const stale = this.sources;
    this.sources = [];
    this.gains = [];
    window.setTimeout(() => {
      stale.forEach((s) => {
        try {
          s.stop();
          s.disconnect();
        } catch {
          // ignore
        }
      });
    }, 30);
  }

  /** Warm acoustic preview note for keyboard clicks and 7-note scale audition. */
  public previewNote(midi: number, durationSec = 0.6, gainLevel = 0.18, delaySec = 0) {
    const ctx = this.ensureCtx();
    const now = ctx.currentTime + delaySec;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);

    const out = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3400, freq * 6), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(440, freq * 1.8), now + durationSec);

    const partials: Array<[OscillatorType, number, number]> = [
      ['triangle', 1, 1],
      ['sine', 2, 0.28],
      ['sine', 3, 0.08]
    ];
    partials.forEach(([type, mult, amp]) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * mult, now);
      g.gain.setValueAtTime(amp, now);
      osc.connect(g).connect(filter);
      osc.start(now);
      osc.stop(now + durationSec + 0.35);
    });

    out.gain.setValueAtTime(0.0001, now);
    out.gain.linearRampToValueAtTime(gainLevel, now + 0.01);
    out.gain.exponentialRampToValueAtTime(gainLevel * 0.4, now + Math.min(0.2, durationSec * 0.45));
    out.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.3);
    filter.connect(out).connect(this.master!);
  }

  public previewScale(tonicMidi: number, semitones: number[], onStep?: (index: number) => void) {
    const steps = [...semitones, 12];
    steps.forEach((semi, idx) => {
      const delay = idx * 0.2;
      this.previewNote(tonicMidi + semi, idx === steps.length - 1 ? 0.9 : 0.4, 0.18, delay);
      if (onStep) window.setTimeout(() => onStep(idx), delay * 1000);
    });
    const chordDelay = steps.length * 0.2 + 0.14;
    [0, semitones[2], semitones[4], 12].forEach((semi, i) => {
      this.previewNote(tonicMidi + semi, 1.15, 0.12, chordDelay + i * 0.022);
    });
    if (onStep) window.setTimeout(() => onStep(-1), (chordDelay + 0.85) * 1000);
  }
}
