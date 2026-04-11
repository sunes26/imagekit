import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { File as ExpoFile, Paths } from 'expo-file-system';

export interface PickedImage {
  uri: string;
  width: number;
  height: number;
  fileName: string;
  mimeType: string | undefined;
}

export interface FileInfo {
  uri: string;
  size: number;
  exists: boolean;
  isDirectory: boolean;
}

/**
 * Open the device gallery and pick a single image.
 */
export async function pickImage(): Promise<PickedImage | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
    allowsEditing: false,
    exif: false,
  });

  if (result.canceled || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  const fileName = asset.fileName ?? extractFileName(asset.uri);

  return {
    uri: asset.uri,
    width: asset.width,
    height: asset.height,
    fileName,
    mimeType: asset.mimeType,
  };
}

/**
 * Open the device gallery and pick multiple images.
 * Falls back to single pick if multi-select isn't supported.
 */
export async function pickMultipleImages(): Promise<PickedImage[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
    allowsMultipleSelection: true,
    selectionLimit: 10,
    exif: false,
  });

  if (result.canceled || result.assets.length === 0) {
    return [];
  }

  return result.assets.map((asset) => ({
    uri: asset.uri,
    width: asset.width,
    height: asset.height,
    fileName: asset.fileName ?? extractFileName(asset.uri),
    mimeType: asset.mimeType,
  }));
}

export type SaveMethod = 'gallery' | 'sharing';

export interface SaveResult {
  uri: string;
  method: SaveMethod;
}

/**
 * Save a processed image to the device gallery.
 * Falls back to expo-sharing when MediaLibrary is unavailable (e.g. Expo Go on Android 13+).
 */
export async function saveToGallery(uri: string): Promise<SaveResult> {
  try {
    const asset = await MediaLibrary.createAssetAsync(uri);

    // Try to add to an "ImageKit" album
    try {
      const albumName = 'ImageKit';
      const album = await MediaLibrary.getAlbumAsync(albumName);

      if (album === null) {
        await MediaLibrary.createAlbumAsync(albumName, asset, false);
      } else {
        await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
      }
    } catch {
      // Album creation may fail on some devices; the asset is already saved.
    }

    return { uri: asset.uri, method: 'gallery' };
  } catch {
    // MediaLibrary unavailable (Expo Go on Android 13+).
    // Open Android share sheet so the user can save manually.
    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(uri, {
        mimeType: 'image/*',
        dialogTitle: '갤러리에 저장',
        UTI: 'public.image',
      });
      return { uri, method: 'sharing' };
    }
    throw new Error('이 기기에서는 갤러리 저장이 지원되지 않습니다.');
  }
}

/**
 * Get file info (size, existence) for a given URI.
 */
export async function getFileInfo(uri: string): Promise<FileInfo> {
  try {
    const file = new ExpoFile(uri);
    if (!file.exists) {
      return { uri, size: 0, exists: false, isDirectory: false };
    }
    const info = file.info();
    return {
      uri,
      size: info.size ?? 0,
      exists: info.exists,
      isDirectory: false,
    };
  } catch {
    return { uri, size: 0, exists: false, isDirectory: false };
  }
}

/**
 * Generate a unique output file path in the app's cache directory.
 */
export function getOutputPath(format: string): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  const extension = normalizeExtension(format);
  const cacheUri = Paths.cache.uri;

  return `${cacheUri}imagekit_${timestamp}_${random}.${extension}`;
}

/**
 * Delete a temporary file.
 */
export async function deleteFile(uri: string): Promise<void> {
  try {
    const file = new ExpoFile(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // File may already be deleted or inaccessible
  }
}

/**
 * Share a file via the system share sheet.
 *
 * Always uses expo-sharing so that Android FileProvider wraps the sandbox
 * `file:///data/user/0/<pkg>/cache/...` URI into a `content://` URI with
 * temporary read permissions. React Native's built-in `Share.share({ message })`
 * only shares the URI as plain text, which the receiving app cannot open.
 *
 * @param uri       Local file URI (typically `file:///data/user/0/.../cache/...`)
 * @param mimeType  Optional MIME type hint (e.g. 'image/png', 'image/gif', 'video/mp4').
 *                  When omitted, it is inferred from the file extension.
 */
export async function shareFile(uri: string, mimeType?: string): Promise<void> {
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('이 기기에서는 공유 기능이 지원되지 않습니다.');
  }

  const resolvedMime = mimeType ?? inferMimeType(uri);

  await Sharing.shareAsync(uri, {
    mimeType: resolvedMime,
    dialogTitle: '공유',
    UTI: mimeTypeToUTI(resolvedMime),
  });
}

// ── MIME helpers ─────────────────────────────────────────────

const MIME_BY_EXT: Record<string, string> = {
  png:  'image/png',
  jpg:  'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif:  'image/gif',
  bmp:  'image/bmp',
  heic: 'image/heic',
  heif: 'image/heif',
  mp4:  'video/mp4',
  mov:  'video/quicktime',
  webm: 'video/webm',
  pdf:  'application/pdf',
};

const UTI_BY_MIME: Record<string, string> = {
  'image/png':       'public.png',
  'image/jpeg':      'public.jpeg',
  'image/webp':      'org.webmproject.webp',
  'image/gif':       'com.compuserve.gif',
  'image/bmp':       'com.microsoft.bmp',
  'image/heic':      'public.heic',
  'image/heif':      'public.heif',
  'video/mp4':       'public.mpeg-4',
  'video/quicktime': 'com.apple.quicktime-movie',
  'video/webm':      'org.webmproject.webm',
  'application/pdf': 'com.adobe.pdf',
};

function inferMimeType(uri: string): string {
  const cleaned = uri.split('?')[0] ?? uri;
  const dot = cleaned.lastIndexOf('.');
  if (dot < 0) return 'application/octet-stream';
  const ext = cleaned.slice(dot + 1).toLowerCase();
  return MIME_BY_EXT[ext] ?? 'application/octet-stream';
}

function mimeTypeToUTI(mimeType: string): string {
  return UTI_BY_MIME[mimeType] ?? 'public.data';
}

// ── Helpers ──────────────────────────────────────────────────

function extractFileName(uri: string): string {
  const parts = uri.split('/');
  return parts[parts.length - 1] ?? `image_${Date.now()}`;
}

function normalizeExtension(format: string): string {
  const lower = format.toLowerCase();
  const map: Record<string, string> = {
    jpeg: 'jpg',
    jpg: 'jpg',
    png: 'png',
    webp: 'webp',
  };
  return map[lower] ?? lower;
}
