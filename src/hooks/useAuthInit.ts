/**
 * useAuthInit — Firebase auth state 구독 전용 훅
 *
 * RootNavigator에서 딱 한 번만 호출합니다.
 * Google OAuth 로직은 포함하지 않으므로 중복 실행 문제 없음.
 */

import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { onAuthStateChange } from '../services/authService';
import { createOrUpdateUser, getUserPremiumStatus } from '../services/userService';
import { analyticsService, AnalyticsEvents } from '../services/analyticsService';
import { purchaseService } from '../services/purchaseService';

export function useAuthInit(): void {
  const setUser = useAppStore((s) => s.setUser);
  const setPremiumStatus = useAppStore((s) => s.setPremiumStatus);
  const setAuthInitialized = useAppStore((s) => s.setAuthInitialized);

  useEffect(() => {
    const unsubscribe = onAuthStateChange(async (fbUser) => {
      setUser(fbUser);
      setAuthInitialized(true);

      if (fbUser) {
        await createOrUpdateUser(fbUser).catch(() => {});

        purchaseService.setUserId(fbUser.uid);

        const { isPremium, premiumPlan } = await getUserPremiumStatus(fbUser.uid).catch(
          () => ({ isPremium: false, premiumPlan: 'free' as const }),
        );
        setPremiumStatus(isPremium, premiumPlan);

        analyticsService.setUserId(fbUser.uid);
        analyticsService.logEvent(AnalyticsEvents.SIGN_IN, { provider: fbUser.provider });
      } else {
        analyticsService.setUserId(null);
      }
    });

    return unsubscribe;
  }, [setUser, setPremiumStatus, setAuthInitialized]);
}
