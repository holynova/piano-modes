# /// script
# requires-python = ">=3.10"
# dependencies = ["mido==1.3.3", "numpy>=1.26,<3"]
# ///
"""Build expressive concert-piano audio tracks and synchronized mode data for Piano Modes."""
from bisect import bisect_right
from collections import defaultdict, deque
from concurrent.futures import ThreadPoolExecutor
import json
import math
from pathlib import Path
import re
import subprocess
import sys
import tempfile

import mido

ROOT = Path(__file__).resolve().parent.parent
PF_SCORES = Path("/Users/sym/code/piano-fireworks/music/scores")
LOCAL_MIDI = ROOT / "scripts" / "midi"
AUDIO_DIR = ROOT / "public" / "audio"
DATA_DIR = ROOT / "public" / "data"
SWIFT_SRC = ROOT / "scripts" / "piano_render.swift"
SALAMANDER_SF2 = Path.home() / "Library" / "Audio" / "Sounds" / "Banks" / "SalamanderGrandPiano.sf2"

AUDIO_DIR.mkdir(parents=True, exist_ok=True)
DATA_DIR.mkdir(parents=True, exist_ok=True)


def read_midi_notes(path: Path):
    midi = mido.MidiFile(path)
    active = defaultdict(deque)
    tick = 0
    result = []
    for event in mido.merge_tracks(midi.tracks):
        tick += event.time
        if event.type not in ("note_on", "note_off"):
            continue
        key = (event.channel, event.note)
        beat = tick / midi.ticks_per_beat
        if event.type == "note_on" and event.velocity > 0:
            active[key].append((beat, event.velocity))
        elif active[key]:
            onset, velocity = active[key].popleft()
            result.append((onset, beat, event.note, velocity, event.channel))
    return sorted(result), midi


def arrange_voices(notes):
    """Deduplicate unison onsets and prevent same-pitch overlap."""
    unique = {}
    for n in notes:
        key = (round(n["start"], 5), n["pitch"])
        if key in unique:
            old = unique[key]
            old["velocity"] = max(n["velocity"], old["velocity"])
            old["end"] = max(n["end"], old["end"])
        else:
            unique[key] = dict(n)
    ordered = sorted(unique.values(), key=lambda n: (n["start"], n["pitch"]))
    previous = {}
    for n in ordered:
        if n["pitch"] in previous:
            prior = previous[n["pitch"]]
            prior["end"] = min(prior["end"], max(prior["start"] + 0.03, n["start"] - 0.008))
        previous[n["pitch"]] = n
    return ordered


def integrate_tempo(beat: float, bpm_fn, offset_sec: float = 0.25) -> float:
    if beat <= 0:
        return offset_sec
    steps = max(24, int(beat * 8))
    h = beat / steps
    acc = 0.0
    for i in range(steps):
        b = (i + 0.5) * h
        acc += h * 60.0 / bpm_fn(b)
    return offset_sec + acc


def make_pedal_changes(change_times: list[float], end_time: float):
    """Generate clean pianist syncopated sustain pedal events (lift briefly right on each harmony change)."""
    pedals = []
    for idx, t in enumerate(sorted(set(round(x, 4) for x in change_times))):
        if idx > 0:
            pedals.append({"time": max(0.0, round(t - 0.035, 4)), "value": 0})
        pedals.append({"time": round(t + 0.03, 4), "value": 112})
    pedals.append({"time": round(end_time, 4), "value": 0})
    return pedals


# ---------------------------------------------------------------------------
# 1. Happy Birthday (C Major) — Expressive 2-Verse Romantic Waltz Arrangement
# ---------------------------------------------------------------------------
def build_birthday_base():
    """Lyrical solo piano ballad of Happy Birthday (2 verses: tender waltz -> singing octave climax)."""
    # 3/4 time; beat 0 is pickup beat 3 of bar 0.
    # Melody notes per verse: (beat_offset, dur, pitch, lyric_accent)
    verse_melody = [
        # Phrase 1: G G | A G C5 | B
        (0.00, 0.72, 67, 0), (0.72, 0.28, 67, -3),
        (1.00, 1.00, 69, 4), (2.00, 1.00, 67, 0), (3.00, 1.00, 72, 5),
        (4.00, 2.00, 71, 2),
        # Phrase 2: G G | A G D5 | C5
        (6.00, 0.72, 67, 0), (6.72, 0.28, 67, -3),
        (7.00, 1.00, 69, 4), (8.00, 1.00, 67, 0), (9.00, 1.00, 74, 6),
        (10.00, 2.00, 72, 2),
        # Phrase 3: G G | G5 E5 C5 | B A (gentle expressive hold)
        (12.00, 0.72, 67, 2), (12.72, 0.28, 67, 0),
        (13.00, 1.00, 79, 9), (14.00, 1.00, 76, 5), (15.00, 1.00, 72, 2),
        (16.00, 1.00, 71, 3), (17.00, 1.35, 69, 0),
        # Phrase 4: F5 F5 | E5 C5 D5 | C5
        (18.45, 0.68, 77, 5), (19.13, 0.32, 77, 1),
        (19.45, 1.00, 76, 6), (20.45, 1.00, 72, 2), (21.45, 1.00, 74, 4),
        (22.45, 2.80, 72, 3),
    ]

    # Flowing waltz arpeggios per harmony span: (beat_start, arpeggio_pitches_list, step_beats)
    # All pitches 100% diatonic in C Major so parallel minor/harmonic-minor transform cleanly!
    verse1_lh = [
        (1.00, [48, 55, 60, 64, 60, 55], 0.5),       # C (beats 1..4)
        (4.00, [43, 50, 55, 59, 62, 55], 0.5),       # G (beats 4..7)
        (7.00, [43, 50, 55, 59, 65, 59], 0.5),       # G7 (beats 7..10)
        (10.00, [48, 55, 60, 64, 60, 55], 0.5),      # C (beats 10..13)
        (13.00, [48, 55, 60, 64, 67, 64], 0.5),      # C (beats 13..16)
        (16.00, [47, 55, 62], 0.33),                 # G/B (beat 16)
        (17.00, [41, 48, 53, 57, 60], 0.32),         # F (beat 17..18.4)
        (19.45, [43, 48, 55, 64], 0.5),              # C/G (beats 19.45..21.45)
        (21.45, [43, 50, 59], 0.33),                 # G (beat 21.45)
        (22.45, [48, 55, 60, 64, 67], 0.45),         # C resolve
    ]

    verse2_lh = [
        (1.00, [36, 48, 55, 60, 64, 55], 0.5),       # deep C
        (4.00, [43, 50, 59, 62, 67, 62], 0.5),       # wide G
        (7.00, [43, 50, 55, 59, 65, 62], 0.5),       # wide G7
        (10.00, [36, 48, 55, 64, 60, 55], 0.5),      # deep C
        (13.00, [36, 48, 55, 60, 64, 67], 0.5),      # soaring C
        (16.00, [47, 55, 62], 0.33),                 # G/B
        (17.00, [41, 48, 53, 57, 60], 0.32),         # rich F
        (19.45, [43, 48, 55, 60], 0.5),              # C/G
        (21.45, [43, 50, 59, 65], 0.25),             # G7
        (22.45, [36, 48, 55, 60, 64, 67, 72], 0.16), # warm rolled C finale
    ]

    v2_offset = 26.0
    total_beats = v2_offset + 25.5

    def bpm_fn(b):
        # Natural lively Happy Birthday waltz tempo (~118 BPM -> singing 112 BPM, gentle fermata breath)
        base = 118.0 if b < v2_offset else 112.0
        rb = b if b < v2_offset else b - v2_offset
        if 16.0 <= rb <= 18.6:
            base -= 16.0 * math.sin((rb - 16.0) / 2.6 * math.pi)
        if 22.4 <= b <= 25.8:
            base -= 18.0 * math.sin((b - 22.4) / 3.4 * math.pi)
        if b > v2_offset + 19.5:
            prog = min(1.0, (b - (v2_offset + 19.5)) / 5.5)
            base -= 30.0 * (prog ** 1.5)
        return max(58.0, base + 3.5 * math.sin(rb * math.pi / 6.0))

    raw_notes = []
    pedal_beats = []

    for v_idx, (v_off, lh_data) in enumerate([(0.0, verse1_lh), (v2_offset, verse2_lh)]):
        # Melody
        for b_off, dur, pitch, acc in verse_melody:
            b = v_off + b_off
            t0 = integrate_tempo(b, bpm_fn)
            t1 = integrate_tempo(b + dur * 0.98, bpm_fn)
            if v_idx == 0:
                vel = int(max(52, min(84, round(70 + acc + 4 * math.sin(b_off * math.pi / 12.0)))))
                raw_notes.append(dict(start=t0, end=t1, pitch=pitch, velocity=vel))
            else:
                # Verse 2: singing upper octave + warm supporting lower melody
                vel_hi = int(max(60, min(92, round(78 + acc + 4 * math.sin(b_off * math.pi / 12.0)))))
                vel_lo = max(46, vel_hi - 14)
                raw_notes.append(dict(start=t0 + 0.008, end=t1, pitch=pitch + 12, velocity=vel_hi))
                raw_notes.append(dict(start=t0, end=t1, pitch=pitch, velocity=vel_lo))
                # Soft inner harmony on strong climax notes
                if b_off in (13.0, 19.45):
                    raw_notes.append(dict(start=t0 + 0.004, end=t1, pitch=72, velocity=vel_lo - 4))
                elif b_off == 22.45:
                    raw_notes.append(dict(start=t0 + 0.015, end=integrate_tempo(b + 3.4, bpm_fn), pitch=76, velocity=62))
                    raw_notes.append(dict(start=t0 + 0.025, end=integrate_tempo(b + 3.4, bpm_fn), pitch=84, velocity=74))

        # Left-hand flowing waltz arpeggios
        for b_start, pitches, step in lh_data:
            pedal_beats.append(v_off + b_start)
            for i, p in enumerate(pitches):
                b = v_off + b_start + i * step
                t0 = integrate_tempo(b, bpm_fn)
                hold = 3.2 if (v_idx == 1 and b_start >= 22.0) else max(step * 1.45, 0.85)
                t1 = integrate_tempo(b + hold, bpm_fn)
                # Bass note slightly warmer, upper ripple notes velvety soft
                base_v = (56 if v_idx == 0 else 62) if i == 0 else (45 if v_idx == 0 else 50)
                vel = int(max(34, min(72, round(base_v - i * 1.2))))
                raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=vel))

    end_sec = integrate_tempo(total_beats, bpm_fn) + 2.2
    pedals = make_pedal_changes([integrate_tempo(b, bpm_fn) for b in pedal_beats], end_sec - 0.6)
    return raw_notes, pedals, round(end_sec, 3)


# ---------------------------------------------------------------------------
# 2. Twinkle Twinkle Little Star (C Major) — Mozart-Inspired 2-Part Solo
# ---------------------------------------------------------------------------
def build_twinkle_base():
    """Two-section solo piano Twinkle: (1) Tender music-box theme, (2) Flowing arpeggio variation."""
    # 12 bars of 4/4 (48 beats per section): A (bars 0-3), B (bars 4-7), A (bars 8-11)
    melody = [
        # A
        (0, 1, 60), (1, 1, 60), (2, 1, 67), (3, 1, 67),
        (4, 1, 69), (5, 1, 69), (6, 2, 67),
        (8, 1, 65), (9, 1, 65), (10, 1, 64), (11, 1, 64),
        (12, 1, 62), (13, 1, 62), (14, 2, 60),
        # B
        (16, 1, 67), (17, 1, 67), (18, 1, 65), (19, 1, 65),
        (20, 1, 64), (21, 1, 64), (22, 2, 62),
        (24, 1, 67), (25, 1, 67), (26, 1, 65), (27, 1, 65),
        (28, 1, 64), (29, 1, 64), (30, 2, 62),
        # A'
        (32, 1, 60), (33, 1, 60), (34, 1, 67), (35, 1, 67),
        (36, 1, 69), (37, 1, 69), (38, 2, 67),
        (40, 1, 65), (41, 1, 65), (42, 1, 64), (43, 1, 64),
        (44, 1, 62), (45, 1, 62), (46, 2.5, 60),
    ]

    # Harmonic progression per 2 beats (all 100% diatonic in C Major): (beat, bass, chord_tones)
    harmony = [
        (0, 48, [55, 60, 64]), (2, 48, [55, 60, 64]),
        (4, 41, [48, 53, 57]), (6, 48, [55, 60, 64]),
        (8, 41, [48, 53, 57]), (10, 48, [55, 60, 64]),
        (12, 43, [50, 55, 59]), (14, 48, [55, 60, 64]),

        (16, 48, [55, 60, 64]), (18, 41, [48, 53, 57]),
        (20, 48, [55, 60, 64]), (22, 43, [50, 55, 59]),
        (24, 48, [55, 60, 64]), (26, 41, [48, 53, 57]),
        (28, 48, [55, 60, 64]), (30, 43, [50, 55, 59]),

        (32, 48, [55, 60, 64]), (34, 48, [55, 60, 64]),
        (36, 41, [48, 53, 57]), (38, 48, [55, 60, 64]),
        (40, 41, [48, 53, 57]), (42, 48, [55, 60, 64]),
        (44, 43, [50, 55, 59]), (46, 48, [55, 60, 64]),
    ]

    # Compact 2-section form: full 48-beat theme + 16-beat shimmering high variation of A (total 64 beats)
    var_off = 49.0
    total_beats = var_off + 17.5

    def bpm_fn(b):
        base = 114.0 if b < var_off else 110.0
        if 45.5 <= b <= 49.0:
            base -= 15.0 * math.sin((b - 45.5) / 3.5 * math.pi)
        if b > var_off + 12.0:
            prog = min(1.0, (b - (var_off + 12.0)) / 4.5)
            base -= 28.0 * (prog ** 1.6)
        return max(60.0, base + 3.0 * math.sin(b * math.pi / 8.0))

    raw_notes = []
    pedal_beats = []

    # Section 1: Tender lyrical theme with graceful broken-chord Alberti accompaniment
    for b, dur, p in melody:
        t0 = integrate_tempo(b, bpm_fn)
        t1 = integrate_tempo(b + dur * 0.96, bpm_fn)
        phrase_swell = 6.0 * math.sin((b % 16) / 16.0 * math.pi)
        accent = 4 if (b % 4 == 0) else (2 if b % 2 == 0 else 0)
        vel = int(max(54, min(86, round(68 + phrase_swell + accent))))
        raw_notes.append(dict(start=t0, end=t1, pitch=p + 12, velocity=vel))

    for b, bass, tones in harmony:
        pedal_beats.append(b)
        pattern = [bass, tones[0], tones[1], tones[0]] if b < 46 else [bass, tones[0], tones[1], tones[2]]
        for idx, p in enumerate(pattern):
            nb = b + idx * 0.5
            t0 = integrate_tempo(nb, bpm_fn)
            t1 = integrate_tempo(nb + (2.0 if b == 46 else 0.75), bpm_fn)
            vel = 52 if idx == 0 else 42
            raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=vel))

    # Section 2 (Variation): Crystalline high music-box octaves + flowing 16th-note arpeggio left hand
    for b, dur, p in melody[:14]:
        nb = var_off + b
        t0 = integrate_tempo(nb, bpm_fn)
        t1 = integrate_tempo(nb + (3.2 if b == 14 else dur * 0.98), bpm_fn)
        vel = int(max(58, min(90, round(74 + 5 * math.sin(b / 16.0 * math.pi)))))
        raw_notes.append(dict(start=t0 + 0.008, end=t1, pitch=p + 24, velocity=vel))
        raw_notes.append(dict(start=t0, end=t1, pitch=p + 12, velocity=vel - 14))

    for b, bass, tones in harmony[:8]:
        nb0 = var_off + b
        pedal_beats.append(nb0)
        if b < 14:
            # Flowing 8-note ripple across 2 beats
            arp = [bass, tones[0], tones[1], tones[2], tones[1], tones[0], tones[2], tones[1]]
            for idx, p in enumerate(arp):
                nb = nb0 + idx * 0.25
                t0 = integrate_tempo(nb, bpm_fn)
                t1 = integrate_tempo(nb + 0.55, bpm_fn)
                vel = 55 if idx == 0 else 44 + (3 if idx == 3 else 0)
                raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=vel))
        else:
            # Final rolled C tonic chord
            for idx, p in enumerate([36, 48, 55, 60, 64, 67, 72]):
                t0 = integrate_tempo(nb0, bpm_fn) + idx * 0.032
                t1 = integrate_tempo(nb0 + 3.5, bpm_fn)
                raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=56 - idx * 2))

    end_sec = integrate_tempo(total_beats, bpm_fn) + 2.0
    pedals = make_pedal_changes([integrate_tempo(b, bpm_fn) for b in pedal_beats], end_sec - 0.5)
    return raw_notes, pedals, round(end_sec, 3)


# ---------------------------------------------------------------------------
# 3. Ode to Joy (D Major) — Stately Beethoven Concert Piano Transcription
# ---------------------------------------------------------------------------
def build_ode_base():
    """Expressive solo piano rendition of Beethoven's Ode to Joy in D Major (100% diatonic)."""
    # 16 bars of 4/4 (64 beats): Phrase A (0-16), A' (16-32), B (32-48), A' Grand (48-64)
    # Pitches in D Major: D5=74, E5=76, F#5=78, G5=79, A5=81, A4=69
    melody = [
        # Bar 1-4 (Phrase A)
        (0, 1, 78), (1, 1, 78), (2, 1, 79), (3, 1, 81),
        (4, 1, 81), (5, 1, 79), (6, 1, 78), (7, 1, 76),
        (8, 1, 74), (9, 1, 74), (10, 1, 76), (11, 1, 78),
        (12, 1.5, 78), (13.5, 0.5, 76), (14, 2, 76),
        # Bar 5-8 (Phrase A')
        (16, 1, 78), (17, 1, 78), (18, 1, 79), (19, 1, 81),
        (20, 1, 81), (21, 1, 79), (22, 1, 78), (23, 1, 76),
        (24, 1, 74), (25, 1, 74), (26, 1, 76), (27, 1, 78),
        (28, 1.5, 76), (29.5, 0.5, 74), (30, 2, 74),
        # Bar 9-12 (Phrase B)
        (32, 1, 76), (33, 1, 76), (34, 1, 78), (35, 1, 74),
        (36, 1, 76), (37, 0.5, 78), (37.5, 0.5, 79), (38, 1, 78), (39, 1, 74),
        (40, 1, 76), (41, 0.5, 78), (41.5, 0.5, 79), (42, 1, 78), (43, 1, 76),
        (44, 1, 74), (45, 1, 76), (46, 2, 69),
        # Bar 13-16 (Grand Finale A')
        (48, 1, 78), (49, 1, 78), (50, 1, 79), (51, 1, 81),
        (52, 1, 81), (53, 1, 79), (54, 1, 78), (55, 1, 76),
        (56, 1, 74), (57, 1, 74), (58, 1, 76), (59, 1, 78),
        (60, 1.5, 76), (61.5, 0.5, 74), (62, 3.0, 74),
    ]

    # Rich hymn harmonies (100% diatonic in D Major: D, A, Bm, G, F#m, Em): (beat, bass, inner_tones)
    chords = [
        # A
        (0, 50, [57, 62, 66]), (4, 45, [52, 57, 61]),
        (8, 50, [57, 62, 66]), (12, 45, [52, 57, 61]),
        # A'
        (16, 50, [57, 62, 66]), (20, 45, [52, 57, 61]),
        (24, 47, [54, 59, 62]), (26, 43, [50, 55, 59]),
        (28, 45, [52, 57, 61]), (30, 50, [57, 62, 66]),
        # B
        (32, 45, [52, 57, 61]), (34, 50, [57, 62, 66]),
        (36, 45, [52, 57, 61]), (38, 50, [57, 62, 66]),
        (40, 45, [52, 57, 61]), (42, 47, [54, 59, 62]),
        (44, 43, [50, 55, 59]), (46, 45, [52, 57, 61]),
        # Grand Finale A'
        (48, 38, [50, 57, 62, 66]), (52, 45, [52, 57, 61, 64]),
        (56, 47, [54, 59, 62, 66]), (58, 43, [50, 55, 59, 62]),
        (60, 45, [52, 57, 61, 64]), (62, 38, [50, 57, 62, 66]),
    ]

    total_beats = 66.5

    def bpm_fn(b):
        # Uplifting Beethoven choral Allegro (~116 BPM -> noble 112 BPM finale -> solemn ritardando)
        base = 116.0 if b < 48 else 112.0
        if 45.5 <= b <= 48.0:
            base -= 12.0 * math.sin((b - 45.5) / 2.5 * math.pi)
        if b > 58.0:
            prog = min(1.0, (b - 58.0) / 6.5)
            base -= 30.0 * (prog ** 1.6)
        return max(60.0, base + 3.0 * math.sin(b * math.pi / 8.0))

    raw_notes = []
    pedal_beats = []

    for b, dur, p in melody:
        t0 = integrate_tempo(b, bpm_fn)
        t1 = integrate_tempo(b + dur * 0.96, bpm_fn)
        grand = b >= 48
        phrase_swell = 6.0 * math.sin((b % 16) / 16.0 * math.pi)
        vel = int(max(58, min(96, round((82 if grand else 70) + phrase_swell + (4 if b % 4 == 0 else 0)))))
        raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=vel))
        if grand:
            # Noble choral doubling in lower octave (and soaring top octave on beats 48..62)
            raw_notes.append(dict(start=t0 - 0.008, end=t1, pitch=p - 12, velocity=vel - 12))

    for i, (b, bass, tones) in enumerate(chords):
        pedal_beats.append(b)
        next_b = chords[i + 1][0] if i + 1 < len(chords) else 65.5
        span = next_b - b
        grand = b >= 48

        if b == 62:
            # Deep majestic rolled tonic chord
            for k, p in enumerate([38, 45, 50, 57, 62, 66]):
                t0 = integrate_tempo(b, bpm_fn) + k * 0.025
                t1 = integrate_tempo(66.0, bpm_fn)
                raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=72 - k * 3))
            continue

        # Flowing left-hand broken chord accompaniment (quarter/eighth motion)
        step = 0.5
        steps = max(2, int(round(span / step)))
        arp = [bass, *tones, *reversed(tones[:-1])]
        for s_idx in range(steps):
            nb = b + s_idx * step
            p = arp[s_idx % len(arp)]
            t0 = integrate_tempo(nb, bpm_fn)
            t1 = integrate_tempo(nb + 0.9, bpm_fn)
            vel = (64 if grand else 54) if s_idx == 0 else (52 if grand else 44)
            raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=vel))
            if grand and s_idx == 0 and bass > 40:
                raw_notes.append(dict(start=t0, end=integrate_tempo(nb + 1.8, bpm_fn), pitch=bass - 12, velocity=62))

    end_sec = integrate_tempo(total_beats, bpm_fn) + 2.0
    pedals = make_pedal_changes([integrate_tempo(b, bpm_fn) for b in pedal_beats], end_sec - 0.5)
    return raw_notes, pedals, round(end_sec, 3)


# ---------------------------------------------------------------------------
# 4. Chopin Nocturne Op. 9 No. 2 (Eb Major) — Real MAESTRO Human Disklavier!
# ---------------------------------------------------------------------------
def extract_human_midi(path: Path, cutoff_sec: float, tail_hold_from: float, extra_tail: float = 2.4):
    """Load a genuine human-performed MIDI directly in real seconds, preserving authentic rubato, touch, and CC64 pedals."""
    mid = mido.MidiFile(path)
    t = 0.0
    active = defaultdict(deque)
    raw_notes = []
    raw_pedals = []
    for msg in mid:
        t += msg.time
        if msg.type == "control_change" and msg.control == 64:
            raw_pedals.append((t, msg.value))
        elif msg.type == "note_on" and msg.velocity > 0:
            active[msg.note].append((t, msg.velocity))
        elif msg.type == "note_off" or (msg.type == "note_on" and msg.velocity == 0):
            if active[msg.note]:
                onset, vel = active[msg.note].popleft()
                raw_notes.append((onset, t, msg.note, vel))

    first_note = min(n[0] for n in raw_notes)
    zero = first_note - 0.3
    notes = []
    for s, e, p, v in sorted(raw_notes):
        if s > cutoff_sec:
            continue
        ts = max(0.0, s - zero)
        te = min(cutoff_sec + extra_tail - 0.4 - zero, e - zero)
        if s >= tail_hold_from:
            te = max(te, cutoff_sec + extra_tail - 0.6 - zero)
        notes.append(dict(start=round(ts, 5), end=round(max(te, ts + 0.06), 5), pitch=p, velocity=int(max(22, min(112, v)))))

    pedals = []
    for pt, val in raw_pedals:
        if zero <= pt <= cutoff_sec + 0.1:
            pedals.append({"time": round(pt - zero, 4), "value": int(val)})
    end_sec = round((cutoff_sec - zero) + extra_tail, 3)
    pedals.append({"time": round(cutoff_sec - zero + 0.15, 4), "value": 108})
    pedals.append({"time": round(end_sec - 0.4, 4), "value": 0})
    return notes, pedals, end_sec


def build_nocturne_maestro_base():
    """Live human Yamaha Disklavier concert recording from Google Magenta MAESTRO v3.0.0."""
    return extract_human_midi(LOCAL_MIDI / "chopin_nocturne_maestro.mid", cutoff_sec=57.62, tail_hold_from=56.2, extra_tail=2.8)


def build_traumerei_horowitz_base():
    """Vladimir Horowitz's legendary human recording of Schumann's Träumerei (ATEPP)."""
    return extract_human_midi(LOCAL_MIDI / "traumerei_horowitz_atepp.mid", cutoff_sec=79.50, tail_hold_from=77.2, extra_tail=2.8)


# ---------------------------------------------------------------------------
# 5. A Maiden's Prayer (Eb Major) — Real Human MIDI with 328 Sustain Pedals
# ---------------------------------------------------------------------------
def build_prayer_base():
    path = PF_SCORES / "prayer.mid"
    raw, midi = read_midi_notes(path)
    first = min(n[0] for n in raw)
    tempos = {0.0: 83.0}
    pedal_raw = []
    tick = 0
    for msg in mido.merge_tracks(midi.tracks):
        tick += msg.time
        beat = tick / midi.ticks_per_beat
        if msg.type == "set_tempo":
            tempos[beat] = mido.tempo2bpm(msg.tempo)
        elif msg.type == "control_change" and msg.control == 64:
            pedal_raw.append((beat, msg.value))

    segments = []
    for beat, bpm in sorted(tempos.items()):
        sec = 0.0 if not segments else segments[-1][1] + (beat - segments[-1][0]) * 60.0 / segments[-1][2]
        segments.append((beat, sec, bpm))
    starts = [b for b, _, _ in segments]

    def to_sec(beat):
        b, sec, bpm = segments[bisect_right(starts, beat) - 1]
        return sec + (beat - b) * 60.0 / bpm

    zero = to_sec(first)
    clock = lambda b: 0.25 + to_sec(b) - zero

    cutoff_sec = 86.2
    notes = []
    for start, end, pitch, vel, _ in raw:
        t_start = clock(start)
        if t_start > cutoff_sec:
            continue
        t_end = min(clock(end), 88.9)
        if t_end <= t_start + 0.04:
            t_end = t_start + 0.12
        shaped_vel = int(max(30, min(104, round(vel * 0.92 + (6 if pitch >= 67 else -3)))))
        notes.append(dict(start=round(t_start, 5), end=round(t_end, 5), pitch=pitch, velocity=shaped_vel))

    for n in notes:
        if n["start"] >= 85.4:
            n["end"] = max(n["end"], 88.8)

    pedals = []
    for b, val in pedal_raw:
        ts = clock(b)
        if 0.0 <= ts <= 88.8:
            pedals.append({"time": round(ts, 4), "value": int(val)})
    pedals.append({"time": 89.2, "value": 0})
    return notes, pedals, 90.8


# ---------------------------------------------------------------------------
# 6. Canon in D (D Major) — Expressive Concert Cut with Pedal & Rubato
# ---------------------------------------------------------------------------
def build_canon_base():
    path = PF_SCORES / "piano_canon.mid"
    raw, _ = read_midi_notes(path)
    itinerary = [(0.0, 64.0), (144.0, 176.0)]
    unfolded = []
    elapsed = 0.0
    for first, last in itinerary:
        for start, end, pitch, vel, ch in raw:
            if first <= start < last:
                unfolded.append((elapsed + (start - first), elapsed + (min(end, last) - first), pitch, ch))
        elapsed += last - first

    for pitch in (38, 50, 57, 62, 66, 74):
        unfolded.append((96.0, 100.5, pitch, 0))

    def bpm_fn(b):
        bpm = 98.0 + (6.0 * min(1.0, max(0.0, (b - 16.0) / 56.0)))
        phase = b % 16.0
        if phase > 14.2:
            bpm -= 4.0 * math.sin((phase - 14.2) / 1.8 * math.pi)
        if b > 91.5:
            prog = min(1.0, (b - 91.5) / 5.5)
            bpm -= 26.0 * (prog ** 1.7)
        return bpm

    by_beat = defaultdict(list)
    for item in unfolded:
        by_beat[round(item[0], 4)].append(item)

    notes = []
    for b_key in sorted(by_beat.keys()):
        chord_notes = sorted(by_beat[b_key], key=lambda x: x[2])
        top_pitch = chord_notes[-1][2]
        for idx, (s, e, pitch, _) in enumerate(chord_notes):
            t_start = integrate_tempo(s, bpm_fn)
            t_end = integrate_tempo(e, bpm_fn)
            if len(chord_notes) >= 3:
                t_start += idx * (0.022 if s >= 96.0 else 0.007)
            cycle_idx = int(s // 16.0)
            cycle_base = 56 if cycle_idx == 0 else (64 if cycle_idx < 4 else 72)
            if s >= 96.0:
                cycle_base = 62
            phrase_swell = 6.5 * math.sin((s % 16.0) / 16.0 * math.pi)
            bar_accent = 3.5 if abs(s % 2.0) < 0.03 else 0.0
            is_melody = (pitch == top_pitch and pitch >= 66 and s >= 16.0)
            voice_boost = 13 if is_melody else (-7 if pitch < 55 else -2)
            vel = int(max(36, min(98, round(cycle_base + phrase_swell + bar_accent + voice_boost))))
            notes.append(dict(start=round(t_start, 5), end=round(max(t_end, t_start + 0.08), 5), pitch=pitch, velocity=vel))

    duration = round(max(n["end"] for n in notes) + 2.2, 3)
    # Clean pedal change every 2 beats (every harmony step in Canon's ground bass!)
    pedal_times = [integrate_tempo(b, bpm_fn) for b in range(0, 98, 2)]
    pedals = make_pedal_changes(pedal_times, duration - 0.5)
    return notes, pedals, duration


# ---------------------------------------------------------------------------
# 7. Für Elise (A Minor -> A Major) — Wilhelm Kempff Real Human Performance (ATEPP)
# ---------------------------------------------------------------------------
def build_elise_base():
    """Wilhelm Kempff's live human concert recording of Beethoven's Für Elise (complete A-A-B-A-B-A main theme)."""
    return extract_human_midi(LOCAL_MIDI / "elise_kempff_atepp.mid", cutoff_sec=65.90, tail_hold_from=64.95, extra_tail=2.5)


# ---------------------------------------------------------------------------
# 8. Frère Jacques / 两只老虎 (D Major -> D Minor = Mahler Sym. 1 Mvt. 3!)
# ---------------------------------------------------------------------------
def build_frere_base():
    """Two-section solo piano round in D Major:
    (1) Pendulum ostinato bass D-A + singing theme (becomes Mahler's exact D-minor funeral march!)
    (2) True 2-voice canon round + warm harmonies, ending on a deep resonant cadence.
    100% diatonic in D Major (with cadential C# on V so Harmonic Minor contrasts with Natural Minor).
    """
    # 16 beats = 4 phrases (4/4 time, 8 bars total per round)
    # D4=62, E4=64, F#4=66, G4=67, A4=69, B4=71, A3=57
    tune = [
        (0, 1, 62), (1, 1, 64), (2, 1, 66), (3, 1, 62),
        (4, 1, 62), (5, 1, 64), (6, 1, 66), (7, 1, 62),
        (8, 1, 66), (9, 1, 67), (10, 2, 69),
        (12, 1, 66), (13, 1, 67), (14, 2, 69),
        (16, 0.5, 69), (16.5, 0.5, 71), (17, 0.5, 69), (17.5, 0.5, 67), (18, 1, 66), (19, 1, 62),
        (20, 0.5, 69), (20.5, 0.5, 71), (21, 0.5, 69), (21.5, 0.5, 67), (22, 1, 66), (23, 1, 62),
        (24, 1, 62), (25, 1, 57), (26, 2, 62),
        (28, 1, 62), (29, 1, 57), (30, 2, 62),
    ]

    sec2_off = 32.0
    total_beats = 70.0  # Section 1 (0..32) + Section 2 Canon (32..68) + close

    def bpm_fn(b):
        base = 114.0 if b < sec2_off else 118.0
        if b > 63.0:
            prog = min(1.0, (b - 63.0) / 6.0)
            base -= 30.0 * (prog ** 1.6)
        return max(62.0, base + 3.0 * math.sin(b * math.pi / 8.0))

    raw_notes = []
    pedal_beats = []

    # Section 1: Mahler-like pendulum bass (D2-A2 / D3-A3) + warm solo melody
    for bar in range(8):
        b0 = bar * 4.0
        pedal_beats.append(b0)
        for beat_i in range(4):
            nb = b0 + beat_i
            bass_p = 50 if beat_i % 2 == 0 else 45  # D3 - A2 pendulum!
            t0 = integrate_tempo(nb, bpm_fn)
            t1 = integrate_tempo(nb + 0.92, bpm_fn)
            raw_notes.append(dict(start=t0, end=t1, pitch=bass_p, velocity=56 if beat_i == 0 else 46))
            # Subtle inner harmony on beats 1 and 3
            if beat_i == 0:
                inner = [57, 61] if bar in (6, 7) else [57]  # C# on V in bar 7-8 cadence!
                if bar == 6 or bar == 7:
                    # Beat 0 = D, Beat 1 = A(C#), Beat 2 = D
                    raw_notes.append(dict(start=integrate_tempo(b0 + 1.0, bpm_fn), end=integrate_tempo(b0 + 1.9, bpm_fn), pitch=61, velocity=48))
                else:
                    raw_notes.append(dict(start=t0, end=integrate_tempo(nb + 1.8, bpm_fn), pitch=57, velocity=44))

    for b, dur, p in tune:
        t0 = integrate_tempo(b, bpm_fn)
        t1 = integrate_tempo(b + dur * 0.94, bpm_fn)
        vel = int(max(56, min(84, round(70 + 5 * math.sin(b * math.pi / 8.0) + (4 if b % 4 == 0 else 0)))))
        raw_notes.append(dict(start=t0, end=t1, pitch=p + 12, velocity=vel))

    # Section 2: Two-voice canon! Voice 1 sings high (D5..B5) at beat 32, Voice 2 enters 4 beats later (beat 36) at D4..B4!
    for bar in range(9):
        b0 = sec2_off + bar * 4.0
        pedal_beats.append(b0)
        if bar < 8:
            for beat_i in range(4):
                nb = b0 + beat_i
                bass_p = 38 if beat_i % 2 == 0 else 45  # Deep D2 - A2
                t0 = integrate_tempo(nb, bpm_fn)
                t1 = integrate_tempo(nb + 0.95, bpm_fn)
                raw_notes.append(dict(start=t0, end=t1, pitch=bass_p, velocity=62 if beat_i == 0 else 50))
            if bar in (6, 7):
                raw_notes.append(dict(start=integrate_tempo(b0 + 1.0, bpm_fn), end=integrate_tempo(b0 + 1.9, bpm_fn), pitch=52, velocity=50))
                raw_notes.append(dict(start=integrate_tempo(b0 + 1.0, bpm_fn), end=integrate_tempo(b0 + 1.9, bpm_fn), pitch=61, velocity=52))

    # Canon Voice 1 (upper octave)
    for b, dur, p in tune:
        nb = sec2_off + b
        t0 = integrate_tempo(nb, bpm_fn)
        t1 = integrate_tempo(nb + dur * 0.95, bpm_fn)
        vel = int(max(62, min(90, round(77 + 5 * math.sin(b * math.pi / 8.0)))))
        raw_notes.append(dict(start=t0, end=t1, pitch=p + 12, velocity=vel))

    # Canon Voice 2 (enters 4 beats later, warm middle register)
    for b, dur, p in tune:
        nb = sec2_off + 4.0 + b
        if nb >= 64.0:
            break
        t0 = integrate_tempo(nb, bpm_fn)
        t1 = integrate_tempo(nb + dur * 0.92, bpm_fn)
        vel = int(max(50, min(72, round(60 + 4 * math.sin(b * math.pi / 8.0)))))
        raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=vel))

    # Final resonant rolled tonic D chord at beat 64.0
    pedal_beats.append(64.0)
    for idx, p in enumerate([38, 45, 50, 57, 62, 66, 74]):
        t0 = integrate_tempo(64.0, bpm_fn) + idx * 0.028
        t1 = integrate_tempo(69.0, bpm_fn)
        raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=66 - idx * 2))

    end_sec = integrate_tempo(total_beats, bpm_fn) + 1.6
    pedals = make_pedal_changes([integrate_tempo(b, bpm_fn) for b in pedal_beats], end_sec - 0.5)
    return raw_notes, pedals, round(end_sec, 3)


# ---------------------------------------------------------------------------
# 9. Jingle Bells / 铃儿响叮当 (C Major) — Sparkling 2-Chorus Piano Solo
# ---------------------------------------------------------------------------
def build_jingle_base():
    """Expressive 2-chorus solo piano arrangement of Jingle Bells in C Major (100% diatonic)."""
    # 16 bars of 4/4 (64 beats per chorus); E5=76, G5=79, C5=72, D5=74, F5=77
    chorus = [
        # Bars 1-4
        (0, 1, 76), (1, 1, 76), (2, 2, 76),
        (4, 1, 76), (5, 1, 76), (6, 2, 76),
        (8, 1, 76), (9, 1, 79), (10, 1.5, 72), (11.5, 0.5, 74),
        (12, 3.5, 76),
        # Bars 5-8
        (16, 1, 77), (17, 1, 77), (18, 1.5, 77), (19.5, 0.5, 77),
        (20, 1, 77), (21, 1, 76), (22, 1, 76), (23, 0.5, 76), (23.5, 0.5, 76),
        (24, 1, 76), (25, 1, 74), (26, 1, 74), (27, 1, 76),
        (28, 2, 74), (30, 2, 79),
        # Bars 9-12
        (32, 1, 76), (33, 1, 76), (34, 2, 76),
        (36, 1, 76), (37, 1, 76), (38, 2, 76),
        (40, 1, 76), (41, 1, 79), (42, 1.5, 72), (43.5, 0.5, 74),
        (44, 3.5, 76),
        # Bars 13-16
        (48, 1, 77), (49, 1, 77), (50, 1.5, 77), (51.5, 0.5, 77),
        (52, 1, 77), (53, 1, 76), (54, 1, 76), (55, 0.5, 76), (55.5, 0.5, 76),
        (56, 1, 79), (57, 1, 79), (58, 1, 77), (59, 1, 74),
        (60, 3.6, 72),
    ]

    # Diatonic C-Major harmony per 4 beats: (beat, bass, chord_tones)
    chords = [
        (0, 48, [55, 60, 64]), (4, 48, [55, 60, 64]),
        (8, 48, [55, 60, 64]), (12, 45, [52, 57, 60]),  # Am7 warmth on hold!
        (16, 41, [48, 53, 57]), (20, 48, [55, 60, 64]),
        (24, 50, [53, 57, 60]), (28, 43, [50, 55, 59]),  # Dm7 -> G
        (32, 48, [55, 60, 64]), (36, 48, [55, 60, 64]),
        (40, 48, [55, 60, 64]), (44, 48, [55, 60, 64]),
        (48, 41, [48, 53, 57]), (52, 48, [55, 60, 64]),
        (56, 43, [50, 55, 59]), (60, 48, [55, 60, 64]),
    ]

    # Play 1 full lively chorus (64 beats) + expressive grand final half-chorus (32 beats, beats 32..64) = 96 beats (~43s)
    total_beats = 98.0

    def bpm_fn(b):
        base = 162.0 if b < 64.0 else 156.0
        if 60.5 <= b <= 64.0:
            base -= 16.0 * math.sin((b - 60.5) / 3.5 * math.pi)
        if b > 88.0:
            prog = min(1.0, (b - 88.0) / 8.0)
            base -= 40.0 * (prog ** 1.6)
        return max(80.0, base + 3.5 * math.sin(b * math.pi / 16.0))

    raw_notes = []
    pedal_beats = []

    # Full Chorus 1 (beats 0..64) — bouncy light stride/arpeggio
    for b, dur, p in chorus:
        t0 = integrate_tempo(b, bpm_fn)
        t1 = integrate_tempo(b + dur * 0.90, bpm_fn)
        vel = int(max(60, min(88, round(74 + 5 * math.sin(b * math.pi / 16.0) + (5 if b % 4 == 0 else 0)))))
        raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=vel))

    for b, bass, tones in chords:
        pedal_beats.append(b)
        arp = [bass, tones[0], tones[1], tones[2], tones[1], tones[0], tones[2], tones[1]]
        for idx, p in enumerate(arp):
            if b == 60 and idx >= 5:
                continue
            nb = b + idx * 0.5
            t0 = integrate_tempo(nb, bpm_fn)
            t1 = integrate_tempo(nb + 0.72, bpm_fn)
            raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=56 if idx == 0 else 44))

    # Grand Reprise (second half of chorus, beats 64..96, singing octaves + full rolling bass)
    for b, dur, p in chorus:
        if b < 32:
            continue
        nb = 64.0 + (b - 32.0)
        t0 = integrate_tempo(nb, bpm_fn)
        t1 = integrate_tempo(nb + (4.0 if b == 60 else dur * 0.92), bpm_fn)
        vel = int(max(64, min(94, round(82 + 4 * math.sin(nb * math.pi / 16.0)))))
        raw_notes.append(dict(start=t0 + 0.007, end=t1, pitch=p + 12, velocity=vel))
        raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=vel - 14))

    for b, bass, tones in chords:
        if b < 32:
            continue
        nb0 = 64.0 + (b - 32.0)
        pedal_beats.append(nb0)
        if b == 60:
            for idx, p in enumerate([36, 48, 55, 60, 64, 67, 72]):
                t0 = integrate_tempo(nb0, bpm_fn) + idx * 0.025
                t1 = integrate_tempo(nb0 + 4.2, bpm_fn)
                raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=70 - idx * 2))
            continue
        arp = [bass - 12 if bass >= 48 else bass, bass, tones[0], tones[1], tones[2], tones[1], tones[0], tones[1]]
        for idx, p in enumerate(arp):
            nb = nb0 + idx * 0.5
            t0 = integrate_tempo(nb, bpm_fn)
            t1 = integrate_tempo(nb + 0.8, bpm_fn)
            raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=64 if idx == 0 else 48))

    end_sec = integrate_tempo(total_beats, bpm_fn) + 1.8
    pedals = make_pedal_changes([integrate_tempo(b, bpm_fn) for b in pedal_beats], end_sec - 0.5)
    return raw_notes, pedals, round(end_sec, 3)


# ---------------------------------------------------------------------------
# 10. Mendelssohn Wedding March / 婚礼进行曲 (C Major) — Official Mutopia Score
# ---------------------------------------------------------------------------
def build_wedding_base():
    """Mendelssohn's Wedding March Op. 61 (C Major) opening trumpet fanfare + complete triumphant main theme."""
    path = LOCAL_MIDI / "wedding_march_mendelssohn.mid"
    raw, _ = read_midi_notes(path)

    # Opening fanfare + full main theme ending on the thunderous tonic C chord at beat 102.0!
    cutoff_beat = 102.5

    def bpm_fn(b):
        # Mendelssohn's festive march tempo (132 BPM) with ceremonial close
        base = 132.0
        if b > 96.0:
            prog = min(1.0, (b - 96.0) / 6.5)
            base -= 28.0 * (prog ** 1.5)
        return max(80.0, base + 2.5 * math.sin(b * math.pi / 16.0))

    by_beat = defaultdict(list)
    for start, end, pitch, vel, ch in raw:
        if start <= cutoff_beat:
            by_beat[round(start, 4)].append((start, end, pitch, ch))

    notes = []
    pedal_beats = []
    for b_key in sorted(by_beat.keys()):
        group = sorted(by_beat[b_key], key=lambda x: x[2])
        top_p = group[-1][2]
        if abs(b_key % 2.0) < 0.04 and b_key >= 14.0:
            pedal_beats.append(b_key)
        for idx, (s, e, pitch, _) in enumerate(group):
            t0 = integrate_tempo(s, bpm_fn)
            end_b = 105.5 if s >= 101.8 else min(e, 105.5)
            t1 = integrate_tempo(end_b, bpm_fn)
            if len(group) >= 4:
                t0 += idx * (0.016 if s >= 101.8 else 0.004)
            # Ceremonial fanfare & march dynamics
            is_fanfare = s < 16.0
            is_top = pitch == top_p
            downbeat = abs(s % 4.0) < 0.04
            base_v = 74 if is_fanfare else (80 if is_top else 64)
            vel = int(max(44, min(98, round(base_v + (6 if downbeat else 0) + 4 * math.sin(s * math.pi / 16.0)))))
            notes.append(dict(start=round(t0, 5), end=round(max(t1, t0 + 0.07), 5), pitch=pitch, velocity=vel))

    duration = round(max(n["end"] for n in notes) + 2.2, 3)
    pedals = make_pedal_changes([integrate_tempo(b, bpm_fn) for b in pedal_beats], duration - 0.5)
    return notes, pedals, duration


# ---------------------------------------------------------------------------
# 11. Super Mario Bros. Ground Theme / 超级马里奥 (C Major) — Ragtime Piano Solo
# ---------------------------------------------------------------------------
def build_mario_base():
    """Swinging solo piano rendition of Koji Kondo's Super Mario Bros. Overworld Theme in C Major."""
    # 4/4 time (beats): Intro (8 beats) + Theme A x2 (32 beats) + Theme B (32 beats) = 72 beats (~36s)
    # C5=72, D5=74, E5=76, F5=77, G5=79, A5=81, B5=83, C6=84; G4=67, A4=69, B4=71
    intro_rh = [
        (0.0, 0.4, 76), (0.5, 0.4, 76), (1.5, 0.4, 76), (2.5, 0.4, 72), (3.0, 0.8, 76),
        (4.0, 0.9, 79), (6.0, 0.9, 67),
    ]
    intro_lh = [
        (0.0, 0.4, 62), (0.5, 0.4, 62), (1.5, 0.4, 62), (2.5, 0.4, 62), (3.0, 0.8, 62),
        (4.0, 0.9, 55), (6.0, 0.9, 43),
    ]

    # Theme A (16 beats)
    theme_a_rh = [
        (0.0, 0.9, 72), (1.5, 0.9, 67), (3.0, 0.9, 64),
        (4.5, 0.7, 69), (5.5, 0.7, 71), (6.5, 0.45, 70), (7.0, 0.8, 69),
        (8.0, 0.62, 67), (8.67, 0.62, 76), (9.33, 0.62, 79), (10.0, 0.8, 81), (11.0, 0.45, 77), (11.5, 0.45, 79),
        (12.5, 0.8, 76), (13.5, 0.45, 72), (14.0, 0.45, 74), (14.5, 0.9, 71),
    ]
    theme_a_lh = [
        # Stride bass + crisp syncopated chords
        (0.0, 0.7, 48), (1.0, 0.4, 64), (1.5, 0.7, 43), (2.5, 0.4, 60), (3.0, 0.7, 52), (3.5, 0.4, 55),
        (4.5, 0.7, 41), (5.0, 0.4, 57), (5.5, 0.7, 43), (6.5, 0.45, 58), (7.0, 0.7, 45), (7.5, 0.4, 57),
        (8.0, 0.62, 48), (8.67, 0.62, 55), (9.33, 0.62, 60), (10.0, 0.8, 41), (11.0, 0.45, 53), (11.5, 0.45, 55),
        (12.5, 0.8, 48), (13.5, 0.45, 52), (14.0, 0.45, 53), (14.5, 0.9, 43), (15.0, 0.5, 55),
    ]

    # Theme B (32 beats — iconic playful ragtime section!)
    def b_motif(off):
        return [
            (off + 1.0, 0.45, 79), (off + 1.5, 0.45, 78), (off + 2.0, 0.45, 77), (off + 2.5, 0.85, 75), (off + 3.5, 0.45, 76),
        ]

    theme_b_rh = [
        *b_motif(0),
        (4.5, 0.45, 68), (5.0, 0.45, 69), (5.5, 0.45, 72), (6.5, 0.45, 69), (7.0, 0.45, 72), (7.5, 0.45, 74),
        *b_motif(8),
        (12.5, 0.8, 84), (13.5, 0.45, 84), (14.0, 1.2, 84),
        *b_motif(16),
        (20.5, 0.45, 68), (21.0, 0.45, 69), (21.5, 0.45, 72), (22.5, 0.45, 69), (23.0, 0.45, 72), (23.5, 0.45, 74),
        (25.0, 1.1, 75), (26.5, 1.1, 74), (28.0, 1.8, 72),
    ]
    theme_b_lh = [
        # Bar 1-2: C - G - C | F - C - F
        (0.0, 0.6, 48), (1.5, 0.6, 55), (3.0, 0.6, 60),
        (4.0, 0.6, 41), (5.5, 0.6, 53), (6.0, 0.6, 57), (7.0, 0.6, 48),
        # Bar 3-4: C - G - C | G - G - G
        (8.0, 0.6, 48), (9.5, 0.6, 55), (11.0, 0.6, 60),
        (12.5, 0.6, 55), (13.5, 0.45, 55), (14.0, 0.9, 55), (15.0, 0.5, 43),
        # Bar 5-6: C - G - C | F - C - F
        (16.0, 0.6, 48), (17.5, 0.6, 55), (19.0, 0.6, 60),
        (20.0, 0.6, 41), (21.5, 0.6, 53), (22.0, 0.6, 57), (23.0, 0.6, 48),
        # Bar 7-8: Ab/G# - Bb/G - C finale!
        (25.0, 1.1, 44), (25.0, 1.1, 56), (26.5, 1.1, 46), (26.5, 1.1, 58),
        (28.0, 2.2, 48), (28.0, 2.2, 55), (28.0, 2.2, 60), (28.0, 2.2, 64),
    ]

    total_beats = 74.0

    def bpm_fn(b):
        # Authentic Koji Kondo Overworld bounce (~196 BPM) with playful closing ritardando
        base = 196.0
        if b > 65.0:
            prog = min(1.0, (b - 65.0) / 7.0)
            base -= 38.0 * (prog ** 1.5)
        return max(124.0, base + 2.5 * math.sin(b * math.pi / 8.0))

    raw_notes = []
    pedal_beats = [0.0, 4.0, 8.0, 12.0, 16.0, 20.0, 24.0, 28.0, 32.0, 36.0, 40.0, 44.0, 48.0, 52.0, 56.0, 60.0, 65.0, 66.5, 68.0]

    def emit(seq, off, is_rh):
        for b, dur, p in seq:
            nb = off + b
            t0 = integrate_tempo(nb, bpm_fn)
            t1 = integrate_tempo(nb + dur, bpm_fn)
            accent = 6 if (b % 4 == 0 or b % 2 == 1.5) else 0
            vel = int(max(48, min(94, round((78 if is_rh else 58) + accent))))
            raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=vel))

    emit(intro_rh, 0.0, True)
    emit(intro_lh, 0.0, False)
    emit(theme_a_rh, 8.0, True)
    emit(theme_a_lh, 8.0, False)
    emit(theme_a_rh, 24.0, True)
    emit(theme_a_lh, 24.0, False)
    emit(theme_b_rh, 40.0, True)
    emit(theme_b_lh, 40.0, False)

    end_sec = integrate_tempo(total_beats, bpm_fn) + 1.6
    # Very light jazz/ragtime touch of pedal only on cadence chords so syncopation stays crisp!
    pedals = [
        {"time": round(integrate_tempo(65.0, bpm_fn), 4), "value": 90},
        {"time": round(integrate_tempo(66.4, bpm_fn), 4), "value": 0},
        {"time": round(integrate_tempo(66.5, bpm_fn), 4), "value": 90},
        {"time": round(integrate_tempo(67.9, bpm_fn), 4), "value": 0},
        {"time": round(integrate_tempo(68.0, bpm_fn), 4), "value": 110},
        {"time": round(end_sec - 0.5, 4), "value": 0},
    ]
    return raw_notes, pedals, round(end_sec, 3)


def humanize_score_midi(
    path: Path,
    cutoff_sec: float | None = None,
    tempo_scale: float = 1.0,
    rubato_amp: float = 0.045,
    phrase_sec: float = 6.5,
    pedal_interval_sec: float = 1.4,
    use_existing_pedal: bool = True,
    ending_rit_sec: float = 4.0,
    melody_boost: int = 11,
    accomp_cut: int = -12,
    extra_tail: float = 2.4,
):
    """Transform a notated piano MIDI into an expressive, non-mechanical concert solo:
    - Preserves real tempo changes & existing CC64 sustain pedals when present
    - Applies smooth sinusoidal phrase-arc rubato + warm closing ritardando
    - Separates singing top melody voice from gentle accompaniment & grounded bass
    - Gently rolls 4+ note chords and synthesizes clean pianist syncopated pedal changes
    """
    mid = mido.MidiFile(path)
    active = defaultdict(deque)
    raw_notes = []
    raw_pedals = []
    cur = 0.0
    for msg in mid:
        cur += msg.time * tempo_scale
        if msg.type == "note_on" and msg.velocity > 0:
            active[(msg.channel, msg.note)].append((cur, msg.velocity))
        elif msg.type == "note_off" or (msg.type == "note_on" and msg.velocity == 0):
            key = (msg.channel, msg.note)
            if active[key]:
                st, vel = active[key].popleft()
                raw_notes.append((st, cur, msg.note, vel))
        elif msg.type == "control_change" and msg.control == 64:
            raw_pedals.append((cur, msg.value))

    if not raw_notes:
        raise ValueError(f"Empty MIDI: {path}")

    raw_notes.sort(key=lambda x: (x[0], x[2]))
    zero = raw_notes[0][0]
    norm = [(s - zero, e - zero, p, v) for s, e, p, v in raw_notes]
    max_raw = norm[-1][0]
    cut = min(cutoff_sec * tempo_scale, max_raw + 0.05) if cutoff_sec is not None else max_raw + 0.05
    kept = [n for n in norm if n[0] <= cut]

    # Smooth musical time warp: subtle phrase-arc rubato + closing ritardando
    def warp(t: float) -> float:
        w = t + rubato_amp * (phrase_sec / (2.0 * math.pi)) * (1.0 - math.cos(2.0 * math.pi * t / phrase_sec))
        rit_start = max(0.0, cut - ending_rit_sec)
        if t > rit_start and ending_rit_sec > 0.2:
            prog = min(1.0, (t - rit_start) / ending_rit_sec)
            w += 0.22 * ending_rit_sec * (prog ** 2.3)
        return 0.25 + w

    # Group simultaneous onsets (within 25ms) to voice melody vs accompaniment cleanly
    buckets = defaultdict(list)
    for s, e, p, v in kept:
        buckets[round(s / 0.025)].append((s, e, p, v))

    # Check if input MIDI had flat velocity (e.g. all 90 or all 127)
    unique_vels = len(set(v for _, _, _, v in kept))
    flat_vel = unique_vels <= 3

    notes = []
    bass_change_times = []
    last_bass_t = -99.0
    last_bass_p = -1
    tail_hold_from = max(0.0, cut - 0.55)

    for bkey in sorted(buckets.keys()):
        grp = sorted(buckets[bkey], key=lambda x: x[2])
        top_p = grp[-1][2]
        low_p = grp[0][2]
        s0 = grp[0][0]

        if low_p < 57 and (low_p != last_bass_p or s0 - last_bass_t >= pedal_interval_sec):
            if s0 - last_bass_t >= max(0.55, pedal_interval_sec * 0.55):
                bass_change_times.append(warp(s0))
                last_bass_t = s0
                last_bass_p = low_p

        phrase_wave = math.sin(s0 * math.pi / phrase_sec)
        bar_accent = 4.5 if (bkey % 16 == 0) else 0.0

        for idx, (s, e, p, v) in enumerate(grp):
            ts = warp(s)
            te = warp(min(e, cut + 0.3))
            # Natural micro-roll for lush 4+ note chords & slight expressive melody lead
            if len(grp) >= 4:
                ts += idx * 0.010
            elif len(grp) >= 2 and p == top_p:
                ts += 0.004

            # Deterministic subtle human timing jitter (±5ms)
            jitter = 0.005 * math.sin(s * 17.3 + p * 1.9)
            ts = max(0.15, ts + jitter)

            if flat_vel:
                base_v = 74 if p == top_p else (60 if p == low_p and p < 55 else 54)
            else:
                # Normalize overly hot 127 MIDIs while keeping original dynamic contour
                scaled = v * 0.68 if max(x[3] for x in kept) >= 120 else v * 0.90
                base_v = scaled + (melody_boost if p == top_p else (0 if p == low_p and p < 55 else accomp_cut))

            shaped = base_v + 6.5 * phrase_wave + bar_accent + 2.5 * math.cos(s * 3.7 + p)
            vel = int(max(30, min(100, round(shaped))))

            if s >= tail_hold_from:
                te = max(te, warp(cut) + extra_tail - 0.65)
            notes.append(dict(start=round(ts, 5), end=round(max(te, ts + 0.07), 5), pitch=p, velocity=vel))

    end_sec = round(warp(cut) + extra_tail, 3)

    if use_existing_pedal and len(raw_pedals) >= 12:
        pedals = []
        for pt, val in raw_pedals:
            rel = pt - zero
            if 0.0 <= rel <= cut + 0.1:
                pedals.append({"time": round(warp(rel), 4), "value": int(val)})
        pedals.append({"time": round(warp(cut) + 0.1, 4), "value": 108})
        pedals.append({"time": round(end_sec - 0.45, 4), "value": 0})
    else:
        if not bass_change_times:
            bass_change_times = [warp(t) for t in [i * pedal_interval_sec for i in range(int(cut / pedal_interval_sec) + 1)]]
        pedals = make_pedal_changes(bass_change_times, end_sec - 0.45)

    return notes, pedals, end_sec


# ---------------------------------------------------------------------------
# 12. Farewell / 送别 (长亭外，古道边 — C Major, Romantic Solo Piano Ballad)
# ---------------------------------------------------------------------------
def build_farewell_cn_base():
    """Tender 2-verse solo piano arrangement of Songbie / Dreaming of Home and Mother (1868, C Major)."""
    # 4/4 time, 16 bars = 64 beats per verse.
    # C4=60, D4=62, E4=64, F4=65, G4=67, A4=69, B4=71, C5=72, D5=74, E5=76
    verse_melody = [
        # 长亭外，古道边，芳草碧连天
        (0.0, 1.0, 67), (1.0, 0.5, 64), (1.5, 0.5, 67), (2.0, 2.0, 72),
        (4.0, 1.0, 69), (5.0, 1.0, 72), (6.0, 2.0, 67),
        (8.0, 1.0, 67), (9.0, 0.5, 60), (9.5, 0.5, 62), (10.0, 1.0, 64), (11.0, 0.5, 62), (11.5, 0.5, 60),
        (12.0, 3.6, 62),
        # 晚风拂柳笛声残，夕阳山外山
        (16.0, 1.0, 67), (17.0, 0.5, 64), (17.5, 0.5, 67), (18.0, 1.5, 72), (19.5, 0.5, 71),
        (20.0, 1.0, 69), (21.0, 1.0, 72), (22.0, 2.0, 67),
        (24.0, 1.0, 67), (25.0, 0.5, 62), (25.5, 0.5, 64), (26.0, 1.5, 65), (27.5, 0.5, 59),
        (28.0, 3.6, 60),
        # 天之涯，地之角，知交半零落
        (32.0, 1.0, 69), (33.0, 1.0, 72), (34.0, 2.0, 72),
        (36.0, 1.0, 71), (37.0, 0.5, 69), (37.5, 0.5, 71), (38.0, 2.0, 72),
        (40.0, 0.5, 69), (40.5, 0.5, 71), (41.0, 0.5, 72), (41.5, 0.5, 69), (42.0, 0.5, 67), (42.5, 0.5, 64), (43.0, 1.0, 60),
        (44.0, 3.6, 62),
        # 一壶浊酒尽余欢，今宵别梦寒
        (48.0, 1.0, 67), (49.0, 0.5, 64), (49.5, 0.5, 67), (50.0, 1.5, 72), (51.5, 0.5, 71),
        (52.0, 1.0, 69), (53.0, 1.0, 72), (54.0, 2.0, 67),
        (56.0, 1.0, 67), (57.0, 0.5, 62), (57.5, 0.5, 64), (58.0, 1.5, 65), (59.5, 0.5, 59),
        (60.0, 3.8, 60),
    ]

    # Diatonic C Major flowing arpeggio harmony (beat, bass, arp_notes)
    harmony = [
        (0, 48, [55, 60, 64, 60, 55, 60, 64]),
        (4, 41, [48, 53, 57, 48, 55, 60, 64]),  # F -> C
        (8, 48, [55, 60, 64, 52, 55, 60, 55]),
        (12, 43, [50, 55, 59, 62, 59, 55, 50]),  # G
        (16, 48, [55, 60, 64, 60, 55, 60, 64]),
        (20, 41, [48, 53, 57, 48, 55, 60, 64]),
        (24, 50, [53, 57, 60, 43, 50, 55, 59]),  # Dm7 -> G7
        (28, 48, [55, 60, 64, 67, 64, 60, 55]),
        (32, 41, [48, 53, 57, 60, 57, 53, 48]),  # F
        (36, 43, [50, 55, 59, 48, 55, 60, 64]),  # G -> C
        (40, 45, [52, 57, 60, 48, 52, 55, 60]),  # Am -> C
        (44, 43, [50, 55, 59, 62, 59, 55, 50]),  # G
        (48, 48, [55, 60, 64, 60, 55, 60, 64]),
        (52, 41, [48, 53, 57, 48, 55, 60, 64]),
        (56, 50, [53, 57, 60, 43, 50, 55, 59]),
        (60, 48, [55, 60, 64, 67, 64, 60, 55]),
    ]

    # Full 64-beat verse + warm 32-beat octave reprise (bars 9-16) = 96 beats (~56s)
    total_beats = 98.0

    def bpm_fn(b):
        base = 104.0 if b < 64.0 else 99.0
        if 61.0 <= b <= 64.5:
            base -= 14.0 * math.sin((b - 61.0) / 3.5 * math.pi)
        if b > 88.0:
            prog = min(1.0, (b - 88.0) / 8.0)
            base -= 30.0 * (prog ** 1.7)
        return max(62.0, base + 4.0 * math.sin(b * math.pi / 16.0))

    raw_notes = []
    pedal_beats = []

    # Verse 1 (beats 0..64)
    for b, dur, p in verse_melody:
        t0 = integrate_tempo(b, bpm_fn)
        t1 = integrate_tempo(b + dur * 0.96, bpm_fn)
        vel = int(max(54, min(86, round(72 + 7 * math.sin(b * math.pi / 16.0) + (4 if p >= 72 else 0)))))
        raw_notes.append(dict(start=t0 + 0.005, end=t1, pitch=p + 12 if b >= 32 else p + 12, velocity=vel))

    for b, bass, arp in harmony:
        pedal_beats.append(b)
        if b in (4, 20, 24, 36, 40, 52, 56):
            pedal_beats.append(b + 2.0)
        seq = [bass, *arp]
        for idx, p in enumerate(seq):
            nb = b + idx * 0.5
            t0 = integrate_tempo(nb, bpm_fn)
            t1 = integrate_tempo(nb + 0.92, bpm_fn)
            raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=56 if idx in (0, 4) else 44))

    # Tender Octave Reprise (bars 9-16 -> beats 64..96)
    for b, dur, p in verse_melody:
        if b < 32.0:
            continue
        nb = 64.0 + (b - 32.0)
        t0 = integrate_tempo(nb, bpm_fn)
        t1 = integrate_tempo(nb + (4.5 if b == 60.0 else dur * 0.97), bpm_fn)
        vel = int(max(58, min(92, round(78 + 7 * math.sin(nb * math.pi / 16.0)))))
        raw_notes.append(dict(start=t0 + 0.008, end=t1, pitch=p + 12, velocity=vel))
        raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=vel - 14))

    for b, bass, arp in harmony:
        if b < 32:
            continue
        nb0 = 64.0 + (b - 32.0)
        pedal_beats.append(nb0)
        if b in (36, 40, 52, 56):
            pedal_beats.append(nb0 + 2.0)
        if b == 60:
            for idx, p in enumerate([36, 48, 55, 60, 64, 67, 72]):
                t0 = integrate_tempo(nb0, bpm_fn) + idx * 0.028
                t1 = integrate_tempo(nb0 + 4.8, bpm_fn)
                raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=64 - idx * 2))
            continue
        seq = [bass - 12 if bass >= 48 else bass, *arp]
        for idx, p in enumerate(seq):
            nb = nb0 + idx * 0.5
            t0 = integrate_tempo(nb, bpm_fn)
            t1 = integrate_tempo(nb + 0.95, bpm_fn)
            raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=60 if idx in (0, 4) else 46))

    end_sec = integrate_tempo(total_beats, bpm_fn) + 2.0
    pedals = make_pedal_changes([integrate_tempo(b, bpm_fn) for b in pedal_beats], end_sec - 0.5)
    return raw_notes, pedals, round(end_sec, 3)


# ---------------------------------------------------------------------------
# 13. Colorful Clouds Chasing the Moon / 彩云追月 (C Major, Cantonese Piano Classic)
# ---------------------------------------------------------------------------
def build_colorful_clouds_base():
    """Lyrical solo piano arrangement of Colorful Clouds Chasing the Moon (Ren Guang, 1935, C Major)."""
    # 4/4 time, classic Chinese pentatonic moonlight melody over rippling broken-chord waves.
    # C5=72, D5=74, E5=76, G5=79, A5=81, C6=84; G4=67, A4=69
    theme = [
        # Section A: 5 1 2 3 5 | 6 5 3 2 1 6, 1 | 2 3 5 3 2 1 2 | 3 - - -
        (0.0, 0.5, 67), (0.5, 0.5, 72), (1.0, 0.5, 74), (1.5, 0.5, 76), (2.0, 2.0, 79),
        (4.0, 0.5, 81), (4.5, 0.5, 79), (5.0, 0.5, 76), (5.5, 0.5, 74), (6.0, 1.0, 72), (7.0, 0.5, 69), (7.5, 0.5, 72),
        (8.0, 0.5, 74), (8.5, 0.5, 76), (9.0, 1.0, 79), (10.0, 0.5, 76), (10.5, 0.5, 74), (11.0, 0.5, 72), (11.5, 0.5, 74),
        (12.0, 3.6, 76),
        # Section A2: 5 1 2 3 5 | 6 5 3 2 1 6, 1 | 2 3 2 1 6, 5, | 1 - - -
        (16.0, 0.5, 67), (16.5, 0.5, 72), (17.0, 0.5, 74), (17.5, 0.5, 76), (18.0, 2.0, 79),
        (20.0, 0.5, 81), (20.5, 0.5, 79), (21.0, 0.5, 76), (21.5, 0.5, 74), (22.0, 1.0, 72), (23.0, 0.5, 69), (23.5, 0.5, 72),
        (24.0, 0.5, 74), (24.5, 0.5, 76), (25.0, 0.5, 74), (25.5, 0.5, 72), (26.0, 1.0, 69), (27.0, 1.0, 67),
        (28.0, 3.6, 72),
        # Section B (soaring moonlight climax): 5 6 1' 6 5 | 3 5 6 5 3 | 2 3 5 6 5 3 2 | 5 - - -
        (32.0, 1.0, 79), (33.0, 0.5, 81), (33.5, 0.5, 84), (34.0, 1.0, 81), (35.0, 1.0, 79),
        (36.0, 1.0, 76), (37.0, 0.5, 79), (37.5, 0.5, 81), (38.0, 1.0, 79), (39.0, 1.0, 76),
        (40.0, 0.5, 74), (40.5, 0.5, 76), (41.0, 0.5, 79), (41.5, 0.5, 81), (42.0, 1.0, 79), (43.0, 0.5, 76), (43.5, 0.5, 74),
        (44.0, 3.6, 79),
        # Section A' closing: 5 1 2 3 5 | 6 5 3 2 1 6, 1 | 2 3 2 1 6, 5, | 1 - - -
        (48.0, 0.5, 67), (48.5, 0.5, 72), (49.0, 0.5, 74), (49.5, 0.5, 76), (50.0, 2.0, 79),
        (52.0, 0.5, 81), (52.5, 0.5, 79), (53.0, 0.5, 76), (53.5, 0.5, 74), (54.0, 1.0, 72), (55.0, 0.5, 69), (55.5, 0.5, 72),
        (56.0, 0.5, 74), (56.5, 0.5, 76), (57.0, 0.5, 74), (57.5, 0.5, 72), (58.0, 1.0, 69), (59.0, 1.0, 67),
        (60.0, 3.8, 72),
    ]

    # Syncopated Guangdong moonlight ripple accompaniment (C / F / G / Am)
    chords = [
        (0, 48, [55, 60, 64, 67, 64, 60, 55]),
        (4, 41, [48, 53, 57, 48, 55, 60, 64]),
        (8, 43, [50, 55, 59, 62, 59, 55, 50]),
        (12, 48, [55, 60, 64, 67, 64, 60, 55]),
        (16, 48, [55, 60, 64, 67, 64, 60, 55]),
        (20, 41, [48, 53, 57, 48, 55, 60, 64]),
        (24, 50, [53, 57, 60, 43, 50, 55, 59]),
        (28, 48, [55, 60, 64, 67, 64, 60, 55]),
        (32, 45, [52, 57, 60, 64, 60, 57, 52]),
        (36, 48, [55, 60, 64, 67, 64, 60, 55]),
        (40, 41, [48, 53, 57, 50, 53, 57, 60]),
        (44, 43, [50, 55, 59, 62, 59, 55, 50]),
        (48, 48, [55, 60, 64, 67, 64, 60, 55]),
        (52, 41, [48, 53, 57, 48, 55, 60, 64]),
        (56, 50, [53, 57, 60, 43, 50, 55, 59]),
        (60, 48, [55, 60, 64, 67, 64, 60, 55]),
    ]

    total_beats = 96.0  # Full 64 beats + tender 32-beat high moonlight reprise

    def bpm_fn(b):
        base = 108.0 if b < 64.0 else 104.0
        if b > 86.0:
            prog = min(1.0, (b - 86.0) / 8.0)
            base -= 30.0 * (prog ** 1.6)
        return max(66.0, base + 4.5 * math.sin(b * math.pi / 16.0))

    raw_notes = []
    pedal_beats = []

    for b, dur, p in theme:
        t0 = integrate_tempo(b, bpm_fn)
        t1 = integrate_tempo(b + dur * 0.96, bpm_fn)
        vel = int(max(56, min(88, round(74 + 6 * math.sin(b * math.pi / 16.0) + (4 if p >= 79 else 0)))))
        raw_notes.append(dict(start=t0 + 0.004, end=t1, pitch=p, velocity=vel))

    for b, bass, arp in chords:
        pedal_beats.append(b)
        if b in (4, 20, 24, 40, 52, 56):
            pedal_beats.append(b + 2.0)
        for idx, p in enumerate([bass, *arp]):
            nb = b + idx * 0.5
            t0 = integrate_tempo(nb, bpm_fn)
            t1 = integrate_tempo(nb + 0.88, bpm_fn)
            raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=56 if idx in (0, 4) else 44))

    # High shimmering moonlight reprise (Section B + A' -> beats 64..96)
    for b, dur, p in theme:
        if b < 32.0:
            continue
        nb = 64.0 + (b - 32.0)
        t0 = integrate_tempo(nb, bpm_fn)
        t1 = integrate_tempo(nb + (4.5 if b == 60.0 else dur * 0.97), bpm_fn)
        vel = int(max(58, min(90, round(78 + 6 * math.sin(nb * math.pi / 16.0)))))
        raw_notes.append(dict(start=t0 + 0.007, end=t1, pitch=p + 12, velocity=vel))
        raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=vel - 16))

    for b, bass, arp in chords:
        if b < 32:
            continue
        nb0 = 64.0 + (b - 32.0)
        pedal_beats.append(nb0)
        if b == 60:
            for idx, p in enumerate([36, 48, 55, 60, 64, 67, 72, 76, 84]):
                t0 = integrate_tempo(nb0, bpm_fn) + idx * 0.025
                t1 = integrate_tempo(nb0 + 4.8, bpm_fn)
                raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=64 - idx * 2))
            continue
        for idx, p in enumerate([bass - 12 if bass >= 48 else bass, *arp]):
            nb = nb0 + idx * 0.5
            t0 = integrate_tempo(nb, bpm_fn)
            t1 = integrate_tempo(nb + 0.92, bpm_fn)
            raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=60 if idx in (0, 4) else 46))

    end_sec = integrate_tempo(total_beats, bpm_fn) + 2.0
    pedals = make_pedal_changes([integrate_tempo(b, bpm_fn) for b in pedal_beats], end_sec - 0.5)
    return raw_notes, pedals, round(end_sec, 3)


# ---------------------------------------------------------------------------
# 14. Auld Lang Syne / 友谊地久天长 (F Major, Warm Romantic Piano Ballad)
# ---------------------------------------------------------------------------
def build_auld_lang_syne_base():
    """Expressive 2-verse solo piano ballad of Auld Lang Syne in F Major (100% diatonic)."""
    # 4/4 time, pickup beat 0 = C4(60); F4=65, G4=67, A4=69, Bb4=70, C5=72, D5=74, F5=77
    verse = [
        # Pickup + Bars 1-4
        (0.0, 1.0, 60),
        (1.0, 1.5, 65), (2.5, 0.5, 65), (3.0, 1.0, 65), (4.0, 1.0, 69),
        (5.0, 1.5, 67), (6.5, 0.5, 65), (7.0, 1.0, 67), (8.0, 1.0, 69),
        (9.0, 1.5, 65), (10.5, 0.5, 65), (11.0, 1.0, 69), (12.0, 1.0, 72),
        (13.0, 3.0, 74), (16.0, 1.0, 74),
        # Bars 5-8
        (17.0, 1.5, 72), (18.5, 0.5, 69), (19.0, 1.0, 69), (20.0, 1.0, 65),
        (21.0, 1.5, 67), (22.5, 0.5, 65), (23.0, 1.0, 67), (24.0, 1.0, 69),
        (25.0, 1.5, 65), (26.5, 0.5, 62), (27.0, 1.0, 62), (28.0, 1.0, 60),
        (29.0, 3.0, 65), (32.0, 1.0, 74),
        # Chorus Bars 9-12
        (33.0, 1.5, 72), (34.5, 0.5, 69), (35.0, 1.0, 69), (36.0, 1.0, 65),
        (37.0, 1.5, 67), (38.5, 0.5, 65), (39.0, 1.0, 67), (40.0, 1.0, 74),
        (41.0, 1.5, 72), (42.5, 0.5, 69), (43.0, 1.0, 69), (44.0, 1.0, 72),
        (45.0, 3.0, 74), (48.0, 1.0, 77),
        # Chorus Bars 13-16
        (49.0, 1.5, 72), (50.5, 0.5, 69), (51.0, 1.0, 69), (52.0, 1.0, 65),
        (53.0, 1.5, 67), (54.5, 0.5, 65), (55.0, 1.0, 67), (56.0, 1.0, 69),
        (57.0, 1.5, 65), (58.5, 0.5, 62), (59.0, 1.0, 62), (60.0, 1.0, 60),
        (61.0, 3.8, 65),
    ]

    chords = [
        (1, 41, [48, 53, 57, 60, 57, 53, 48]),   # F
        (5, 48, [55, 60, 64, 58, 55, 52, 48]),   # C7
        (9, 41, [48, 53, 57, 60, 57, 53, 48]),   # F
        (13, 46, [53, 58, 62, 65, 62, 58, 53]),  # Bb
        (17, 41, [48, 53, 57, 60, 57, 53, 48]),  # F
        (21, 48, [55, 60, 64, 58, 55, 52, 48]),  # C7
        (25, 50, [53, 57, 62, 46, 53, 58, 48]),  # Dm -> Bb -> C
        (29, 41, [48, 53, 57, 60, 57, 53, 48]),  # F
        (33, 41, [48, 53, 57, 60, 57, 53, 48]),  # F
        (37, 48, [55, 60, 64, 58, 55, 52, 48]),  # C7
        (41, 41, [48, 53, 57, 60, 57, 53, 48]),  # F
        (45, 46, [53, 58, 62, 65, 62, 58, 53]),  # Bb
        (49, 41, [48, 53, 57, 60, 57, 53, 48]),  # F
        (53, 48, [55, 60, 64, 58, 55, 52, 48]),  # C7
        (57, 50, [53, 57, 62, 46, 53, 58, 48]),  # Dm -> Bb -> C
        (61, 41, [48, 53, 57, 60, 57, 53, 48]),  # F
    ]

    total_beats = 67.0

    def bpm_fn(b):
        base = 92.0 if b < 32.0 else 89.0
        if b > 57.0:
            prog = min(1.0, (b - 57.0) / 8.0)
            base -= 26.0 * (prog ** 1.6)
        return max(58.0, base + 3.5 * math.sin(b * math.pi / 16.0))

    raw_notes = []
    pedal_beats = []

    for b, dur, p in verse:
        t0 = integrate_tempo(b, bpm_fn)
        t1 = integrate_tempo(b + (4.5 if b == 61.0 else dur * 0.96), bpm_fn)
        in_chorus = b >= 32.0
        vel = int(max(56, min(92, round((78 if in_chorus else 72) + 6 * math.sin(b * math.pi / 16.0)))))
        if in_chorus:
            raw_notes.append(dict(start=t0 + 0.007, end=t1, pitch=p + 12, velocity=vel))
            raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=vel - 14))
        else:
            raw_notes.append(dict(start=t0 + 0.005, end=t1, pitch=p + 12, velocity=vel))

    for b, bass, arp in chords:
        pedal_beats.append(b)
        if b in (25, 57):
            pedal_beats.append(b + 2.0)
        if b == 61:
            for idx, p in enumerate([41, 48, 53, 57, 60, 65, 69, 77]):
                t0 = integrate_tempo(b, bpm_fn) + idx * 0.028
                t1 = integrate_tempo(b + 4.8, bpm_fn)
                raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=66 - idx * 2))
            continue
        seq = [bass, *arp]
        for idx, p in enumerate(seq):
            nb = b + idx * 0.5
            t0 = integrate_tempo(nb, bpm_fn)
            t1 = integrate_tempo(nb + 0.92, bpm_fn)
            raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=58 if idx == 0 else 46))

    end_sec = integrate_tempo(total_beats, bpm_fn) + 2.0
    pedals = make_pedal_changes([integrate_tempo(b, bpm_fn) for b in pedal_beats], end_sec - 0.5)
    return raw_notes, pedals, round(end_sec, 3)


# ---------------------------------------------------------------------------
# 15. Radetzky March / 拉德茨基进行曲 (D Major, Vienna New Year's Concert Clapping March!)
# ---------------------------------------------------------------------------
def build_radetzky_base():
    """Festive concert piano solo of Johann Strauss Sr.'s Radetzky March Op. 228 (D Major)."""
    # 2/4 march mapped to 4 eighth-note beats per bar (0..4):
    # D5=74, E5=76, F#5=78, G5=79, A5=81, B5=83, C#6=85, D6=86; A4=69, B4=71, C#5=73
    # Iconic 4-bar snare/brass intro + 16-bar main clapping theme (repeated f -> p -> ff!)
    intro_rh = [
        (0.0, 0.45, 74), (0.5, 0.45, 78), (1.0, 0.45, 81), (1.5, 0.45, 86),
        (2.0, 0.45, 81), (2.5, 0.45, 78), (3.0, 0.85, 74),
        (4.0, 0.45, 76), (4.5, 0.45, 79), (5.0, 0.45, 83), (5.5, 0.45, 81),
        (6.0, 1.4, 81),
    ]
    intro_lh = [
        (0.0, 0.8, 50), (0.0, 0.8, 57), (2.0, 0.8, 50), (2.0, 0.8, 57),
        (4.0, 0.8, 45), (4.0, 0.8, 52), (6.0, 1.2, 45), (6.0, 1.2, 57),
    ]

    # Iconic clapping theme (32 beats = 8 bars of 4/4)
    # "da-da-da, da-da-da, da-da-da-da-da-da!"
    theme_rh = [
        # Pickup into Bar 1-2: D E F# | F# - F# | F# G F# E D C# | B -
        (0.0, 0.4, 74), (0.5, 0.4, 76), (1.0, 0.85, 78), (2.0, 0.4, 78), (2.5, 0.4, 78), (3.0, 0.85, 78),
        (4.0, 0.4, 78), (4.5, 0.4, 79), (5.0, 0.4, 78), (5.5, 0.4, 76), (6.0, 0.4, 74), (6.5, 0.4, 73), (7.0, 0.9, 71),
        # Bar 3-4: E F# G | G - G | G A G F# E D | C# -
        (8.0, 0.4, 76), (8.5, 0.4, 78), (9.0, 0.85, 79), (10.0, 0.4, 79), (10.5, 0.4, 79), (11.0, 0.85, 79),
        (12.0, 0.4, 79), (12.5, 0.4, 81), (13.0, 0.4, 79), (13.5, 0.4, 78), (14.0, 0.4, 76), (14.5, 0.4, 74), (15.0, 0.9, 73),
        # Bar 5-6: A B C# | D - A | B A G F# E D | F# E
        (16.0, 0.4, 81), (16.5, 0.4, 83), (17.0, 0.85, 85), (18.0, 0.85, 86), (19.0, 0.85, 81),
        (20.0, 0.4, 83), (20.5, 0.4, 81), (21.0, 0.4, 79), (21.5, 0.4, 78), (22.0, 0.4, 76), (22.5, 0.4, 74), (23.0, 0.45, 78), (23.5, 0.45, 76),
        # Bar 7-8: D E F# | A G F# | E C# D -
        (24.0, 0.4, 74), (24.5, 0.4, 76), (25.0, 0.85, 78), (26.0, 0.45, 81), (26.5, 0.45, 79), (27.0, 0.85, 78),
        (28.0, 0.45, 76), (28.5, 0.45, 73), (29.0, 2.2, 74),
    ]

    # Bouncy Viennese oom-pah bass per 2 beats: (beat, bass, chord)
    theme_chords = [
        (1, 50, [57, 62, 66]), (3, 45, [57, 62, 66]),
        (5, 50, [57, 62, 66]), (7, 47, [54, 59, 62]),
        (9, 45, [52, 57, 61]), (11, 52, [55, 61, 64]),
        (13, 45, [52, 57, 61]), (15, 45, [52, 57, 61]),
        (17, 45, [52, 57, 61]), (19, 50, [57, 62, 66]),
        (21, 43, [50, 55, 59]), (23, 50, [57, 62, 66]),
        (25, 50, [57, 62, 66]), (27, 43, [50, 55, 59]),
        (29, 45, [52, 57, 61]), (30, 50, [57, 62, 66]),
    ]

    # Intro (8) + Section 1 f (32) + Section 2 cheeky piano p (32) + Section 3 grand ff (32) = 104 beats (~42s)
    total_beats = 106.0

    def bpm_fn(b):
        base = 152.0
        if b > 98.0:
            prog = min(1.0, (b - 98.0) / 7.0)
            base -= 26.0 * (prog ** 1.5)
        return max(104.0, base + 2.5 * math.sin(b * math.pi / 16.0))

    raw_notes = []
    pedal_beats = [0.0, 4.0, 6.0]

    for b, dur, p in intro_rh:
        t0, t1 = integrate_tempo(b, bpm_fn), integrate_tempo(b + dur, bpm_fn)
        raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=84))
        raw_notes.append(dict(start=t0, end=t1, pitch=p - 12, velocity=70))
    for b, dur, p in intro_lh:
        raw_notes.append(dict(start=integrate_tempo(b, bpm_fn), end=integrate_tempo(b + dur, bpm_fn), pitch=p, velocity=72))

    sections = [
        (8.0, 78, 60, False, False),   # 1. Festive f
        (40.0, 56, 44, False, True),   # 2. Cheeky New Year whisper p (one octave higher sparkle!)
        (72.0, 88, 68, True, False),   # 3. Triumphant concert ff with octaves!
    ]

    for off, rh_v, lh_v, double_oct, high_p in sections:
        for b, dur, p in theme_rh:
            nb = off + b
            t0 = integrate_tempo(nb, bpm_fn)
            is_final = off == 72.0 and b == 29.0
            t1 = integrate_tempo(nb + (3.8 if is_final else dur), bpm_fn)
            accent = 6 if (b % 4 == 1.0 or b % 4 == 3.0) else 0
            vel = int(max(44, min(98, rh_v + accent)))
            mel_p = p + (12 if high_p and p <= 79 else 0)
            raw_notes.append(dict(start=t0 + 0.004, end=t1, pitch=mel_p, velocity=vel))
            if double_oct:
                raw_notes.append(dict(start=t0, end=t1, pitch=mel_p - 12, velocity=vel - 10))
        for b, bass, ch in theme_chords:
            nb = off + b
            is_final_end = off == 72.0 and b == 30
            if is_final_end:
                pedal_beats.append(nb)
                for idx, p in enumerate([38, 45, 50, 57, 62, 66, 74]):
                    raw_notes.append(dict(start=integrate_tempo(nb, bpm_fn) + idx * 0.016, end=integrate_tempo(nb + 3.8, bpm_fn), pitch=p, velocity=82 - idx * 2))
                continue
            t_b = integrate_tempo(nb, bpm_fn)
            raw_notes.append(dict(start=t_b, end=integrate_tempo(nb + 0.65, bpm_fn), pitch=bass - (12 if double_oct and bass >= 48 else 0), velocity=lh_v))
            t_c = integrate_tempo(nb + 1.0, bpm_fn)
            for cp in ch:
                raw_notes.append(dict(start=t_c, end=integrate_tempo(nb + 1.45, bpm_fn), pitch=cp, velocity=lh_v - 10))

    end_sec = integrate_tempo(total_beats, bpm_fn) + 1.8
    pedals = make_pedal_changes([integrate_tempo(b, bpm_fn) for b in pedal_beats], end_sec - 0.5)
    return raw_notes, pedals, round(end_sec, 3)


# ---------------------------------------------------------------------------
# 16. Happy New Year / 新年好呀 (C Major — Beloved Chinese Spring Festival Song!)
# ---------------------------------------------------------------------------
def build_new_year_base():
    """Festive 2-verse solo piano waltz of Happy New Year (新年好呀, C Major, 100% diatonic)."""
    # 3/4 waltz, 16 bars = 48 beats per verse.
    # C5=72, D5=74, E5=76, F5=77, G5=79, A5=81; G4=67
    verse = [
        # 新年好呀，新年好呀
        (0.0, 0.5, 72), (0.5, 0.5, 72), (1.0, 1.0, 72), (2.0, 1.0, 67),
        (3.0, 0.5, 76), (3.5, 0.5, 76), (4.0, 1.0, 76), (5.0, 1.0, 72),
        # 祝福大家新年好
        (6.0, 0.5, 72), (6.5, 0.5, 76), (7.0, 1.0, 79), (8.0, 1.0, 79),
        (9.0, 0.5, 77), (9.5, 0.5, 76), (10.0, 2.0, 74),
        # 我们唱歌，我们跳舞
        (12.0, 0.5, 74), (12.5, 0.5, 76), (13.0, 1.0, 77), (14.0, 1.0, 77),
        (15.0, 0.5, 76), (15.5, 0.5, 74), (16.0, 1.0, 76), (17.0, 1.0, 72),
        # 祝福大家新年好
        (18.0, 0.5, 72), (18.5, 0.5, 76), (19.0, 1.0, 74), (20.0, 1.0, 67),
        (21.0, 0.5, 71), (21.5, 0.5, 74), (22.0, 2.0, 72),
    ]

    chords = [
        (0, 48, [55, 60, 64]), (3, 48, [55, 60, 64]),
        (6, 48, [55, 60, 64]), (9, 43, [50, 55, 59]),
        (12, 41, [48, 53, 57]), (15, 48, [55, 60, 64]),
        (18, 43, [50, 55, 59]), (21, 48, [55, 60, 64]),
    ]

    # 3 verses (72 beats total, ~34s): (1) Sweet box-like waltz -> (2) Warm flowing arpeggio -> (3) Festive octave climax
    total_beats = 74.0

    def bpm_fn(b):
        base = 132.0 if b < 48.0 else 128.0
        if b > 66.0:
            prog = min(1.0, (b - 66.0) / 7.0)
            base -= 34.0 * (prog ** 1.6)
        return max(74.0, base + 4.0 * math.sin(b * math.pi / 12.0))

    raw_notes = []
    pedal_beats = []

    for v_idx in range(3):
        off = v_idx * 24.0
        for b, dur, p in verse:
            nb = off + b
            is_final = v_idx == 2 and b == 22.0
            t0 = integrate_tempo(nb, bpm_fn)
            t1 = integrate_tempo(nb + (3.6 if is_final else dur * 0.94), bpm_fn)
            vel = int(max(56, min(92, round((70 + v_idx * 6) + 5 * math.sin(b * math.pi / 12.0)))))
            if v_idx == 2:
                raw_notes.append(dict(start=t0 + 0.007, end=t1, pitch=p + 12, velocity=vel))
                raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=vel - 14))
            else:
                raw_notes.append(dict(start=t0 + 0.004, end=t1, pitch=p, velocity=vel))

        for b, bass, ch in chords:
            nb = off + b
            pedal_beats.append(nb)
            if v_idx == 2 and b == 21:
                for idx, p in enumerate([36, 48, 55, 60, 64, 67, 72]):
                    raw_notes.append(dict(start=integrate_tempo(nb + 1.0, bpm_fn) + idx * 0.024, end=integrate_tempo(nb + 4.6, bpm_fn), pitch=p, velocity=68 - idx * 2))
                continue
            if v_idx == 0:
                # Light waltz oom-pah-pah
                raw_notes.append(dict(start=integrate_tempo(nb, bpm_fn), end=integrate_tempo(nb + 1.2, bpm_fn), pitch=bass, velocity=56))
                for beat_step in (1.0, 2.0):
                    for cp in ch:
                        raw_notes.append(dict(start=integrate_tempo(nb + beat_step, bpm_fn), end=integrate_tempo(nb + beat_step + 0.65, bpm_fn), pitch=cp, velocity=44))
            else:
                # Flowing waltz arpeggio
                arp = [bass - (12 if v_idx == 2 and bass >= 48 else 0), ch[0], ch[1], ch[2], ch[1], ch[0]]
                for idx, p in enumerate(arp):
                    t0 = integrate_tempo(nb + idx * 0.5, bpm_fn)
                    t1 = integrate_tempo(nb + idx * 0.5 + 0.82, bpm_fn)
                    raw_notes.append(dict(start=t0, end=t1, pitch=p, velocity=(60 if v_idx == 2 else 54) if idx == 0 else 44))

    end_sec = integrate_tempo(total_beats, bpm_fn) + 1.8
    pedals = make_pedal_changes([integrate_tempo(b, bpm_fn) for b in pedal_beats], end_sec - 0.5)
    return raw_notes, pedals, round(end_sec, 3)


def _score_builder(filename: str, **kwargs):
    def _build():
        return humanize_score_midi(PF_SCORES / filename, **kwargs)
    return _build


def map_pitch(pitch: int, tonic_pc: int, pc_shift: dict[int, int]) -> int:
    rel = (pitch - tonic_pc) % 12
    return pitch + pc_shift.get(rel, 0)


def _make_m2m(tname, maj, nat, harm):
    return [
        {"id": "major", "name": f"{tname} 大调", "theme": "major", "formula": "1 · 2 · 3 · 4 · 5 · 6 · 7",
         "scalePitches": maj, "changedDegrees": [], "shift": {}},
        {"id": "natural_minor", "name": f"{tname} 自然小调", "theme": "minor", "formula": "1 · 2 · ♭3 · 4 · 5 · ♭6 · ♭7",
         "scalePitches": nat, "changedDegrees": [2, 5, 6], "shift": {4: -1, 9: -1, 11: -1}},
        {"id": "harmonic_minor", "name": f"{tname} 和声小调", "theme": "harmonic", "formula": "1 · 2 · ♭3 · 4 · 5 · ♭6 · 7",
         "scalePitches": harm, "changedDegrees": [2, 5], "shift": {4: -1, 9: -1}},
    ]


def _make_min2maj(tname, minor, maj, phr):
    return [
        {"id": "minor", "name": f"{tname} 小调", "theme": "minor", "formula": "1 · 2 · ♭3 · 4 · 5 · ♭6 · ♭7/7",
         "scalePitches": minor, "changedDegrees": [], "shift": {}},
        {"id": "major", "name": f"{tname} 大调", "theme": "major", "formula": "1 · 2 · 3 · 4 · 5 · 6 · 7",
         "scalePitches": maj, "changedDegrees": [2, 5, 6], "shift": {3: +1, 8: +1, 10: +1}},
        {"id": "phrygian", "name": f"{tname} 弗里吉亚", "theme": "harmonic", "formula": "1 · ♭2 · ♭3 · 4 · 5 · ♭6 · ♭7",
         "scalePitches": phr, "changedDegrees": [1, 6], "shift": {2: -1, 11: -1}},
    ]


def _human_builder(pid: str, cutoff_sec: float, tail_hold_from: float, extra_tail: float = 2.5):
    def _build():
        return extract_human_midi(LOCAL_MIDI / f"{pid}_human.mid", cutoff_sec=cutoff_sec, tail_hold_from=tail_hold_from, extra_tail=extra_tail)
    return _build


# Curated 30-Piece Household-Name Chinese-Audience + Bilibili V叔 Roster
PIECES_SPEC = [
    # --- Tier 1: Most Recognizable Everyday & Contrast Kings ---
    {
        "id": "birthday", "title": "生日快乐", "direction": "major-to-minor", "tonicPc": 0, "reverb": 24,
        "builder": build_birthday_base,
        "modes": _make_m2m("C", ["C", "D", "E", "F", "G", "A", "B"], ["C", "D", "E♭", "F", "G", "A♭", "B♭"], ["C", "D", "E♭", "F", "G", "A♭", "B"]),
    },
    {
        "id": "twinkle", "title": "小星星", "direction": "major-to-minor", "tonicPc": 0, "reverb": 24,
        "builder": build_twinkle_base,
        "modes": _make_m2m("C", ["C", "D", "E", "F", "G", "A", "B"], ["C", "D", "E♭", "F", "G", "A♭", "B♭"], ["C", "D", "E♭", "F", "G", "A♭", "B"]),
    },
    {
        "id": "frere", "title": "两只老虎", "direction": "major-to-minor", "tonicPc": 2, "reverb": 25,
        "builder": build_frere_base,
        "modes": _make_m2m("D", ["D", "E", "F#", "G", "A", "B", "C#"], ["D", "E", "F", "G", "A", "B♭", "C"], ["D", "E", "F", "G", "A", "B♭", "C#"]),
    },
    {
        "id": "new_year", "title": "新年好呀", "direction": "major-to-minor", "tonicPc": 0, "reverb": 24,
        "builder": build_new_year_base,
        "modes": _make_m2m("C", ["C", "D", "E", "F", "G", "A", "B"], ["C", "D", "E♭", "F", "G", "A♭", "B♭"], ["C", "D", "E♭", "F", "G", "A♭", "B"]),
    },
    {
        "id": "wedding", "title": "婚礼进行曲", "direction": "major-to-minor", "tonicPc": 0, "reverb": 24,
        "builder": build_wedding_base,
        "modes": _make_m2m("C", ["C", "D", "E", "F", "G", "A", "B"], ["C", "D", "E♭", "F", "G", "A♭", "B♭"], ["C", "D", "E♭", "F", "G", "A♭", "B"]),
    },
    {
        "id": "funeral", "title": "葬礼进行曲", "direction": "minor-to-major", "tonicPc": 10, "reverb": 25,
        "builder": _human_builder("funeral", 61.30, 60.4, 2.8),
        "modes": _make_min2maj("B♭", ["B♭", "C", "D♭", "E♭", "F", "G♭", "A♭/A"], ["B♭", "C", "D", "E♭", "F", "G", "A"], ["B♭", "B", "D♭", "E♭", "F", "G♭", "A♭"]),
    },
    # --- Tier 2: Chinese National Household Classics ---
    {
        "id": "jasmine", "title": "茉莉花", "direction": "major-to-minor", "tonicPc": 2, "reverb": 24,
        "builder": _score_builder("jasmine.mid", cutoff_sec=51.4, rubato_amp=0.055, phrase_sec=6.0, pedal_interval_sec=1.5),
        "modes": _make_m2m("D", ["D", "E", "F#", "G", "A", "B", "C#"], ["D", "E", "F", "G", "A", "B♭", "C"], ["D", "E", "F", "G", "A", "B♭", "C#"]),
    },
    {
        "id": "farewell_cn", "title": "送别（长亭外）", "direction": "major-to-minor", "tonicPc": 0, "reverb": 25,
        "builder": build_farewell_cn_base,
        "modes": _make_m2m("C", ["C", "D", "E", "F", "G", "A", "B"], ["C", "D", "E♭", "F", "G", "A♭", "B♭"], ["C", "D", "E♭", "F", "G", "A♭", "B"]),
    },
    {
        "id": "colorful_clouds", "title": "彩云追月", "direction": "major-to-minor", "tonicPc": 0, "reverb": 25,
        "builder": build_colorful_clouds_base,
        "modes": _make_m2m("C", ["C", "D", "E", "F", "G", "A", "B"], ["C", "D", "E♭", "F", "G", "A♭", "B♭"], ["C", "D", "E♭", "F", "G", "A♭", "B"]),
    },
    {
        "id": "kangding", "title": "康定情歌", "direction": "minor-to-major", "tonicPc": 2, "reverb": 22,
        "builder": _score_builder("kangding.mid", cutoff_sec=None, rubato_amp=0.04, phrase_sec=5.5, pedal_interval_sec=1.2),
        "modes": _make_min2maj("D", ["D", "E", "F", "G", "A", "B♭", "C/C#"], ["D", "E", "F#", "G", "A", "B", "C#"], ["D", "E♭", "F", "G", "A", "B♭", "C"]),
    },
    {
        "id": "auld_lang_syne", "title": "友谊地久天长", "direction": "major-to-minor", "tonicPc": 5, "reverb": 25,
        "builder": build_auld_lang_syne_base,
        "modes": _make_m2m("F", ["F", "G", "A", "B♭", "C", "D", "E"], ["F", "G", "A♭", "B♭", "C", "D♭", "E♭"], ["F", "G", "A♭", "B♭", "C", "D♭", "E"]),
    },
    # --- Tier 3: Bilibili / V叔 Viral Game, Meme & Festive Hits ---
    {
        "id": "mario", "title": "超级马里奥", "direction": "major-to-minor", "tonicPc": 0, "reverb": 16,
        "builder": build_mario_base,
        "modes": _make_m2m("C", ["C", "D", "E", "F", "G", "A", "B"], ["C", "D", "E♭", "F", "G", "A♭", "B♭"], ["C", "D", "E♭", "F", "G", "A♭", "B"]),
    },
    {
        "id": "tetris", "title": "俄罗斯方块", "direction": "minor-to-major", "tonicPc": 4, "reverb": 18,
        "builder": _score_builder("korobeiniki.mid", cutoff_sec=None, rubato_amp=0.025, phrase_sec=6.0, pedal_interval_sec=0.95, ending_rit_sec=2.6),
        "modes": _make_min2maj("E", ["E", "F#", "G", "A", "B", "C", "D/D#"], ["E", "F#", "G#", "A", "B", "C#", "D#"], ["E", "F", "G", "A", "B", "C", "D"]),
    },
    {
        "id": "ievan_polkka", "title": "甩葱歌", "direction": "minor-to-major", "tonicPc": 11, "reverb": 18,
        "builder": _score_builder("ievan_polkka.mid", cutoff_sec=None, rubato_amp=0.022, phrase_sec=5.5, pedal_interval_sec=0.9, ending_rit_sec=2.0),
        "modes": _make_min2maj("B", ["B", "C#", "D", "E", "F#", "G", "A/A#"], ["B", "C#", "D#", "E", "F#", "G#", "A#"], ["B", "C", "D", "E", "F#", "G", "A"]),
    },
    {
        "id": "jingle", "title": "铃儿响叮当", "direction": "major-to-minor", "tonicPc": 0, "reverb": 22,
        "builder": build_jingle_base,
        "modes": _make_m2m("C", ["C", "D", "E", "F", "G", "A", "B"], ["C", "D", "E♭", "F", "G", "A♭", "B♭"], ["C", "D", "E♭", "F", "G", "A♭", "B"]),
    },
    {
        "id": "ode", "title": "欢乐颂", "direction": "major-to-minor", "tonicPc": 2, "reverb": 25,
        "builder": build_ode_base,
        "modes": _make_m2m("D", ["D", "E", "F#", "G", "A", "B", "C#"], ["D", "E", "F", "G", "A", "B♭", "C"], ["D", "E", "F", "G", "A", "B♭", "C#"]),
    },
    {
        "id": "radetzky", "title": "拉德茨基进行曲", "direction": "major-to-minor", "tonicPc": 2, "reverb": 20,
        "builder": build_radetzky_base,
        "modes": _make_m2m("D", ["D", "E", "F#", "G", "A", "B", "C#"], ["D", "E", "F", "G", "A", "B♭", "C"], ["D", "E", "F", "G", "A", "B♭", "C#"]),
    },
    # --- Tier 4: Household Classics (Zero Niche Repertoire!) ---
    {
        "id": "elise", "title": "致爱丽丝", "direction": "minor-to-major", "tonicPc": 9, "reverb": 24,
        "builder": build_elise_base,
        "modes": _make_min2maj("A", ["A", "B", "C", "D", "E", "F", "G/G#"], ["A", "B", "C#", "D", "E", "F#", "G#"], ["A", "B♭", "C", "D", "E", "F", "G"]),
    },
    {
        "id": "canon", "title": "D 大调卡农", "direction": "major-to-minor", "tonicPc": 2, "reverb": 24,
        "builder": build_canon_base,
        "modes": _make_m2m("D", ["D", "E", "F#", "G", "A", "B", "C#"], ["D", "E", "F", "G", "A", "B♭", "C"], ["D", "E", "F", "G", "A", "B♭", "C#"]),
    },
    {
        "id": "turca", "title": "土耳其进行曲", "direction": "minor-to-major", "tonicPc": 9, "reverb": 20,
        "builder": _human_builder("turca", 59.32, 58.70, 2.2),
        "modes": _make_min2maj("A", ["A", "B", "C", "D", "E", "F", "G/G#"], ["A", "B", "C#", "D", "E", "F#", "G#"], ["A", "B♭", "C", "D", "E", "F", "G"]),
    },
    {
        "id": "hungarian5", "title": "匈牙利舞曲第五号", "direction": "minor-to-major", "tonicPc": 7, "reverb": 22,
        "builder": _score_builder("hungarian_five.mid", cutoff_sec=66.3, rubato_amp=0.05, phrase_sec=5.5, pedal_interval_sec=1.1, ending_rit_sec=3.2),
        "modes": _make_min2maj("G", ["G", "A", "B♭", "C", "D", "E♭", "F/F#"], ["G", "A", "B", "C", "D", "E", "F#"], ["G", "A♭", "B♭", "C", "D", "E♭", "F"]),
    },
    {
        "id": "mountain_king", "title": "山魔王的宫殿", "direction": "minor-to-major", "tonicPc": 11, "reverb": 22,
        "builder": _score_builder("mountain_king.mid", cutoff_sec=63.8, rubato_amp=0.02, phrase_sec=7.0, use_existing_pedal=True, ending_rit_sec=2.4),
        "modes": _make_min2maj("B", ["B", "C#", "D", "E", "F#", "G", "A/A#"], ["B", "C#", "D#", "E", "F#", "G#", "A#"], ["B", "C", "D", "E", "F#", "G", "A"]),
    },
    {
        "id": "carmen", "title": "卡门序曲", "direction": "major-to-minor", "tonicPc": 9, "reverb": 20,
        "builder": _score_builder("carmen.mid", cutoff_sec=51.9, rubato_amp=0.03, phrase_sec=6.0, pedal_interval_sec=1.0, ending_rit_sec=2.8),
        "modes": _make_m2m("A", ["A", "B", "C#", "D", "E", "F#", "G#"], ["A", "B", "C", "D", "E", "F", "G"], ["A", "B", "C", "D", "E", "F", "G#"]),
    },
    {
        "id": "greensleeves", "title": "绿袖子", "direction": "minor-to-major", "tonicPc": 9, "reverb": 25,
        "builder": _score_builder("greensleeves.mid", cutoff_sec=None, tempo_scale=1.12, rubato_amp=0.055, phrase_sec=5.5, pedal_interval_sec=1.4, ending_rit_sec=3.6),
        "modes": _make_min2maj("A", ["A", "B", "C", "D", "E", "F", "G/G#"], ["A", "B", "C#", "D", "E", "F#", "G#"], ["A", "B♭", "C", "D", "E", "F", "G"]),
    },
    {
        "id": "prayer", "title": "少女的祈祷", "direction": "major-to-minor", "tonicPc": 3, "reverb": 20,
        "builder": build_prayer_base,
        "modes": _make_m2m("E♭", ["E♭", "F", "G", "A♭", "B♭", "C", "D"], ["E♭", "F", "G♭", "A♭", "B♭", "B", "D♭"], ["E♭", "F", "G♭", "A♭", "B♭", "B", "D"]),
    },
    {
        "id": "nocturne", "title": "肖邦夜曲", "direction": "major-to-minor", "tonicPc": 3, "reverb": 22,
        "builder": build_nocturne_maestro_base,
        "modes": _make_m2m("E♭", ["E♭", "F", "G", "A♭", "B♭", "C", "D"], ["E♭", "F", "G♭", "A♭", "B♭", "B", "D♭"], ["E♭", "F", "G♭", "A♭", "B♭", "B", "D"]),
    },
    {
        "id": "traumerei", "title": "梦幻曲", "direction": "major-to-minor", "tonicPc": 5, "reverb": 24,
        "builder": build_traumerei_horowitz_base,
        "modes": _make_m2m("F", ["F", "G", "A", "B♭", "C", "D", "E"], ["F", "G", "A♭", "B♭", "C", "D♭", "E♭"], ["F", "G", "A♭", "B♭", "C", "D♭", "E"]),
    },
    {
        "id": "moonlight1", "title": "贝多芬月光第一乐章", "direction": "minor-to-major", "tonicPc": 1, "reverb": 25,
        "builder": _human_builder("moonlight1", 60.07, 59.45, 2.8),
        "modes": _make_min2maj("C#", ["C#", "D#", "E", "F#", "G#", "A", "B/C"], ["C#", "D#", "F", "F#", "G#", "A#", "C"], ["C#", "D", "E", "F#", "G#", "A", "B"]),
    },
    {
        "id": "june", "title": "柴可夫斯基六月船歌", "direction": "minor-to-major", "tonicPc": 7, "reverb": 24,
        "builder": _human_builder("june", 57.25, 56.63, 2.6),
        "modes": _make_min2maj("G", ["G", "A", "B♭", "C", "D", "E♭", "F/F#"], ["G", "A", "B", "C", "D", "E", "F#"], ["G", "A♭", "B♭", "C", "D", "E♭", "F"]),
    },
    {
        "id": "campanella", "title": "李斯特钟", "direction": "minor-to-major", "tonicPc": 8, "reverb": 22,
        "builder": _human_builder("campanella", 55.88, 55.26, 2.4),
        "modes": _make_min2maj("G#", ["G#", "A#", "B", "C#", "D#", "E", "F#/G"], ["G#", "A#", "C", "C#", "D#", "F", "G"], ["G#", "A", "B", "C#", "D#", "E", "F#"]),
    },
]


def encode_m4a(source_caf: Path, output_m4a: Path, duration: float, bitrate: str = "128k"):
    readings = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", str(source_caf), "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True, text=True, check=True
    ).stderr
    loudness = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", readings)[-1])
    peak = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", readings)[-1])
    gain = min(-16.5 - loudness, -1.2 - peak)
    af = (
        f"volume={gain:.2f}dB,"
        f"afade=t=out:st={duration - 0.65:.3f}:d=0.65"
    )
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(source_caf), "-af", af,
         "-c:a", "aac", "-b:a", bitrate, "-movflags", "+faststart", str(output_m4a)],
        check=True
    )


def main(only_ids=()):
    only_set = set(only_ids)
    catalog_path = DATA_DIR / "catalog.json"
    existing = {}
    if only_set and catalog_path.exists():
        existing = {p["id"]: p for p in json.loads(catalog_path.read_text(encoding="utf-8"))}

    catalog = []
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        renderer = tmp / "piano_render"
        print("Compiling CoreAudio Grand Piano + CC64 Pedal renderer...", flush=True)
        subprocess.run(["swiftc", "-O", str(SWIFT_SRC), "-o", str(renderer)], check=True)

        def render_one_mode(args):
            spec, m, base_notes, pedals, duration, tonic = args
            shifted = []
            pitches_list = []
            changed_n = 0
            for n in base_notes:
                npitch = map_pitch(n["pitch"], tonic, m["shift"])
                if npitch != n["pitch"]:
                    changed_n += 1
                pitches_list.append(npitch)
                shifted.append(dict(start=n["start"], end=n["end"], pitch=npitch, velocity=n["velocity"]))

            shifted_arranged = arrange_voices(shifted)
            score_json = tmp / f"{spec['id']}_{m['id']}.json"
            caf_file = tmp / f"{spec['id']}_{m['id']}.caf"
            m4a_file = AUDIO_DIR / f"{spec['id']}_{m['id']}.m4a"
            score_json.write_text(json.dumps({"notes": shifted_arranged, "pedals": pedals}))
            sf2_arg = str(SALAMANDER_SF2) if SALAMANDER_SF2.exists() else ""
            reverb_wet = max(10, int(spec["reverb"]) - 6) if sf2_arg else spec["reverb"]
            subprocess.run(
                [str(renderer), str(score_json), str(caf_file), str(duration), str(reverb_wet), sf2_arg],
                check=True
            )
            encode_m4a(caf_file, m4a_file, duration)
            size_kb = m4a_file.stat().st_size / 1024
            pct = changed_n / len(base_notes) * 100
            print(
                f"  [{spec['title']}] {m['name']}: {duration:.1f}s, {len(base_notes)} notes, "
                f"{len(pedals)} pedals, {changed_n} altered ({pct:.1f}%), {size_kb:.0f} KB",
                flush=True
            )
            return m["id"], pitches_list, {
                "id": m["id"],
                "name": m["name"],
                "theme": m["theme"],
                "formula": m["formula"],
                "scalePitches": m["scalePitches"],
                "changedDegrees": m["changedDegrees"],
                "audio": f"audio/{spec['id']}_{m['id']}.m4a",
                "shiftMap": {str(k): v for k, v in m["shift"].items()}
            }

        with ThreadPoolExecutor(max_workers=6) as pool:
            for spec in PIECES_SPEC:
                if only_set and spec["id"] not in only_set and spec["id"] in existing:
                    catalog.append(existing[spec["id"]])
                    continue
                base_notes, pedals, duration = spec["builder"]()
                base_notes = arrange_voices(base_notes)
                tonic = spec["tonicPc"]

                results = list(pool.map(render_one_mode, [(spec, m, base_notes, pedals, duration, tonic) for m in spec["modes"]]))
                mode_pitches_by_id = {mid: plist for mid, plist, _ in results}
                mode_entries = [entry for _, _, entry in results]

                mode_ids = [m["id"] for m in spec["modes"]]
                timeline = [
                    [
                        round(n["start"], 4),
                        round(n["end"], 4),
                        n["pitch"],
                        n["velocity"],
                        *[mode_pitches_by_id[mid][idx] for mid in mode_ids]
                    ]
                    for idx, n in enumerate(base_notes)
                ]

                (DATA_DIR / f"{spec['id']}.json").write_text(
                    json.dumps({"id": spec["id"], "duration": duration, "notes": timeline}, separators=(",", ":"))
                )

                catalog.append({
                    "id": spec["id"],
                    "title": spec["title"],
                    "direction": spec["direction"],
                    "tonicPc": tonic,
                    "duration": duration,
                    "dataUrl": f"data/{spec['id']}.json",
                    "modes": mode_entries
                })

    (DATA_DIR / "catalog.json").write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )
    print(f"\nDone! Generated {len(catalog)} pieces × 3 modes = {len(catalog) * 3} audio tracks.", flush=True)


if __name__ == "__main__":
    main(sys.argv[1:])
