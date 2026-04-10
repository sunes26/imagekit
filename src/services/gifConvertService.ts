/**
 * GIF ↔ MP4 변환 서비스
 *
 * ffmpeg-kit-react-native 및 커뮤니티 포크 모두 Maven 아티팩트 문제로
 * EAS Build에서 빌드 실패. 추후 대안 라이브러리 확인 후 재활성화 예정.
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
    super('GIF ↔ MP4 변환 기능은 현재 준비 중입니다.\n빠른 시일 내에 지원 예정입니다.');
    this.name = 'GifConvertUnsupportedError';
  }
}

export interface GifConvertService {
  isSupported(): boolean;
  convert(inputUri: string, options: GifConvertOptions): Promise<GifConvertResult>;
}

export const gifConvertService: GifConvertService = {
  isSupported: () => false,
  async convert(_inputUri, _options) {
    throw new GifConvertUnsupportedError();
  },
};
