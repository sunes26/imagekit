import { requireNativeModule } from 'expo-modules-core';
import type { EventSubscription } from 'expo-modules-core';

export interface GifToMp4Options {
  quality?: 'low' | 'medium' | 'high';
}

export interface Mp4ToGifOptions {
  fps?: number;
  width?: number;
  quality?: 'low' | 'medium' | 'high';
}

export interface GifConvertProgressEvent {
  current: number;
  total: number;
}

// SDK 52+: native module 자체가 EventEmitter를 상속하므로 addListener를 직접 노출
interface ExpoGifConverterModule {
  gifToMp4(inputPath: string, outputPath: string, options: GifToMp4Options): Promise<string>;
  mp4ToGif(inputPath: string, outputPath: string, options: Mp4ToGifOptions): Promise<string>;
  addListener(
    eventName: 'onProgress',
    listener: (event: GifConvertProgressEvent) => void
  ): EventSubscription;
}

const nativeModule = requireNativeModule<ExpoGifConverterModule>('ExpoGifConverter');

export function gifToMp4(
  inputPath: string,
  outputPath: string,
  options: GifToMp4Options = {}
): Promise<string> {
  return nativeModule.gifToMp4(inputPath, outputPath, options);
}

export function mp4ToGif(
  inputPath: string,
  outputPath: string,
  options: Mp4ToGifOptions = {}
): Promise<string> {
  return nativeModule.mp4ToGif(inputPath, outputPath, options);
}

export function addProgressListener(
  listener: (event: GifConvertProgressEvent) => void
): EventSubscription {
  return nativeModule.addListener('onProgress', listener);
}
