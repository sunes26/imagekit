import React from 'react';
import { AdBanner } from '../components/ads/AdBanner';
import { AD_UNIT_IDS } from '../constants/adUnitIds';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../hooks/useTheme';
import { useAppStore } from '../store/useAppStore';
import { Card } from '../components/ui/Card';
import { spacing, borderRadius, fontSize, fontWeight } from '../theme';
import type { RootStackParamList } from '../navigation/types';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

type Nav = NativeStackNavigationProp<RootStackParamList>;

interface ToolItem {
  label: string;
  sub: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: keyof RootStackParamList;
  badge?: string;
}

const TOOLS: ToolItem[] = [
  { label: '포맷 변환', sub: 'JPG PNG WEBP', icon: 'swap-horizontal', route: 'FormatConvert' },
  { label: 'AI 업스케일', sub: 'x2/x4 화질 개선', icon: 'sparkles', route: 'AiUpscale' },
  { label: '이미지 편집', sub: '크롭 회전 필터', icon: 'cut', route: 'ImageEdit' },
  { label: 'PDF 변환', sub: 'JPG ↔ PDF', icon: 'grid', route: 'PdfConvert' },
  { label: '이미지 압축', sub: '용량 줄이기', icon: 'contract', route: 'ImageCompress' },
  { label: '배경 제거', sub: 'AI 자동 분리', icon: 'contrast', route: 'BackgroundRemove' },
  { label: 'GIF ↔ MP4', sub: '동영상 변환', icon: 'film', route: 'GifConvert' },
];

export const HomeScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<Nav>();
  const tasks = useAppStore((s) => s.tasks);
  const user = useAppStore((s) => s.user);
  const isPremium = useAppStore((s) => s.isPremium);
  const lastTask = tasks.length > 0 ? tasks[0] : null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>ImageKit</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Main', { screen: 'Settings' })}
          >
            {user?.photoURL ? (
              <Image source={{ uri: user.photoURL }} style={styles.avatarImg} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
                <Ionicons name="person" size={18} color="#FFF" />
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View
          style={[
            styles.searchBar,
            { backgroundColor: colors.inputBackground, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search" size={18} color={colors.placeholder} />
          <TextInput
            placeholder="이미지 파일 검색..."
            placeholderTextColor={colors.placeholder}
            style={[styles.searchInput, { color: colors.text }]}
          />
        </View>

        {/* Premium Banner — 무료 사용자에게만 표시 */}
        {!isPremium && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Main', { screen: 'Premium' })}
          >
            <LinearGradient
              colors={['#7340FF', '#A65AFF']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.banner}
            >
              <View style={styles.bannerContent}>
                <Ionicons name="diamond" size={20} color="#FFF" />
                <Text style={styles.bannerTitle}>프리미엄으로 업그레이드</Text>
                <Text style={styles.bannerSub}>광고 없이 모든 기능을 무제한으로</Text>
              </View>
              <View style={styles.bannerBtn}>
                <Text style={styles.bannerBtnText}>시작하기 →</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {/* Tools header */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>주요 도구</Text>
          <TouchableOpacity>
            <Text style={[styles.seeAll, { color: colors.accent }]}>전체보기</Text>
          </TouchableOpacity>
        </View>

        {/* Tool grid */}
        <View style={styles.grid}>
          {TOOLS.map((tool) => (
            <TouchableOpacity
              key={tool.label}
              style={styles.gridItem}
              activeOpacity={0.7}
              disabled={!!tool.badge}
              onPress={() => {
                if (!tool.badge) navigation.navigate(tool.route as any);
              }}
            >
              <Card style={styles.toolCard}>
                <View style={[styles.toolIcon, { backgroundColor: colors.accentLight }]}>
                  <Ionicons name={tool.icon} size={22} color={colors.accent} />
                </View>
                <Text style={[styles.toolLabel, { color: colors.text }]}>{tool.label}</Text>
                <Text style={[styles.toolSub, { color: colors.textDim }]}>{tool.sub}</Text>
                {tool.badge && (
                  <View style={[styles.badge, { backgroundColor: colors.accentLight }]}>
                    <Text style={[styles.badgeText, { color: colors.accent }]}>{tool.badge}</Text>
                  </View>
                )}
              </Card>
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent tasks */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>최근 작업</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Main', { screen: 'RecentTasks' })}>
            <Text style={[styles.seeAll, { color: colors.accent }]}>전체보기</Text>
          </TouchableOpacity>
        </View>

        {lastTask ? (
          <Card>
            <View style={styles.taskRow}>
              <View style={[styles.taskThumb, { backgroundColor: colors.accentLight }]}>
                <Ionicons name="image" size={20} color={colors.accent} />
              </View>
              <View style={styles.taskInfo}>
                <Text style={[styles.taskName, { color: colors.text }]} numberOfLines={1}>
                  {lastTask.inputFormat.toUpperCase()} → {lastTask.outputFormat.toUpperCase()}
                </Text>
                <Text style={[styles.taskMeta, { color: colors.textDim }]}>
                  {(lastTask.inputSize / 1024).toFixed(0)} KB →{' '}
                  {(lastTask.outputSize / 1024).toFixed(0)} KB
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </View>
          </Card>
        ) : (
          <Card>
            <Text style={[styles.emptyText, { color: colors.textDim }]}>
              아직 작업 기록이 없습니다
            </Text>
          </Card>
        )}

        {/* Ad banner */}
        <AdBanner adUnitId={AD_UNIT_IDS.toolBanner} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  title: { fontSize: fontSize.h1, fontWeight: fontWeight.bold },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  searchInput: { flex: 1, fontSize: fontSize.body, padding: 0 },

  banner: {
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  bannerContent: { gap: spacing.xs },
  bannerTitle: { color: '#FFF', fontSize: fontSize.h3, fontWeight: fontWeight.bold },
  bannerSub: { color: 'rgba(255,255,255,0.8)', fontSize: fontSize.bodySmall },
  bannerBtn: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.sm,
    marginTop: spacing.md,
  },
  bannerBtnText: { color: '#FFF', fontSize: fontSize.bodySmall, fontWeight: fontWeight.semiBold },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionTitle: { fontSize: fontSize.h3, fontWeight: fontWeight.bold },
  seeAll: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  gridItem: { width: '48%', flexGrow: 1 },
  toolCard: { alignItems: 'center', padding: spacing.md },
  toolIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  toolLabel: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.semiBold, marginBottom: 2 },
  toolSub: { fontSize: fontSize.caption, textAlign: 'center' },
  badge: {
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  badgeText: { fontSize: fontSize.tiny, fontWeight: fontWeight.semiBold },

  taskRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  taskThumb: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskInfo: { flex: 1 },
  taskName: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.semiBold },
  taskMeta: { fontSize: fontSize.caption, marginTop: 2 },
  emptyText: { fontSize: fontSize.bodySmall, textAlign: 'center' },

  adBanner: {
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    marginTop: spacing.lg,
  },
  adText: { fontSize: fontSize.caption },
});
