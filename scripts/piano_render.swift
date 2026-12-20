// Offline concert-hall Grand Piano renderer using macOS CoreAudio AVAudioUnitSampler + AVAudioUnitReverb.
// Supports both high-resolution SF2 SoundFonts (e.g. Yamaha C5 Salamander Grand Piano) and macOS DLS banks,
// plus authentic MIDI CC64 sustain pedal (including continuous Disklavier half-pedaling).
import Foundation
import AVFoundation
import AudioToolbox

struct Note: Decodable {
    let start: Double
    let end: Double
    let pitch: UInt8
    let velocity: UInt8
}

struct PedalEvent: Decodable {
    let time: Double
    let value: UInt8
}

struct ScorePayload: Decodable {
    let notes: [Note]
    let pedals: [PedalEvent]?
}

enum EventKind: Int {
    case noteOff = 0
    case pedal = 1
    case noteOn = 2
}

struct Event {
    let frame: Int
    let kind: EventKind
    let data1: UInt8
    let data2: UInt8
}

let args = CommandLine.arguments
guard args.count >= 4 else {
    fputs("Usage: piano_render <score.json> <output.caf> <duration_sec> [reverb_wet] [soundfont_path]\n", stderr)
    exit(1)
}

let rawData = try Data(contentsOf: URL(fileURLWithPath: args[1]))
let payload = try JSONDecoder().decode(ScorePayload.self, from: rawData)
let rate = 48000.0
let total = Int(Double(args[3])! * rate)
let reverbWet: Float = args.count > 4 ? Float(args[4])! : 18.0
let bankPath = args.count > 5 && !args[5].isEmpty
    ? args[5]
    : "/System/Library/Components/CoreAudio.component/Contents/Resources/gs_instruments.dls"

var events: [Event] = []
events.reserveCapacity(payload.notes.count * 2 + (payload.pedals?.count ?? 0))

for note in payload.notes {
    events.append(Event(frame: Int((note.start * rate).rounded()), kind: .noteOn, data1: note.pitch, data2: note.velocity))
    events.append(Event(frame: Int((note.end * rate).rounded()), kind: .noteOff, data1: note.pitch, data2: 0))
}
if let pedals = payload.pedals {
    for p in pedals {
        events.append(Event(frame: Int((p.time * rate).rounded()), kind: .pedal, data1: 64, data2: p.value))
    }
}
events.sort { ($0.frame, $0.kind.rawValue) < ($1.frame, $1.kind.rawValue) }

let engine = AVAudioEngine()
let piano = AVAudioUnitSampler()
let reverb = AVAudioUnitReverb()
reverb.loadFactoryPreset(.mediumHall)
reverb.wetDryMix = reverbWet

engine.attach(piano)
engine.attach(reverb)

let format = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 2)!
engine.connect(piano, to: reverb, format: format)
engine.connect(reverb, to: engine.mainMixerNode, format: format)

let bank = URL(fileURLWithPath: bankPath)
try piano.loadSoundBankInstrument(
    at: bank,
    program: 0,
    bankMSB: UInt8(kAUSampler_DefaultMelodicBankMSB),
    bankLSB: 0
)

try engine.enableManualRenderingMode(.offline, format: format, maximumFrameCount: 2048)
let file = try AVAudioFile(forWriting: URL(fileURLWithPath: args[2]), settings: format.settings)
let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 2048)!
try engine.start()

var frame = 0
var index = 0
while frame < total {
    while index < events.count && events[index].frame <= frame {
        let e = events[index]
        switch e.kind {
        case .noteOff:
            piano.stopNote(e.data1, onChannel: 0)
        case .pedal:
            piano.sendController(64, withValue: e.data2, onChannel: 0)
        case .noteOn:
            piano.startNote(e.data1, withVelocity: e.data2, onChannel: 0)
        }
        index += 1
    }
    let next = index < events.count ? min(total, events[index].frame) : total
    let length = AVAudioFrameCount(min(next - frame, 2048))
    let status = try engine.renderOffline(length, to: buffer)
    if status == .cannotDoInCurrentContext { continue }
    guard status == .success && buffer.frameLength > 0 else {
        fatalError("Offline render failed at frame \(frame)")
    }
    try file.write(from: buffer)
    frame += Int(buffer.frameLength)
}
engine.stop()
