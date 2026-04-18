import { useState, useCallback } from 'react';
import { Linking } from 'react-native';
import { ensureMediaPickerPermission } from '../utils/permissions';
import {
  pickImage as pickImageService,
  UnsupportedFileTypeError,
  type PickedImage,
  type PickImageOptions,
} from '../services/fileService';
import { useModal } from './useModal';
import type { AppModalProps } from '../components/ui/AppModal';

interface UseImagePickerOptions {
  /**
   * Restrict the picker to these MIME types. When provided, the hook uses
   * `expo-document-picker` under the hood so the system file browser only
   * shows files matching these types.
   */
  mimeTypes?: readonly string[];
}

interface UseImagePickerResult {
  pickImage: (overrideOptions?: PickImageOptions) => Promise<PickedImage | null>;
  image: PickedImage | null;
  isLoading: boolean;
  error: string | null;
  clearImage: () => void;
  /** Spread into <AppModal> to show permission-denied confirm dialog */
  pickerModalProps: Omit<AppModalProps, 'onClose'>;
  hidePickerModal: () => void;
}

export function useImagePicker(hookOptions?: UseImagePickerOptions): UseImagePickerResult {
  const [image, setImage] = useState<PickedImage | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showConfirm, showError, hideModal, modalProps } = useModal();
  const hookMimeTypes = hookOptions?.mimeTypes;

  const pickImage = useCallback(
    async (overrideOptions?: PickImageOptions): Promise<PickedImage | null> => {
      setIsLoading(true);
      setError(null);

      try {
        const mimeTypes = overrideOptions?.mimeTypes ?? hookMimeTypes;
        const usingDocumentPicker = mimeTypes !== undefined && mimeTypes.length > 0;

        // Gallery permission is only required for expo-image-picker. The
        // document picker uses SAF/Files which doesn't need media-library
        // permission.
        if (!usingDocumentPicker) {
          const hasPermission = await ensureMediaPickerPermission();

          if (!hasPermission) {
            showConfirm(
              '권한 필요',
              '이미지를 선택하려면 미디어 라이브러리 접근 권한이 필요합니다. 설정에서 권한을 허용해주세요.',
              {
                confirmLabel: '설정 열기',
                cancelLabel: '취소',
                onConfirm: () => Linking.openSettings(),
              },
            );
            setError('미디어 라이브러리 접근 권한이 거부되었습니다.');
            return null;
          }
        }

        const picked = await pickImageService(
          mimeTypes ? { mimeTypes } : undefined,
        );

        if (picked === null) {
          // User cancelled — not an error
          return null;
        }

        setImage(picked);
        return picked;
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : '이미지를 불러오는데 실패했습니다.';
        setError(message);

        // Unsupported file type → show a user-facing modal so the user
        // understands why their selection was rejected. Other errors fall
        // through to `error` state for the caller to handle.
        if (err instanceof UnsupportedFileTypeError) {
          showError('지원하지 않는 파일', message);
        }

        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [showConfirm, showError, hookMimeTypes],
  );

  const clearImage = useCallback(() => {
    setImage(null);
    setError(null);
  }, []);

  return {
    pickImage,
    image,
    isLoading,
    error,
    clearImage,
    pickerModalProps: modalProps,
    hidePickerModal: hideModal,
  };
}
