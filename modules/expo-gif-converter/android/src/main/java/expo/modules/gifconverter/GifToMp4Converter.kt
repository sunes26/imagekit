package expo.modules.gifconverter

import android.graphics.Bitmap
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import pl.droidsonroids.gif.GifDrawable
import java.io.File
import java.nio.ByteBuffer

class GifToMp4Converter(
  private val onProgress: (current: Int, total: Int) -> Unit
) {

  fun convert(inputPath: String, outputPath: String, quality: String) {
    val localInput  = inputPath.toLocalFilePath()
    val localOutput = outputPath.toLocalFilePath()
    val gifFile = File(localInput)
    val gif = GifDrawable(gifFile)

    val frameCount = gif.numberOfFrames
    if (frameCount == 0) throw IllegalArgumentException("GIF 프레임이 없습니다.")

    // GIF 원본 크기를 16의 배수로 정렬 (MediaCodec H.264 요구사항)
    val rawWidth  = gif.intrinsicWidth
    val rawHeight = gif.intrinsicHeight
    val width     = alignTo16(rawWidth)
    val height    = alignTo16(rawHeight)

    // 평균 FPS 계산 (전체 지연시간 합산)
    var totalDelayMs = 0L
    for (i in 0 until frameCount) {
      totalDelayMs += gif.getFrameDuration(i).toLong()
    }
    val avgFps = if (totalDelayMs > 0) (frameCount * 1000.0 / totalDelayMs).coerceIn(1.0, 60.0) else 15.0

    val bitrate = calcBitrate(width, height, avgFps, quality)

    // MediaFormat 설정
    val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, width, height).apply {
      setInteger(MediaFormat.KEY_BIT_RATE, bitrate)
      setInteger(MediaFormat.KEY_FRAME_RATE, avgFps.toInt())
      setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
      setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible)
    }

    val codec  = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
    val muxer  = MediaMuxer(localOutput, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
    var trackIndex = -1
    var muxerStarted = false

    codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
    codec.start()

    val bufferInfo = MediaCodec.BufferInfo()
    var presentationTimeUs = 0L

    try {
      for (i in 0 until frameCount) {
        // seekToFrameAndGet: 동기적으로 합성된 Bitmap 반환 (delta frame 처리 완료)
        val bitmap = gif.seekToFrameAndGet(i)
        val delayMs = gif.getFrameDuration(i).toLong()

        // Bitmap → YUV420 변환 후 codec에 공급
        val yuvData = bitmapToYuv420(bitmap, width, height)
        bitmap.recycle()

        val inputIndex = codec.dequeueInputBuffer(10_000L)
        if (inputIndex >= 0) {
          val inputBuffer = codec.getInputBuffer(inputIndex)!!
          inputBuffer.clear()
          inputBuffer.put(yuvData)
          codec.queueInputBuffer(inputIndex, 0, yuvData.size, presentationTimeUs, 0)
        }

        presentationTimeUs += delayMs * 1000L

        // 출력 버퍼 drain
        trackIndex = drainEncoder(codec, muxer, bufferInfo, trackIndex, muxerStarted)
        if (trackIndex >= 0 && !muxerStarted) {
          muxer.start()
          muxerStarted = true
        }

        onProgress(i + 1, frameCount)
      }

      // EOS 신호
      val inputIndex = codec.dequeueInputBuffer(10_000L)
      if (inputIndex >= 0) {
        codec.queueInputBuffer(inputIndex, 0, 0, presentationTimeUs, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
      }

      // 나머지 버퍼 drain
      var eos = false
      while (!eos) {
        val outputIndex = codec.dequeueOutputBuffer(bufferInfo, 10_000L)
        when {
          outputIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
            if (!muxerStarted) {
              trackIndex = muxer.addTrack(codec.outputFormat)
              muxer.start()
              muxerStarted = true
            }
          }
          outputIndex >= 0 -> {
            if (bufferInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) {
              eos = true
            }
            if (muxerStarted && bufferInfo.size > 0) {
              val outputBuffer = codec.getOutputBuffer(outputIndex)!!
              outputBuffer.position(bufferInfo.offset)
              outputBuffer.limit(bufferInfo.offset + bufferInfo.size)
              muxer.writeSampleData(trackIndex, outputBuffer, bufferInfo)
            }
            codec.releaseOutputBuffer(outputIndex, false)
          }
        }
      }
    } finally {
      gif.recycle()
      codec.stop()
      codec.release()
      if (muxerStarted) muxer.stop()
      muxer.release()
    }
  }

  // ─── 유틸리티 ──────────────────────────────────────────────────────────────

  private fun alignTo16(value: Int): Int = (value + 15) / 16 * 16

  private fun calcBitrate(width: Int, height: Int, fps: Double, quality: String): Int {
    val factor = when (quality) {
      "low"  -> 0.07
      "high" -> 0.25
      else   -> 0.15
    }
    return (width * height * fps * factor).toInt().coerceAtLeast(100_000)
  }

  /**
   * ARGB_8888 Bitmap → YUV420 Semi-Planar (NV12 호환)
   * MediaCodec COLOR_FormatYUV420Flexible 입력용
   */
  private fun bitmapToYuv420(bitmap: Bitmap, width: Int, height: Int): ByteArray {
    val scaled = if (bitmap.width != width || bitmap.height != height) {
      Bitmap.createScaledBitmap(bitmap, width, height, true)
    } else bitmap

    val argb = IntArray(width * height)
    scaled.getPixels(argb, 0, width, 0, 0, width, height)
    if (scaled !== bitmap) scaled.recycle()

    val yuv = ByteArray(width * height * 3 / 2)
    val uvOffset = width * height

    for (j in 0 until height) {
      for (i in 0 until width) {
        val pixel = argb[j * width + i]
        val r = (pixel shr 16) and 0xFF
        val g = (pixel shr 8)  and 0xFF
        val b =  pixel         and 0xFF

        val y = (( 66 * r + 129 * g +  25 * b + 128) shr 8) + 16
        val u = ((-38 * r -  74 * g + 112 * b + 128) shr 8) + 128
        val v = ((112 * r -  94 * g -  18 * b + 128) shr 8) + 128

        yuv[j * width + i] = y.coerceIn(0, 255).toByte()

        if (j % 2 == 0 && i % 2 == 0) {
          val uvIdx = uvOffset + (j / 2) * width + i
          yuv[uvIdx]     = u.coerceIn(0, 255).toByte()
          yuv[uvIdx + 1] = v.coerceIn(0, 255).toByte()
        }
      }
    }
    return yuv
  }

  private fun drainEncoder(
    codec: MediaCodec,
    muxer: MediaMuxer,
    bufferInfo: MediaCodec.BufferInfo,
    currentTrackIndex: Int,
    muxerStarted: Boolean
  ): Int {
    var trackIndex = currentTrackIndex
    var keepDraining = true
    while (keepDraining) {
      val outputIndex = codec.dequeueOutputBuffer(bufferInfo, 0L)
      when {
        outputIndex == MediaCodec.INFO_TRY_AGAIN_LATER -> keepDraining = false
        outputIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
          if (trackIndex < 0) {
            trackIndex = muxer.addTrack(codec.outputFormat)
          }
        }
        outputIndex >= 0 -> {
          if (muxerStarted && trackIndex >= 0 && bufferInfo.size > 0 &&
            bufferInfo.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0
          ) {
            val outputBuffer = codec.getOutputBuffer(outputIndex)!!
            outputBuffer.position(bufferInfo.offset)
            outputBuffer.limit(bufferInfo.offset + bufferInfo.size)
            muxer.writeSampleData(trackIndex, outputBuffer, bufferInfo)
          }
          codec.releaseOutputBuffer(outputIndex, false)
          if (bufferInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) {
            keepDraining = false
          }
        }
      }
    }
    return trackIndex
  }
}
