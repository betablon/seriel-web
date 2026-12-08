// Scales a video down for the web with AVFoundation (this Mac has no ffmpeg).
// AVAssetExportPreset1920x1080 fits the frame inside 1920 x 1080 and keeps the
// aspect ratio, so the 3840 x 1646 header comes out at 1920 x 823.
// usage: swift scripts/scale_video.swift <in.mp4> <out.mp4>
import AVFoundation

let args = CommandLine.arguments
let input = URL(fileURLWithPath: args[1]), output = URL(fileURLWithPath: args[2])
try? FileManager.default.removeItem(at: output)

let asset = AVURLAsset(url: input)
guard let export = AVAssetExportSession(asset: asset, presetName: AVAssetExportPreset1920x1080) else {
    fatalError("no export session")
}
export.outputURL = output
export.outputFileType = .mp4
export.shouldOptimizeForNetworkUse = true

let done = DispatchSemaphore(value: 0)
export.exportAsynchronously { done.signal() }
done.wait()
guard export.status == .completed else { fatalError("export failed: \(String(describing: export.error))") }

let out = AVURLAsset(url: output)
let track = out.tracks(withMediaType: .video).first!
let size = track.naturalSize.applying(track.preferredTransform)
let bytes = (try? FileManager.default.attributesOfItem(atPath: output.path)[.size] as? Int) ?? 0
print("wrote \(output.lastPathComponent): \(Int(abs(size.width))) x \(Int(abs(size.height))), \(String(format: "%.1f", CMTimeGetSeconds(out.duration))) s, \(bytes / 1024) KB")
