package expo.modules.gifconverter

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.Promise
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class ExpoGifConverterModule : Module() {

  private val scope = CoroutineScope(Dispatchers.IO)

  override fun definition() = ModuleDefinition {
    Name("ExpoGifConverter")

    Events("onProgress")

    AsyncFunction("gifToMp4") { inputPath: String, outputPath: String, options: Map<String, Any>, promise: Promise ->
      scope.launch {
        try {
          val quality = options["quality"] as? String ?: "medium"
          val converter = GifToMp4Converter { current, total ->
            sendEvent("onProgress", mapOf("current" to current, "total" to total))
          }
          converter.convert(inputPath, outputPath, quality)
          promise.resolve(outputPath)
        } catch (e: Exception) {
          promise.reject("GIF_TO_MP4_ERROR", e.message ?: "GIF→MP4 변환 실패", e)
        }
      }
    }

    AsyncFunction("mp4ToGif") { inputPath: String, outputPath: String, options: Map<String, Any>, promise: Promise ->
      scope.launch {
        try {
          val fps     = (options["fps"] as? Number)?.toInt() ?: 10
          val width   = (options["width"] as? Number)?.toInt()
          val quality = options["quality"] as? String ?: "medium"
          val converter = Mp4ToGifConverter { current, total ->
            sendEvent("onProgress", mapOf("current" to current, "total" to total))
          }
          converter.convert(inputPath, outputPath, fps, width, quality)
          promise.resolve(outputPath)
        } catch (e: Exception) {
          promise.reject("MP4_TO_GIF_ERROR", e.message ?: "MP4→GIF 변환 실패", e)
        }
      }
    }
  }
}
