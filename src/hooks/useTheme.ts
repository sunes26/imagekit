import { useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import { getColors, ThemeColors } from '../theme/colors';

interface ThemeResult {
  colors: ThemeColors;
  isDark: boolean;
  toggle: () => void;
}

export const useTheme = (): ThemeResult => {
  const themeMode = useAppStore((s) => s.themeMode);
  const toggleTheme = useAppStore((s) => s.toggleTheme);

  const colors = useMemo(() => getColors(themeMode), [themeMode]);

  return {
    colors,
    isDark: themeMode === 'dark',
    toggle: toggleTheme,
  };
};
