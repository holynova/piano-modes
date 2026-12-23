export type ModeTheme = 'major' | 'minor' | 'harmonic';
export type InstrumentId = 'piano' | 'guzheng' | 'strings' | 'musicbox' | 'chiptune';

export interface ModeSpec {
  id: string;
  name: string;
  theme: ModeTheme;
  formula: string;
  scalePitches: string[];
  changedDegrees: number[];
  audio: string;
  shiftMap: Record<string, number>;
}

export interface Piece {
  id: string;
  title: string;
  direction: 'major-to-minor' | 'minor-to-major';
  tonicPc: number;
  duration: number;
  dataUrl: string;
  modes: ModeSpec[];
}

export interface NoteEvent {
  start: number;
  end: number;
  origPitch: number;
  velocity: number;
  modePitches: number[];
}

export interface PieceTimeline {
  id: string;
  duration: number;
  notes: NoteEvent[];
}
