import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../hooks/useTheme';
import { useModal } from '../hooks/useModal';
import { usePurchase } from '../hooks/usePurchase';
import { purchaseService } from '../services/purchaseService';
import { AppModal } from '../components/ui/AppModal';
import { GradientButton } from '../components/ui/GradientButton';
import { Card } from '../components/ui/Card';
import { spacing, borderRadius, fontSize, fontWeight } from '../theme';
import { useAppStore } from '../store/useAppStore';

const FEATURES = [
  '광고 완전 제거',
  'AI 업스케일 무제한',
  '배치 처리 최대 50장',
  'PDF 변환 무제한',
  'GIF ↔ MP4 변환',
  '배경 제거 AI',
];

// Android 전용 구독 관리 링크 (iOS는 개발하지 않음)
const ANDROID_SUBSCRIPTION_URL = 'https://play.google.com/store/account/subscriptions';

function formatExpirationDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

type PlanId = 'monthly' | 'lifetime';

export const PremiumScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const { showInfo, showError, hideModal, modalProps } = useModal();
  const isPremium = useAppStore((s) => s.isPremium);
  const premiumPlan = useAppStore((s) => s.premiumPlan);

  const { packages, isLoading, isPurchasing, purchase, restore } = usePurchase();
  const [selectedPlan, setSelectedPlan] = useState<PlanId>('lifetime');
  const [expirationDate, setExpirationDate] = useState<string | null>(null);

  // 구독 중이라면 만료일 조회. 평생 이용권은 expirationDate 가 null 로 남음.
  useEffect(() => {
    if (!isPremium) {
      setExpirationDate(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const status = await purchaseService.getCustomerStatus();
        if (!cancelled) setExpirationDate(status.expirationDate);
      } catch {
        if (!cancelled) setExpirationDate(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isPremium]);

  const handleOpenSubscriptionManagement = async () => {
    try {
      await Linking.openURL(ANDROID_SUBSCRIPTION_URL);
    } catch {
      showError('오류', '구독 관리 페이지를 열 수 없습니다.');
    }
  };

  const monthlyPkg = packages.find((p) => p.plan === 'monthly');
  const lifetimePkg = packages.find((p) => p.plan === 'lifetime');

  const handlePurchase = async () => {
    const pkg = packages.find((p) => p.plan === selectedPlan);
    if (!pkg) return;

    const result = await purchase(pkg.id);
    if (result.success) {
      showInfo('구독 완료!', `${pkg.title}이(가) 활성화되었습니다. 모든 프리미엄 기능을 즐겨보세요.`);
    } else if (result.error) {
      showError('결제 실패', result.error);
    }
  };

  const handleRestore = async () => {
    const result = await restore();
    if (result.success) {
      showInfo('복원 완료', isPremium ? '프리미엄이 복원되었습니다.' : '복원할 구매 내역이 없습니다.');
    } else {
      showError('복원 실패', result.error ?? '구매 복원 중 오류가 발생했습니다.');
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Close */}
        <TouchableOpacity style={styles.close} onPress={() => navigation.goBack()}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>

        {/* Header gradient */}
        <LinearGradient colors={['#7340FF', '#A65AFF']} style={styles.headerGrad}>
          <Ionicons name="sparkles" size={36} color="#FFF" />
          <Text style={styles.headerTitle}>ImageKit 프리미엄</Text>
          <Text style={styles.headerSub}>
            {isPremium
              ? `${premiumPlan === 'lifetime' ? '평생' : '월간'} 구독 이용 중`
              : '모든 기능을 광고 없이 무제한으로'}
          </Text>
        </LinearGradient>

        {/* Already premium */}
        {isPremium && (
          <>
            <Card style={styles.activeBadge}>
              <Ionicons name="checkmark-circle" size={20} color={colors.success} />
              <View style={styles.activeBadgeBody}>
                <Text style={[styles.activeBadgeText, { color: colors.success }]}>
                  프리미엄 이용 중 — 모든 기능이 활성화되어 있습니다.
                </Text>
                {premiumPlan === 'lifetime' ? (
                  <Text style={[styles.activeBadgeSub, { color: colors.textDim }]}>
                    평생 이용권 · 만료일 없음
                  </Text>
                ) : expirationDate ? (
                  <Text style={[styles.activeBadgeSub, { color: colors.textDim }]}>
                    다음 갱신일: {formatExpirationDate(expirationDate) ?? '확인 불가'}
                  </Text>
                ) : null}
              </View>
            </Card>

            {/* Android 구독 관리 링크 */}
            {premiumPlan === 'monthly' && (
              <TouchableOpacity
                style={[styles.manageRow, { borderColor: colors.border, backgroundColor: colors.card }]}
                onPress={handleOpenSubscriptionManagement}
              >
                <Ionicons name="open-outline" size={18} color={colors.accent} />
                <Text style={[styles.manageText, { color: colors.text }]}>
                  Play 스토어에서 구독 관리
                </Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
              </TouchableOpacity>
            )}
          </>
        )}

        {/* Feature list */}
        <View style={styles.features}>
          {FEATURES.map((f) => (
            <View key={f} style={styles.featureRow}>
              <Ionicons name="checkmark-circle" size={22} color={colors.accent} />
              <Text style={[styles.featureText, { color: colors.text }]}>{f}</Text>
            </View>
          ))}
        </View>

        {/* Pricing cards */}
        {isLoading ? (
          <ActivityIndicator color={colors.accent} style={{ marginVertical: spacing.xl }} />
        ) : (
          <View style={styles.pricingRow}>
            {/* Monthly */}
            <TouchableOpacity
              onPress={() => setSelectedPlan('monthly')}
              style={[
                styles.pricingCard,
                {
                  backgroundColor: colors.card,
                  borderColor: selectedPlan === 'monthly' ? colors.accent : colors.border,
                  borderWidth: selectedPlan === 'monthly' ? 2 : 1,
                },
              ]}
            >
              <Text style={[styles.planLabel, { color: colors.textSecondary }]}>월간</Text>
              <Text style={[styles.price, { color: colors.text }]}>
                {monthlyPkg?.priceString ?? '₩4,900'}
                <Text style={styles.priceSub}>/월</Text>
              </Text>
              <Text style={[styles.planNote, { color: colors.textDim }]}>언제든 해지</Text>
            </TouchableOpacity>

            {/* Lifetime */}
            <TouchableOpacity
              onPress={() => setSelectedPlan('lifetime')}
              style={[
                styles.pricingCard,
                {
                  backgroundColor: colors.card,
                  borderColor: selectedPlan === 'lifetime' ? colors.accent : colors.border,
                  borderWidth: selectedPlan === 'lifetime' ? 2 : 1,
                },
              ]}
            >
              <View style={[styles.bestBadge, { backgroundColor: colors.accent }]}>
                <Text style={styles.bestBadgeText}>가장 저렴해요</Text>
              </View>
              <Text style={[styles.planLabel, { color: colors.textSecondary }]}>평생</Text>
              <Text style={[styles.price, { color: colors.text }]}>
                {lifetimePkg?.priceString ?? '₩29,900'}
              </Text>
              <Text style={[styles.planNote, { color: colors.textDim }]}>1회 결제</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* CTA */}
        {!isPremium && (
          <GradientButton
            title={isPurchasing ? '처리 중...' : `✦  ${selectedPlan === 'lifetime' ? '평생 이용권' : '월간 구독'} 구매하기`}
            onPress={handlePurchase}
            style={styles.cta}
            disabled={isPurchasing || isLoading}
            loading={isPurchasing}
          />
        )}

        <TouchableOpacity style={styles.restore} onPress={handleRestore} disabled={isPurchasing}>
          <Text style={[styles.restoreText, { color: colors.accent }]}>구독 복원하기</Text>
        </TouchableOpacity>

        <Text style={[styles.legal, { color: colors.textDim }]}>
          이용약관 · 개인정보처리방침
        </Text>
      </ScrollView>

      <AppModal {...modalProps} onClose={hideModal} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },

  close: { alignSelf: 'flex-end', marginBottom: spacing.sm },

  headerGrad: {
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  headerTitle: { fontSize: fontSize.h1, fontWeight: fontWeight.bold, color: '#FFF' },
  headerSub: { fontSize: fontSize.body, color: 'rgba(255,255,255,0.85)', textAlign: 'center' },

  activeBadge: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    paddingVertical: spacing.sm,
  },
  activeBadgeBody: { flex: 1 },
  activeBadgeText: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium },
  activeBadgeSub: { fontSize: fontSize.caption, marginTop: 2 },
  manageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    marginBottom: spacing.lg,
  },
  manageText: { flex: 1, fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium },

  features: { gap: spacing.md, marginBottom: spacing.xl },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  featureText: { fontSize: fontSize.body, flex: 1 },

  pricingRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  pricingCard: {
    flex: 1,
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    overflow: 'visible',
  },
  bestBadge: {
    position: 'absolute',
    top: -10,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  bestBadgeText: { color: '#FFF', fontSize: fontSize.tiny, fontWeight: fontWeight.bold },
  planLabel: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium, marginBottom: spacing.xs },
  price: { fontSize: fontSize.h2, fontWeight: fontWeight.bold },
  priceSub: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.regular },
  planNote: { fontSize: fontSize.caption, marginTop: spacing.xs },

  cta: { marginBottom: spacing.md },
  restore: { alignItems: 'center', marginBottom: spacing.md, paddingVertical: spacing.sm },
  restoreText: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium },
  legal: { textAlign: 'center', fontSize: fontSize.caption },
});
