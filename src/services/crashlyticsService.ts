/**
 * Crashlytics 서비스 — 추상화 레이어
 *
 * Expo Go:    no-op
 * EAS Build:  @react-native-firebase/crashlytics
 */

import Constants from 'expo-constants';

export interface CrashlyticsService {
  recordError(error: Error, jsErrorName?: string): void;
  setUserId(uid: string): void;
  log(message: string): void;
}

// ─── Expo Go 구현 — no-op ─────────────────────────────────────────────────

const mockCrashlytics: CrashlyticsService = {
  recordError: (error) => {
    if (__DEV__) console.error('[Crashlytics mock]', error);
  },
  setUserId: () => {},
  log: (message) => {
    if (__DEV__) console.log('[Crashlytics mock]', message);
  },
};

// ─── EAS Build 구현 (@react-native-firebase/crashlytics) ─────────────────

import crashlytics from '@react-native-firebase/crashlytics';

const nativeCrashlytics: CrashlyticsService = {
  recordError: (error, jsErrorName) => {
    crashlytics().recordError(error, jsErrorName);
  },
  setUserId: (uid) => {
    crashlytics().setUserId(uid);
  },
  log: (message) => {
    crashlytics().log(message);
  },
};

// ─── Factory ──────────────────────────────────────────────────────────────

const isExpoGo = Constants.executionEnvironment === 'storeClient';

export const crashlyticsService: CrashlyticsService = isExpoGo
  ? mockCrashlytics
  : nativeCrashlytics;
