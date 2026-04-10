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

// 회원가입 화면도 화이트 모드 고정
const C = {
  bg: '#FFFFFF',
  card: '#F8F8FC',
  border: '#E2E2EE',
  text: '#14141F',
  sub: '#64748B',
  dim: '#9CA3AF',
  accent: '#7C3AED',
  inputBg: '#F8F8FC',
  error: '#EF4444',
  success: '#10B981',
} as const;

// Firebase 에러 코드 → 한국어 메시지
function getSignUpError(code: string): string {
  switch (code) {
    case 'auth/email-already-in-use':
      return '이미 사용 중인 이메일입니다. 로그인을 시도해보세요.';
    case 'auth/invalid-email':
      return '올바른 이메일 형식을 입력해주세요.';
    case 'auth/weak-password':
      return '비밀번호는 6자 이상이어야 합니다.';
    case 'auth/network-request-failed':
      return '네트워크 연결을 확인해주세요.';
    default:
      return '회원가입 중 오류가 발생했습니다.';
  }
}

function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export const SignUpScreen: React.FC = () => {
  const navigation = useNavigation();
  const { showInfo, hideModal, modalProps } = useModal();
  const { signUpWithEmailPassword } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    confirm?: string;
    general?: string;
  }>({});

  const emailRef = useRef<TextInputType | null>(null);
  const passwordRef = useRef<TextInputType | null>(null);
  const confirmRef = useRef<TextInputType | null>(null);

  const validate = (): boolean => {
    const next: typeof errors = {};
    if (!email.trim()) {
      next.email = '이메일을 입력해주세요.';
    } else if (!validateEmail(email.trim())) {
      next.email = '올바른 이메일 형식을 입력해주세요.';
    }
    if (!password) {
      next.password = '비밀번호를 입력해주세요.';
    } else if (password.length < 6) {
      next.password = '비밀번호는 6자 이상이어야 합니다.';
    }
    if (!confirm) {
      next.confirm = '비밀번호를 한 번 더 입력해주세요.';
    } else if (password !== confirm) {
      next.confirm = '비밀번호가 일치하지 않습니다.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSignUp = async () => {
    if (!validate()) return;
    setLoading(true);
    setErrors({});
    try {
      await signUpWithEmailPassword(email.trim(), password, name.trim() || undefined);
      // 회원가입 성공 → RootNavigator가 자동으로 Main/Onboarding으로 전환
    } catch (err: unknown) {
      const code = (err as { code?: string }).code ?? '';
      setErrors({ general: getSignUpError(code) });
    } finally {
      setLoading(false);
    }
  };

  const field = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    opts: {
      ref?: React.RefObject<TextInputType | null>;
      placeholder?: string;
      keyboardType?: 'default' | 'email-address';
      autoCapitalize?: 'none' | 'words';
      secure?: boolean;
      showToggle?: boolean;
      onToggle?: () => void;
      onSubmit?: () => void;
      returnKey?: 'next' | 'done';
      error?: string;
      icon: keyof typeof Ionicons.glyphMap;
    },
  ) => (
    <View style={styles.fieldWrap}>
      <View
        style={[
          styles.inputWrap,
          !!opts.error && styles.inputWrapError,
        ]}
      >
        <Ionicons name={opts.icon} size={18} color={C.dim} style={styles.inputIcon} />
        <TextInput
          ref={opts.ref}
          style={styles.input}
          placeholder={opts.placeholder ?? label}
          placeholderTextColor={C.dim}
          keyboardType={opts.keyboardType ?? 'default'}
          autoCapitalize={opts.autoCapitalize ?? 'none'}
          autoCorrect={false}
          secureTextEntry={opts.secure && !opts.showToggle}
          returnKeyType={opts.returnKey ?? 'next'}
          value={value}
          onChangeText={(v) => {
            onChange(v);
            setErrors((e) => ({ ...e, [label]: undefined, general: undefined }));
          }}
          onSubmitEditing={opts.onSubmit}
          editable={!loading}
        />
        {opts.secure !== undefined && (
          <TouchableOpacity onPress={opts.onToggle} style={styles.eyeBtn}>
            <Ionicons
              name={opts.showToggle ? 'eye-off-outline' : 'eye-outline'}
              size={18}
              color={C.dim}
            />
          </TouchableOpacity>
        )}
      </View>
      {!!opts.error && <Text style={styles.errorText}>{opts.error}</Text>}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

      {/* 뒤로가기 */}
      <TouchableOpacity
        style={styles.backBtn}
        onPress={() => navigation.goBack()}
        disabled={loading}
      >
        <Ionicons name="chevron-back" size={24} color={C.text} />
      </TouchableOpacity>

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
            <Ionicons name="person-add" size={30} color="#FFF" />
          </LinearGradient>

          <Text style={styles.title}>회원가입</Text>
          <Text style={styles.subtitle}>
            이메일로 계정을 만들고{'\n'}모든 기기에서 이용하세요.
          </Text>

          {/* ── 입력 필드들 ─────────────────────────────────────── */}
          {field('이름', name, setName, {
            icon: 'person-outline',
            placeholder: '이름 (선택)',
            autoCapitalize: 'words',
            returnKey: 'next',
            onSubmit: () => emailRef.current?.focus(),
            error: errors.name,
          })}

          {field('이메일', email, setEmail, {
            ref: emailRef,
            icon: 'mail-outline',
            placeholder: '이메일',
            keyboardType: 'email-address',
            returnKey: 'next',
            onSubmit: () => passwordRef.current?.focus(),
            error: errors.email,
          })}

          {field('비밀번호', password, setPassword, {
            ref: passwordRef,
            icon: 'lock-closed-outline',
            placeholder: '비밀번호 (6자 이상)',
            secure: true,
            showToggle: showPassword,
            onToggle: () => setShowPassword((v) => !v),
            returnKey: 'next',
            onSubmit: () => confirmRef.current?.focus(),
            error: errors.password,
          })}

          {field('비밀번호 확인', confirm, setConfirm, {
            ref: confirmRef,
            icon: 'shield-checkmark-outline',
            placeholder: '비밀번호 확인',
            secure: true,
            showToggle: showConfirm,
            onToggle: () => setShowConfirm((v) => !v),
            returnKey: 'done',
            onSubmit: handleSignUp,
            error: errors.confirm,
          })}

          {/* 일반 에러 */}
          {!!errors.general && (
            <View style={styles.generalError}>
              <Ionicons name="alert-circle-outline" size={15} color={C.error} />
              <Text style={styles.generalErrorText}>{errors.general}</Text>
            </View>
          )}

          {/* 회원가입 버튼 */}
          <TouchableOpacity
            style={[styles.signupBtn, loading && styles.btnDisabled]}
            onPress={handleSignUp}
            disabled={loading}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={['#7C3AED', '#9B5CF6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.signupBtnGradient}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.signupBtnText}>회원가입</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {/* 로그인 링크 */}
          <View style={styles.loginRow}>
            <Text style={styles.loginText}>이미 계정이 있으신가요?</Text>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              disabled={loading}
            >
              <Text style={styles.loginLink}> 로그인</Text>
            </TouchableOpacity>
          </View>

          {/* 약관 */}
          <Text style={styles.terms}>
            회원가입 시{' '}
            <Text style={styles.termsLink}>이용약관</Text>
            {' '}및{' '}
            <Text style={styles.termsLink}>개인정보처리방침</Text>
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

  backBtn: {
    position: 'absolute',
    top: 52,
    left: spacing.md,
    zIndex: 10,
    padding: spacing.xs,
  },

  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.xxl + spacing.lg,
    paddingBottom: spacing.xl,
  },

  iconBg: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },

  title: {
    fontSize: fontSize.h2,
    fontWeight: fontWeight.bold,
    color: C.text,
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
  fieldWrap: {
    width: '100%',
    marginBottom: spacing.sm,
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
  inputWrapError: {
    borderColor: C.error,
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
    marginTop: 4,
    fontSize: fontSize.caption,
    color: C.error,
    paddingHorizontal: spacing.xs,
  },

  // ── 일반 에러 ──────────────────────────────────────────────────
  generalError: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: '#FEF2F2',
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  generalErrorText: {
    flex: 1,
    fontSize: fontSize.caption,
    color: C.error,
    lineHeight: 18,
  },

  // ── 회원가입 버튼 ───────────────────────────────────────────────
  signupBtn: {
    width: '100%',
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  signupBtnGradient: {
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signupBtnText: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    color: '#FFF',
  },
  btnDisabled: {
    opacity: 0.5,
  },

  // ── 로그인 링크 ────────────────────────────────────────────────
  loginRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  loginText: {
    fontSize: fontSize.bodySmall,
    color: C.sub,
  },
  loginLink: {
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
