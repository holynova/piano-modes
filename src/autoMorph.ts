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
  new_year: [
    { time: 0.0, modeIdx: 0 },
    { time: 9.75, modeIdx: 1 },
    { time: 27.55, modeIdx: 2 }
  ],
  funeral: [
    { time: 0.0, modeIdx: 0 },
    { time: 18.36, modeIdx: 1 },
    { time: 37.05, modeIdx: 2 }
  ],
  jasmine: [
    { time: 0.0, modeIdx: 0 },
    { time: 21.31, modeIdx: 1 },
    { time: 33.31, modeIdx: 2 }
  ],
  farewell_cn: [
    { time: 0.0, modeIdx: 0 },
    { time: 16.05, modeIdx: 1 },
    { time: 36.7, modeIdx: 2 }
  ],
  colorful_clouds: [
    { time: 0.0, modeIdx: 0 },
    { time: 15.17, modeIdx: 1 },
    { time: 33.54, modeIdx: 2 }
  ],
  kangding: [
    { time: 0.0, modeIdx: 0 },
    { time: 12.52, modeIdx: 1 },
    { time: 24.83, modeIdx: 2 }
  ],
  auld_lang_syne: [
    { time: 0.0, modeIdx: 0 },
    { time: 14.73, modeIdx: 1 },
    { time: 35.75, modeIdx: 2 }
  ],
  tetris: [
    { time: 0.0, modeIdx: 0 },
    { time: 19.28, modeIdx: 1 },
    { time: 31.44, modeIdx: 2 }
  ],
  ievan_polkka: [
    { time: 0.0, modeIdx: 0 },
    { time: 12.0, modeIdx: 1 },
    { time: 22.59, modeIdx: 2 }
  ],
  radetzky: [
    { time: 0.0, modeIdx: 0 },
    { time: 15.97, modeIdx: 1 },
    { time: 33.32, modeIdx: 2 }
  ],
  hungarian5: [
    { time: 0.0, modeIdx: 0 },
    { time: 18.51, modeIdx: 1 },
    { time: 46.72, modeIdx: 2 }
  ],
  mountain_king: [
    { time: 0.0, modeIdx: 0 },
    { time: 22.4, modeIdx: 1 },
    { time: 43.26, modeIdx: 2 }
  ],
  carmen: [
    { time: 0.0, modeIdx: 0 },
    { time: 16.79, modeIdx: 1 },
    { time: 32.59, modeIdx: 2 }
  ],
  greensleeves: [
    { time: 0.0, modeIdx: 0 },
    { time: 14.16, modeIdx: 1 },
    { time: 30.96, modeIdx: 2 }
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
  june: [
    { time: 0.0, modeIdx: 0 },
    { time: 26.08, modeIdx: 1 },
    { time: 45.62, modeIdx: 2 }
  ],
  campanella: [
    { time: 0.0, modeIdx: 0 },
    { time: 25.18, modeIdx: 1 },
    { time: 40.68, modeIdx: 2 }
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
