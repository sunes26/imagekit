import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppUser } from '../services/authService';

export type ThemeMode = 'dark' | 'light';

export interface TaskRecord {
  id: string;
  type: 'convert' | 'compress' | 'upscale' | 'edit' | 'pdf' | 'exif';
  inputUri: string;
  outputUri: string;
  timestamp: number;
  inputSize: number;
  outputSize: number;
  inputFormat: string;
  outputFormat: string;
  status: 'success' | 'error';
}

export interface Settings {
  savePath: string;
  defaultQuality: number;
  removeExifByDefault: boolean;
  preserveOriginal: boolean;
  language: 'ko' | 'en';
  notificationsEnabled: boolean;
}

export interface ProcessingState {
  status: 'idle' | 'picking' | 'processing' | 'done' | 'error';
  progress: number;
  currentStep: string;
  inputUri: string | null;
  outputUri: string | null;
  error: string | null;
}

interface AppState {
  // Theme
  themeMode: ThemeMode;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;

  // Settings
  settings: Settings;
  updateSettings: (partial: Partial<Settings>) => void;

  // Premium
  isPremium: boolean;
  premiumPlan: 'free' | 'monthly' | 'lifetime';
  dailyUpscaleCount: number;
  setPremiumStatus: (isPremium: boolean, plan: 'free' | 'monthly' | 'lifetime') => void;
  incrementUpscaleCount: () => void;
  resetDailyCount: () => void;

  // Processing
  processing: ProcessingState;
  startProcessing: (inputUri: string) => void;
  updateProgress: (progress: number, step?: string) => void;
  completeProcessing: (outputUri: string) => void;
  failProcessing: (error: string) => void;
  resetProcessing: () => void;

  // Task History
  tasks: TaskRecord[];
  addTask: (task: TaskRecord) => void;
  removeTask: (id: string) => void;
  clearTasks: () => void;

  // User (Auth)
  user: AppUser | null;
  setUser: (user: AppUser | null) => void;

  // Auth 초기화 상태 (Firebase 첫 응답 여부 — 미영속)
  authInitialized: boolean;
  setAuthInitialized: (v: boolean) => void;

  // Onboarding
  hasOnboarded: boolean;
  setOnboarded: () => void;
}

const defaultSettings: Settings = {
  savePath: '/DCIM/ImageKit',
  defaultQuality: 90,
  removeExifByDefault: false,
  preserveOriginal: true,
  language: 'ko',
  notificationsEnabled: true,
};

const defaultProcessing: ProcessingState = {
  status: 'idle',
  progress: 0,
  currentStep: '',
  inputUri: null,
  outputUri: null,
  error: null,
};

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      // Theme
      themeMode: 'light',
      toggleTheme: () =>
        set((state) => ({
          themeMode: state.themeMode === 'dark' ? 'light' : 'dark',
        })),
      setThemeMode: (mode) => set({ themeMode: mode }),

      // Settings
      settings: defaultSettings,
      updateSettings: (partial) =>
        set((state) => ({
          settings: { ...state.settings, ...partial },
        })),

      // Premium
      isPremium: false,
      premiumPlan: 'free',
      dailyUpscaleCount: 0,
      setPremiumStatus: (isPremium, plan) => set({ isPremium, premiumPlan: plan }),
      incrementUpscaleCount: () =>
        set((state) => ({ dailyUpscaleCount: state.dailyUpscaleCount + 1 })),
      resetDailyCount: () => set({ dailyUpscaleCount: 0 }),

      // Processing
      processing: defaultProcessing,
      startProcessing: (inputUri) =>
        set({
          processing: {
            ...defaultProcessing,
            status: 'processing',
            inputUri,
          },
        }),
      updateProgress: (progress, step) =>
        set((state) => ({
          processing: {
            ...state.processing,
            progress,
            currentStep: step ?? state.processing.currentStep,
          },
        })),
      completeProcessing: (outputUri) =>
        set((state) => ({
          processing: {
            ...state.processing,
            status: 'done',
            progress: 1,
            outputUri,
          },
        })),
      failProcessing: (error) =>
        set((state) => ({
          processing: {
            ...state.processing,
            status: 'error',
            error,
          },
        })),
      resetProcessing: () => set({ processing: defaultProcessing }),

      // Task History
      tasks: [],
      addTask: (task) =>
        set((state) => ({
          tasks: [task, ...state.tasks].slice(0, 50),
        })),
      removeTask: (id) =>
        set((state) => ({
          tasks: state.tasks.filter((t) => t.id !== id),
        })),
      clearTasks: () => set({ tasks: [] }),

      // User (Auth)
      user: null,
      setUser: (user) => set({ user }),

      // Auth 초기화 (영속 안 함 — 앱 재시작 시 항상 false)
      authInitialized: false,
      setAuthInitialized: (v) => set({ authInitialized: v }),

      // Onboarding
      hasOnboarded: false,
      setOnboarded: () => set({ hasOnboarded: true }),
    }),
    {
      name: 'imagekit-store',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        themeMode: state.themeMode,
        settings: state.settings,
        isPremium: state.isPremium,
        premiumPlan: state.premiumPlan,
        dailyUpscaleCount: state.dailyUpscaleCount,
        tasks: state.tasks,
        hasOnboarded: state.hasOnboarded,
        user: state.user,
      }),
    }
  )
);
