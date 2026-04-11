/**
 * Filter Service — 추상화 레이어
 *
 * Expo Go:    expo-image-manipulator (기본 재인코딩만 — 색 변환 없음)
 * EAS Build:  @shopify/react-native-skia ColorMatrix (실제 GPU 색 변환)
 */

import Constants from 'expo-constants';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import type { FilterType } from './imageProcessor';

// ─── 인터페이스 ────────────────────────────────────────────────────────────

export interface FilterService {
  /**
   * @param uri       원본 이미지 URI
   * @param filterType  적용할 필터 종류
   * @param value     brightness / contrast 용 (-100 … +100)
   */
  applyFilter(uri: string, filterType: FilterType, value?: number): Promise<string>;
}

// ─── Expo Go 구현 (expo-image-manipulator) ────────────────────────────────
// 색 변환 없이 PNG 재인코딩만 수행 (Expo Go에서는 네이티브 필터 불가)

const expoFilterService: FilterService = {
  async applyFilter(uri, _filterType, _value = 0) {
    return (await manipulateAsync(uri, [], { format: SaveFormat.PNG, compress: 1 })).uri;
  },
};

// ─── EAS Build 구현 (@shopify/react-native-skia) ─────────────────────────
//
// ColorMatrix 형식 (4×5):
//   [R_r, R_g, R_b, R_a, R_offset,
//    G_r, G_g, G_b, G_a, G_offset,
//    B_r, B_g, B_b, B_a, B_offset,
//    A_r, A_g, A_b, A_a, A_offset]
//   값 범위: 0–1 (채널 계수), 0–255 (offset)

function brightnessMatrix(v: number): number[] {
  const t = v / 100; // -1 … +1, offset은 0–255 기준
  const offset = t * 127;
  return [1, 0, 0, 0, offset, 0, 1, 0, 0, offset, 0, 0, 1, 0, offset, 0, 0, 0, 1, 0];
}

function contrastMatrix(v: number): number[] {
  const c = 1 + v / 100; // 0 → 2+
  const t = (1 - c) * 128; // 중간(128) 기준 오프셋
  return [c, 0, 0, 0, t, 0, c, 0, 0, t, 0, 0, c, 0, t, 0, 0, 0, 1, 0];
}

// 표준 grayscale (luminance) 계수
const GRAYSCALE: number[] = [
  0.21, 0.72, 0.07, 0, 0,
  0.21, 0.72, 0.07, 0, 0,
  0.21, 0.72, 0.07, 0, 0,
  0, 0, 0, 1, 0,
];

// 세피아 (고전 사진 톤)
const SEPIA: number[] = [
  0.393, 0.769, 0.189, 0, 0,
  0.349, 0.686, 0.168, 0, 0,
  0.272, 0.534, 0.131, 0, 0,
  0, 0, 0, 1, 0,
];

// 생동감 (채도 강화)
const VIVID: number[] = [
  1.4, -0.2, -0.2, 0, 0,
  -0.2, 1.4, -0.2, 0, 0,
  -0.2, -0.2, 1.4, 0, 0,
  0, 0, 0, 1, 0,
];

// 쿨 (블루 톤)
const COOL: number[] = [
  0.85, 0, 0, 0, 0,
  0, 0.95, 0, 0, 0,
  0, 0, 1.2, 0, 10,
  0, 0, 0, 1, 0,
];

function getColorMatrix(filterType: FilterType, value: number): number[] {
  switch (filterType) {
    case 'brightness': return brightnessMatrix(value);
    case 'contrast':   return contrastMatrix(value);
    case 'grayscale':  return GRAYSCALE;
    case 'sepia':      return SEPIA;
    case 'vivid':      return VIVID;
    case 'cool':       return COOL;
    default:           return [1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, 0,0,0,1,0]; // identity
  }
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Skia 모듈은 EAS Build 전용이므로 require로 지연 로드
function createSkiaFilterService(): FilterService {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Skia } = require('@shopify/react-native-skia') as typeof import('@shopify/react-native-skia');

  return {
    async applyFilter(uri, filterType, value = 0) {
      // 1. 이미지 파일을 base64로 읽기
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // 2. Uint8Array → SkData → SkImage
      const bytes = base64ToUint8Array(base64);
      const data = Skia.Data.fromBytes(bytes);
      const skImage = Skia.Image.MakeImageFromEncoded(data);
      if (!skImage) {
        throw new Error('이미지 디코딩 실패');
      }

      const width = skImage.width();
      const height = skImage.height();

      // 3. 오프스크린 Surface 생성
      const surface = Skia.Surface.MakeOffscreen(width, height);
      if (!surface) {
        throw new Error('Skia Surface 생성 실패');
      }

      // 4. ColorMatrix 페인트 적용 후 드로우
      const canvas = surface.getCanvas();
      const paint = Skia.Paint();
      const matrix = getColorMatrix(filterType, value);
      const colorFilter = Skia.ColorFilter.MakeMatrix(matrix);
      paint.setColorFilter(colorFilter);
      canvas.drawImage(skImage, 0, 0, paint);

      // 5. 스냅샷 → base64 → 파일 저장
      const snapshot = surface.makeImageSnapshot();
      const resultBase64 = snapshot.encodeToBase64();
      const outputPath = `${FileSystem.cacheDirectory}filter_${Date.now()}.png`;
      await FileSystem.writeAsStringAsync(outputPath, resultBase64, {
        encoding: FileSystem.EncodingType.Base64,
      });

      return outputPath;
    },
  };
}

// ─── Factory ──────────────────────────────────────────────────────────────

const isExpoGo = Constants.executionEnvironment === 'storeClient';

export const filterService: FilterService = isExpoGo
  ? expoFilterService
  : createSkiaFilterService();
