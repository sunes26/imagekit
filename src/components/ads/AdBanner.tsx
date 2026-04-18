/**
 * AdBanner 컴포넌트
 *
 * - 프리미엄 사용자: 렌더링 없음 (광고 제거)
 * - Expo Go (Mock): 플레이스홀더 표시
 * - EAS Build (AdMob): 실제 배너 광고 표시
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Constants from 'expo-constants';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { useAppStore } from '../../store/useAppStore';
import { useTheme } from '../../hooks/useTheme';
import { borderRadius } from '../../theme';

interface AdBannerProps {
  adUnitId: string;
  style?: object;
}

const isExpoGo = Constants.executionEnvironment === 'storeClient';

export function AdBanner({ adUnitId, style }: AdBannerProps) {
  const isPremium = useAppStore((s) => s.isPremium);
  const { colors } = useTheme();

  // 프리미엄 사용자는 광고 없음
  if (isPremium) return null;

  // EAS Build: 실제 AdMob 배너
  if (!isExpoGo) {
    return (
      <BannerAd
        unitId={adUnitId}
        size={BannerAdSize.BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: true }}
        style={style}
      />
    );
  }

  // Expo Go: 플레이스홀더
  return (
    <View style={[styles.placeholder, { backgroundColor: colors.bannerAd, borderColor: colors.border }, style]}>
      <Text style={[styles.label, { color: colors.textDim }]}>광고</Text>
      <Text style={[styles.sub, { color: colors.textDim }]}>AdMob 배너 (Expo Go 플레이스홀더)</Text>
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
