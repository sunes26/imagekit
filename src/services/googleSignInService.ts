/**
 * Google 로그인 서비스 — 추상화 레이어
 *
 * Expo Go:    expo-auth-session (Google WebView 정책으로 실제 동작 불가)
 * EAS Build:  @react-native-google-signin/google-signin (네이티브 SDK)
 */

import Constants from 'expo-constants';
import { GOOGLE_WEB_CLIENT_ID } from '../config/apiKeys';

export interface GoogleSignInResult {
  idToken: string | null;
  accessToken: string | null;
}

export class GoogleSignInError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GoogleSignInError';
  }
}

// ─── EAS Build 구현 (@react-native-google-signin/google-signin) ───────────

import {
  GoogleSignin,
  statusCodes,
  isCancelledResponse,
} from '@react-native-google-signin/google-signin';

let configured = false;

function ensureConfigured() {
  if (!configured) {
    GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
    configured = true;
  }
}

const nativeGoogleSignIn = async (): Promise<GoogleSignInResult> => {
  ensureConfigured();
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (isCancelledResponse(response)) {
    throw Object.assign(new Error('Google sign-in cancelled'), {
      code: statusCodes.SIGN_IN_CANCELLED,
    });
  }
  const tokens = await GoogleSignin.getTokens();
  return { idToken: tokens.idToken, accessToken: tokens.accessToken };
};

// ─── Expo Go 구현 — 경고만 표시 ──────────────────────────────────────────

const expoGoGoogleSignIn = async (): Promise<GoogleSignInResult> => {
  throw new GoogleSignInError(
    'Google 로그인은 EAS Build 이후 지원됩니다.\n현재 개발 빌드에서 사용할 수 없습니다.',
  );
};

// ─── Factory ──────────────────────────────────────────────────────────────

const isExpoGo = Constants.executionEnvironment === 'storeClient';

export const googleSignIn = isExpoGo ? expoGoGoogleSignIn : nativeGoogleSignIn;

export { statusCodes as GoogleSignInStatusCodes };
