/**
 * GIF ↔ MP4 변환 서비스 — 추상화 레이어
 *
 * Expo Go:    UnsupportedError (ffmpeg-kit은 네이티브 모듈 필요)
 * EAS Build:  @apescoding/ffmpeg-kit-react-native (커뮤니티 포크)
 */

import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system';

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

// ─── EAS Build 구현 (@apescoding/ffmpeg-kit-react-native 커뮤니티 포크) ───

import { FFmpegKit, ReturnCode } from '@apescoding/ffmpeg-kit-react-native';

const QUALITY_CRF: Record<GifConvertQuality, number> = {
  low: 28,
  medium: 23,
  high: 18,
};

const ffmpegService: GifConvertService = {
  isSupported: () => true,

  async convert(inputUri, options) {
    const { direction, fps, quality, onProgress } = options;
    const crf = QUALITY_CRF[quality];
    const ext = direction === 'gif-to-mp4' ? 'mp4' : 'gif';
    const output = `${FileSystem.cacheDirectory}converted_${Date.now()}.${ext}`;

    let cmd: string;
    if (direction === 'gif-to-mp4') {
      cmd = `-i "${inputUri}" -movflags faststart -pix_fmt yuv420p -r ${fps} -crf ${crf} "${output}"`;
    } else {
      cmd = [
        `-i "${inputUri}"`,
        `-vf "fps=${fps},scale=580:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse"`,
        `-loop 0 "${output}"`,
      ].join(' ');
    }

    onProgress?.('변환 중...');
    const session = await FFmpegKit.execute(cmd);
    const code = await session.getReturnCode();

    if (!ReturnCode.isSuccess(code)) {
      const log = await session.getOutput();
      throw new Error(`FFmpeg 오류: ${log}`);
    }

    const info = await FileSystem.getInfoAsync(output);
    const size = info.exists ? (info as { size?: number }).size ?? 0 : 0;
    return { uri: output, size };
  },
};

// ─── Factory ──────────────────────────────────────────────────────────────

const isExpoGo = Constants.executionEnvironment === 'storeClient';

export const gifConvertService: GifConvertService = isExpoGo
  ? unsupportedService
  : ffmpegService;
