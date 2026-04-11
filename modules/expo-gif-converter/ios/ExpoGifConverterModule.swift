import ExpoModulesCore

public class ExpoGifConverterModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ExpoGifConverter")

    Events("onProgress")

    AsyncFunction("gifToMp4") { (inputPath: String, outputPath: String, options: [String: Any], promise: Promise) in
      let quality = options["quality"] as? String ?? "medium"
      DispatchQueue.global(qos: .userInitiated).async {
        let converter = GifToMp4Converter { current, total in
          self.sendEvent("onProgress", ["current": current, "total": total])
        }
        converter.convert(inputPath: inputPath, outputPath: outputPath, quality: quality) { result in
          switch result {
          case .success:
            promise.resolve(outputPath)
          case .failure(let error):
            promise.reject("GIF_TO_MP4_ERROR", error.localizedDescription)
          }
        }
      }
    }

    AsyncFunction("mp4ToGif") { (inputPath: String, outputPath: String, options: [String: Any], promise: Promise) in
      let fps     = options["fps"]   as? Int    ?? 10
      let width   = options["width"] as? Int
      let quality = options["quality"] as? String ?? "medium"
      DispatchQueue.global(qos: .userInitiated).async {
        let converter = Mp4ToGifConverter { current, total in
          self.sendEvent("onProgress", ["current": current, "total": total])
        }
        converter.convert(inputPath: inputPath, outputPath: outputPath, fps: fps, targetWidth: width, quality: quality) { result in
          switch result {
          case .success:
            promise.resolve(outputPath)
          case .failure(let error):
            promise.reject("MP4_TO_GIF_ERROR", error.localizedDescription)
          }
        }
      }
    }
  }
}
