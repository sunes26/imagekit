import React from 'react';
import { Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../hooks/useTheme';
import { fontSize, fontWeight } from '../theme';
import type { MainTabParamList } from './types';

import { HomeScreen } from '../screens/HomeScreen';
import { RecentTasksScreen } from '../screens/RecentTasksScreen';
import { PremiumScreen } from '../screens/PremiumScreen';
import { SettingsScreen } from '../screens/SettingsScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();

const TAB_ICON: Record<keyof MainTabParamList, { focused: keyof typeof Ionicons.glyphMap; default: keyof typeof Ionicons.glyphMap }> = {
  Home: { focused: 'home', default: 'home-outline' },
  RecentTasks: { focused: 'time', default: 'time-outline' },
  Premium: { focused: 'diamond', default: 'diamond-outline' },
  Settings: { focused: 'settings', default: 'settings-outline' },
};

export const MainTabNavigator: React.FC = () => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  // Bottom inset: iOS uses home indicator, Android uses nav bar height
  const bottomInset = Platform.OS === 'ios' ? Math.max(insets.bottom, 20) : insets.bottom;
  const tabBarHeight = Platform.OS === 'ios' ? 49 + bottomInset : 56 + bottomInset;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused, size }) => {
          const icons = TAB_ICON[route.name];
          const iconName = focused ? icons.focused : icons.default;
          return (
            <Ionicons
              name={iconName}
              size={size}
              color={focused ? colors.tabActive : colors.tabInactive}
            />
          );
        },
        tabBarActiveTintColor: colors.tabActive,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.navBackground,
          borderTopColor: colors.navBorder,
          borderTopWidth: 1,
          paddingBottom: bottomInset + 4,
          paddingTop: 8,
          height: tabBarHeight,
        },
        tabBarLabelStyle: {
          fontSize: fontSize.tiny,
          fontWeight: fontWeight.medium,
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ tabBarLabel: '홈' }} />
      <Tab.Screen name="RecentTasks" component={RecentTasksScreen} options={{ tabBarLabel: '최근' }} />
      <Tab.Screen name="Premium" component={PremiumScreen} options={{ tabBarLabel: '프리미엄' }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ tabBarLabel: '설정' }} />
    </Tab.Navigator>
  );
};
