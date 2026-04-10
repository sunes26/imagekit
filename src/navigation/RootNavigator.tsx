import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAppStore } from '../store/useAppStore';
import { useTheme } from '../hooks/useTheme';
import { useAuthInit } from '../hooks/useAuthInit';
import type { RootStackParamList } from './types';

import { MainTabNavigator } from './MainTabNavigator';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { SignUpScreen } from '../screens/auth/SignUpScreen';
import { LoadingScreen } from '../screens/LoadingScreen';
import { ResultScreen } from '../screens/results/ResultScreen';
import { ErrorScreen } from '../screens/ErrorScreen';
import { FormatConvertScreen } from '../screens/tools/FormatConvertScreen';
import { AiUpscaleScreen } from '../screens/tools/AiUpscaleScreen';
import { ImageEditScreen } from '../screens/tools/ImageEditScreen';
import { ImageCompressScreen } from '../screens/tools/ImageCompressScreen';
import { PdfConvertScreen } from '../screens/tools/PdfConvertScreen';
import { ExifRemoveScreen } from '../screens/tools/ExifRemoveScreen';
import { GifConvertScreen } from '../screens/tools/GifConvertScreen';
import { BackgroundRemoveScreen } from '../screens/tools/BackgroundRemoveScreen';
import { TermsScreen } from '../screens/legal/TermsScreen';
import { PrivacyScreen } from '../screens/legal/PrivacyScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

// ── auth state를 구독해 initialRoute를 결정하는 내부 컴포넌트 ──────────────
// useAuth를 여기서 호출해 NavigationContainer 안에서 auth를 초기화
function NavigatorContent() {
  const { colors } = useTheme();
  const hasOnboarded = useAppStore((s) => s.hasOnboarded);
  const user = useAppStore((s) => s.user);
  const authInitialized = useAppStore((s) => s.authInitialized);

  // Firebase 첫 응답 대기 — 스플래시 대신 단순 로딩 표시
  if (!authInitialized) {
    return (
      <View style={{ flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color="#7C3AED" />
      </View>
    );
  }

  // ── React Navigation 권장 Auth Flow 패턴 ──────────────────────────────────
  // 스택에서 조건부로 화면을 렌더링하면, auth 상태 변경 시
  // (로그인/로그아웃) React Navigation이 자동으로 올바른 화면으로 전환합니다.
  // initialRouteName 방식은 최초 마운트만 적용되므로 이 방식을 사용합니다.

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
      }}
    >
      {!user ? (
        // ── 미인증 ─ Login / SignUp만 스택에 존재 ────────────────────────
        // 로그인/회원가입 성공 시 user가 세팅되면 스택이 자동 교체됩니다.
        <>
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{ animation: 'fade' }}
          />
          <Stack.Screen
            name="SignUp"
            component={SignUpScreen}
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen name="Terms" component={TermsScreen} />
          <Stack.Screen name="Privacy" component={PrivacyScreen} />
        </>
      ) : !hasOnboarded ? (
        // ── 온보딩 미완료 ─────────────────────────────────────────────────
        // setOnboarded() 호출 시 hasOnboarded가 true로 바뀌어 자동 전환됩니다.
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      ) : (
        // ── 인증 완료 + 온보딩 완료 ──────────────────────────────────────
        <>
          {/* 메인 */}
          <Stack.Screen name="Main" component={MainTabNavigator} />

          {/* 모달 */}
          <Stack.Screen
            name="Loading"
            component={LoadingScreen}
            options={{ animation: 'fade' }}
          />
          <Stack.Screen
            name="Result"
            component={ResultScreen}
            options={{ animation: 'slide_from_bottom', presentation: 'modal' }}
          />
          <Stack.Screen
            name="Error"
            component={ErrorScreen}
            options={{ animation: 'slide_from_bottom', presentation: 'modal' }}
          />

          {/* 도구 화면 */}
          <Stack.Screen name="FormatConvert" component={FormatConvertScreen} />
          <Stack.Screen name="AiUpscale" component={AiUpscaleScreen} />
          <Stack.Screen name="ImageEdit" component={ImageEditScreen} />
          <Stack.Screen name="ImageCompress" component={ImageCompressScreen} />
          <Stack.Screen name="PdfConvert" component={PdfConvertScreen} />
          <Stack.Screen name="ExifRemove" component={ExifRemoveScreen} />
          <Stack.Screen name="GifConvert" component={GifConvertScreen} />
          <Stack.Screen name="BackgroundRemove" component={BackgroundRemoveScreen} />
          <Stack.Screen name="Terms" component={TermsScreen} />
          <Stack.Screen name="Privacy" component={PrivacyScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}

export const RootNavigator: React.FC = () => {
  // Firebase auth state 구독 — 앱 전역에서 단 한 번 실행
  useAuthInit();
  return <NavigatorContent />;
};
