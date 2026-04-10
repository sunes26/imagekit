/**
 * Filter Service — 추상화 레이어
 *
 * Expo Go:    expo-image-manipulator (현재 동작, 색 변환 효과는 미약)
 * EAS Build:  @shopify/react-native-skia ColorMatrix (실제 GPU 색 변환)
 *
 * EAS Build 후 작업:
 * 1. npx expo install @shopify/react-native-skia
 * 2. skiaFilterProvider 주석 해제
 * 3. factory 마지막 줄에서 skiaFilterProvider로 교체
 */

import Constants from 'expo-constants';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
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

const expoFilterService: FilterService = {
  async applyFilter(uri, filterType, value = 0) {
    switch (filterType) {
      case 'grayscale':
      case 'sepia':
      case 'vivid':
      case 'cool':
        // 색 변환 없이 PNG 재인코딩 — EAS Build 후 Skia로 교체
        return (await manipulateAsync(uri, [], { format: SaveFormat.PNG, compress: 1 })).uri;

      case 'brightness': {
        const clamped  = Math.max(-100, Math.min(100, value));
        const compress = Math.max(0.55, Math.min(1.0, 0.8 + (clamped / 100) * 0.2));
        return (await manipulateAsync(uri, [], { format: SaveFormat.JPEG, compress })).uri;
      }
      case 'contrast': {
        const clamped  = Math.max(-100, Math.min(100, value));
        const compress = Math.max(0.45, Math.min(1.0, 0.75 + (clamped / 100) * 0.25));
        return (await manipulateAsync(uri, [], { format: SaveFormat.JPEG, compress })).uri;
      }
      default:
        return (await manipulateAsync(uri, [], { format: SaveFormat.PNG, compress: 1 })).uri;
    }
  },
};

// ─── EAS Build 구현 (@shopify/react-native-skia) ─────────────────────────
//
// ColorMatrix 값 참고:
//   [R_r, R_g, R_b, R_a, R_offset,
//    G_r, G_g, G_b, G_a, G_offset,
//    B_r, B_g, B_b, B_a, B_offset,
//    A_r, A_g, A_b, A_a, A_offset]
//
// import {
//   Skia, Canvas, Image as SkImage, ColorMatrix, useImage,
//   makeImageFromView,
// } from '@shopify/react-native-skia';
// import * as FileSystem from 'expo-file-system/legacy';
//
// function brightnessMatrix(v: number): number[] {
//   const t = v / 100;  // -1 … +1
//   return [1,0,0,0,t, 0,1,0,0,t, 0,0,1,0,t, 0,0,0,1,0];
// }
// function contrastMatrix(v: number): number[] {
//   const c = 1 + v / 100;
//   const t = (1 - c) / 2;
//   return [c,0,0,0,t, 0,c,0,0,t, 0,0,c,0,t, 0,0,0,1,0];
// }
// const GRAYSCALE = [0.21,0.72,0.07,0,0, 0.21,0.72,0.07,0,0, 0.21,0.72,0.07,0,0, 0,0,0,1,0];
// const SEPIA     = [0.393,0.769,0.189,0,0, 0.349,0.686,0.168,0,0, 0.272,0.534,0.131,0,0, 0,0,0,1,0];
// const VIVID     = [1.2,-0.1,-0.1,0,0, -0.1,1.2,-0.1,0,0, -0.1,-0.1,1.2,0,0, 0,0,0,1,0];
// const COOL      = [0.9,0,0,0,-0.05, 0,0.95,0,0,0, 0,0,1.1,0,0.05, 0,0,0,1,0];
//
// const skiaFilterService: FilterService = {
//   async applyFilter(uri, filterType, value = 0) {
//     const outputPath = `${FileSystem.cacheDirectory}filter_${Date.now()}.png`;
//     // Skia off-screen rendering:
//     // 1. Load image into SkiaImage
//     // 2. Apply ColorMatrix via paint
//     // 3. makeImageSnapshot() → encode → save to file
//     // (Skia Surface API — see react-native-skia docs)
//     throw new Error('Skia filter not yet implemented');
//   },
// };

// ─── Factory ──────────────────────────────────────────────────────────────

const isExpoGo = Constants.executionEnvironment === 'storeClient';

export const filterService: FilterService = isExpoGo
  ? expoFilterService
  : expoFilterService; // TODO: → skiaFilterService after EAS Build
