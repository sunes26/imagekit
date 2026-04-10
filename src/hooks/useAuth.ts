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
} from '../services/authService';
import { googleSignIn, GoogleSignInError } from '../services/googleSignInService';
import { analyticsService, AnalyticsEvents } from '../services/analyticsService';
import { isGoogleSignInConfigured } from '../config/apiKeys';

export interface UseAuthReturn {
  user: ReturnType<typeof useAppStore.getState>['user'];
  isSigningIn: boolean;
  signInWithEmailPassword: (email: string, password: string) => Promise<void>;
  signUpWithEmailPassword: (email: string, password: string, displayName?: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  isGoogleConfigured: boolean;
}

export function useAuth(): UseAuthReturn {
  const user = useAppStore((s) => s.user);
  const setPremiumStatus = useAppStore((s) => s.setPremiumStatus);

  const signInWithGoogle = useCallback(async () => {
    const result = await googleSignIn();
    await signInWithGoogleCredential(result.idToken, result.accessToken);
  }, []);

  const signInWithEmailPassword = useCallback(async (email: string, password: string) => {
    await signInWithEmail(email, password);
  }, []);

  const signUpWithEmailPassword = useCallback(async (email: string, password: string, displayName?: string) => {
    await signUpWithEmail(email, password, displayName);
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut();
    setPremiumStatus(false, 'free');
    analyticsService.logEvent(AnalyticsEvents.SIGN_OUT);
  }, [setPremiumStatus]);

  return {
    user,
    isSigningIn: false,
    signInWithEmailPassword,
    signUpWithEmailPassword,
    signInWithGoogle,
    signOut,
    isGoogleConfigured: isGoogleSignInConfigured(),
  };
}

export { GoogleSignInError };
