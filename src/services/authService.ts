/**
 * Auth 서비스 — Firebase JS SDK 래퍼
 *
 * Google 로그인: @react-native-google-signin/google-signin (EAS Build)
 * Apple 로그인:  미지원
 */

import {
  signOut,
  onAuthStateChanged as firebaseOnAuthStateChanged,
  signInWithCredential,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
  type User as FirebaseUser,
} from 'firebase/auth';
import { firebaseAuth, isFirebaseConfigured } from '../config/firebase';

// ─── 타입 ──────────────────────────────────────────────────────────────────

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  provider: 'email' | 'google' | 'anonymous' | 'apple';
}

// ─── 헬퍼 ─────────────────────────────────────────────────────────────────

function toAppUser(fbUser: FirebaseUser): AppUser {
  const providerId = fbUser.providerData[0]?.providerId ?? '';
  const provider: AppUser['provider'] =
    providerId === 'apple.com'
      ? 'apple'
      : providerId === 'google.com'
      ? 'google'
      : providerId === 'password'
      ? 'email'
      : 'anonymous';
  return {
    uid: fbUser.uid,
    email: fbUser.email,
    displayName: fbUser.displayName,
    photoURL: fbUser.photoURL,
    provider,
  };
}

// ─── 이메일/비밀번호 로그인 ──────────────────────────────────────────────

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<AppUser> {
  const result = await signInWithEmailAndPassword(firebaseAuth, email, password);
  return toAppUser(result.user);
}

// ─── 이메일/비밀번호 회원가입 ─────────────────────────────────────────────

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string,
): Promise<AppUser> {
  const result = await createUserWithEmailAndPassword(firebaseAuth, email, password);
  if (displayName?.trim()) {
    await updateProfile(result.user, { displayName: displayName.trim() });
  }
  return toAppUser(result.user);
}

// ─── Google 로그인 (expo-auth-session → Firebase Credential) ─────────────

export async function signInWithGoogleCredential(
  idToken: string | null,
  accessToken: string | null,
): Promise<AppUser> {
  const credential = GoogleAuthProvider.credential(idToken, accessToken);
  const result = await signInWithCredential(firebaseAuth, credential);
  return toAppUser(result.user);
}

// ─── 공통 ─────────────────────────────────────────────────────────────────

export function firebaseSignOut(): Promise<void> {
  return signOut(firebaseAuth);
}

export function onAuthStateChange(
  callback: (user: AppUser | null) => void,
): () => void {
  if (!isFirebaseConfigured()) {
    callback(null);
    return () => {};
  }
  return firebaseOnAuthStateChanged(firebaseAuth, (fbUser) => {
    callback(fbUser ? toAppUser(fbUser) : null);
  });
}

