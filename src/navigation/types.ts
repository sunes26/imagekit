import type { NavigatorScreenParams } from '@react-navigation/native';

// ── Tool Stack ──────────────────────────────────────────────
export type ToolStackParamList = {
  FormatConvert: undefined;
  AiUpscale: undefined;
  ImageEdit: undefined;
  ImageCompress: undefined;
  PdfConvert: undefined;
  ExifRemove: undefined;
};

// ── Main Tabs ───────────────────────────────────────────────
export type MainTabParamList = {
  Home: undefined;
  RecentTasks: undefined;
  Premium: undefined;
  Settings: undefined;
};

// ── Root Stack ──────────────────────────────────────────────
export type RootStackParamList = {
  Onboarding: undefined;
  Main: NavigatorScreenParams<MainTabParamList>;
  Loading: {
    taskType?: string;
    fileName?: string;
    inputUri?: string;
    outputFormat?: string;
    inputSize?: number;
  } | undefined;
  Result: {
    taskId?: string;
    outputUri?: string;
    inputUri?: string;
    outputFormat?: string;
    inputSize?: number;
    outputSize?: number;
    fileName?: string;
    inputWidth?: number;
    inputHeight?: number;
    outputWidth?: number;
    outputHeight?: number;
    /**
     * Controls how the result preview is rendered on the ResultScreen.
     * - `image` (default): static image via <Image>
     * - `gif`: animated GIF via <Image> (Android Fresco renders animation)
     * - `video`: MP4 placeholder card (no inline playback)
     */
    mediaType?: 'image' | 'gif' | 'video';
  } | undefined;
  Error: {
    fileName?: string;
    errorCode?: string;
    operation?: string;
    message?: string;
  } | undefined;
  // Auth
  Login: undefined;
  SignUp: undefined;
  // Tool screens (presented as modals / pushes from Home)
  FormatConvert: undefined;
  AiUpscale: undefined;
  ImageEdit: undefined;
  ImageCompress: undefined;
  PdfConvert: undefined;
  ExifRemove: undefined;
  GifConvert: undefined;
  BackgroundRemove: undefined;
  // Legal
  Terms: undefined;
  Privacy: undefined;
};

// Helper for useNavigation typing
declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
