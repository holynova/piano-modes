export interface PhraseCue {
  /** Exact timestamp in seconds aligned to a musical phrase downbeat or breath */
  time: number;
  /** Target mode index (0, 1, or 2) */
  modeIdx: number;
}

/**
 * Hand-verified phrase-boundary cues for seamless automatic Major <-> Minor morphing.
 * Switching right on phrase downbeats / cadence breaths keeps every transition musical.
 */
export const AUTO_CUES: Record<string, PhraseCue[]> = {
  birthday: [
    { time: 0.0, modeIdx: 0 },
    { time: 13.78, modeIdx: 1 },
    { time: 20.5, modeIdx: 2 }
  ],
  twinkle: [
    { time: 0.0, modeIdx: 0 },
    { time: 8.66, modeIdx: 1 },
    { time: 17.1, modeIdx: 0 },
    { time: 26.22, modeIdx: 2 }
  ],
  frere: [
    { time: 0.0, modeIdx: 0 },
    { time: 16.95, modeIdx: 1 },
    { time: 29.6, modeIdx: 2 }
  ],
  jingle: [
    { time: 0.0, modeIdx: 0 },
    { time: 12.1, modeIdx: 1 },
    { time: 24.05, modeIdx: 0 },
    { time: 32.06, modeIdx: 2 }
  ],
  wedding: [
    { time: 0.0, modeIdx: 0 },
    { time: 22.9, modeIdx: 1 },
    { time: 37.5, modeIdx: 2 }
  ],
  mario: [
    { time: 0.0, modeIdx: 0 },
    { time: 7.6, modeIdx: 1 },
    { time: 12.6, modeIdx: 0 },
    { time: 18.6, modeIdx: 2 }
  ],
  ode: [
    { time: 0.0, modeIdx: 0 },
    { time: 8.53, modeIdx: 1 },
    { time: 17.05, modeIdx: 2 },
    { time: 25.18, modeIdx: 0 }
  ],
  nocturne: [
    { time: 0.0, modeIdx: 0 },
    { time: 17.44, modeIdx: 1 },
    { time: 36.35, modeIdx: 2 }
  ],
  traumerei: [
    { time: 0.0, modeIdx: 0 },
    { time: 22.16, modeIdx: 1 },
    { time: 46.5, modeIdx: 0 },
    { time: 62.0, modeIdx: 2 }
  ],
  prayer: [
    { time: 0.0, modeIdx: 0 },
    { time: 22.99, modeIdx: 1 },
    { time: 49.65, modeIdx: 0 },
    { time: 68.5, modeIdx: 2 }
  ],
  canon: [
    { time: 0.0, modeIdx: 0 },
    { time: 19.82, modeIdx: 1 },
    { time: 38.8, modeIdx: 2 },
    { time: 52.5, modeIdx: 0 }
  ],
  elise: [
    { time: 0.0, modeIdx: 0 },
    { time: 12.35, modeIdx: 1 },
    { time: 35.8, modeIdx: 2 },
    { time: 50.26, modeIdx: 0 }
  ],
  bwv846: [
    { time: 0.0, modeIdx: 0 },
    { time: 14.89, modeIdx: 1 },
    { time: 46.91, modeIdx: 2 }
  ],
  clair: [
    { time: 0.0, modeIdx: 0 },
    { time: 16.0, modeIdx: 1 },
    { time: 48.1, modeIdx: 2 }
  ],
  pathetique2: [
    { time: 0.0, modeIdx: 0 },
    { time: 26.45, modeIdx: 1 },
    { time: 41.57, modeIdx: 2 }
  ],
  raindrop: [
    { time: 0.0, modeIdx: 0 },
    { time: 20.02, modeIdx: 1 },
    { time: 45.5, modeIdx: 2 }
  ],
  tristesse: [
    { time: 0.0, modeIdx: 0 },
    { time: 22.88, modeIdx: 1 },
    { time: 34.63, modeIdx: 2 }
  ],
  impromptu90: [
    { time: 0.0, modeIdx: 0 },
    { time: 25.11, modeIdx: 1 },
    { time: 44.12, modeIdx: 2 }
  ],
  farewell: [
    { time: 0.0, modeIdx: 0 },
    { time: 28.76, modeIdx: 1 },
    { time: 44.78, modeIdx: 2 }
  ],
  sospiro: [
    { time: 0.0, modeIdx: 0 },
    { time: 25.44, modeIdx: 1 },
    { time: 42.94, modeIdx: 2 }
  ],
  nocturne27: [
    { time: 0.0, modeIdx: 0 },
    { time: 18.11, modeIdx: 1 },
    { time: 40.42, modeIdx: 2 }
  ],
  heroic: [
    { time: 0.0, modeIdx: 0 },
    { time: 19.33, modeIdx: 1 },
    { time: 40.14, modeIdx: 2 }
  ],
  moonlight1: [
    { time: 0.0, modeIdx: 0 },
    { time: 20.16, modeIdx: 1 },
    { time: 41.11, modeIdx: 2 }
  ],
  turca: [
    { time: 0.0, modeIdx: 0 },
    { time: 22.01, modeIdx: 1 },
    { time: 44.84, modeIdx: 2 }
  ],
  nocturne20: [
    { time: 0.0, modeIdx: 0 },
    { time: 17.34, modeIdx: 1 },
    { time: 48.93, modeIdx: 2 }
  ],
  waltz64: [
    { time: 0.0, modeIdx: 0 },
    { time: 21.7, modeIdx: 1 },
    { time: 41.95, modeIdx: 2 }
  ],
  june: [
    { time: 0.0, modeIdx: 0 },
    { time: 26.08, modeIdx: 1 },
    { time: 45.62, modeIdx: 2 }
  ],
  prelude4: [
    { time: 0.0, modeIdx: 0 },
    { time: 20.35, modeIdx: 1 },
    { time: 32.6, modeIdx: 2 }
  ],
  revolutionary: [
    { time: 0.0, modeIdx: 0 },
    { time: 20.9, modeIdx: 1 },
    { time: 41.62, modeIdx: 2 }
  ],
  campanella: [
    { time: 0.0, modeIdx: 0 },
    { time: 25.18, modeIdx: 1 },
    { time: 40.68, modeIdx: 2 }
  ],
  rach_csm: [
    { time: 0.0, modeIdx: 0 },
    { time: 14.72, modeIdx: 1 },
    { time: 44.73, modeIdx: 2 }
  ],
  ballade1: [
    { time: 0.0, modeIdx: 0 },
    { time: 27.92, modeIdx: 1 },
    { time: 40.08, modeIdx: 2 }
  ]
};

export function getPhraseCues(pieceId: string): PhraseCue[] {
  return AUTO_CUES[pieceId] ?? [{ time: 0, modeIdx: 0 }];
}

export function getAutoModeAt(pieceId: string, timeSec: number): number {
  const cues = getPhraseCues(pieceId);
  let active = cues[0]?.modeIdx ?? 0;
  for (let i = 0; i < cues.length; i++) {
    if (timeSec + 0.02 >= cues[i].time) {
      active = cues[i].modeIdx;
    } else {
      break;
    }
  }
  return active;
}
