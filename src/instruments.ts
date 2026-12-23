import type { InstrumentId } from './types';

export const INSTRUMENT_ORDER: InstrumentId[] = ['piano', 'guzheng', 'strings', 'musicbox', 'chiptune'];

export const DEFAULT_INSTRUMENTS: Record<string, InstrumentId> = {
  // Piano classics & everyday hits
  birthday: 'piano',
  frere: 'piano',
  new_year: 'piano',
  wedding: 'piano',
  jingle: 'piano',
  ode: 'piano',
  radetzky: 'piano',
  elise: 'piano',
  turca: 'piano',
  prayer: 'piano',
  nocturne: 'piano',
  traumerei: 'piano',
  moonlight1: 'piano',
  campanella: 'piano',
  // Chinese folk & classical favorites -> Guzheng
  jasmine: 'guzheng',
  farewell_cn: 'guzheng',
  colorful_clouds: 'guzheng',
  kangding: 'guzheng',
  // Symphonic / chamber masterpieces -> Strings
  funeral: 'strings',
  auld_lang_syne: 'strings',
  canon: 'strings',
  hungarian5: 'strings',
  mountain_king: 'strings',
  carmen: 'strings',
  june: 'strings',
  // Fairy-tale & haunting music-box classics -> Music Box
  twinkle: 'musicbox',
  greensleeves: 'musicbox',
  // Game & Bilibili meme anthems -> 8-Bit Chiptune
  mario: 'chiptune',
  tetris: 'chiptune',
  ievan_polkka: 'chiptune'
};

export function getDefaultInstrument(pieceId: string): InstrumentId {
  return DEFAULT_INSTRUMENTS[pieceId] ?? 'piano';
}

export function isInstrumentId(value: string | null): value is InstrumentId {
  return value !== null && (INSTRUMENT_ORDER as string[]).includes(value);
}

export interface ActiveSynthVoice {
  stopAt: number;
  modePitches: number[];
  retune: (newPitch: number, atTime: number) => void;
  fadeOut: (atTime: number) => void;
}

const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/**
 * Studio-grade polyphonic Web Audio synthesizer for Guzheng, Chamber Strings,
 * Mechanical Music Box, and NES 2A03 8-Bit Chiptune — backed by a warm stereo
 * concert-hall impulse response and master dynamics bus.
 */
export class InstrumentSynth {
  private ctx: AudioContext;
  private dryBus: GainNode;
  private wetBus: GainNode;
  private compressor: DynamicsCompressorNode;
  private noiseBuf: AudioBuffer;
  private pulse25: PeriodicWave;
  private pulse50: PeriodicWave;
  private nesTri: PeriodicWave;
  private guzhengWave: PeriodicWave;
  private activeVoices: ActiveSynthVoice[] = [];

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 3.5;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.16;
    this.compressor.connect(destination);

    this.dryBus = ctx.createGain();
    this.dryBus.gain.value = 0.92;
    this.dryBus.connect(this.compressor);

    const convolver = ctx.createConvolver();
    convolver.buffer = this.buildHallImpulse(2.0, 2.8);
    this.wetBus = ctx.createGain();
    this.wetBus.gain.value = 0.34;
    convolver.connect(this.wetBus).connect(this.compressor);
    this.reverbInput = convolver;

    this.noiseBuf = this.buildNoiseBuffer(0.06);
    this.pulse25 = this.buildPulseWave(0.25);
    this.pulse50 = this.buildPulseWave(0.5);
    this.nesTri = this.buildQuantizedTriangleWave();
    this.guzhengWave = this.buildGuzhengWave();
  }

  private reverbInput: AudioNode;

  private buildHallImpulse(durationSec: number, decay: number): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * durationSec);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decay) * (1 - Math.exp(-i / (rate * 0.012)));
        const white = Math.random() * 2 - 1;
        // Progressive high-frequency air absorption for warm wooden hall tail
        const alpha = 0.28 * (1 - 0.65 * t);
        lp += alpha * (white - lp);
        data[i] = lp * env * 0.72;
      }
    }
    return buf;
  }

  private buildNoiseBuffer(sec: number): AudioBuffer {
    const len = Math.floor(this.ctx.sampleRate * sec);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }
    return buf;
  }

  private buildPulseWave(duty: number): PeriodicWave {
    const n = 24;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k++) {
      imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    }
    return this.ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  private buildQuantizedTriangleWave(): PeriodicWave {
    // Classic NES 4-bit stepped triangle harmonic profile
    const n = 20;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k += 2) {
      const sign = ((k - 1) / 2) % 2 === 0 ? 1 : -1;
      imag[k] = (sign * 8) / (Math.PI * Math.PI * k * k);
    }
    return this.ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  private buildGuzhengWave(): PeriodicWave {
    // Bright plucked silk-steel zither string harmonic rolloff
    const n = 18;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    const weights = [0, 1.0, 0.72, 0.48, 0.34, 0.22, 0.16, 0.11, 0.08, 0.055, 0.04, 0.03, 0.02, 0.015, 0.01, 0.008, 0.006, 0.004];
    for (let k = 1; k < n; k++) {
      imag[k] = weights[k] ?? 0;
    }
    return this.ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  private pruneVoices(now: number, maxPoly = 32) {
    this.activeVoices = this.activeVoices.filter((v) => v.stopAt > now);
    while (this.activeVoices.length >= maxPoly) {
      const oldest = this.activeVoices.shift();
      oldest?.fadeOut(now);
    }
  }

  public stopAll() {
    const now = this.ctx.currentTime;
    for (const v of this.activeVoices) {
      v.fadeOut(now);
    }
    this.activeVoices = [];
  }

  public retuneActive(modeIndex: number) {
    const now = this.ctx.currentTime;
    for (const v of this.activeVoices) {
      if (v.stopAt > now + 0.06 && v.modePitches.length > modeIndex) {
        v.retune(v.modePitches[modeIndex], now);
      }
    }
  }

  public triggerNote(
    instrument: Exclude<InstrumentId, 'piano'>,
    midi: number,
    velocity: number,
    startTime: number,
    durationSec: number,
    modePitches: number[] = []
  ) {
    this.pruneVoices(this.ctx.currentTime, instrument === 'strings' ? 26 : 34);
    const normVel = Math.max(0.15, Math.min(1, velocity / 110));
    const safeDur = Math.max(0.08, durationSec);

    if (instrument === 'musicbox') {
      this.playMusicBox(midi, normVel, startTime, safeDur, modePitches);
    } else if (instrument === 'guzheng') {
      this.playGuzheng(midi, normVel, startTime, safeDur, modePitches);
    } else if (instrument === 'strings') {
      this.playStrings(midi, normVel, startTime, safeDur, modePitches);
    } else {
      this.playChiptune(midi, normVel, startTime, safeDur, modePitches);
    }
  }

  private connectVoice(node: AudioNode, wetAmount: number) {
    node.connect(this.dryBus);
    if (wetAmount > 0.01) {
      const send = this.ctx.createGain();
      send.gain.value = wetAmount;
      node.connect(send).connect(this.reverbInput);
    }
  }

  /** Crystalline Sankyo-style mechanical music box (metallic tine overtones + pin click). */
  private playMusicBox(midi: number, vel: number, t0: number, dur: number, modePitches: number[]) {
    const playMidi = midi < 48 ? midi + 12 : midi;
    const freq = midiToFreq(playMidi);
    const ring = Math.max(dur + 0.9, 1.45);
    const level = (midi < 48 ? 0.11 : 0.19) * vel;

    const out = this.ctx.createGain();
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.linearRampToValueAtTime(level, t0 + 0.004);
    out.gain.exponentialRampToValueAtTime(level * 0.36, t0 + 0.24);
    out.gain.exponentialRampToValueAtTime(0.0001, t0 + ring);
    this.connectVoice(out, 0.38);

    const oscs: Array<{ osc: OscillatorNode; mult: number }> = [];
    const partials: Array<[number, number, number]> = [
      [1.0, 0.78, ring],
      [2.756, 0.15, Math.min(0.45, ring * 0.45)],
      [5.404, 0.055, 0.14]
    ];
    for (const [mult, amp, pDur] of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * mult, t0);
      g.gain.setValueAtTime(amp, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + pDur);
      osc.connect(g).connect(out);
      osc.start(t0);
      osc.stop(t0 + pDur + 0.03);
      oscs.push({ osc, mult });
    }

    // Crisp tiny metal-pin pluck transient
    const click = this.ctx.createBufferSource();
    click.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = Math.min(6200, freq * 4.5);
    bp.Q.value = 3.2;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(level * 0.22, t0);
    cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.018);
    click.connect(bp).connect(cg).connect(this.dryBus);
    click.start(t0);
    click.stop(t0 + 0.025);

    this.activeVoices.push({
      stopAt: t0 + ring,
      modePitches,
      retune: (newPitch, at) => {
        const nm = newPitch < 48 ? newPitch + 12 : newPitch;
        const nf = midiToFreq(nm);
        for (const item of oscs) {
          try {
            item.osc.frequency.setTargetAtTime(nf * item.mult, at, 0.015);
          } catch {
            // ignore ended osc
          }
        }
      },
      fadeOut: (at) => {
        try {
          out.gain.cancelScheduledValues(at);
          out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), at);
          out.gain.linearRampToValueAtTime(0.0001, at + 0.035);
        } catch {
          // ignore
        }
      }
    });
  }

  /** Expressive Chinese Guzheng (plucked silk string + wooden soundboard resonance + gentle pitch grace). */
  private playGuzheng(midi: number, vel: number, t0: number, dur: number, modePitches: number[]) {
    const freq = midiToFreq(midi);
    const ring = Math.max(dur + 1.05, 1.55);
    const level = 0.21 * vel;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(Math.min(5600, freq * (5.5 + 4 * vel)), t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 1.85), t0 + Math.min(0.65, ring * 0.45));

    const body = this.ctx.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 340;
    body.Q.value = 1.3;
    body.gain.value = 3.8;

    const out = this.ctx.createGain();
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.linearRampToValueAtTime(level, t0 + 0.006);
    out.gain.exponentialRampToValueAtTime(level * 0.42, t0 + 0.28);
    out.gain.exponentialRampToValueAtTime(0.0001, t0 + ring);

    filter.connect(body).connect(out);
    this.connectVoice(out, 0.42);

    const osc1 = this.ctx.createOscillator();
    osc1.setPeriodicWave(this.guzhengWave);
    // Subtle left-hand pressed-string grace pitch onset on singing melody notes
    if (midi >= 60 && vel >= 0.58) {
      osc1.frequency.setValueAtTime(freq * 0.991, t0);
      osc1.frequency.exponentialRampToValueAtTime(freq, t0 + 0.038);
    } else {
      osc1.frequency.setValueAtTime(freq, t0);
    }

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 1.0022, t0);
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.34;

    osc1.connect(filter);
    osc2.connect(g2).connect(filter);
    osc1.start(t0);
    osc2.start(t0);
    osc1.stop(t0 + ring + 0.04);
    osc2.stop(t0 + ring + 0.04);

    // Bamboo plectrum fingernail pluck transient
    const pluck = this.ctx.createBufferSource();
    pluck.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = Math.min(3600, Math.max(1200, freq * 3));
    bp.Q.value = 2.0;
    const pg = this.ctx.createGain();
    pg.gain.setValueAtTime(level * 0.32, t0);
    pg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.02);
    pluck.connect(bp).connect(pg).connect(body);
    pluck.start(t0);
    pluck.stop(t0 + 0.03);

    this.activeVoices.push({
      stopAt: t0 + ring,
      modePitches,
      retune: (newPitch, at) => {
        const nf = midiToFreq(newPitch);
        try {
          osc1.frequency.setTargetAtTime(nf, at, 0.015);
          osc2.frequency.setTargetAtTime(nf * 1.0022, at, 0.015);
        } catch {
          // ignore
        }
      },
      fadeOut: (at) => {
        try {
          out.gain.cancelScheduledValues(at);
          out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), at);
          out.gain.linearRampToValueAtTime(0.0001, at + 0.035);
        } catch {
          // ignore
        }
      }
    });
  }

  /** Warm bowed Chamber Strings ensemble (violin/viola/cello detuned section + vibrato + live mode glide). */
  private playStrings(midi: number, vel: number, t0: number, dur: number, modePitches: number[]) {
    const freq = midiToFreq(midi);
    const attack = Math.min(0.085, Math.max(0.035, dur * 0.28));
    const release = 0.34;
    const stopAt = t0 + dur + release;
    const level = 0.145 * vel;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.8;
    lp.frequency.setValueAtTime(midi < 55 ? 1450 : 2550, t0);

    const warmth = this.ctx.createBiquadFilter();
    warmth.type = 'peaking';
    warmth.frequency.value = midi < 55 ? 240 : 460;
    warmth.Q.value = 1.1;
    warmth.gain.value = 3.0;

    const out = this.ctx.createGain();
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.linearRampToValueAtTime(level, t0 + attack);
    out.gain.setValueAtTime(level * 0.92, t0 + Math.max(attack + 0.02, dur));
    out.gain.exponentialRampToValueAtTime(0.0001, stopAt);

    lp.connect(warmth).connect(out);
    this.connectVoice(out, 0.48);

    const oscA = this.ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(freq, t0);
    oscA.detune.setValueAtTime(-6, t0);

    const oscB = this.ctx.createOscillator();
    oscB.type = 'sawtooth';
    oscB.frequency.setValueAtTime(freq, t0);
    oscB.detune.setValueAtTime(6, t0);

    const oscBody = this.ctx.createOscillator();
    oscBody.type = 'triangle';
    oscBody.frequency.setValueAtTime(freq, t0);
    const bodyGain = this.ctx.createGain();
    bodyGain.gain.value = 0.45;

    const sawGain = this.ctx.createGain();
    sawGain.gain.value = 0.38;

    oscA.connect(sawGain);
    oscB.connect(sawGain);
    sawGain.connect(lp);
    oscBody.connect(bodyGain).connect(lp);

    // Expressive vibrato fading in gently on sustained singing notes
    let lfo: OscillatorNode | null = null;
    if (dur >= 0.32 && midi >= 55) {
      lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 5.3;
      const vibGain = this.ctx.createGain();
      vibGain.gain.setValueAtTime(0.01, t0);
      vibGain.gain.linearRampToValueAtTime(9.5, t0 + Math.min(0.45, dur * 0.65));
      lfo.connect(vibGain);
      vibGain.connect(oscA.detune);
      vibGain.connect(oscB.detune);
      lfo.start(t0);
      lfo.stop(stopAt + 0.04);
    }

    oscA.start(t0);
    oscB.start(t0);
    oscBody.start(t0);
    oscA.stop(stopAt + 0.04);
    oscB.stop(stopAt + 0.04);
    oscBody.stop(stopAt + 0.04);

    this.activeVoices.push({
      stopAt,
      modePitches,
      retune: (newPitch, at) => {
        const nf = midiToFreq(newPitch);
        try {
          oscA.frequency.setTargetAtTime(nf, at, 0.018);
          oscB.frequency.setTargetAtTime(nf, at, 0.018);
          oscBody.frequency.setTargetAtTime(nf, at, 0.018);
        } catch {
          // ignore
        }
      },
      fadeOut: (at) => {
        try {
          out.gain.cancelScheduledValues(at);
          out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), at);
          out.gain.linearRampToValueAtTime(0.0001, at + 0.04);
        } catch {
          // ignore
        }
      }
    });
  }

  /** Authentic NES / Famicom 2A03 8-Bit Chiptune (25%/50% pulse leads + 4-bit triangle bass). */
  private playChiptune(midi: number, vel: number, t0: number, dur: number, modePitches: number[]) {
    const freq = midiToFreq(midi);
    const isBass = midi < 54;
    const isLead = midi >= 62;
    const release = isBass ? 0.045 : 0.075;
    const stopAt = t0 + dur + release;
    const level = (isBass ? 0.24 : isLead ? 0.145 : 0.105) * vel;

    const osc = this.ctx.createOscillator();
    osc.setPeriodicWave(isBass ? this.nesTri : isLead ? this.pulse25 : this.pulse50);
    osc.frequency.setValueAtTime(freq, t0);

    const out = this.ctx.createGain();
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.linearRampToValueAtTime(level, t0 + 0.004);
    if (!isBass && dur > 0.18) {
      out.gain.exponentialRampToValueAtTime(level * 0.62, t0 + Math.min(0.22, dur * 0.6));
    }
    out.gain.setValueAtTime(Math.max(0.0001, level * (isBass ? 0.95 : 0.58)), t0 + dur);
    out.gain.linearRampToValueAtTime(0.0001, stopAt);

    // Subtle retro vibrato on held lead notes
    if (isLead && dur >= 0.5) {
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 6.6;
      const vg = this.ctx.createGain();
      vg.gain.setValueAtTime(0, t0);
      vg.gain.linearRampToValueAtTime(11, t0 + 0.35);
      lfo.connect(vg).connect(osc.detune);
      lfo.start(t0);
      lfo.stop(stopAt + 0.02);
    }

    // Gentle low-pass @ 7.5kHz to keep aliasing crisp without ear fatigue
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = isBass ? 2400 : 7200;
    osc.connect(lp).connect(out);
    this.connectVoice(out, 0.05);

    osc.start(t0);
    osc.stop(stopAt + 0.02);

    this.activeVoices.push({
      stopAt,
      modePitches,
      retune: (newPitch, at) => {
        try {
          osc.frequency.setValueAtTime(midiToFreq(newPitch), at);
        } catch {
          // ignore
        }
      },
      fadeOut: (at) => {
        try {
          out.gain.cancelScheduledValues(at);
          out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), at);
          out.gain.linearRampToValueAtTime(0.0001, at + 0.02);
        } catch {
          // ignore
        }
      }
    });
  }
}
