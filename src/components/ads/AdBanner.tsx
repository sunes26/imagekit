/**
 * AdBanner 컴포넌트
 *
 * - 프리미엄 사용자: 렌더링 없음 (광고 제거)
 * - Expo Go (Mock): 플레이스홀더 표시
 * - EAS Build (AdMob): 실제 배너 광고 표시
 *
 * EAS Build 후: BannerAd 컴포넌트 import 활성화 및 실제 렌더링으로 교체
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Constants from 'expo-constants';
import { useAppStore } from '../../store/useAppStore';
import { useTheme } from '../../hooks/useTheme';
import { borderRadius } from '../../theme';

// EAS Build 후 아래 import 활성화:
// import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';

interface AdBannerProps {
  adUnitId: string;
  style?: object;
}

const isExpoGo = Constants.executionEnvironment === 'storeClient';

export function AdBanner({ adUnitId: _adUnitId, style }: AdBannerProps) {
  const isPremium = useAppStore((s) => s.isPremium);
  const { colors } = useTheme();

  // 프리미엄 사용자는 광고 없음
  if (isPremium) return null;

  // EAS Build 후: 실제 AdMob 배너로 교체
  // if (!isExpoGo) {
  //   return (
  //     <BannerAd
  //       unitId={_adUnitId}
  //       size={BannerAdSize.BANNER}
  //       requestOptions={{ requestNonPersonalizedAdsOnly: true }}
  //       style={style}
  //     />
  //   );
  // }

  // Expo Go & 개발 환경: 플레이스홀더
  return (
    <View style={[styles.placeholder, { backgroundColor: colors.bannerAd, borderColor: colors.border }, style]}>
      <Text style={[styles.label, { color: colors.textDim }]}>광고</Text>
      <Text style={[styles.sub, { color: colors.textDim }]}>
        {isExpoGo ? 'AdMob 배너 (Expo Go 플레이스홀더)' : 'AdMob 배너 광고 (320×50)'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  label: { fontSize: 10, fontWeight: '600' },
  sub: { fontSize: 10 },
});
