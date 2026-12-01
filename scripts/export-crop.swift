// Cut a region out of a video at its native resolution: H.264, no audio, fast-start, plus a
// JPEG poster. Uses only macOS AVFoundation.
//
// Usage: swift scripts/export-crop.swift <in.mp4> <out.mp4> <poster.jpg> <x> <y> <w> <h> [kbps=2500]
// x, y, w, h are in the source video's pixels.
import AVFoundation
import AppKit

let args = CommandLine.arguments
guard args.count >= 8 else { print("usage: in out poster x y w h [kbps]"); exit(2) }
let input = URL(fileURLWithPath: args[1]), output = URL(fileURLWithPath: args[2]), poster = URL(fileURLWithPath: args[3])
let crop = CGRect(x: Double(args[4])!, y: Double(args[5])!, width: (Double(args[6])! / 2).rounded() * 2, height: (Double(args[7])! / 2).rounded() * 2)
let kbps = args.count > 8 ? Int(args[8])! : 2500

let asset = AVURLAsset(url: input)
let track = asset.tracks(withMediaType: .video)[0]
let composition = AVMutableVideoComposition()
composition.renderSize = crop.size
composition.frameDuration = CMTime(value: 1, timescale: CMTimeScale(track.nominalFrameRate.rounded()))
let instruction = AVMutableVideoCompositionInstruction()
instruction.timeRange = CMTimeRange(start: .zero, duration: asset.duration)
let layer = AVMutableVideoCompositionLayerInstruction(assetTrack: track)
layer.setTransform(track.preferredTransform.concatenating(CGAffineTransform(translationX: -crop.minX, y: -crop.minY)), at: .zero)
instruction.layerInstructions = [layer]
composition.instructions = [instruction]

try? FileManager.default.removeItem(at: output)
let reader = try AVAssetReader(asset: asset)
let readerOut = AVAssetReaderVideoCompositionOutput(videoTracks: [track], videoSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
readerOut.videoComposition = composition
reader.add(readerOut)
let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
let writerIn = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: Int(crop.width), AVVideoHeightKey: Int(crop.height),
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: kbps * 1000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: 30],
])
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

let gen = AVAssetImageGenerator(asset: AVURLAsset(url: output))
let image = try gen.copyCGImage(at: CMTime(seconds: 2, preferredTimescale: 600), actualTime: nil)
try NSBitmapImageRep(cgImage: image).representation(using: .jpeg, properties: [.compressionFactor: 0.82])!.write(to: poster)
print("\(output.lastPathComponent) \(Int(crop.width))x\(Int(crop.height))")
