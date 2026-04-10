import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';
import type { RemoveBgOptions, RemoveBgResult } from './backgroundRemover';

/**
 * 온디바이스 배경 제거 — MLKit (Android) / Vision (iOS)
 * 패키지: @six33/react-native-bg-removal
 */

export class DeviceNotSupportedError extends Error {
  constructor() {
    super('온디바이스 배경 제거를 사용할 수 없습니다.');
    this.name = 'DeviceNotSupportedError';
  }
}

import BgRemoval from '@six33/react-native-bg-removal';

export async function removeBackgroundOnDevice(
  imageUri: string,
  options: RemoveBgOptions,
): Promise<RemoveBgResult> {
  const { onProgress, outputFormat } = options;

  onProgress?.('온디바이스 AI 처리 중...');

  const resultUri = await BgRemoval.removeBackground(imageUri);

  let finalPath = resultUri;
  if (outputFormat === 'JPG') {
    const result = await manipulateAsync(resultUri, [], {
      format: SaveFormat.JPEG,
      compress: 0.92,
    });
    finalPath = result.uri;
  }

  const info = await FileSystem.getInfoAsync(finalPath);
  const size = info.exists ? (info as { size?: number }).size ?? 0 : 0;
  return { uri: finalPath, size };
}
