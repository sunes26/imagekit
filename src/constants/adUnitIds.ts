/**
 * AdMob 광고 단위 ID
 *
 * 테스트 ID는 Google이 제공하는 공식 테스트 광고 단위입니다.
 * 프로덕션 배포 전 실제 AdMob 대시보드에서 발급받은 ID로 교체하세요.
 *
 * EAS Build 후 작업:
 * 1. npx expo install react-native-google-mobile-ads
 * 2. app.json에 플러그인 및 앱 ID 추가
 * 3. 아래 PROD ID를 실제 AdMob 단위 ID로 교체
 * 4. adService.ts factory에서 isExpoGo 조건 제거
 */

// Google 공식 테스트 광고 단위 ID (Android)
const TEST_BANNER      = 'ca-app-pub-3940256099942544/6300978111';
const TEST_INTERSTITIAL = 'ca-app-pub-3940256099942544/1033173712';

// 실제 프로덕션 ID — EAS Build 후 교체
const PROD_BANNER_TOOL        = 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX';
const PROD_INTERSTITIAL_RESULT = 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX';

const isDev = __DEV__;

export const AD_UNIT_IDS = {
  toolBanner:        isDev ? TEST_BANNER       : PROD_BANNER_TOOL,
  resultInterstitial: isDev ? TEST_INTERSTITIAL : PROD_INTERSTITIAL_RESULT,
} as const;
