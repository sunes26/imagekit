import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as NavigationBar from 'expo-navigation-bar';
import { useAppStore } from './src/store/useAppStore';
import { RootNavigator } from './src/navigation/RootNavigator';

export default function App() {
  const themeMode = useAppStore((s) => s.themeMode);

  useEffect(() => {
    if (Platform.OS === 'android') {
      // 하단 네비게이션바 배경을 테마에 맞게 설정
      const navColor = themeMode === 'dark' ? '#0D0D1A' : '#F7F7FA';
      NavigationBar.setBackgroundColorAsync(navColor);
      NavigationBar.setButtonStyleAsync(themeMode === 'dark' ? 'light' : 'dark');
    }
  }, [themeMode]);

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <StatusBar
          style={themeMode === 'dark' ? 'light' : 'dark'}
          backgroundColor={themeMode === 'dark' ? '#0D0D1A' : '#F7F7FA'}
          translucent={false}
        />
        <RootNavigator />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
