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
  fetchSignInMethodsForEmail,
  linkWithCredential,
  type User as FirebaseUser,
  type AuthCredential,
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

/**
 * Result of a Google sign-in attempt.
 *
 * - `signed-in`: Normal success — the user is fully authenticated.
 * - `link-required`: An account with the same email already exists using a
 *   different provider (typically email/password). The caller must prompt
 *   the user for the original credential (password) and then call
 *   `linkPendingCredentialWithPassword` to merge the Google provider into
 *   the existing account so the user ends up with a SINGLE Firebase UID.
 */
export type GoogleSignInOutcome =
  | { kind: 'signed-in'; user: AppUser }
  | {
      kind: 'link-required';
      email: string;
      pendingCredential: AuthCredential;
      existingMethods: readonly string[];
    };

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

/**
 * Sign in with a Google credential. If an account already exists for the
 * Google account's email but uses a different provider (e.g. email/password),
 * Firebase throws `auth/account-exists-with-different-credential`. In that
 * case we return a `link-required` outcome so the UI can prompt the user for
 * their existing password, and subsequently call
 * `linkPendingCredentialWithPassword` to merge the Google provider into the
 * existing account — ensuring a single Firebase UID per human user.
 */
export async function signInWithGoogleCredential(
  idToken: string | null,
  accessToken: string | null,
): Promise<GoogleSignInOutcome> {
  const credential = GoogleAuthProvider.credential(idToken, accessToken);
  try {
    const result = await signInWithCredential(firebaseAuth, credential);
    return { kind: 'signed-in', user: toAppUser(result.user) };
  } catch (err: unknown) {
    const error = err as { code?: string; customData?: { email?: string } };
    if (error.code === 'auth/account-exists-with-different-credential') {
      const email = error.customData?.email;
      if (!email) throw err;

      // Find out which provider(s) the existing account uses.
      // `password` means the user originally signed up with email + password.
      const existingMethods = await fetchSignInMethodsForEmail(firebaseAuth, email);
      return {
        kind: 'link-required',
        email,
        pendingCredential: credential,
        existingMethods,
      };
    }
    throw err;
  }
}

/**
 * Complete the Google account-linking flow started by
 * `signInWithGoogleCredential` when it returned `link-required`.
 *
 * Signs in with the user's existing email + password, then attaches the
 * pending Google credential to that same user so future Google sign-ins
 * authenticate into the same Firebase UID.
 */
export async function linkPendingCredentialWithPassword(
  email: string,
  password: string,
  pendingCredential: AuthCredential,
): Promise<AppUser> {
  const userCred = await signInWithEmailAndPassword(firebaseAuth, email, password);
  const linked = await linkWithCredential(userCred.user, pendingCredential);
  return toAppUser(linked.user);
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

