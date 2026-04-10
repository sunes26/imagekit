/**
 * Remote Config 서비스 (Firebase JS SDK)
 *
 * Firebase Console에서 키를 추가하면 앱 재배포 없이 값을 변경할 수 있습니다.
 * 설정되지 않은 경우 아래의 DEFAULT_CONFIG 값이 사용됩니다.
 */

import { fetchAndActivate, getValue } from 'firebase/remote-config';
import { remoteConfig, isFirebaseConfigured } from '../config/firebase';

// ─── 기본값 ───────────────────────────────────────────────────────────────

const DEFAULT_CONFIG = {
  daily_upscale_limit: 3,
  show_premium_banner: true,
  background_removal_enabled: true,
  maintenance_mode: false,
  maintenance_message: '서버 점검 중입니다. 잠시 후 다시 시도해주세요.',
  gif_convert_enabled: false,
  pdf_to_image_enabled: false,
};

export type RemoteConfigKey = keyof typeof DEFAULT_CONFIG;

// ─── 초기화 ───────────────────────────────────────────────────────────────

let initialized = false;

export async function initRemoteConfig(): Promise<void> {
  if (!isFirebaseConfigured() || !remoteConfig || initialized) return;

  try {
    // Remote Config 기본값 설정
    const { setLogLevel, isSupported } = await import('firebase/remote-config');
    if (!(await isSupported())) return;

    const { default: defaultValues } = await Promise.resolve({
      default: DEFAULT_CONFIG,
    });
    remoteConfig.defaultConfig = defaultValues as Record<string, string | number | boolean>;

    await fetchAndActivate(remoteConfig);
    initialized = true;
  } catch {
    // 네트워크 오류 또는 미설정 시 기본값 사용
  }
}

// ─── 값 조회 ──────────────────────────────────────────────────────────────

export function getRemoteBoolean(key: RemoteConfigKey): boolean {
  if (!isFirebaseConfigured() || !remoteConfig || !initialized) {
    return DEFAULT_CONFIG[key] as boolean;
  }
  try {
    return getValue(remoteConfig, key).asBoolean();
  } catch {
    return DEFAULT_CONFIG[key] as boolean;
  }
}

export function getRemoteNumber(key: RemoteConfigKey): number {
  if (!isFirebaseConfigured() || !remoteConfig || !initialized) {
    return DEFAULT_CONFIG[key] as number;
  }
  try {
    return getValue(remoteConfig, key).asNumber();
  } catch {
    return DEFAULT_CONFIG[key] as number;
  }
}

export function getRemoteString(key: RemoteConfigKey): string {
  if (!isFirebaseConfigured() || !remoteConfig || !initialized) {
    return String(DEFAULT_CONFIG[key]);
  }
  try {
    return getValue(remoteConfig, key).asString();
  } catch {
    return String(DEFAULT_CONFIG[key]);
  }
}

// ─── 편의 함수 ────────────────────────────────────────────────────────────

export const remoteConfigService = {
  init: initRemoteConfig,
  dailyUpscaleLimit: () => getRemoteNumber('daily_upscale_limit'),
  showPremiumBanner: () => getRemoteBoolean('show_premium_banner'),
  isBackgroundRemovalEnabled: () => getRemoteBoolean('background_removal_enabled'),
  isMaintenanceMode: () => getRemoteBoolean('maintenance_mode'),
  maintenanceMessage: () => getRemoteString('maintenance_message'),
  isGifConvertEnabled: () => getRemoteBoolean('gif_convert_enabled'),
  isPdfToImageEnabled: () => getRemoteBoolean('pdf_to_image_enabled'),
};
