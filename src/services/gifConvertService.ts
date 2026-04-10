/**
 * GIF ↔ MP4 변환 서비스 — 추상화 레이어
 *
 * Expo Go:    UnsupportedError (ffmpeg-kit은 네이티브 모듈 필요)
 * EAS Build:  ffmpeg-kit-react-native
 */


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

export class GifConvertUnsupportedError extends Error {
  constructor() {
    super(
      'GIF ↔ MP4 변환은 EAS Build 이후 지원됩니다.\n' +
      '현재 Expo Go 환경에서는 ffmpeg을 사용할 수 없습니다.',
    );
    this.name = 'GifConvertUnsupportedError';
  }
}

export interface GifConvertService {
  isSupported(): boolean;
  convert(inputUri: string, options: GifConvertOptions): Promise<GifConvertResult>;
}

// ─── Expo Go 구현 — 지원 불가 안내 ──────────────────────────────────────

const unsupportedService: GifConvertService = {
  isSupported: () => false,
  async convert(_inputUri, _options) {
    throw new GifConvertUnsupportedError();
  },
};

// ─── Factory ──────────────────────────────────────────────────────────────
// ffmpeg-kit-react-native 패키지가 deprecated되어 현재 비활성화 상태입니다.

export const gifConvertService: GifConvertService = unsupportedService;
