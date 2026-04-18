/**
 * API Key configuration
 *
 * 환경변수는 .env 파일에서 설정합니다.
 * Expo SDK 49+는 EXPO_PUBLIC_* 변수를 자동으로 번들에 포함합니다.
 *
 * ⚠️ 주의: EXPO_PUBLIC_* 변수는 앱 번들에 포함되어 노출될 수 있습니다.
 *    프로덕션에서는 백엔드 프록시를 통해 API 키를 숨기는 것을 권장합니다.
 */

/** Hugging Face API Token (briaai/RMBG-1.4 배경 제거 모델) */
export const HF_API_TOKEN: string =
  (process.env.EXPO_PUBLIC_HF_API_TOKEN as string | undefined) ?? '';

/** API 토큰이 설정되어 있는지 확인 */
export function isHfApiConfigured(): boolean {
  return HF_API_TOKEN.length > 0 && HF_API_TOKEN !== 'your_hf_token_here';
}

// ─── Google OAuth Client IDs ────────────────────────────────────────────────
// Firebase Console → Authentication → Sign-in method → Google → Web client ID
export const GOOGLE_WEB_CLIENT_ID: string =
  (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID as string | undefined) ?? '';
export const GOOGLE_IOS_CLIENT_ID: string =
  (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID as string | undefined) ?? '';
export const GOOGLE_ANDROID_CLIENT_ID: string =
  (process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID as string | undefined) ?? '';

export function isGoogleSignInConfigured(): boolean {
  return GOOGLE_WEB_CLIENT_ID.length > 0;
}

// ─── RevenueCat ─────────────────────────────────────────────────────────────
export const REVENUECAT_ANDROID_KEY: string =
  (process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY as string | undefined) ?? '';
export const REVENUECAT_IOS_KEY: string =
  (process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY as string | undefined) ?? '';

// ─── AdMob Ad Unit IDs ───────────────────────────────────────────────────────
// .env에서 설정: EXPO_PUBLIC_ADMOB_BANNER_ID, EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID
export const ADMOB_BANNER_ID: string =
  (process.env.EXPO_PUBLIC_ADMOB_BANNER_ID as string | undefined) ?? '';
export const ADMOB_INTERSTITIAL_ID: string =
  (process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID as string | undefined) ?? '';
