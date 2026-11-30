// Re-encode a video for the web: H.264, no audio, capped width and bitrate,
// fast-start, plus a JPEG poster frame. Uses only macOS AVFoundation.
//
// Usage: swift scripts/export-media.swift <in.mp4> <out.mp4> <poster.jpg> [maxWidth=1280] [kbps=1400]
import AVFoundation
import AppKit

let args = CommandLine.arguments
guard args.count >= 4 else { print("usage: in out poster [maxWidth] [kbps]"); exit(2) }
let input = URL(fileURLWithPath: args[1]), output = URL(fileURLWithPath: args[2]), poster = URL(fileURLWithPath: args[3])
let maxWidth = args.count > 4 ? Double(args[4])! : 1280
let kbps = args.count > 5 ? Int(args[5])! : 1400

let asset = AVURLAsset(url: input)
let track = asset.tracks(withMediaType: .video)[0]
let natural = track.naturalSize.applying(track.preferredTransform)
let srcW = abs(natural.width), srcH = abs(natural.height)
let scale = min(1, maxWidth / srcW)
let w = Int((srcW * scale / 2).rounded()) * 2, h = Int((srcH * scale / 2).rounded()) * 2

try? FileManager.default.removeItem(at: output)
let reader = try AVAssetReader(asset: asset)
let readerOut = AVAssetReaderTrackOutput(track: track, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
reader.add(readerOut)
let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
let writerIn = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: w, AVVideoHeightKey: h,
  AVVideoScalingModeKey: AVVideoScalingModeResizeAspect,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: kbps * 1000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: 60],
])
writerIn.transform = track.preferredTransform
writer.add(writerIn)
reader.startReading()
writer.startWriting()
writer.startSession(atSourceTime: .zero)
let done = DispatchSemaphore(value: 0)
writerIn.requestMediaDataWhenReady(on: DispatchQueue(label: "encode")) {
  while writerIn.isReadyForMoreMediaData {
    if let sample = readerOut.copyNextSampleBuffer() { writerIn.append(sample) } else {
      writerIn.markAsFinished(); writer.finishWriting { done.signal() }; return
    }
  }
}
done.wait()
guard writer.status == .completed else { print("encode failed: \(String(describing: writer.error))"); exit(1) }

let gen = AVAssetImageGenerator(asset: asset)
gen.appliesPreferredTrackTransform = true
gen.maximumSize = CGSize(width: w, height: h)
let image = try gen.copyCGImage(at: CMTime(seconds: min(2, asset.duration.seconds / 3), preferredTimescale: 600), actualTime: nil)
let rep = NSBitmapImageRep(cgImage: image)
try rep.representation(using: .jpeg, properties: [.compressionFactor: 0.8])!.write(to: poster)
print("\(output.lastPathComponent) \(w)x\(h)")
