export const darkColors = {
  background: '#0D0D1A',
  surface: '#1A1A29',
  card: '#1A1A29',
  border: '#2E2E40',
  text: '#FFFFFF',
  textSecondary: '#B3B3BF',
  textDim: '#808088',
  accent: '#7340FF',
  accentEnd: '#A65AFF',
  accentLight: 'rgba(115, 64, 255, 0.15)',
  success: '#4CAF50',
  error: '#FF5252',
  warning: '#FFC107',
  navBackground: '#0F0F1A',
  navBorder: '#1A1A29',
  statusBar: 'light' as const,
  tabActive: '#7340FF',
  tabInactive: '#808088',
  toggleTrack: '#262636',
  toggleTrackActive: '#7340FF',
  slider: '#262636',
  inputBackground: '#1A1A29',
  placeholder: '#555560',
  overlay: 'rgba(0, 0, 0, 0.6)',
  shadow: '#000000',
  bannerAd: '#1A1A29',
};

export const lightColors = {
  background: '#F7F7FA',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  border: '#E5E5EA',
  text: '#14142B',
  textSecondary: '#5A5A66',
  textDim: '#9999A6',
  accent: '#7340FF',
  accentEnd: '#A65AFF',
  accentLight: 'rgba(115, 64, 255, 0.1)',
  success: '#4CAF50',
  error: '#FF5252',
  warning: '#FFC107',
  navBackground: '#FFFFFF',
  navBorder: '#E5E5EA',
  statusBar: 'dark' as const,
  tabActive: '#7340FF',
  tabInactive: '#9999A6',
  toggleTrack: '#EBEBEE',
  toggleTrackActive: '#7340FF',
  slider: '#EBEBEE',
  inputBackground: '#F0F0F5',
  placeholder: '#AEAEB2',
  overlay: 'rgba(0, 0, 0, 0.4)',
  shadow: '#00000020',
  bannerAd: '#F0F0F5',
};

interface ThemeColorsBase {
  background: string;
  surface: string;
  card: string;
  border: string;
  text: string;
  textSecondary: string;
  textDim: string;
  accent: string;
  accentEnd: string;
  accentLight: string;
  success: string;
  error: string;
  warning: string;
  navBackground: string;
  navBorder: string;
  statusBar: 'light' | 'dark';
  tabActive: string;
  tabInactive: string;
  toggleTrack: string;
  toggleTrackActive: string;
  slider: string;
  inputBackground: string;
  placeholder: string;
  overlay: string;
  shadow: string;
  bannerAd: string;
}

export type ThemeColors = ThemeColorsBase;

export const getColors = (mode: 'dark' | 'light'): ThemeColors =>
  mode === 'dark' ? darkColors : lightColors;
