import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  StatusBar,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  type TextInput as TextInputType,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../../hooks/useAuth';
import { useModal } from '../../hooks/useModal';
import { AppModal } from '../../components/ui/AppModal';
import { spacing, borderRadius, fontSize, fontWeight } from '../../theme';
import { isGoogleSignInConfigured } from '../../config/apiKeys';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

// 로그인 화면은 항상 화이트 모드 고정
const C = {
  bg: '#FFFFFF',
  card: '#F8F8FC',
  border: '#E2E2EE',
  text: '#14141F',
  sub: '#64748B',
  dim: '#9CA3AF',
  accent: '#7C3AED',
  accentLight: '#F3EEFF',
  google: '#4285F4',
  error: '#EF4444',
  inputBg: '#F8F8FC',
} as const;

// Firebase 에러 코드 → 한국어 메시지
function getEmailAuthError(code: string): string {
  switch (code) {
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return '이메일 또는 비밀번호가 올바르지 않습니다.';
    case 'auth/invalid-email':
      return '올바른 이메일 형식을 입력해주세요.';
    case 'auth/too-many-requests':
      return '로그인 시도가 너무 많습니다. 잠시 후 다시 시도해주세요.';
    case 'auth/network-request-failed':
      return '네트워크 연결을 확인해주세요.';
    default:
      return '로그인 중 오류가 발생했습니다.';
  }
}

export const LoginScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const { showInfo, showError, hideModal, modalProps } = useModal();
  const {
    signInWithEmailPassword,
    signInWithGoogle,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [emailError, setEmailError] = useState('');

  const passwordRef = useRef<TextInputType | null>(null);

  const isLoading = loadingEmail || loadingGoogle;

  const handleEmailLogin = async () => {
    setEmailError('');
    if (!email.trim()) {
      setEmailError('이메일을 입력해주세요.');
      return;
    }
    if (!password) {
      setEmailError('비밀번호를 입력해주세요.');
      return;
    }
    setLoadingEmail(true);
    try {
      await signInWithEmailPassword(email.trim(), password);
      // 로그인 성공 → RootNavigator 조건부 렌더링이 자동 전환
    } catch (err: unknown) {
      const code = (err as { code?: string }).code ?? '';
      setEmailError(getEmailAuthError(code));
    } finally {
      setLoadingEmail(false);
    }
  };

  const handleGoogle = async () => {
    if (!isGoogleSignInConfigured()) {
      showInfo(
        '설정 필요',
        'Google 로그인을 사용하려면 Firebase 프로젝트와\n구글 OAuth 클라이언트 ID를 설정해야 합니다.\n\n.env 파일에 EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID를 추가하세요.',
      );
      return;
    }
    setLoadingGoogle(true);
    try {
      await signInWithGoogle();
    } catch {
      showError('로그인 실패', '구글 로그인 중 오류가 발생했습니다.');
    } finally {
      setLoadingGoogle(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* 로고 */}
          <LinearGradient
            colors={['#7C3AED', '#06B6D4']}
            style={styles.iconBg}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Ionicons name="images" size={36} color="#FFF" />
          </LinearGradient>

          <Text style={styles.title}>ImageKit에 오신 것을{'\n'}환영합니다</Text>
          <Text style={styles.subtitle}>
            이메일로 로그인하거나 소셜 계정을 이용하세요.
          </Text>

          {/* ── 이메일 입력 ────────────────────────────────────────── */}
          <View style={styles.inputGroup}>
            {/* 이메일 */}
            <View style={styles.inputWrap}>
              <Ionicons name="mail-outline" size={18} color={C.dim} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="이메일"
                placeholderTextColor={C.dim}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                value={email}
                onChangeText={(v) => { setEmail(v); setEmailError(''); }}
                onSubmitEditing={() => passwordRef.current?.focus()}
                editable={!isLoading}
              />
            </View>

            {/* 비밀번호 */}
            <View style={[styles.inputWrap, styles.inputWrapTop]}>
              <Ionicons name="lock-closed-outline" size={18} color={C.dim} style={styles.inputIcon} />
              <TextInput
                ref={passwordRef}
                style={styles.input}
                placeholder="비밀번호"
                placeholderTextColor={C.dim}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                value={password}
                onChangeText={(v) => { setPassword(v); setEmailError(''); }}
                onSubmitEditing={handleEmailLogin}
                editable={!isLoading}
              />
              <TouchableOpacity onPress={() => setShowPassword((v) => !v)} style={styles.eyeBtn}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={C.dim}
                />
              </TouchableOpacity>
            </View>

            {/* 에러 메시지 */}
            {!!emailError && (
              <Text style={styles.errorText}>{emailError}</Text>
            )}
          </View>

          {/* 로그인 버튼 */}
          <TouchableOpacity
            style={[styles.loginBtn, isLoading && styles.btnDisabled]}
            onPress={handleEmailLogin}
            disabled={isLoading}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={['#7C3AED', '#9B5CF6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.loginBtnGradient}
            >
              {loadingEmail ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.loginBtnText}>로그인</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {/* ── OR 구분선 ────────────────────────────────────────── */}
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>또는</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Google 로그인 */}
          <TouchableOpacity
            style={[styles.socialBtn, styles.googleBtn]}
            onPress={handleGoogle}
            disabled={isLoading}
            activeOpacity={0.8}
          >
            {loadingGoogle ? (
              <ActivityIndicator size="small" color={C.google} />
            ) : (
              <View style={styles.googleIconBg}>
                <Text style={styles.googleG}>G</Text>
              </View>
            )}
            <Text style={[styles.socialBtnText, { color: C.text, textAlign: 'center' }]}>
              Google로 계속하기
            </Text>
            <View style={{ width: 24 }} />
          </TouchableOpacity>

          {/* 회원가입 링크 */}
          <View style={styles.signupRow}>
            <Text style={styles.signupText}>계정이 없으신가요?</Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('SignUp')}
              disabled={isLoading}
            >
              <Text style={styles.signupLink}> 회원가입</Text>
            </TouchableOpacity>
          </View>

          {/* 약관 */}
          <Text style={styles.terms}>
            계속 진행하면{' '}
            <Text style={styles.termsLink} onPress={() => navigation.navigate('Terms')}>
              이용약관
            </Text>
            {' '}및{' '}
            <Text style={styles.termsLink} onPress={() => navigation.navigate('Privacy')}>
              개인정보처리방침
            </Text>
            에 동의합니다.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      <AppModal {...modalProps} onClose={hideModal} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: {
    flex: 1,
    backgroundColor: C.bg,
  },

  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },

  iconBg: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },

  title: {
    fontSize: fontSize.h2,
    fontWeight: fontWeight.bold,
    color: C.text,
    textAlign: 'center',
    lineHeight: 34,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: fontSize.bodySmall,
    color: C.sub,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.lg,
  },

  // ── 입력 필드 ──────────────────────────────────────────────────
  inputGroup: {
    width: '100%',
    marginBottom: spacing.md,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.inputBg,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    height: 50,
  },
  inputWrapTop: {
    marginTop: spacing.sm,
  },
  inputIcon: {
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: fontSize.body,
    color: C.text,
    paddingVertical: 0,
  },
  eyeBtn: {
    padding: spacing.xs,
  },
  errorText: {
    marginTop: spacing.xs,
    fontSize: fontSize.caption,
    color: C.error,
    paddingHorizontal: spacing.xs,
  },

  // ── 로그인 버튼 ────────────────────────────────────────────────
  loginBtn: {
    width: '100%',
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    marginBottom: spacing.lg,
  },
  loginBtnGradient: {
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginBtnText: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    color: '#FFF',
  },

  // ── OR 구분선 ──────────────────────────────────────────────────
  divider: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: C.border,
  },
  dividerText: {
    fontSize: fontSize.caption,
    color: C.dim,
  },

  // ── 소셜 버튼 ──────────────────────────────────────────────────
  socialBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  socialBtnText: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.semiBold,
    flex: 1,
  },
  googleBtn: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
  },
  googleIconBg: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },
  googleG: {
    fontSize: 13,
    fontWeight: fontWeight.bold,
    color: C.google,
  },
  btnDisabled: {
    opacity: 0.5,
  },

  // ── 회원가입 링크 ──────────────────────────────────────────────
  signupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  signupText: {
    fontSize: fontSize.bodySmall,
    color: C.sub,
  },
  signupLink: {
    fontSize: fontSize.bodySmall,
    fontWeight: fontWeight.bold,
    color: C.accent,
  },

  // ── 약관 ───────────────────────────────────────────────────────
  terms: {
    fontSize: fontSize.caption,
    color: C.dim,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: spacing.md,
  },
  termsLink: {
    color: C.accent,
    fontWeight: fontWeight.medium,
  },
});
