import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../hooks/useTheme';
import { spacing, borderRadius, fontSize, fontWeight } from '../../theme';

// ── Types ─────────────────────────────────────────────────────

export type ModalType = 'success' | 'error' | 'info' | 'warning' | 'confirm';

export interface AppModalProps {
  visible: boolean;
  type?: ModalType;
  title: string;
  message: string;
  /** Primary button label. Default: '확인' */
  confirmLabel?: string;
  /** Secondary button label (confirm type only). Default: '취소' */
  cancelLabel?: string;
  /** Called when primary button is pressed */
  onConfirm?: () => void;
  /** Called when secondary button is pressed (confirm type) */
  onCancel?: () => void;
  /** Called when overlay / X button / '닫기' text is pressed */
  onClose: () => void;
}

// ── Theme config per type ──────────────────────────────────────

interface TypeConfig {
  gradStart: readonly [string, string];
  borderColor: string;
  iconChar: string;
  iconFontSize: number;
}

const TYPE_CONFIG: Record<ModalType, TypeConfig> = {
  success: {
    gradStart: ['#10B981', '#34D399'],
    borderColor: 'rgba(16, 185, 129, 0.35)',
    iconChar: '✓',
    iconFontSize: 24,
  },
  error: {
    gradStart: ['#EF4444', '#F87171'],
    borderColor: 'rgba(239, 68, 68, 0.35)',
    iconChar: '✕',
    iconFontSize: 22,
  },
  info: {
    gradStart: ['#7C3AED', '#A65AFF'],
    borderColor: 'rgba(124, 58, 237, 0.3)',
    iconChar: 'i',
    iconFontSize: 22,
  },
  warning: {
    gradStart: ['#F59E0B', '#FBBF24'],
    borderColor: 'rgba(245, 158, 11, 0.35)',
    iconChar: '!',
    iconFontSize: 22,
  },
  confirm: {
    gradStart: ['#7C3AED', '#06B6D4'],
    borderColor: 'rgba(124, 58, 237, 0.3)',
    iconChar: '?',
    iconFontSize: 22,
  },
};

// ── Component ─────────────────────────────────────────────────

export const AppModal: React.FC<AppModalProps> = ({
  visible,
  type = 'info',
  title,
  message,
  confirmLabel = '확인',
  cancelLabel = '취소',
  onConfirm,
  onCancel,
  onClose,
}) => {
  const { isDark } = useTheme();
  const cfg = TYPE_CONFIG[type];
  const isConfirm = type === 'confirm';

  const cardBg = isDark ? '#161622' : '#FFFFFF';
  const titleColor = isDark ? '#F8FAFC' : '#0F172A';
  const msgColor = '#64748B';
  const closeBtnColor = isDark ? '#64748B' : '#94A3B8';
  const dimissTextColor = isDark ? '#475569' : '#94A3B8';
  const cancelBtnBg = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)';
  const cancelBtnBorder = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)';
  const cancelBtnText = isDark ? '#94A3B8' : '#64748B';
  const dividerColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  const topGradEnd = isDark ? 'rgba(0,0,0,0)' : 'rgba(255,255,255,0)';

  const handleConfirm = () => {
    onConfirm ? onConfirm() : onClose();
  };

  const handleCancel = () => {
    onCancel ? onCancel() : onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={[styles.card, { backgroundColor: cardBg, borderColor: cfg.borderColor }]}>

              {/* Top gradient bar */}
              <LinearGradient
                colors={[cfg.gradStart[0] + '44', topGradEnd]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.topGradient}
              />

              {/* X close button */}
              <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                <Text style={[styles.closeBtnText, { color: closeBtnColor }]}>✕</Text>
              </TouchableOpacity>

              {/* Icon circle */}
              <View style={[styles.iconCircle, { backgroundColor: cfg.gradStart[0] + '30' }]}>
                <Text style={[styles.iconChar, { color: cfg.gradStart[0], fontSize: cfg.iconFontSize }]}>
                  {cfg.iconChar}
                </Text>
              </View>

              {/* Title */}
              <Text style={[styles.title, { color: titleColor }]}>{title}</Text>

              {/* Message */}
              <Text style={[styles.message, { color: msgColor }]}>{message}</Text>

              {/* Divider */}
              <View style={[styles.divider, { backgroundColor: dividerColor }]} />

              {/* Buttons */}
              {isConfirm ? (
                <View style={styles.btnRow}>
                  {/* Cancel (ghost) */}
                  <TouchableOpacity
                    onPress={handleCancel}
                    style={[
                      styles.cancelBtn,
                      { backgroundColor: cancelBtnBg, borderColor: cancelBtnBorder },
                    ]}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.cancelBtnText, { color: cancelBtnText }]}>
                      {cancelLabel}
                    </Text>
                  </TouchableOpacity>

                  {/* Confirm (gradient) */}
                  <TouchableOpacity
                    onPress={handleConfirm}
                    style={styles.confirmBtnWrapper}
                    activeOpacity={0.8}
                  >
                    <LinearGradient
                      colors={cfg.gradStart}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.gradientBtn}
                    >
                      <Text style={styles.gradientBtnText}>{confirmLabel}</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              ) : (
                <>
                  {/* Single CTA button */}
                  <TouchableOpacity
                    onPress={handleConfirm}
                    activeOpacity={0.8}
                    style={styles.singleBtnWrapper}
                  >
                    <LinearGradient
                      colors={cfg.gradStart}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.gradientBtn}
                    >
                      <Text style={styles.gradientBtnText}>{confirmLabel}</Text>
                    </LinearGradient>
                  </TouchableOpacity>

                  {/* Dismiss text */}
                  <TouchableOpacity onPress={onClose} style={styles.dismissBtn}>
                    <Text style={[styles.dismissText, { color: dimissTextColor }]}>닫기</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

// ── Styles ────────────────────────────────────────────────────

const CARD_WIDTH = 320;
const ICON_SIZE  = 56;
const TOP_H      = 72;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: CARD_WIDTH,
    borderRadius: borderRadius.xl,
    borderWidth: 1.5,
    overflow: 'hidden',
    paddingBottom: spacing.lg,
  },
  topGradient: {
    height: TOP_H,
    width: '100%',
  },
  closeBtn: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    zIndex: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 12,
    fontWeight: fontWeight.semiBold,
  },
  iconCircle: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_SIZE / 2,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -(ICON_SIZE / 2),
  },
  iconChar: {
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: ICON_SIZE,
  },
  title: {
    fontSize: fontSize.h2,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: spacing.sm + 2,
    marginHorizontal: spacing.lg,
  },
  message: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: spacing.xs + 2,
    marginHorizontal: spacing.lg,
  },
  divider: {
    height: 1,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md + 4,
    marginBottom: spacing.md,
  },

  // Single button layout
  singleBtnWrapper: {
    marginHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
  },
  dismissBtn: {
    alignSelf: 'center',
    marginTop: spacing.md,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  dismissText: {
    fontSize: 13,
    fontWeight: fontWeight.medium,
  },

  // Two-button (confirm) layout
  btnRow: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: fontSize.bodySmall,
    fontWeight: fontWeight.semiBold,
  },
  confirmBtnWrapper: {
    flex: 1,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
  },

  // Shared gradient button
  gradientBtn: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.md,
  },
  gradientBtnText: {
    color: '#FFFFFF',
    fontSize: fontSize.bodySmall,
    fontWeight: fontWeight.semiBold,
  },
});
