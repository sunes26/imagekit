package expo.modules.gifconverter

import android.net.Uri

/**
 * expo-file-system / expo-image-picker 가 반환하는 URI 를 네이티브 API 가 받을 수 있는
 * 로컬 파일 경로로 변환한다.
 *
 * 예시:
 *   "file:///data/user/0/.../cache/ImagePicker/abc.gif"
 *     -> "/data/user/0/.../cache/ImagePicker/abc.gif"
 *
 *   "/data/user/0/.../cache/abc.gif"
 *     -> "/data/user/0/.../cache/abc.gif" (변경 없음)
 *
 * `content://` URI 는 아직 지원하지 않는다. 필요해지면 ContentResolver 로 임시 파일에
 * 복사한 뒤 경로를 반환하도록 확장한다.
 */
internal fun String.toLocalFilePath(): String {
  if (startsWith("file://")) {
    val parsed = Uri.parse(this).path
    if (!parsed.isNullOrEmpty()) return parsed
    return removePrefix("file://")
  }
  return this
}
