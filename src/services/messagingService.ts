/**
 * FCM (Firebase Cloud Messaging) 서비스 — 추상화 레이어
 *
 * Expo Go:    mock (푸시 알림 불가, 토큰 null 반환)
 * EAS Build:  @react-native-firebase/messaging
 *
 * EAS Build 후 작업:
 * 1. npx expo install @react-native-firebase/app @react-native-firebase/messaging
 * 2. google-services.json (Android) / GoogleService-Info.plist (iOS) 추가
 * 3. Android: AndroidManifest.xml에 알림 채널 설정
 * 4. iOS: 푸시 알림 entitlement 활성화 (Xcode 또는 app.json)
 * 5. nativeMessaging 주석 해제 후 factory에서 교체
 */

import Constants from 'expo-constants';

// ─── 타입 ──────────────────────────────────────────────────────────────────

export interface RemoteMessage {
  messageId?: string;
  data?: Record<string, string>;
  notification?: {
    title?: string;
    body?: string;
  };
}

export interface MessagingService {
  requestPermission(): Promise<boolean>;
  getToken(): Promise<string | null>;
  onMessage(handler: (message: RemoteMessage) => void): () => void;
  onNotificationOpenedApp(handler: (message: RemoteMessage) => void): () => void;
}

// ─── Expo Go 구현 — no-op ─────────────────────────────────────────────────

const mockMessaging: MessagingService = {
  requestPermission: async () => false,
  getToken: async () => null,
  onMessage: () => () => {},
  onNotificationOpenedApp: () => () => {},
};

// ─── EAS Build 구현 (@react-native-firebase/messaging) ───────────────────
//
// import messaging from '@react-native-firebase/messaging';
//
// const nativeMessaging: MessagingService = {
//   requestPermission: async () => {
//     const status = await messaging().requestPermission();
//     return (
//       status === messaging.AuthorizationStatus.AUTHORIZED ||
//       status === messaging.AuthorizationStatus.PROVISIONAL
//     );
//   },
//   getToken: async () => {
//     try {
//       return await messaging().getToken();
//     } catch {
//       return null;
//     }
//   },
//   onMessage: (handler) =>
//     messaging().onMessage(async (msg) => handler(msg as RemoteMessage)),
//   onNotificationOpenedApp: (handler) =>
//     messaging().onNotificationOpenedApp((msg) => handler(msg as RemoteMessage)),
// };

// ─── Factory ──────────────────────────────────────────────────────────────

const isExpoGo = Constants.executionEnvironment === 'storeClient';

export const messagingService: MessagingService = isExpoGo
  ? mockMessaging
  : mockMessaging; // TODO: → nativeMessaging after EAS Build
