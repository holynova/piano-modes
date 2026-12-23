import { InstrumentSynth } from './instruments';
import type { InstrumentId, Piece, PieceTimeline } from './types';

interface LoadedAudio {
  buffers: AudioBuffer[];
  duration: number;
}

const SYNTH_LOOKAHEAD_SEC = 0.14;
const SYNTH_TICK_MS = 25;

/**
 * Hybrid multi-mode & multi-instrument audio engine.
 * - 'piano': Sample-accurate Yamaha C5 studio recordings with 65ms lockstep mode crossfade.
 * - 'guzheng' | 'strings' | 'musicbox' | 'chiptune': Real-time expressive Web Audio synthesis
 *   driven directly by each piece's human-performance timeline, supporting instant mid-phrase
 *   mode morphing and seamless live instrument switching at the exact same playback timestamp.
 */
export class PianoEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private synth: InstrumentSynth | null = null;
  private cache = new Map<string, LoadedAudio>();
  private loadingPromise = new Map<string, Promise<void>>();

  private piece: Piece | null = null;
  private timeline: PieceTimeline | null = null;
  private instrument: InstrumentId = 'piano';
  private modeIndex = 0;

  private sources: AudioBufferSourceNode[] = [];
  private gains: GainNode[] = [];
  private synthTimer: number | null = null;
  private nextNoteIdx = 0;

  private playing = false;
  private startCtxTime = 0;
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
      this.synth = new InstrumentSynth(this.ctx, this.master);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getInstrument(): InstrumentId {
    return this.instrument;
  }

  public async setPieceContext(piece: Piece, timeline: PieceTimeline, instrument: InstrumentId): Promise<void> {
    this.stop();
    this.piece = piece;
    this.timeline = timeline;
    this.instrument = instrument;
    this.duration = timeline.duration || piece.duration;
    this.offset = 0;
    if (instrument === 'piano') {
      await this.ensurePianoBuffers(piece);
    }
  }

  public async ensurePianoBuffers(piece: Piece): Promise<void> {
    if (this.cache.has(piece.id)) return;
    const inflight = this.loadingPromise.get(piece.id);
    if (inflight) return inflight;

    const task = (async () => {
      const ctx = this.ensureCtx();
      const buffers = await Promise.all(
        piece.modes.map(async (mode) => {
          const res = await fetch(`/${mode.audio}`);
          if (!res.ok) throw new Error(`Failed to load ${mode.audio}`);
          return ctx.decodeAudioData(await res.arrayBuffer());
        })
      );
      this.cache.set(piece.id, { buffers, duration: buffers[0]?.duration ?? piece.duration });
    })();

    this.loadingPromise.set(piece.id, task);
    try {
      await task;
    } finally {
      this.loadingPromise.delete(piece.id);
    }
  }

  public async setInstrument(next: InstrumentId): Promise<void> {
    if (next === this.instrument) return;
    const wasPlaying = this.playing;
    const currentPos = this.getTime();
    this.instrument = next;

    if (!this.piece) return;
    if (next === 'piano' && !this.cache.has(this.piece.id)) {
      if (wasPlaying) {
        this.clearPlaybackNodes();
        this.playing = false;
        this.offset = currentPos;
      }
      await this.ensurePianoBuffers(this.piece);
      if (this.instrument !== 'piano') return; // user switched again while loading
      if (wasPlaying) this.play(currentPos);
      return;
    }

    if (wasPlaying) {
      this.play(currentPos);
    }
  }

  public isReady(pieceId: string): boolean {
    if (!this.piece || this.piece.id !== pieceId || !this.timeline) return false;
    if (this.instrument === 'piano') return this.cache.has(pieceId);
    return true;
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

  public setMode(index: number) {
    this.modeIndex = index;
    if (!this.playing || !this.ctx) return;

    if (this.instrument === 'piano' && this.gains.length) {
      const now = this.ctx.currentTime;
      this.gains.forEach((g, i) => {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(g.gain.value, now);
        g.gain.linearRampToValueAtTime(i === index ? 1 : 0, now + 0.065);
      });
    } else if (this.instrument !== 'piano') {
      this.synth?.retuneActive(index);
    }
  }

  public play(atSec?: number) {
    if (!this.piece || !this.timeline) return;
    const ctx = this.ensureCtx();
    this.clearPlaybackNodes();

    const maxDur =
      this.instrument === 'piano'
        ? this.cache.get(this.piece.id)?.duration ?? this.timeline.duration
        : this.timeline.duration;
    const pos = Math.max(0, Math.min(Math.max(0, maxDur - 0.05), atSec ?? this.offset));
    const startAt = ctx.currentTime + 0.025;

    if (this.instrument === 'piano') {
      const loaded = this.cache.get(this.piece.id);
      if (!loaded) return;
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
      this.duration = loaded.duration;
    } else {
      this.duration = this.timeline.duration;
      // Binary-search first note starting at or just before pos
      const notes = this.timeline.notes;
      let lo = 0;
      let hi = notes.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (notes[mid].start < pos - 0.01) lo = mid + 1;
        else hi = mid;
      }
      this.nextNoteIdx = lo;
    }

    this.offset = pos;
    this.startCtxTime = startAt;
    this.playing = true;

    if (this.instrument !== 'piano') {
      this.scheduleSynthWindow();
      this.synthTimer = window.setInterval(() => this.scheduleSynthWindow(), SYNTH_TICK_MS);
    }
  }

  private scheduleSynthWindow() {
    if (!this.playing || !this.ctx || !this.timeline || !this.synth || this.instrument === 'piano') return;
    const now = this.ctx.currentTime;
    const songNow = this.offset + (now - this.startCtxTime);
    const horizon = songNow + SYNTH_LOOKAHEAD_SEC;
    const notes = this.timeline.notes;

    while (this.nextNoteIdx < notes.length) {
      const n = notes[this.nextNoteIdx];
      if (n.start > horizon) break;
      const playAt = this.startCtxTime + (n.start - this.offset);
      if (playAt >= now - 0.04) {
        const pitch = n.modePitches[this.modeIndex] ?? n.origPitch;
        this.synth.triggerNote(
          this.instrument,
          pitch,
          n.velocity,
          Math.max(now + 0.005, playAt),
          Math.max(0.08, n.end - n.start),
          n.modePitches
        );
      }
      this.nextNoteIdx++;
    }
  }

  public pause() {
    if (!this.playing) return;
    this.offset = this.getTime();
    this.clearPlaybackNodes();
    this.playing = false;
  }

  public stop() {
    this.clearPlaybackNodes();
    this.playing = false;
    this.offset = 0;
  }

  public seek(sec: number) {
    const pos = Math.max(0, Math.min(Math.max(0, this.duration - 0.05), sec));
    if (this.playing) this.play(pos);
    else this.offset = pos;
  }

  private clearPlaybackNodes() {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    this.synth?.stopAll();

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

  /** Audition a single note in the currently active instrument (keyboard click / scale degree). */
  public previewNote(midi: number, durationSec = 0.6, gainLevel = 0.18, delaySec = 0) {
    const ctx = this.ensureCtx();
    const now = ctx.currentTime + delaySec;

    if (this.instrument !== 'piano' && this.synth) {
      this.synth.triggerNote(this.instrument, midi, Math.round(gainLevel * 500), now, durationSec);
      return;
    }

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
