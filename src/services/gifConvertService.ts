/**
 * GIF ↔ MP4 변환 서비스
 *
 * Expo Go:    변환 불가 (네이티브 모듈 미포함)
 * EAS Build:  expo-gif-converter 네이티브 모듈 사용
 *             Android — android-gif-drawable + MediaCodec + square/gifencoder
 *             iOS     — ImageIO + AVFoundation
 */

import * as FileSystem from 'expo-file-system/legacy';
import Constants from 'expo-constants';
import { addProgressListener, gifToMp4, mp4ToGif, isNativeModuleAvailable, type GifConvertProgressEvent } from 'expo-gif-converter';

export type GifConvertDirection = 'gif-to-mp4' | 'mp4-to-gif';
export type GifConvertQuality = 'low' | 'medium' | 'high';

export interface GifConvertOptions {
  direction: GifConvertDirection;
  fps: number;
  quality: GifConvertQuality;
  onProgress?: (step: string) => void;
}

export interface GifConvertResult {
  uri: string;
  size: number;
}

export interface GifConvertService {
  isSupported(): boolean;
  convert(inputUri: string, options: GifConvertOptions): Promise<GifConvertResult>;
}

export class GifConvertUnsupportedError extends Error {
  constructor() {
    super('GIF ↔ MP4 변환 기능은 현재 준비 중입니다.\n빠른 시일 내에 지원 예정입니다.');
    this.name = 'GifConvertUnsupportedError';
  }
}

// ─── Expo Go용 미지원 stub ────────────────────────────────────────────────

const unsupportedService: GifConvertService = {
  isSupported: () => false,
  async convert(_inputUri, _options) {
    throw new GifConvertUnsupportedError();
  },
};

// ─── EAS Build 네이티브 구현 ─────────────────────────────────────────────

const nativeGifService: GifConvertService = {
  isSupported: () => isNativeModuleAvailable(),

  async convert(inputUri, options) {
    const { direction, fps, quality, onProgress } = options;
    const ext = direction === 'gif-to-mp4' ? 'mp4' : 'gif';
    const outputUri = `${FileSystem.cacheDirectory}gif_convert_${Date.now()}.${ext}`;

    // EventEmitter로 네이티브 진행률 수신 → 기존 onProgress 콜백으로 브릿지
    const sub = onProgress
      ? addProgressListener(({ current, total }: GifConvertProgressEvent) => {
          onProgress(`변환 중... ${current}/${total} 프레임`);
        })
      : null;

    try {
      if (direction === 'gif-to-mp4') {
        await gifToMp4(inputUri, outputUri, { quality });
      } else {
        await mp4ToGif(inputUri, outputUri, { fps, quality });
      }
    } finally {
      sub?.remove();
    }

    const info = await FileSystem.getInfoAsync(outputUri);
    const size = info.exists ? (info as FileSystem.FileInfo & { size?: number }).size ?? 0 : 0;
    return { uri: outputUri, size };
  },
};

// ─── Factory ──────────────────────────────────────────────────────────────

const isExpoGo = Constants.executionEnvironment === 'storeClient';

export const gifConvertService: GifConvertService = isExpoGo
  ? unsupportedService
  : nativeGifService;
