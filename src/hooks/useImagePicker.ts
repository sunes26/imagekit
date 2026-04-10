import { useState, useCallback } from 'react';
import { Linking } from 'react-native';
import { ensureMediaPickerPermission } from '../utils/permissions';
import { pickImage as pickImageService, type PickedImage } from '../services/fileService';
import { useModal } from './useModal';
import type { AppModalProps } from '../components/ui/AppModal';

interface UseImagePickerResult {
  pickImage: () => Promise<PickedImage | null>;
  image: PickedImage | null;
  isLoading: boolean;
  error: string | null;
  clearImage: () => void;
  /** Spread into <AppModal> to show permission-denied confirm dialog */
  pickerModalProps: Omit<AppModalProps, 'onClose'>;
  hidePickerModal: () => void;
}

export function useImagePicker(): UseImagePickerResult {
  const [image, setImage] = useState<PickedImage | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showConfirm, hideModal, modalProps } = useModal();

  const pickImage = useCallback(async (): Promise<PickedImage | null> => {
    setIsLoading(true);
    setError(null);

    try {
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

      const picked = await pickImageService();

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
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [showConfirm]);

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
