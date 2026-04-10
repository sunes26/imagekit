import { useState, useCallback } from 'react';
import type { ModalType, AppModalProps } from '../components/ui/AppModal';

export interface ShowModalOptions {
  type?: ModalType;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
}

interface ModalState extends Omit<AppModalProps, 'onClose'> {
  visible: boolean;
}

const DEFAULT_STATE: ModalState = {
  visible: false,
  type: 'info',
  title: '',
  message: '',
  confirmLabel: '확인',
  cancelLabel: '취소',
};

/**
 * Hook for managing a local AppModal instance.
 *
 * Usage:
 * ```tsx
 * const { showModal, hideModal, modalProps } = useModal();
 *
 * // Show a success alert
 * showModal({ type: 'success', title: '저장 완료', message: '갤러리에 저장되었습니다.' });
 *
 * // In JSX
 * <AppModal {...modalProps} onClose={hideModal} />
 * ```
 */
export function useModal() {
  const [state, setState] = useState<ModalState>(DEFAULT_STATE);

  const showModal = useCallback((options: ShowModalOptions) => {
    setState({
      visible: true,
      type: options.type ?? 'info',
      title: options.title,
      message: options.message,
      confirmLabel: options.confirmLabel ?? '확인',
      cancelLabel: options.cancelLabel ?? '취소',
      onConfirm: options.onConfirm,
      onCancel: options.onCancel,
    });
  }, []);

  const hideModal = useCallback(() => {
    setState((prev) => ({ ...prev, visible: false }));
  }, []);

  // Convenience helpers
  const showSuccess = useCallback((title: string, message: string, onConfirm?: () => void) => {
    showModal({ type: 'success', title, message, onConfirm });
  }, [showModal]);

  const showError = useCallback((title: string, message: string) => {
    showModal({ type: 'error', title, message });
  }, [showModal]);

  const showInfo = useCallback((title: string, message: string) => {
    showModal({ type: 'info', title, message });
  }, [showModal]);

  const showWarning = useCallback((title: string, message: string, confirmLabel?: string, onConfirm?: () => void) => {
    showModal({ type: 'warning', title, message, confirmLabel, onConfirm });
  }, [showModal]);

  const showConfirm = useCallback((
    title: string,
    message: string,
    options?: { confirmLabel?: string; cancelLabel?: string; onConfirm?: () => void; onCancel?: () => void },
  ) => {
    showModal({
      type: 'confirm',
      title,
      message,
      confirmLabel: options?.confirmLabel ?? '확인',
      cancelLabel: options?.cancelLabel ?? '취소',
      onConfirm: options?.onConfirm,
      onCancel: options?.onCancel,
    });
  }, [showModal]);

  const modalProps: Omit<AppModalProps, 'onClose'> = {
    visible: state.visible,
    type: state.type,
    title: state.title,
    message: state.message,
    confirmLabel: state.confirmLabel,
    cancelLabel: state.cancelLabel,
    onConfirm: state.onConfirm ?? hideModal,
    onCancel: state.onCancel ?? hideModal,
  };

  return {
    showModal,
    hideModal,
    showSuccess,
    showError,
    showInfo,
    showWarning,
    showConfirm,
    modalProps,
  };
}
