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
