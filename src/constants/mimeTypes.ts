/**
 * Shared MIME type filters for file pickers across tool screens.
 *
 * Each tool passes one of these presets to `useImagePicker({ mimeTypes })`
 * so that the system file picker only shows files with a supported
 * extension. This prevents the user from picking e.g. a `.heic` photo in
 * a tool that only accepts JPG/PNG.
 */

/**
 * Standard still-image formats supported by the core image-processing tools
 * (Format Convert, Compress, Edit, AI Upscale, Background Remove, EXIF Remove).
 *
 * Matches the formats accepted by `expo-image-manipulator` / `@react-native-firebase` —
 * JPEG, PNG, WEBP, and HEIC/HEIF (iOS camera output).
 */
export const IMAGE_MIME_TYPES: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
];

/**
 * GIF only — for the GIF → MP4 direction of `GifConvertScreen`.
 */
export const GIF_MIME_TYPES: readonly string[] = ['image/gif'];

/**
 * MP4 / QuickTime video only — for the MP4 → GIF direction of `GifConvertScreen`.
 */
export const VIDEO_MIME_TYPES: readonly string[] = [
  'video/mp4',
  'video/quicktime',
];
