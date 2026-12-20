# /// script
# requires-python = ">=3.10"
# dependencies = ["mido==1.3.3", "numpy>=1.26,<3"]
# ///
"""
Import any piano MIDI or solo piano audio recording (.mp3/.m4a/.wav/.flac) into Piano Modes:
  uv run scripts/import_audio.py recording.mp3 --id my_song --title "歌名"
  uv run scripts/import_audio.py human.mid --id my_song --title "歌名" --key Eb --max-sec 65

For audio files, automatically transcribes human timing & velocity to MIDI via Spotify Basic Pitch (uvx),
detects tonic & Major/Minor mode (Krumhansl-Schmuckler), renders 3 loudness-matched Grand Piano tracks,
and registers the piece in public/data/catalog.json.
"""
import argparse
from collections import defaultdict, deque
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile

import mido
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "public" / "audio"
DATA_DIR = ROOT / "public" / "data"
MIDI_DIR = ROOT / "scripts" / "midi"
SWIFT_SRC = ROOT / "scripts" / "piano_render.swift"
SALAMANDER_SF2 = Path.home() / "Library" / "Audio" / "Sounds" / "Banks" / "SalamanderGrandPiano.sf2"

# Krumhansl-Schmuckler key-finding profiles
KS_MAJOR = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
KS_MINOR = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])

KEY_NAMES_MAJOR = ["C", "D♭", "D", "E♭", "E", "F", "F#", "G", "A♭", "A", "B♭", "B"]
SHARP_KEYS = {2, 4, 6, 7, 9, 11}
NOTES_SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
NOTES_FLAT = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"]

KEY_PARSE = {
    "c": 0, "c#": 1, "db": 1, "d": 2, "d#": 3, "eb": 3, "e": 4, "f": 5,
    "f#": 6, "gb": 6, "g": 7, "g#": 8, "ab": 8, "a": 9, "a#": 10, "bb": 10, "b": 11,
}


def parse_key_arg(text: str) -> tuple[int, bool]:
    s = text.strip().lower().replace("♭", "b").replace("♯", "#")
    is_minor = s.endswith("m") or "minor" in s
    root = re.sub(r"(minor|major|min|maj|m)$", "", s).strip()
    if root not in KEY_PARSE:
        raise ValueError(f"Unsupported key '{text}'. Example: C, Eb, D, Am, F#m")
    return KEY_PARSE[root], is_minor


def detect_key(notes: list[dict]) -> tuple[int, bool]:
    hist = np.zeros(12, dtype=float)
    for n in notes:
        hist[n["pitch"] % 12] += max(0.05, n["end"] - n["start"])
    best_score, best_pc, best_minor = -1e9, 0, False
    for pc in range(12):
        rot = np.roll(hist, -pc)
        maj_r = float(np.corrcoef(rot, KS_MAJOR)[0, 1])
        min_r = float(np.corrcoef(rot, KS_MINOR)[0, 1])
        if maj_r > best_score:
            best_score, best_pc, best_minor = maj_r, pc, False
        if min_r > best_score:
            best_score, best_pc, best_minor = min_r, pc, True
    return best_pc, best_minor


def spell_scale(tonic_pc: int, semitones: list[int], prefer_sharps: bool) -> list[str]:
    names = NOTES_SHARP if prefer_sharps else NOTES_FLAT
    return [names[(tonic_pc + s) % 12] for s in semitones]


def build_modes_spec(tonic_pc: int, is_minor: bool) -> tuple[str, list[dict]]:
    tname = KEY_NAMES_MAJOR[tonic_pc]
    if not is_minor:
        use_sharp = tonic_pc in SHARP_KEYS
        return "major-to-minor", [
            {
                "id": "major", "name": f"{tname} 大调", "theme": "major",
                "formula": "1 · 2 · 3 · 4 · 5 · 6 · 7",
                "scalePitches": spell_scale(tonic_pc, [0, 2, 4, 5, 7, 9, 11], use_sharp),
                "changedDegrees": [], "shift": {},
            },
            {
                "id": "natural_minor", "name": f"{tname} 自然小调", "theme": "minor",
                "formula": "1 · 2 · ♭3 · 4 · 5 · ♭6 · ♭7",
                "scalePitches": spell_scale(tonic_pc, [0, 2, 3, 5, 7, 8, 10], False),
                "changedDegrees": [2, 5, 6], "shift": {4: -1, 9: -1, 11: -1},
            },
            {
                "id": "harmonic_minor", "name": f"{tname} 和声小调", "theme": "harmonic",
                "formula": "1 · 2 · ♭3 · 4 · 5 · ♭6 · 7",
                "scalePitches": spell_scale(tonic_pc, [0, 2, 3, 5, 7, 8, 11], tonic_pc in {2, 9}),
                "changedDegrees": [2, 5], "shift": {4: -1, 9: -1},
            },
        ]
    else:
        return "minor-to-major", [
            {
                "id": "minor", "name": f"{tname} 小调", "theme": "minor",
                "formula": "1 · 2 · ♭3 · 4 · 5 · ♭6 · ♭7",
                "scalePitches": spell_scale(tonic_pc, [0, 2, 3, 5, 7, 8, 10], False),
                "changedDegrees": [], "shift": {},
            },
            {
                "id": "major", "name": f"{tname} 大调", "theme": "major",
                "formula": "1 · 2 · 3 · 4 · 5 · 6 · 7",
                "scalePitches": spell_scale(tonic_pc, [0, 2, 4, 5, 7, 9, 11], tonic_pc in SHARP_KEYS),
                "changedDegrees": [2, 5, 6], "shift": {3: +1, 8: +1, 10: +1},
            },
            {
                "id": "phrygian", "name": f"{tname} 弗里吉亚", "theme": "harmonic",
                "formula": "1 · ♭2 · ♭3 · 4 · 5 · ♭6 · ♭7",
                "scalePitches": spell_scale(tonic_pc, [0, 1, 3, 5, 7, 8, 10], False),
                "changedDegrees": [1], "shift": {2: -1, 11: -1},
            },
        ]


def transcribe_audio_to_midi(audio_path: Path, tmp: Path) -> Path:
    wav = tmp / "input.wav"
    out_dir = tmp / "bp_out"
    out_dir.mkdir(exist_ok=True)
    print(f"Converting {audio_path.name} to WAV...", flush=True)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(audio_path), "-ac", "1", "-ar", "22050", str(wav)],
        check=True
    )
    print("Transcribing human piano recording to MIDI (Spotify Basic Pitch via uvx)...", flush=True)
    subprocess.run(
        ["uvx", "--python", "3.11", "--from", "basic-pitch", "basic-pitch", str(out_dir), str(wav)],
        check=True
    )
    mids = list(out_dir.glob("*.mid"))
    if not mids:
        raise RuntimeError("Basic Pitch did not produce a MIDI file.")
    return mids[0]


def load_midi_stream(midi_path: Path, start_sec: float, max_sec: float):
    mid = mido.MidiFile(midi_path)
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

    in_window = [n for n in sorted(raw_notes) if start_sec <= n[0] <= start_sec + max_sec]
    if not in_window:
        raise ValueError("No notes found in the selected time window.")
    zero = in_window[0][0] - 0.3
    cutoff = start_sec + max_sec

    notes = []
    for s, e, p, v in in_window:
        ts = max(0.0, s - zero)
        te = min(cutoff + 1.8 - zero, e - zero)
        notes.append(dict(start=round(ts, 5), end=round(max(te, ts + 0.06), 5), pitch=p, velocity=int(max(24, min(112, v)))))

    pedals = [{"time": round(pt - zero, 4), "value": int(val)} for pt, val in raw_pedals if zero <= pt <= cutoff + 0.1]
    duration = round(max(n["end"] for n in notes) + 2.2, 3)
    if pedals:
        pedals.append({"time": round(duration - 0.4, 4), "value": 0})
    return notes, pedals, duration


def arrange_voices(notes):
    unique = {}
    for n in notes:
        key = (round(n["start"], 5), n["pitch"])
        if key in unique:
            unique[key]["velocity"] = max(n["velocity"], unique[key]["velocity"])
            unique[key]["end"] = max(n["end"], unique[key]["end"])
        else:
            unique[key] = dict(n)
    ordered = sorted(unique.values(), key=lambda n: (n["start"], n["pitch"]))
    prev = {}
    for n in ordered:
        if n["pitch"] in prev:
            prev[n["pitch"]]["end"] = min(prev[n["pitch"]]["end"], max(prev[n["pitch"]]["start"] + 0.03, n["start"] - 0.008))
        prev[n["pitch"]] = n
    return ordered


def encode_m4a(source_caf: Path, output_m4a: Path, duration: float):
    readings = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", str(source_caf), "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True, text=True, check=True
    ).stderr
    loudness = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", readings)[-1])
    peak = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", readings)[-1])
    gain = min(-16.5 - loudness, -1.2 - peak)
    af = (
        f"equalizer=f=180:width_type=o:width=1.2:g=1.4,"
        f"equalizer=f=3200:width_type=o:width=1.5:g=-1.0,"
        f"volume={gain:.2f}dB,"
        f"afade=t=out:st={duration - 0.65:.3f}:d=0.65"
    )
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(source_caf), "-af", af,
         "-c:a", "aac", "-b:a", "144k", "-movflags", "+faststart", str(output_m4a)],
        check=True
    )


def main():
    ap = argparse.ArgumentParser(description="Import any piano MIDI or audio file into Piano Modes.")
    ap.add_argument("input", type=Path, help="Path to .mid or audio file (.mp3/.m4a/.wav/.flac)")
    ap.add_argument("--id", required=True, help="Short piece ID (e.g. moonlight)")
    ap.add_argument("--title", required=True, help="Display title (e.g. 月光奏鸣曲)")
    ap.add_argument("--key", default="", help="Override key (e.g. C, Eb, D, Am). Auto-detected if omitted.")
    ap.add_argument("--start", type=float, default=0.0, help="Start offset in seconds (default 0)")
    ap.add_argument("--max-sec", type=float, default=65.0, help="Excerpt length in seconds (default 65)")
    ap.add_argument("--reverb", type=int, default=22, help="Concert hall reverb wet mix 0-100 (default 22)")
    args = ap.parse_args()

    src = args.input.expanduser().resolve()
    if not src.exists():
        sys.exit(f"Input file not found: {src}")

    with tempfile.TemporaryDirectory() as tmp_str:
        tmp = Path(tmp_str)
        if src.suffix.lower() in (".mid", ".midi"):
            midi_file = src
        else:
            midi_file = transcribe_audio_to_midi(src, tmp)
            saved_mid = MIDI_DIR / f"{args.id}_transcribed.mid"
            saved_mid.write_bytes(midi_file.read_bytes())
            print(f"Saved transcribed human MIDI -> {saved_mid}", flush=True)

        base_notes, pedals, duration = load_midi_stream(midi_file, args.start, args.max_sec)
        base_notes = arrange_voices(base_notes)

        if args.key:
            tonic_pc, is_minor = parse_key_arg(args.key)
            print(f"Using manual key: {KEY_NAMES_MAJOR[tonic_pc]} {'minor' if is_minor else 'major'}", flush=True)
        else:
            tonic_pc, is_minor = detect_key(base_notes)
            print(f"Auto-detected key: {KEY_NAMES_MAJOR[tonic_pc]} {'minor' if is_minor else 'major'}", flush=True)

        direction, modes_spec = build_modes_spec(tonic_pc, is_minor)

        renderer = tmp / "piano_render"
        subprocess.run(["swiftc", "-O", str(SWIFT_SRC), "-o", str(renderer)], check=True)

        mode_pitches = {}
        mode_entries = []
        for m in modes_spec:
            shifted = []
            plist = []
            for n in base_notes:
                rel = (n["pitch"] - tonic_pc) % 12
                npitch = n["pitch"] + m["shift"].get(rel, 0)
                plist.append(npitch)
                shifted.append(dict(start=n["start"], end=n["end"], pitch=npitch, velocity=n["velocity"]))
            mode_pitches[m["id"]] = plist

            score_json = tmp / f"{args.id}_{m['id']}.json"
            caf_file = tmp / f"{args.id}_{m['id']}.caf"
            m4a_file = AUDIO_DIR / f"{args.id}_{m['id']}.m4a"
            score_json.write_text(json.dumps({"notes": arrange_voices(shifted), "pedals": pedals}))
            sf2_arg = str(SALAMANDER_SF2) if SALAMANDER_SF2.exists() else ""
            reverb_wet = max(10, args.reverb - 6) if sf2_arg else args.reverb
            subprocess.run([str(renderer), str(score_json), str(caf_file), str(duration), str(reverb_wet), sf2_arg], check=True)
            encode_m4a(caf_file, m4a_file, duration)
            print(f"  Rendered {m['name']} -> {m4a_file.name}", flush=True)

            mode_entries.append({
                "id": m["id"],
                "name": m["name"],
                "theme": m["theme"],
                "formula": m["formula"],
                "scalePitches": m["scalePitches"],
                "changedDegrees": m["changedDegrees"],
                "audio": f"audio/{args.id}_{m['id']}.m4a",
                "shiftMap": {str(k): v for k, v in m["shift"].items()},
            })

        mode_ids = [m["id"] for m in modes_spec]
        timeline = [
            [round(n["start"], 4), round(n["end"], 4), n["pitch"], n["velocity"], *[mode_pitches[mid][i] for mid in mode_ids]]
            for i, n in enumerate(base_notes)
        ]
        (DATA_DIR / f"{args.id}.json").write_text(
            json.dumps({"id": args.id, "duration": duration, "notes": timeline}, separators=(",", ":"))
        )

        catalog_path = DATA_DIR / "catalog.json"
        catalog = json.loads(catalog_path.read_text(encoding="utf-8")) if catalog_path.exists() else []
        entry = {
            "id": args.id,
            "title": args.title,
            "direction": direction,
            "tonicPc": tonic_pc,
            "duration": duration,
            "dataUrl": f"data/{args.id}.json",
            "modes": mode_entries,
        }
        replaced = False
        for i, item in enumerate(catalog):
            if item["id"] == args.id:
                catalog[i] = entry
                replaced = True
                break
        if not replaced:
            catalog.append(entry)
        catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"\nImported '{args.title}' ({duration:.1f}s, {len(base_notes)} notes). Run `pnpm run build` to update dist/.", flush=True)


if __name__ == "__main__":
    main()
