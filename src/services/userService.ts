/**
 * Firestore 유저 서비스
 *
 * users/{uid} 문서 구조:
 *   uid, email, displayName, photoURL, provider
 *   isPremium, premiumPlan
 *   createdAt, updatedAt
 */

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { firestore, isFirebaseConfigured } from '../config/firebase';
import type { AppUser } from './authService';

// ─── 타입 ─────────────────────────────────────────────────────────────────

export interface UserDocument {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  provider: string;
  isPremium: boolean;
  premiumPlan: 'free' | 'monthly' | 'lifetime';
  createdAt: unknown;
  updatedAt: unknown;
}

// ─── 내부 헬퍼 ────────────────────────────────────────────────────────────

function userRef(uid: string) {
  if (!firestore) throw new Error('Firestore가 초기화되지 않았습니다.');
  return doc(firestore, 'users', uid);
}

// ─── Public API ───────────────────────────────────────────────────────────

/** 로그인 시 유저 문서 생성 또는 업데이트 */
export async function createOrUpdateUser(user: AppUser): Promise<void> {
  if (!isFirebaseConfigured()) return;

  const ref = userRef(user.uid);
  const snapshot = await getDoc(ref);

  if (!snapshot.exists()) {
    await setDoc(ref, {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      provider: user.provider,
      isPremium: false,
      premiumPlan: 'free',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    // 로그인할 때마다 최신 프로필 정보 업데이트
    await updateDoc(ref, {
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      updatedAt: serverTimestamp(),
    });
  }
}

/** Firestore에서 프리미엄 상태 조회 */
export async function getUserPremiumStatus(
  uid: string,
): Promise<{ isPremium: boolean; premiumPlan: 'free' | 'monthly' | 'lifetime' }> {
  if (!isFirebaseConfigured()) return { isPremium: false, premiumPlan: 'free' };

  const snapshot = await getDoc(userRef(uid));
  if (!snapshot.exists()) return { isPremium: false, premiumPlan: 'free' };

  const data = snapshot.data() as UserDocument;
  return {
    isPremium: data.isPremium ?? false,
    premiumPlan: data.premiumPlan ?? 'free',
  };
}

/** RevenueCat 구매 완료 후 Firestore 동기화 */
export async function syncPremiumToFirestore(
  uid: string,
  isPremium: boolean,
  premiumPlan: 'free' | 'monthly' | 'lifetime',
): Promise<void> {
  if (!isFirebaseConfigured()) return;

  await updateDoc(userRef(uid), {
    isPremium,
    premiumPlan,
    updatedAt: serverTimestamp(),
  });
}

/** 계정 삭제 시 users/{uid} 문서 제거 (이미 없으면 no-op) */
export async function deleteUserDocument(uid: string): Promise<void> {
  if (!isFirebaseConfigured()) return;
  await deleteDoc(userRef(uid));
}
