import Foundation
import AVFoundation
import ImageIO
import MobileCoreServices
import CoreGraphics

class Mp4ToGifConverter {
  private let onProgress: (Int, Int) -> Void

  init(onProgress: @escaping (Int, Int) -> Void) {
    self.onProgress = onProgress
  }

  func convert(
    inputPath: String,
    outputPath: String,
    fps: Int,
    targetWidth: Int?,
    quality: String,
    completion: @escaping (Result<Void, Error>) -> Void
  ) {
    let inputURL = URL(fileURLWithPath: inputPath)
    let asset    = AVURLAsset(url: inputURL)

    guard let track = asset.tracks(withMediaType: .video).first else {
      completion(.failure(NSError(domain: "Mp4ToGif", code: 1, userInfo: [NSLocalizedDescriptionKey: "비디오 트랙을 찾을 수 없습니다."])))
      return
    }

    let duration     = CMTimeGetSeconds(asset.duration)
    let naturalSize  = track.naturalSize.applying(track.preferredTransform)
    let naturalWidth = Int(abs(naturalSize.width))
    let naturalHeight = Int(abs(naturalSize.height))

    let outWidth  = targetWidth ?? naturalWidth
    let outHeight = max(1, Int(Double(naturalHeight) * Double(outWidth) / Double(naturalWidth)))

    // 타임스탬프 생성
    let safeFps  = fps.clamped(to: 1...60)
    let interval = 1.0 / Double(safeFps)
    var times    = [CMTime]()
    var t = 0.0
    while t < duration {
      times.append(CMTimeMakeWithSeconds(t, preferredTimescale: 600))
      t += interval
    }
    let total = times.count

    // AVAssetImageGenerator — 동기 루프로 순서 보장
    let generator = AVAssetImageGenerator(asset: asset)
    generator.maximumSize      = CGSize(width: outWidth, height: outHeight)
    generator.appliesPreferredTrackTransform = true
    // 정확도 vs 속도 트레이드오프: .zero는 정확하지만 느림
    generator.requestedTimeToleranceBefore = CMTimeMake(1, 10)
    generator.requestedTimeToleranceAfter  = CMTimeMake(1, 10)

    // 프레임 수집 (동기, 순서 보장)
    var frames = [CGImage]()
    for (idx, time) in times.enumerated() {
      var actualTime = CMTime.zero
      if let cgImage = try? generator.copyCGImage(at: time, actualTime: &actualTime) {
        frames.append(cgImage)
      }
      onProgress(idx + 1, total)
    }

    guard !frames.isEmpty else {
      completion(.failure(NSError(domain: "Mp4ToGif", code: 2, userInfo: [NSLocalizedDescriptionKey: "프레임 추출 실패"])))
      return
    }

    // GIF 인코딩
    let outputURL = URL(fileURLWithPath: outputPath)
    let fileProps: [String: Any] = [
      kCGImagePropertyGIFDictionary as String: [
        kCGImagePropertyGIFLoopCount as String: 0  // 0 = 무한 반복
      ]
    ]
    let frameProps: [String: Any] = [
      kCGImagePropertyGIFDictionary as String: [
        kCGImagePropertyGIFDelayTime as String: interval
      ]
    ]

    guard let dest = CGImageDestinationCreateWithURL(
      outputURL as CFURL,
      kUTTypeGIF,
      frames.count,
      nil
    ) else {
      completion(.failure(NSError(domain: "Mp4ToGif", code: 3, userInfo: [NSLocalizedDescriptionKey: "GIF 대상 생성 실패"])))
      return
    }

    CGImageDestinationSetProperties(dest, fileProps as CFDictionary)
    for frame in frames {
      CGImageDestinationAddImage(dest, frame, frameProps as CFDictionary)
    }

    if CGImageDestinationFinalize(dest) {
      completion(.success(()))
    } else {
      completion(.failure(NSError(domain: "Mp4ToGif", code: 4, userInfo: [NSLocalizedDescriptionKey: "GIF 저장 실패"])))
    }
  }
}

// MARK: - 헬퍼

private extension Comparable {
  func clamped(to range: ClosedRange<Self>) -> Self {
    return min(max(self, range.lowerBound), range.upperBound)
  }
}
