/**
 * Ad Service — 추상화 레이어
 *
 * Expo Go:    Mock 구현 (플레이스홀더 UI)
 * EAS Build:  react-native-google-mobile-ads
 *
 * AdMob App ID 설정:
 * app.json → plugins → react-native-google-mobile-ads → androidAppId / iosAppId
 */

import Constants from 'expo-constants';

export interface AdService {
  initialize(): Promise<void>;
  showInterstitial(adUnitId: string): Promise<void>;
}

// ─── Mock 구현 (Expo Go) ──────────────────────────────────────────────────

const mockAdService: AdService = {
  async initialize() {},
  async showInterstitial(_adUnitId: string) {},
};

// ─── AdMob 구현 (EAS Build) ───────────────────────────────────────────────

import {
  MobileAds,
  InterstitialAd,
  AdEventType,
} from 'react-native-google-mobile-ads';

const admobService: AdService = {
  async initialize() {
    await MobileAds().initialize();
  },
  async showInterstitial(adUnitId: string) {
    const interstitial = InterstitialAd.createForAdRequest(adUnitId, {
      requestNonPersonalizedAdsOnly: true,
    });
    await new Promise<void>((resolve, reject) => {
      const loadedSub = interstitial.addAdEventListener(AdEventType.LOADED, () => {
        loadedSub();
        interstitial.show();
        resolve();
      });
      interstitial.addAdEventListener(AdEventType.ERROR, (err) => {
        reject(err);
      });
      interstitial.load();
    });
  },
};

// ─── Factory ──────────────────────────────────────────────────────────────

const isExpoGo = Constants.executionEnvironment === 'storeClient';

export const adService: AdService = isExpoGo ? mockAdService : admobService;
