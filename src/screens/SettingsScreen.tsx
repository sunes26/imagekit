import React from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useTheme } from '../hooks/useTheme';
import { useAppStore } from '../store/useAppStore';
import { useAuth } from '../hooks/useAuth';
import { useNavigation } from '@react-navigation/native';
import { Card } from '../components/ui/Card';
import { spacing, borderRadius, fontSize, fontWeight } from '../theme';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

// Android 전용 Play Store 링크 (iOS는 개발하지 않음)
const PLAY_STORE_PACKAGE = 'com.oceancode.imagekitapp';
const PLAY_STORE_MARKET_URL = `market://details?id=${PLAY_STORE_PACKAGE}`;
const PLAY_STORE_WEB_URL = `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}`;

async function openPlayStore(): Promise<void> {
  try {
    const canOpenMarket = await Linking.canOpenURL(PLAY_STORE_MARKET_URL);
    if (canOpenMarket) {
      await Linking.openURL(PLAY_STORE_MARKET_URL);
      return;
    }
    await Linking.openURL(PLAY_STORE_WEB_URL);
  } catch {
    await Linking.openURL(PLAY_STORE_WEB_URL).catch(() => {
      Alert.alert('오류', '스토어를 열 수 없습니다.');
    });
  }
}

export const SettingsScreen: React.FC = () => {
  const { colors, isDark, toggle } = useTheme();
  const navigation = useNavigation<Nav>();
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const isPremium = useAppStore((s) => s.isPremium);
  const { user, signOut } = useAuth();

  const handleSignOut = () => {
    Alert.alert('로그아웃', '정말 로그아웃하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      { text: '로그아웃', style: 'destructive', onPress: signOut },
    ]);
  };

  const renderRow = (
    icon: keyof typeof Ionicons.glyphMap,
    label: string,
    right: React.ReactNode,
  ) => (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <View style={styles.rowLeft}>
        <Ionicons name={icon} size={20} color={colors.accent} />
        <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
      </View>
      {right}
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.pageTitle, { color: colors.text }]}>설정</Text>

        {/* Account */}
        <Text style={[styles.sectionLabel, { color: colors.textDim }]}>계정</Text>
        {user && (
          <Card style={styles.card}>
            <View style={styles.accountRow}>
              {user.photoURL ? (
                <Image source={{ uri: user.photoURL }} style={styles.avatarImg} />
              ) : (
                <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
                  <Ionicons name="person" size={20} color="#FFF" />
                </View>
              )}
              <View style={styles.accountInfo}>
                <View style={styles.nameRow}>
                  <Text style={[styles.accountName, { color: colors.text }]}>
                    {user.displayName ?? '사용자'}
                  </Text>
                  {isPremium && (
                    <View style={[styles.premiumBadge, { backgroundColor: colors.accent }]}>
                      <Text style={styles.premiumBadgeText}>Premium</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.accountSub, { color: colors.textDim }]}>
                  {user.email ?? ''}
                </Text>
              </View>
              <TouchableOpacity onPress={handleSignOut}>
                <Ionicons name="log-out-outline" size={20} color={colors.textDim} />
              </TouchableOpacity>
            </View>
          </Card>
        )}

        {/* 구독 관리 */}
        <Text style={[styles.sectionLabel, { color: colors.textDim }]}>구독</Text>
        <Card style={styles.card} noPadding>
          <TouchableOpacity
            onPress={() =>
              navigation.navigate('Main', { screen: 'Premium' })
            }
          >
            {renderRow(
              'diamond',
              '구독 관리',
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />,
            )}
          </TouchableOpacity>
        </Card>

        {/* General */}
        <Text style={[styles.sectionLabel, { color: colors.textDim }]}>일반</Text>
        <Card style={styles.card} noPadding>
          {renderRow(
            'moon',
            '다크 모드',
            <Switch
              value={isDark}
              onValueChange={toggle}
              trackColor={{ false: colors.toggleTrack, true: colors.toggleTrackActive }}
              thumbColor="#FFF"
            />,
          )}
          {renderRow(
            'folder',
            '저장 경로',
            <Text style={[styles.rowValue, { color: colors.textDim }]}>{settings.savePath}</Text>,
          )}
          {renderRow(
            'notifications',
            '알림',
            <Switch
              value={settings.notificationsEnabled}
              onValueChange={(v) => updateSettings({ notificationsEnabled: v })}
              trackColor={{ false: colors.toggleTrack, true: colors.toggleTrackActive }}
              thumbColor="#FFF"
            />,
          )}
          {renderRow(
            'language',
            '언어',
            <Text style={[styles.rowValue, { color: colors.textDim }]}>
              {settings.language === 'ko' ? '한국어' : 'English'}
            </Text>,
          )}
        </Card>

        {/* Image processing */}
        <Text style={[styles.sectionLabel, { color: colors.textDim }]}>이미지 처리</Text>
        <Card style={styles.card} noPadding>
          {renderRow(
            'options',
            '기본 출력 품질',
            <Text style={[styles.rowValue, { color: colors.textDim }]}>{settings.defaultQuality}%</Text>,
          )}
          {renderRow(
            'information-circle',
            'EXIF 자동 제거',
            <Switch
              value={settings.removeExifByDefault}
              onValueChange={(v) => updateSettings({ removeExifByDefault: v })}
              trackColor={{ false: colors.toggleTrack, true: colors.toggleTrackActive }}
              thumbColor="#FFF"
            />,
          )}
          {renderRow(
            'copy',
            '원본 보존',
            <Switch
              value={settings.preserveOriginal}
              onValueChange={(v) => updateSettings({ preserveOriginal: v })}
              trackColor={{ false: colors.toggleTrack, true: colors.toggleTrackActive }}
              thumbColor="#FFF"
            />,
          )}
        </Card>

        {/* Other */}
        <Text style={[styles.sectionLabel, { color: colors.textDim }]}>기타</Text>
        <Card style={styles.card} noPadding>
          <TouchableOpacity onPress={openPlayStore}>
            {renderRow('star', '앱 평가하기', <Ionicons name="chevron-forward" size={18} color={colors.textDim} />)}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Terms')}>
            {renderRow('document-text', '이용약관', <Ionicons name="chevron-forward" size={18} color={colors.textDim} />)}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Privacy')}>
            {renderRow('shield-checkmark', '개인정보처리방침', <Ionicons name="chevron-forward" size={18} color={colors.textDim} />)}
          </TouchableOpacity>
          {renderRow(
            'information-circle-outline',
            '앱 버전',
            <Text style={[styles.rowValue, { color: colors.textDim }]}>
              {Constants.expoConfig?.version ?? '1.0.0'}
            </Text>,
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },

  pageTitle: { fontSize: fontSize.h1, fontWeight: fontWeight.bold, marginBottom: spacing.lg },

  sectionLabel: {
    fontSize: fontSize.caption,
    fontWeight: fontWeight.semiBold,
    textTransform: 'uppercase',
    marginBottom: spacing.sm,
    marginTop: spacing.md,
    marginLeft: spacing.xs,
  },

  card: { marginBottom: spacing.sm },

  accountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  accountInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  accountName: { fontSize: fontSize.body, fontWeight: fontWeight.semiBold },
  accountSub: { fontSize: fontSize.caption, marginTop: 2 },
  premiumBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  premiumBadgeText: {
    fontSize: 10,
    fontWeight: fontWeight.bold,
    color: '#FFF',
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md - 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowLabel: { fontSize: fontSize.body },
  rowValue: { fontSize: fontSize.bodySmall },
});
