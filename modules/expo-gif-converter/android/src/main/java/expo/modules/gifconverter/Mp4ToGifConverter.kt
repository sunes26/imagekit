package expo.modules.gifconverter

import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import com.squareup.gifencoder.GifEncoder
import com.squareup.gifencoder.ImageOptions
import com.squareup.gifencoder.MedianCutQuantizer
import com.squareup.gifencoder.KMeansQuantizer
import com.squareup.gifencoder.FloydSteinbergDitherer
import com.squareup.gifencoder.NearestColorDitherer
import java.io.FileOutputStream
import java.util.concurrent.TimeUnit

class Mp4ToGifConverter(
  private val onProgress: (current: Int, total: Int) -> Unit
) {

  fun convert(
    inputPath: String,
    outputPath: String,
    fps: Int,
    targetWidth: Int?,
    quality: String
  ) {
    val localInput  = inputPath.toLocalFilePath()
    val localOutput = outputPath.toLocalFilePath()

    val retriever = MediaMetadataRetriever()
    retriever.setDataSource(localInput)

    val durationMs = retriever
      .extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
      ?.toLongOrNull()
      ?: throw IllegalArgumentException("영상 길이를 읽을 수 없습니다.")

    val originalWidth  = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)
      ?.toIntOrNull() ?: 320
    val originalHeight = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)
      ?.toIntOrNull() ?: 240

    // 출력 크기 계산 (비율 유지)
    val outWidth  = targetWidth ?: originalWidth
    val outHeight = (originalHeight.toDouble() * outWidth / originalWidth).toInt()

    // 타임스탬프 목록 (ms)
    val intervalMs = 1000L / fps.coerceIn(1, 60)
    val timestamps = (0 until durationMs step intervalMs).toList()
    val total = timestamps.size

    // quality에 따라 양자화/디더링 알고리즘 선택 (루프 밖에서 1회만)
    // high: KMeans (느리지만 색상 정확도 높음), low: NearestColor (빠름), 기본: MedianCut
    val quantizer = if (quality == "high") KMeansQuantizer.INSTANCE else MedianCutQuantizer.INSTANCE
    val ditherer  = if (quality == "low")  NearestColorDitherer.INSTANCE else FloydSteinbergDitherer.INSTANCE

    FileOutputStream(localOutput).use { fos ->
      val encoder = GifEncoder(fos, outWidth, outHeight, 0) // 0 = 무한 반복

      for ((idx, tsMs) in timestamps.withIndex()) {
        val tsUs  = tsMs * 1_000L
        val frame = retriever.getFrameAtTime(tsUs, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)
          ?: continue

        val scaled = if (frame.width != outWidth || frame.height != outHeight) {
          Bitmap.createScaledBitmap(frame, outWidth, outHeight, true).also { frame.recycle() }
        } else frame

        val pixels = IntArray(outWidth * outHeight)
        scaled.getPixels(pixels, 0, outWidth, 0, 0, outWidth, outHeight)
        scaled.recycle()

        val options = ImageOptions().apply {
          setColorQuantizer(quantizer)
          setDitherer(ditherer)
          setDelay(intervalMs, TimeUnit.MILLISECONDS)
        }

        encoder.addImage(pixels, outWidth, options)
        onProgress(idx + 1, total)
      }

      encoder.finishEncoding()
    }

    retriever.release()
  }
}
