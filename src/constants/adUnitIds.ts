/**
 * AdMob 광고 단위 ID
 *
 * 테스트 ID는 Google이 제공하는 공식 테스트 광고 단위입니다.
 * 프로덕션 배포 전 AdMob 대시보드에서 실제 ID를 발급받아 .env에 추가하세요:
 *
 *   EXPO_PUBLIC_ADMOB_BANNER_ID=ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX
 *   EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID=ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX
 *
 * EAS Build 후 작업:
 * 1. AdMob 대시보드 → 앱 등록 → 광고 단위 생성
 * 2. app.json androidAppId / iosAppId 업데이트
 * 3. .env에 실제 Ad Unit ID 추가
 */

import { ADMOB_BANNER_ID, ADMOB_INTERSTITIAL_ID } from '../config/apiKeys';

// Google 공식 테스트 광고 단위 ID (Android)
const TEST_BANNER       = 'ca-app-pub-3940256099942544/6300978111';
const TEST_INTERSTITIAL = 'ca-app-pub-3940256099942544/1033173712';

const isProd = !__DEV__ && ADMOB_BANNER_ID.length > 0;

export const AD_UNIT_IDS = {
  toolBanner:         isProd ? ADMOB_BANNER_ID        : TEST_BANNER,
  resultInterstitial: isProd ? ADMOB_INTERSTITIAL_ID  : TEST_INTERSTITIAL,
} as const;
