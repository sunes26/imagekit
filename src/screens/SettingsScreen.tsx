import React, { useState } from 'react';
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
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useTheme } from '../hooks/useTheme';
import { useAppStore } from '../store/useAppStore';
import { useAuth, DeleteAccountError, getReauthMethod } from '../hooks/useAuth';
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
  const { user, signOut, deleteAccount } = useAuth();
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const closePasswordModal = () => {
    if (isDeleting) return;
    setPasswordModalVisible(false);
    setPassword('');
    setPasswordError(null);
  };

  const runDeleteAccount = async (pw?: string) => {
    setIsDeleting(true);
    setPasswordError(null);
    try {
      await deleteAccount(pw);
      setPasswordModalVisible(false);
      setPassword('');
      Alert.alert('계정 삭제 완료', '계정과 관련 데이터가 삭제되었습니다.');
    } catch (err: unknown) {
      const message =
        err instanceof DeleteAccountError
          ? err.message
          : '계정 삭제 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.';
      const needsPasswordRetry =
        err instanceof DeleteAccountError &&
        (err.code === 'wrong-password' || err.code === 'password-required');
      if (needsPasswordRetry && passwordModalVisible) {
        setPasswordError(message);
      } else {
        setPasswordModalVisible(false);
        setPassword('');
        if (!(err instanceof DeleteAccountError && err.code === 'cancelled')) {
          Alert.alert('계정 삭제 실패', message);
        }
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      '계정 삭제',
      '계정을 삭제하면 계정 정보와 프리미엄 상태가 영구적으로 삭제되며 복구할 수 없습니다.' +
        '\n\nGoogle Play 구독은 자동으로 해지되지 않으므로 Play 스토어 > 구독에서 별도로 해지해 주세요.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          style: 'destructive',
          onPress: () => {
            if (getReauthMethod() === 'password') {
              setPasswordModalVisible(true);
            } else {
              void runDeleteAccount();
            }
          },
        },
      ],
    );
  };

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
    tint?: string,
  ) => (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <View style={styles.rowLeft}>
        <Ionicons name={icon} size={20} color={tint ?? colors.accent} />
        <Text style={[styles.rowLabel, { color: tint ?? colors.text }]}>{label}</Text>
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
        {user && (
          <Card style={styles.card} noPadding>
            <TouchableOpacity onPress={handleDeleteAccount} disabled={isDeleting}>
              {renderRow(
                'trash-outline',
                '계정 삭제',
                isDeleting && !passwordModalVisible ? (
                  <ActivityIndicator size="small" color={colors.error} />
                ) : (
                  <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
                ),
                colors.error,
              )}
            </TouchableOpacity>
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

      <Modal
        visible={passwordModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closePasswordModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>비밀번호 확인</Text>
            <Text style={[styles.modalDesc, { color: colors.textDim }]}>
              계정 삭제를 위해 현재 비밀번호를 입력해 주세요.
            </Text>
            <TextInput
              style={[
                styles.modalInput,
                { backgroundColor: colors.inputBackground, color: colors.text, borderColor: colors.border },
              ]}
              value={password}
              onChangeText={setPassword}
              placeholder="비밀번호"
              placeholderTextColor={colors.textDim}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              editable={!isDeleting}
            />
            {passwordError && (
              <Text style={[styles.modalError, { color: colors.error }]}>{passwordError}</Text>
            )}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalBtn}
                onPress={closePasswordModal}
                disabled={isDeleting}
              >
                <Text style={[styles.modalBtnText, { color: colors.textDim }]}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalBtn}
                onPress={() => void runDeleteAccount(password)}
                disabled={isDeleting || password.length === 0}
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color={colors.error} />
                ) : (
                  <Text
                    style={[
                      styles.modalBtnText,
                      { color: colors.error, opacity: password.length === 0 ? 0.4 : 1 },
                    ]}
                  >
                    계정 삭제
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalBox: {
    width: '100%',
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    padding: spacing.lg,
  },
  modalTitle: { fontSize: fontSize.h3, fontWeight: fontWeight.bold, marginBottom: spacing.xs },
  modalDesc: { fontSize: fontSize.bodySmall, marginBottom: spacing.md },
  modalInput: {
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: fontSize.body,
  },
  modalError: { fontSize: fontSize.caption, marginTop: spacing.xs },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  modalBtn: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minWidth: 64, alignItems: 'center' },
  modalBtnText: { fontSize: fontSize.body, fontWeight: fontWeight.semiBold },
});
