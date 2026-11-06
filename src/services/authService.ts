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
  EmailAuthProvider,
  reauthenticateWithCredential,
  deleteUser,
  type User as FirebaseUser,
  type AuthCredential,
} from 'firebase/auth';
import { firebaseAuth, isFirebaseConfigured } from '../config/firebase';
import { googleSignIn, GoogleSignInStatusCodes } from './googleSignInService';
import { deleteUserDocument } from './userService';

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


// ─── 계정 삭제 ────────────────────────────────────────────────────────────

/** 사용자에게 그대로 보여줄 수 있는 한국어 메시지를 담은 에러 */
export class DeleteAccountError extends Error {
  constructor(
    message: string,
    readonly code: 'password-required' | 'wrong-password' | 'cancelled' | 'failed',
  ) {
    super(message);
    this.name = 'DeleteAccountError';
  }
}

export type ReauthMethod = 'password' | 'google' | 'unsupported';

/** 현재 로그인한 계정이 재인증에 사용해야 하는 방식 */
export function getReauthMethod(): ReauthMethod {
  const ids = firebaseAuth?.currentUser?.providerData.map((p) => p.providerId) ?? [];
  if (ids.includes('password')) return 'password';
  if (ids.includes('google.com')) return 'google';
  return 'unsupported';
}

function errorCode(err: unknown): string {
  return (err as { code?: string } | null)?.code ?? '';
}

function toDeleteAccountError(err: unknown): DeleteAccountError {
  if (err instanceof DeleteAccountError) return err;
  const code = errorCode(err);
  switch (code) {
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return getReauthMethod() === 'password'
        ? new DeleteAccountError('비밀번호가 올바르지 않습니다.', 'wrong-password')
        : new DeleteAccountError('계정 확인에 실패했습니다. 다시 시도해 주세요.', 'failed');
    case 'auth/user-mismatch':
      return new DeleteAccountError('현재 로그인한 Google 계정을 선택해 주세요.', 'failed');
    case 'auth/too-many-requests':
      return new DeleteAccountError('시도 횟수가 너무 많습니다. 잠시 후 다시 시도해 주세요.', 'failed');
    case 'auth/network-request-failed':
      return new DeleteAccountError('네트워크 연결을 확인한 후 다시 시도해 주세요.', 'failed');
    case 'auth/requires-recent-login':
      return new DeleteAccountError('보안을 위해 다시 로그인한 후 계정 삭제를 진행해 주세요.', 'failed');
    case 'permission-denied':
    case 'firestore/permission-denied':
      return new DeleteAccountError('계정 데이터를 삭제할 권한이 없습니다. 문의처로 연락해 주세요.', 'failed');
    case GoogleSignInStatusCodes.SIGN_IN_CANCELLED:
      return new DeleteAccountError('Google 계정 확인이 취소되었습니다.', 'cancelled');
    default:
      return new DeleteAccountError('계정 삭제 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.', 'failed');
  }
}

async function reauthenticate(user: FirebaseUser, password?: string): Promise<void> {
  const method = getReauthMethod();
  if (method === 'password') {
    if (!password || !user.email) {
      throw new DeleteAccountError('비밀번호를 입력해 주세요.', 'password-required');
    }
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
    return;
  }
  if (method === 'google') {
    const tokens = await googleSignIn();
    if (!tokens.idToken && !tokens.accessToken) {
      throw new DeleteAccountError('Google 계정 확인에 실패했습니다. 다시 시도해 주세요.', 'failed');
    }
    await reauthenticateWithCredential(
      user,
      GoogleAuthProvider.credential(tokens.idToken, tokens.accessToken),
    );
    return;
  }
  throw new DeleteAccountError('지원하지 않는 로그인 방식입니다. 문의처로 연락해 주세요.', 'failed');
}

/**
 * 계정을 영구 삭제한다. 순서: 재인증 → Firestore users/{uid} 삭제 → Firebase Auth 사용자 삭제.
 * 실패 시 한국어 메시지를 가진 `DeleteAccountError`를 던진다.
 */
export async function deleteAccount(password?: string): Promise<void> {
  const user = firebaseAuth?.currentUser;
  if (!user) {
    throw new DeleteAccountError('로그인 상태가 아닙니다.', 'failed');
  }
  try {
    await reauthenticate(user, password);
    // Firestore 문서를 먼저 지운다: Auth 사용자를 지운 뒤에는 권한이 없어 문서를 지울 수 없음
    await deleteUserDocument(user.uid);
    await deleteUser(user);
  } catch (err: unknown) {
    throw toDeleteAccountError(err);
  }
}
