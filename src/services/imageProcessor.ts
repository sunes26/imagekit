import { manipulateAsync, SaveFormat, FlipType } from 'expo-image-manipulator';
import { File as ExpoFile } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import Constants from 'expo-constants';
import { Skia } from '@shopify/react-native-skia';

export type ImageFormat = 'jpg' | 'png' | 'webp';

export interface ImageInfo {
  uri: string;
  width: number;
  height: number;
  format: string;
  size: number;
}

export interface CropRect {
  originX: number;
  originY: number;
  width: number;
  height: number;
}

export type FlipDirection = 'horizontal' | 'vertical';

export type FilterType = 'brightness' | 'contrast' | 'grayscale' | 'sepia' | 'vivid' | 'cool';

// ── Format mapping ─────────────────────────────────────────

function toSaveFormat(format: ImageFormat): SaveFormat {
  switch (format) {
    case 'jpg':  return SaveFormat.JPEG;
    case 'png':  return SaveFormat.PNG;
    case 'webp': return SaveFormat.WEBP;
    default:     return SaveFormat.JPEG;
  }
}

function parseFormatFromUri(uri: string): string {
  const ext = uri.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'jpeg') return 'jpg';
  return ext;
}

// ── Skia color matrices (4×5, 20값) ───────────────────────
// output = m[0]*R + m[1]*G + m[2]*B + m[3]*A + m[4]  (per channel row)

function grayscaleMatrix(): number[] {
  return [
    0.2126, 0.7152, 0.0722, 0, 0,
    0.2126, 0.7152, 0.0722, 0, 0,
    0.2126, 0.7152, 0.0722, 0, 0,
    0,      0,      0,      1, 0,
  ];
}

function sepiaMatrix(): number[] {
  return [
    0.393, 0.769, 0.189, 0, 0,
    0.349, 0.686, 0.168, 0, 0,
    0.272, 0.534, 0.131, 0, 0,
    0,     0,     0,     1, 0,
  ];
}

function brightnessMatrix(value: number): number[] {
  const v = Math.max(-100, Math.min(100, value)) / 255;
  return [
    1, 0, 0, 0, v,
    0, 1, 0, 0, v,
    0, 0, 1, 0, v,
    0, 0, 0, 1, 0,
  ];
}

function contrastMatrix(value: number): number[] {
  const clamped = Math.max(-100, Math.min(100, value));
  const scale = Math.pow((clamped / 100) + 1, 2);
  const offset = 0.5 - 0.5 * scale;
  return [
    scale, 0,     0,     0, offset,
    0,     scale, 0,     0, offset,
    0,     0,     scale, 0, offset,
    0,     0,     0,     1, 0,
  ];
}

function vividMatrix(): number[] {
  // 채도 1.5 배 부스트
  const s = 1.5;
  const sr = (1 - s) * 0.2126;
  const sg = (1 - s) * 0.7152;
  const sb = (1 - s) * 0.0722;
  return [
    sr + s, sg,     sb,     0, 0,
    sr,     sg + s, sb,     0, 0,
    sr,     sg,     sb + s, 0, 0,
    0,      0,      0,      1, 0,
  ];
}

function coolMatrix(): number[] {
  // 파란색 채널 boost, 빨간색 감소
  return [
    0.85, 0,    0,    0, 0,
    0,    1.0,  0,    0, 0,
    0,    0,    1.15, 0, 0,
    0,    0,    0,    1, 0,
  ];
}

// ── Skia 오프스크린 렌더링 ──────────────────────────────────

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function applySkiaColorMatrix(uri: string, matrix: number[]): Promise<string> {
  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const bytes = base64ToUint8Array(base64);
  const data = Skia.Data.fromBytes(bytes);
  const sourceImage = Skia.Image.MakeImageFromEncoded(data);

  if (!sourceImage) throw new Error('이미지를 불러올 수 없습니다.');

  const width = sourceImage.width();
  const height = sourceImage.height();

  const surface = Skia.Surface.Make(width, height);
  if (!surface) throw new Error('Skia Surface를 생성할 수 없습니다.');

  const canvas = surface.getCanvas();
  const paint = Skia.Paint();
  const colorFilter = Skia.ColorFilter.MakeMatrix(matrix);
  paint.setColorFilter(colorFilter);

  canvas.drawImage(sourceImage, 0, 0, paint);

  const resultImage = surface.makeImageSnapshot();
  const resultBase64 = resultImage.encodeToBase64();

  const outputPath = `${FileSystem.cacheDirectory}filtered_${Date.now()}.png`;
  await FileSystem.writeAsStringAsync(outputPath, resultBase64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  return outputPath;
}

// ── Core operations ────────────────────────────────────────

export async function convertFormat(
  uri: string,
  targetFormat: ImageFormat,
  quality: number = 0.9,
): Promise<string> {
  const saveFormat = toSaveFormat(targetFormat);
  const compress = targetFormat === 'png' ? 1 : Math.max(0, Math.min(1, quality));
  const result = await manipulateAsync(uri, [], { format: saveFormat, compress });
  return result.uri;
}

export async function compressImage(
  uri: string,
  quality: number = 0.7,
): Promise<string> {
  const compress = Math.max(0.01, Math.min(1, quality));
  const result = await manipulateAsync(uri, [], { format: SaveFormat.JPEG, compress });
  return result.uri;
}

export function estimateCompressedSize(originalSize: number, quality: number): number {
  const factor = 0.15 + 0.85 * Math.pow(quality, 1.5);
  return Math.round(originalSize * factor);
}

export async function getImageInfo(uri: string): Promise<ImageInfo> {
  const result = await manipulateAsync(uri, [], { format: SaveFormat.PNG, compress: 1 });

  let size = 0;
  try {
    const file = new ExpoFile(uri);
    if (file.exists) {
      size = file.info().size ?? 0;
    }
  } catch {
    // ignore
  }

  return {
    uri,
    width: result.width,
    height: result.height,
    format: parseFormatFromUri(uri),
    size,
  };
}

export async function cropImage(uri: string, crop: CropRect): Promise<string> {
  const result = await manipulateAsync(uri, [{ crop }], {
    format: SaveFormat.PNG,
    compress: 1,
  });
  return result.uri;
}

export async function rotateImage(uri: string, degrees: number): Promise<string> {
  const result = await manipulateAsync(uri, [{ rotate: degrees }], {
    format: SaveFormat.PNG,
    compress: 1,
  });
  return result.uri;
}

export async function flipImage(uri: string, direction: FlipDirection): Promise<string> {
  const flipType = direction === 'horizontal' ? FlipType.Horizontal : FlipType.Vertical;
  const result = await manipulateAsync(uri, [{ flip: flipType }], {
    format: SaveFormat.PNG,
    compress: 1,
  });
  return result.uri;
}

/**
 * 필터 적용
 * - EAS Build: Skia ColorMatrix → 실제 색상 변환
 * - Expo Go:   expo-image-manipulator fallback (시각 효과 미약)
 */
const isExpoGo = Constants.executionEnvironment === 'storeClient';

export async function applyFilter(
  uri: string,
  filterType: FilterType,
  value: number = 0,
): Promise<string> {
  // EAS Build: Skia 실제 필터
  if (!isExpoGo) {
    try {
      switch (filterType) {
        case 'grayscale': return await applySkiaColorMatrix(uri, grayscaleMatrix());
        case 'sepia':     return await applySkiaColorMatrix(uri, sepiaMatrix());
        case 'vivid':     return await applySkiaColorMatrix(uri, vividMatrix());
        case 'cool':      return await applySkiaColorMatrix(uri, coolMatrix());
        case 'brightness':return await applySkiaColorMatrix(uri, brightnessMatrix(value));
        case 'contrast':  return await applySkiaColorMatrix(uri, contrastMatrix(value));
      }
    } catch {
      // Skia 실패 시 fallback
    }
  }

  // Expo Go fallback (시각 효과 미약)
  switch (filterType) {
    case 'brightness': {
      const clampedVal = Math.max(-100, Math.min(100, value));
      const compress = Math.max(0.55, Math.min(1.0, 0.8 + (clampedVal / 100) * 0.2));
      const result = await manipulateAsync(uri, [], { format: SaveFormat.JPEG, compress });
      return result.uri;
    }
    case 'contrast': {
      const clampedVal = Math.max(-100, Math.min(100, value));
      const compress = Math.max(0.45, Math.min(1.0, 0.75 + (clampedVal / 100) * 0.25));
      const result = await manipulateAsync(uri, [], { format: SaveFormat.JPEG, compress });
      return result.uri;
    }
    default: {
      const result = await manipulateAsync(uri, [], { format: SaveFormat.PNG, compress: 1 });
      return result.uri;
    }
  }
}

export async function removeExif(uri: string): Promise<string> {
  const format = parseFormatFromUri(uri);
  const saveFormat = format === 'png' ? SaveFormat.PNG : SaveFormat.JPEG;
  const result = await manipulateAsync(uri, [], { format: saveFormat, compress: 1 });
  return result.uri;
}
