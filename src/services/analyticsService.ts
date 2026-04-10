/**
 * Analytics 서비스 — 추상화 레이어
 *
 * Expo Go:    mock (개발 콘솔 로그)
 * EAS Build:  @react-native-firebase/analytics
 */

import Constants from 'expo-constants';

export interface AnalyticsService {
  logEvent(name: string, params?: Record<string, unknown>): void;
  setUserId(uid: string | null): void;
  setUserProperty(name: string, value: string | null): void;
  logScreenView(screenName: string): void;
}

export const AnalyticsEvents = {
  SIGN_IN: 'sign_in',
  SIGN_OUT: 'sign_out',
  PURCHASE: 'purchase',
  TOOL_USED: 'tool_used',
  UPGRADE_CLICKED: 'upgrade_clicked',
  IMAGE_CONVERTED: 'image_converted',
  IMAGE_COMPRESSED: 'image_compressed',
  IMAGE_UPSCALED: 'image_upscaled',
  BACKGROUND_REMOVED: 'background_removed',
} as const;

// ─── Expo Go 구현 — 개발 콘솔 출력 ──────────────────────────────────────

const mockAnalytics: AnalyticsService = {
  logEvent: (name, params) => {
    if (__DEV__) console.log(`[Analytics] ${name}`, params ?? '');
  },
  setUserId: (uid) => {
    if (__DEV__) console.log(`[Analytics] setUserId: ${uid}`);
  },
  setUserProperty: (name, value) => {
    if (__DEV__) console.log(`[Analytics] setUserProperty: ${name}=${value}`);
  },
  logScreenView: (screenName) => {
    if (__DEV__) console.log(`[Analytics] screenView: ${screenName}`);
  },
};

// ─── EAS Build 구현 (@react-native-firebase/analytics) ───────────────────

import analytics from '@react-native-firebase/analytics';

const nativeAnalytics: AnalyticsService = {
  logEvent: (name, params) => { analytics().logEvent(name, params as Record<string, string>); },
  setUserId: (uid) => { analytics().setUserId(uid); },
  setUserProperty: (name, value) => { analytics().setUserProperty(name, value ?? ''); },
  logScreenView: (screenName) => {
    analytics().logScreenView({ screen_name: screenName, screen_class: screenName });
  },
};

// ─── Factory ──────────────────────────────────────────────────────────────

const isExpoGo = Constants.executionEnvironment === 'storeClient';

export const analyticsService: AnalyticsService = isExpoGo
  ? mockAnalytics
  : nativeAnalytics;
