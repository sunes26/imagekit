/**
 * Firebase 초기화
 *
 * 환경변수 (.env):
 *   EXPO_PUBLIC_FIREBASE_API_KEY
 *   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN
 *   EXPO_PUBLIC_FIREBASE_PROJECT_ID
 *   EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET
 *   EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
 *   EXPO_PUBLIC_FIREBASE_APP_ID
 *
 * ⚠️ 키가 없으면 Firebase를 초기화하지 않습니다.
 *    isFirebaseConfigured()가 false를 반환하고,
 *    authService 등은 mock 모드로 동작합니다.
 */

import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { type Auth } from 'firebase/auth';
import { type Firestore } from 'firebase/firestore';
import { type RemoteConfig } from 'firebase/remote-config';

const firebaseConfig = {
  apiKey:            process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain:        process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId:         process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  storageBucket:     process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId:             process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
};

export function isFirebaseConfigured(): boolean {
  return (
    firebaseConfig.apiKey.length > 0 &&
    firebaseConfig.projectId.length > 0 &&
    firebaseConfig.appId.length > 0
  );
}

// ── Firebase 앱 (키가 없으면 null) ─────────────────────────────────────────
let _app: FirebaseApp | null = null;
if (isFirebaseConfigured()) {
  _app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
}

// ── Auth ───────────────────────────────────────────────────────────────────
let _auth: Auth | null = null;
if (_app) {
  try {
    const { initializeAuth, getReactNativePersistence } = require('firebase/auth');
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    _auth = initializeAuth(_app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    // initializeAuth는 앱당 1회만 호출 가능 — 이미 초기화된 경우 getAuth 사용
    const { getAuth } = require('firebase/auth');
    _auth = getAuth(_app);
  }
}

// ── Firestore ──────────────────────────────────────────────────────────────
let _firestore: Firestore | null = null;
if (_app) {
  try {
    const { getFirestore } = require('firebase/firestore');
    _firestore = getFirestore(_app);
  } catch {
    // ignore
  }
}

// ── Remote Config ──────────────────────────────────────────────────────────
let _remoteConfig: RemoteConfig | null = null;
if (_app) {
  try {
    const { getRemoteConfig } = require('firebase/remote-config');
    const rc: RemoteConfig = getRemoteConfig(_app);
    rc.settings = { minimumFetchIntervalMillis: 3600000, fetchTimeoutMillis: 10000 };
    _remoteConfig = rc;
  } catch {
    // ignore
  }
}

// ── exports ────────────────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
export const firebaseAuth = _auth!;
export const firestore    = _firestore;
export const remoteConfig = _remoteConfig;
