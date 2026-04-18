import React, { useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../hooks/useTheme';
import { spacing, borderRadius, fontSize, fontWeight } from '../../theme';
import type { PremiumFeature } from '../../utils/premiumGate';

interface PremiumGateModalProps {
  readonly visible: boolean;
  readonly feature: PremiumFeature;
  readonly onClose: () => void;
  readonly onUpgrade: () => void;
}

const FEATURE_SUBTITLES: Record<PremiumFeature, string> = {
  pdf: 'PDF 변환은 프리미엄 전용 기능입니다',
  batch: '배치 처리는 프리미엄 전용 기능입니다',
  upscale_unlimited: '무제한 업스케일은 프리미엄 전용 기능입니다',
  gif_convert: 'GIF 변환은 프리미엄 전용 기능입니다',
  background_remove: '배경 제거는 프리미엄 전용 기능입니다',
};

const PREMIUM_FEATURES = [
  '광고 완전 제거',
  'AI 업스케일 무제한',
  'PDF 변환 무제한',
  '배치 처리 최대 50장',
  'GIF ↔ MP4 변환',
];

export const PremiumGateModal: React.FC<PremiumGateModalProps> = ({
  visible,
  feature,
  onClose,
  onUpgrade,
}) => {
  const { colors, isDark } = useTheme();
  const navigation = useNavigation();

  const handleUpgrade = useCallback(() => {
    onClose();
    onUpgrade();
    // Navigate to Premium tab
    navigation.navigate('Main', { screen: 'Premium' } as never);
  }, [onClose, onUpgrade, navigation]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
          <TouchableWithoutFeedback>
            <View
              style={[
                styles.modalCard,
                {
                  backgroundColor: isDark ? '#161622' : '#FFFFFF',
                  borderColor: isDark
                    ? 'rgba(124, 58, 237, 0.3)'
                    : 'rgba(124, 58, 237, 0.15)',
                },
              ]}
            >
              {/* Top gradient accent */}
              <LinearGradient
                colors={
                  isDark
                    ? ['rgba(124, 58, 237, 0.3)', 'rgba(6, 182, 212, 0.1)']
                    : ['rgba(124, 58, 237, 0.12)', 'rgba(6, 182, 212, 0.06)']
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.topGradient}
              />

              {/* Close button */}
              <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                <Ionicons
                  name="close"
                  size={20}
                  color={isDark ? '#64748B' : '#94A3B8'}
                />
              </TouchableOpacity>

              {/* Lock icon */}
              <View
                style={[
                  styles.lockCircle,
                  {
                    backgroundColor: isDark
                      ? 'rgba(124, 58, 237, 0.2)'
                      : 'rgba(124, 58, 237, 0.1)',
                  },
                ]}
              >
                <Ionicons name="lock-closed" size={28} color={colors.accent} />
              </View>

              {/* Title */}
              <Text
                style={[
                  styles.title,
                  { color: isDark ? '#F8FAFC' : '#0F172A' },
                ]}
              >
                프리미엄 기능
              </Text>

              {/* Subtitle */}
              <Text style={[styles.subtitle, { color: '#64748B' }]}>
                {FEATURE_SUBTITLES[feature]}
              </Text>

              {/* Divider */}
              <View
                style={[
                  styles.divider,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : 'rgba(0, 0, 0, 0.06)',
                  },
                ]}
              />

              {/* Feature list */}
              <View style={styles.featureList}>
                {PREMIUM_FEATURES.map((feat) => (
                  <View key={feat} style={styles.featureRow}>
                    <View style={styles.checkCircle}>
                      <Ionicons name="checkmark" size={14} color="#10B981" />
                    </View>
                    <Text
                      style={[
                        styles.featureText,
                        { color: isDark ? '#F8FAFC' : '#0F172A' },
                      ]}
                    >
                      {feat}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Price card */}
              <View
                style={[
                  styles.priceCard,
                  {
                    backgroundColor: isDark
                      ? 'rgba(124, 58, 237, 0.12)'
                      : 'rgba(124, 58, 237, 0.06)',
                    borderColor: isDark
                      ? 'rgba(124, 58, 237, 0.4)'
                      : 'rgba(124, 58, 237, 0.2)',
                  },
                ]}
              >
                <View>
                  <Text style={[styles.priceLabel, { color: '#64748B' }]}>
                    평생 이용권
                  </Text>
                  <Text style={[styles.priceValue, { color: colors.accent }]}>
                    ₩29,900
                  </Text>
                </View>
                <Text style={[styles.priceNote, { color: '#64748B' }]}>
                  1회 결제
                </Text>
              </View>

              {/* CTA gradient button */}
              <TouchableOpacity
                onPress={handleUpgrade}
                activeOpacity={0.8}
                style={styles.ctaWrapper}
              >
                <LinearGradient
                  colors={['#7C3AED', '#A65AFF', '#06B6D4']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.ctaButton}
                >
                  <Text style={styles.ctaText}>✦  프리미엄 업그레이드</Text>
                </LinearGradient>
              </TouchableOpacity>

              {/* Dismiss */}
              <TouchableOpacity onPress={onClose} style={styles.dismissBtn}>
                <Text
                  style={[
                    styles.dismissText,
                    { color: isDark ? '#64748B' : '#94A3B8' },
                  ]}
                >
                  나중에 할게요
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
    width: 342,
    borderRadius: borderRadius.xl,
    borderWidth: 1.5,
    overflow: 'hidden',
    paddingBottom: spacing.lg,
  },
  topGradient: {
    height: 80,
    width: '100%',
  },
  closeBtn: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    zIndex: 10,
    padding: spacing.xs,
  },
  lockCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: -28,
  },
  title: {
    fontSize: fontSize.h2,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: spacing.sm + 2,
  },
  subtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  divider: {
    height: 1,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  featureList: {
    paddingHorizontal: spacing.lg + 4,
    marginTop: spacing.md,
    gap: spacing.sm + 4,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    fontSize: 13,
    fontWeight: fontWeight.medium,
  },
  priceCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceLabel: {
    fontSize: 11,
  },
  priceValue: {
    fontSize: 20,
    fontWeight: '800',
    marginTop: 2,
  },
  priceNote: {
    fontSize: 11,
  },
  ctaWrapper: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    borderRadius: 14,
    overflow: 'hidden',
  },
  ctaButton: {
    paddingVertical: spacing.md - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: fontWeight.semiBold,
  },
  dismissBtn: {
    alignSelf: 'center',
    marginTop: spacing.md,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  dismissText: {
    fontSize: 13,
    fontWeight: fontWeight.medium,
  },
});
