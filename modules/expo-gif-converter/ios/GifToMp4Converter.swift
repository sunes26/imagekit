import Foundation
import ImageIO
import AVFoundation
import CoreVideo
import CoreGraphics

class GifToMp4Converter {
  private let onProgress: (Int, Int) -> Void

  init(onProgress: @escaping (Int, Int) -> Void) {
    self.onProgress = onProgress
  }

  func convert(
    inputPath: String,
    outputPath: String,
    quality: String,
    completion: @escaping (Result<Void, Error>) -> Void
  ) {
    guard let sourceURL = URL(string: "file://\(inputPath)"),
          let source = CGImageSourceCreateWithURL(sourceURL as CFURL, nil) else {
      completion(.failure(NSError(domain: "GifToMp4", code: 1, userInfo: [NSLocalizedDescriptionKey: "GIF 파일을 열 수 없습니다."])))
      return
    }

    let frameCount = CGImageSourceGetCount(source)
    guard frameCount > 0 else {
      completion(.failure(NSError(domain: "GifToMp4", code: 2, userInfo: [NSLocalizedDescriptionKey: "GIF 프레임이 없습니다."])))
      return
    }

    // 첫 프레임으로 크기 결정
    guard let firstImage = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
      completion(.failure(NSError(domain: "GifToMp4", code: 3, userInfo: [NSLocalizedDescriptionKey: "첫 프레임 디코딩 실패"])))
      return
    }
    let width  = firstImage.width
    let height = firstImage.height

    // AVAssetWriter 설정
    let outputURL = URL(fileURLWithPath: outputPath)
    try? FileManager.default.removeItem(at: outputURL)

    guard let assetWriter = try? AVAssetWriter(url: outputURL, fileType: .mp4) else {
      completion(.failure(NSError(domain: "GifToMp4", code: 4, userInfo: [NSLocalizedDescriptionKey: "AVAssetWriter 생성 실패"])))
      return
    }

    let bitrate = calcBitrate(width: width, height: height, fps: 15, quality: quality)
    let videoSettings: [String: Any] = [
      AVVideoCodecKey: AVVideoCodecType.h264,
      AVVideoWidthKey: width,
      AVVideoHeightKey: height,
      AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: bitrate,
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
      ]
    ]

    let writerInput = AVAssetWriterInput(mediaType: .video, outputSettings: videoSettings)
    writerInput.expectsMediaDataInRealTime = false

    let adaptor = AVAssetWriterInputPixelBufferAdaptor(
      assetWriterInput: writerInput,
      sourcePixelBufferAttributes: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB,
        kCVPixelBufferWidthKey as String: width,
        kCVPixelBufferHeightKey as String: height,
      ]
    )

    assetWriter.add(writerInput)
    assetWriter.startWriting()
    assetWriter.startSession(atSourceTime: .zero)

    var presentationTime = CMTime.zero

    for i in 0..<frameCount {
      guard let cgImage = CGImageSourceCreateImageAtIndex(source, i, nil) else { continue }

      let delay = frameDelay(source: source, index: i)
      let delayTime = CMTimeMakeWithSeconds(delay, preferredTimescale: 600)

      // CGImage → CVPixelBuffer
      if let pixelBuffer = cgImageToPixelBuffer(cgImage, width: width, height: height) {
        // writerInput이 준비될 때까지 대기
        while !writerInput.isReadyForMoreMediaData {
          Thread.sleep(forTimeInterval: 0.005)
        }
        adaptor.append(pixelBuffer, withPresentationTime: presentationTime)
      }

      presentationTime = CMTimeAdd(presentationTime, delayTime)
      onProgress(i + 1, frameCount)
    }

    writerInput.markAsFinished()
    assetWriter.finishWriting {
      if assetWriter.status == .completed {
        completion(.success(()))
      } else {
        completion(.failure(assetWriter.error ?? NSError(domain: "GifToMp4", code: 5, userInfo: [NSLocalizedDescriptionKey: "MP4 쓰기 실패"])))
      }
    }
  }

  // ─── 유틸리티 ──────────────────────────────────────────────────────────────

  /// GIF 프레임 delay time 추출.
  /// UnclampedDelayTime 우선 사용, 없거나 0에 가까우면 100ms fallback.
  private func frameDelay(source: CGImageSource, index: Int) -> Double {
    guard let props = CGImageSourceCopyPropertiesAtIndex(source, index, nil) as? [String: Any],
          let gifProps = props[kCGImagePropertyGIFDictionary as String] as? [String: Any] else {
      return 0.1
    }
    let unclamped = gifProps[kCGImagePropertyGIFUnclampedDelayTime as String] as? Double
    let clamped   = gifProps[kCGImagePropertyGIFDelayTime as String] as? Double
    let raw = unclamped ?? clamped ?? 0.1
    return raw < 0.011 ? 0.1 : raw
  }

  private func calcBitrate(width: Int, height: Int, fps: Int, quality: String) -> Int {
    let factor: Double = switch quality {
      case "low":  0.07
      case "high": 0.25
      default:     0.15
    }
    return max(Int(Double(width * height * fps) * factor), 100_000)
  }

  private func cgImageToPixelBuffer(_ cgImage: CGImage, width: Int, height: Int) -> CVPixelBuffer? {
    var pixelBuffer: CVPixelBuffer?
    let attrs: [String: Any] = [
      kCVPixelBufferCGImageCompatibilityKey as String: true,
      kCVPixelBufferCGBitmapContextCompatibilityKey as String: true,
    ]
    let status = CVPixelBufferCreate(
      kCFAllocatorDefault, width, height,
      kCVPixelFormatType_32ARGB, attrs as CFDictionary,
      &pixelBuffer
    )
    guard status == kCVReturnSuccess, let pb = pixelBuffer else { return nil }

    CVPixelBufferLockBaseAddress(pb, [])
    defer { CVPixelBufferUnlockBaseAddress(pb, []) }

    guard let ctx = CGContext(
      data: CVPixelBufferGetBaseAddress(pb),
      width: width, height: height,
      bitsPerComponent: 8,
      bytesPerRow: CVPixelBufferGetBytesPerRow(pb),
      space: CGColorSpaceCreateDeviceRGB(),
      bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue
    ) else { return nil }

    ctx.draw(cgImage, in: CGRect(x: 0, y: 0, width: width, height: height))
    return pb
  }
}
