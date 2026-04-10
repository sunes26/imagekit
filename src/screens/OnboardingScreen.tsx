import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import { useAppStore } from '../store/useAppStore';
import { GradientButton } from '../components/ui/GradientButton';
import { spacing, borderRadius, fontSize, fontWeight } from '../theme';

interface FeatureRow {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
}

const FEATURES: FeatureRow[] = [
  { icon: 'sparkles', title: 'AI 업스케일로 화질 개선' },
  { icon: 'shield-checkmark', title: '온디바이스 처리로 개인정보 보호' },
  { icon: 'flash', title: '빠른 변환 속도 (3초 이내)' },
];

export const OnboardingScreen: React.FC = () => {
  const { colors } = useTheme();
  const setOnboarded = useAppStore((s) => s.setOnboarded);

  // setOnboarded() → hasOnboarded: true → RootNavigator 조건부 렌더링이
  // 자동으로 Main 스택을 보여줍니다. 수동 navigation.reset 불필요.
  const handleStart = () => {
    setOnboarded();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.container}>
        {/* Skip */}
        <TouchableOpacity style={styles.skip} onPress={handleStart}>
          <Text style={[styles.skipText, { color: colors.textDim }]}>건너뛰기</Text>
        </TouchableOpacity>

        {/* Hero icon */}
        <View style={styles.heroWrap}>
          <LinearGradient
            colors={['#7340FF', '#A65AFF']}
            style={styles.heroCircle}
          >
            <Ionicons name="swap-horizontal" size={48} color="#FFF" />
          </LinearGradient>
        </View>

        {/* Title */}
        <Text style={[styles.title, { color: colors.text }]}>
          모든 이미지 작업을{'\n'}하나의 앱에서
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          포맷 변환, AI 업스케일, 편집, 압축까지{'\n'}더 이상 여러 앱을 쓸 필요 없어요
        </Text>

        {/* Feature list */}
        <View style={styles.features}>
          {FEATURES.map((f) => (
            <View key={f.title} style={styles.featureRow}>
              <View style={[styles.featureIcon, { backgroundColor: colors.accentLight }]}>
                <Ionicons name={f.icon} size={20} color={colors.accent} />
              </View>
              <Text style={[styles.featureText, { color: colors.text }]}>{f.title}</Text>
            </View>
          ))}
        </View>

        {/* Dots */}
        <View style={styles.dots}>
          <View style={[styles.dot, { backgroundColor: colors.accent }]} />
          <View style={[styles.dot, { backgroundColor: colors.border }]} />
        </View>

        {/* CTA */}
        <GradientButton title="시작하기" onPress={handleStart} style={styles.cta} />

        <Text style={[styles.footer, { color: colors.textDim }]}>
          계속하면 이용약관에 동의하는 것입니다
        </Text>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, padding: spacing.lg, justifyContent: 'center' },

  skip: { position: 'absolute', top: spacing.md, right: spacing.lg, zIndex: 1 },
  skipText: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium },

  heroWrap: { alignItems: 'center', marginBottom: spacing.xl },
  heroCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },

  title: {
    fontSize: fontSize.h1,
    fontWeight: fontWeight.bold,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: fontSize.body,
    textAlign: 'center',
    marginBottom: spacing.xl,
    lineHeight: 22,
  },

  features: { gap: spacing.md, marginBottom: spacing.xl },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: { fontSize: fontSize.body, fontWeight: fontWeight.medium, flex: 1 },

  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, marginBottom: spacing.xl },
  dot: { width: 8, height: 8, borderRadius: 4 },

  cta: { marginBottom: spacing.md },
  footer: { fontSize: fontSize.caption, textAlign: 'center' },
});
