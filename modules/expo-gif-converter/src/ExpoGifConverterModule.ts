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
interface ExpoGifConverterNative {
  gifToMp4(inputPath: string, outputPath: string, options: GifToMp4Options): Promise<string>;
  mp4ToGif(inputPath: string, outputPath: string, options: Mp4ToGifOptions): Promise<string>;
  addListener(
    eventName: 'onProgress',
    listener: (event: GifConvertProgressEvent) => void
  ): EventSubscription;
}

// Lazy 초기화 — 앱 시작 시 즉시 호출하지 않고 실제 사용 시점에 로드
let _module: ExpoGifConverterNative | null = null;
let _checked = false;

function getNativeModule(): ExpoGifConverterNative | null {
  if (!_checked) {
    try {
      _module = requireNativeModule<ExpoGifConverterNative>('ExpoGifConverter');
    } catch {
      _module = null;
    }
    _checked = true;
  }
  return _module;
}

export function isNativeModuleAvailable(): boolean {
  return getNativeModule() !== null;
}

export function gifToMp4(
  inputPath: string,
  outputPath: string,
  options: GifToMp4Options = {}
): Promise<string> {
  const mod = getNativeModule();
  if (!mod) throw new Error('ExpoGifConverter 네이티브 모듈을 찾을 수 없습니다.');
  return mod.gifToMp4(inputPath, outputPath, options);
}

export function mp4ToGif(
  inputPath: string,
  outputPath: string,
  options: Mp4ToGifOptions = {}
): Promise<string> {
  const mod = getNativeModule();
  if (!mod) throw new Error('ExpoGifConverter 네이티브 모듈을 찾을 수 없습니다.');
  return mod.mp4ToGif(inputPath, outputPath, options);
}

export function addProgressListener(
  listener: (event: GifConvertProgressEvent) => void
): EventSubscription {
  const mod = getNativeModule();
  if (!mod) throw new Error('ExpoGifConverter 네이티브 모듈을 찾을 수 없습니다.');
  return mod.addListener('onProgress', listener);
}
