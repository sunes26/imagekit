/**
 * useAuth — 로그인/로그아웃 액션 훅
 *
 * Google 로그인: EAS Build → @react-native-google-signin/google-signin
 *                Expo Go  → 미지원 (Google WebView 정책 차단)
 */

import { useCallback } from 'react';
import { useAppStore } from '../store/useAppStore';
import {
  signInWithGoogleCredential,
  signInWithEmail,
  signUpWithEmail,
  firebaseSignOut,
  deleteAccount as deleteAccountService,
  linkPendingCredentialWithPassword,
  type GoogleSignInOutcome,
} from '../services/authService';
import { googleSignIn, GoogleSignInError } from '../services/googleSignInService';
import { analyticsService, AnalyticsEvents } from '../services/analyticsService';
import { isGoogleSignInConfigured } from '../config/apiKeys';
import { purchaseService } from '../services/purchaseService';
import type { AuthCredential } from 'firebase/auth';

export interface UseAuthReturn {
  user: ReturnType<typeof useAppStore.getState>['user'];
  isSigningIn: boolean;
  signInWithEmailPassword: (email: string, password: string) => Promise<void>;
  signUpWithEmailPassword: (email: string, password: string, displayName?: string) => Promise<void>;
  /**
   * Kick off the Google sign-in flow.
   *
   * Returns a `GoogleSignInOutcome`:
   * - `signed-in` → user is fully authenticated
   * - `link-required` → an existing account with the same email uses a
   *   different provider (e.g. email/password). The caller should prompt
   *   the user for their existing password and then call
   *   `linkGoogleWithPassword` to merge the providers.
   */
  signInWithGoogle: () => Promise<GoogleSignInOutcome>;
  linkGoogleWithPassword: (
    email: string,
    password: string,
    pendingCredential: AuthCredential,
  ) => Promise<void>;
  signOut: () => Promise<void>;
  /** 재인증 후 계정 영구 삭제. 이메일 계정은 password 필요. 실패 시 DeleteAccountError */
  deleteAccount: (password?: string) => Promise<void>;
  isGoogleConfigured: boolean;
}

export function useAuth(): UseAuthReturn {
  const user = useAppStore((s) => s.user);
  const setPremiumStatus = useAppStore((s) => s.setPremiumStatus);
  const setUser = useAppStore((s) => s.setUser);

  const signInWithGoogle = useCallback(async (): Promise<GoogleSignInOutcome> => {
    const tokens = await googleSignIn();
    return signInWithGoogleCredential(tokens.idToken, tokens.accessToken);
  }, []);

  const linkGoogleWithPassword = useCallback(
    async (email: string, password: string, pendingCredential: AuthCredential) => {
      await linkPendingCredentialWithPassword(email, password, pendingCredential);
    },
    [],
  );

  const signInWithEmailPassword = useCallback(async (email: string, password: string) => {
    await signInWithEmail(email, password);
  }, []);

  const signUpWithEmailPassword = useCallback(async (email: string, password: string, displayName?: string) => {
    await signUpWithEmail(email, password, displayName);
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut();
    await purchaseService.logOut().catch(() => {});
    setPremiumStatus(false, 'free');
    analyticsService.logEvent(AnalyticsEvents.SIGN_OUT);
  }, [setPremiumStatus]);

  const deleteAccount = useCallback(
    async (password?: string) => {
      await deleteAccountService(password);
      // 계정은 이미 삭제됨 — RevenueCat 로그아웃 실패는 삭제 결과에 영향이 없으므로 무시
      await purchaseService.logOut().catch(() => {});
      setUser(null);
      setPremiumStatus(false, 'free');
      analyticsService.logEvent(AnalyticsEvents.SIGN_OUT);
    },
    [setUser, setPremiumStatus],
  );

  return {
    user,
    isSigningIn: false,
    signInWithEmailPassword,
    signUpWithEmailPassword,
    signInWithGoogle,
    linkGoogleWithPassword,
    signOut,
    deleteAccount,
    isGoogleConfigured: isGoogleSignInConfigured(),
  };
}

export { GoogleSignInError };
export { DeleteAccountError, getReauthMethod } from '../services/authService';
