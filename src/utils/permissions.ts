import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import { Platform } from 'react-native';

export type PermissionStatus = 'granted' | 'denied' | 'undetermined';

export interface PermissionResult {
  granted: boolean;
  status: PermissionStatus;
  canAskAgain: boolean;
}

function mapStatus(
  rawStatus: ImagePicker.PermissionStatus | MediaLibrary.PermissionStatus,
): PermissionStatus {
  switch (rawStatus) {
    case 'granted':
      return 'granted';
    case 'denied':
      return 'denied';
    default:
      return 'undetermined';
  }
}

export async function requestMediaLibraryPermission(): Promise<PermissionResult> {
  const { status, canAskAgain } =
    await ImagePicker.requestMediaLibraryPermissionsAsync();

  return {
    granted: status === 'granted',
    status: mapStatus(status),
    canAskAgain,
  };
}

export async function checkMediaLibraryPermission(): Promise<PermissionResult> {
  const { status, canAskAgain } =
    await ImagePicker.getMediaLibraryPermissionsAsync();

  return {
    granted: status === 'granted',
    status: mapStatus(status),
    canAskAgain,
  };
}

export async function requestCameraPermission(): Promise<PermissionResult> {
  const { status, canAskAgain } =
    await ImagePicker.requestCameraPermissionsAsync();

  return {
    granted: status === 'granted',
    status: mapStatus(status),
    canAskAgain,
  };
}

export async function checkCameraPermission(): Promise<PermissionResult> {
  const { status, canAskAgain } =
    await ImagePicker.getCameraPermissionsAsync();

  return {
    granted: status === 'granted',
    status: mapStatus(status),
    canAskAgain,
  };
}

export async function requestSavePermission(): Promise<PermissionResult> {
  // Pass granularPermissions: ['photo'] to avoid requesting AUDIO permission,
  // which is not declared in Expo Go's AndroidManifest and causes a crash.
  const { status, canAskAgain } =
    await MediaLibrary.requestPermissionsAsync(false, ['photo']);

  return {
    granted: status === 'granted',
    status: mapStatus(status),
    canAskAgain,
  };
}

export async function ensureMediaPickerPermission(): Promise<boolean> {
  const check = await checkMediaLibraryPermission();
  if (check.granted) return true;

  const request = await requestMediaLibraryPermission();
  return request.granted;
}

export async function ensureSavePermission(): Promise<boolean> {
  try {
    // Pass granularPermissions: ['photo'] to avoid requesting AUDIO permission,
    // which is not declared in Expo Go's AndroidManifest.
    const { status } = await MediaLibrary.getPermissionsAsync(false, ['photo']);
    if (status === 'granted') return true;

    const request = await requestSavePermission();
    return request.granted;
  } catch {
    // Expo Go on Android 13+ blocks MediaLibrary permission checks entirely.
    // Return true so saveToGallery can attempt its own expo-sharing fallback.
    return true;
  }
}
