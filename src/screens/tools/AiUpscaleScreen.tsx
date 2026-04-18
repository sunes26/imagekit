import React, { useState, useMemo } from 'react';
import { AdBanner } from '../../components/ads/AdBanner';
import { AD_UNIT_IDS } from '../../constants/adUnitIds';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../../hooks/useTheme';
import { useModal } from '../../hooks/useModal';
import { AppModal } from '../../components/ui/AppModal';
import { useImagePicker } from '../../hooks/useImagePicker';
import { useProcessing } from '../../hooks/useProcessing';
import { useAppStore } from '../../store/useAppStore';
import { canUpscale, getUpscaleInfo, type UpscaleScale } from '../../services/aiUpscaler';
import { getFileInfo } from '../../services/fileService';
import { IMAGE_MIME_TYPES } from '../../constants/mimeTypes';
import { Card } from '../../components/ui/Card';
import { GradientButton } from '../../components/ui/GradientButton';
import { spacing, borderRadius, fontSize, fontWeight } from '../../theme';
import type { RootStackParamList } from '../../navigation/types';

type Scale = UpscaleScale;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const FREE_DAILY_LIMIT = 3;

export const AiUpscaleScreen: React.FC = () => {
  const { colors } = useTheme();
  const { showInfo, showError, showModal, hideModal, modalProps } = useModal();
  const navigation = useNavigation<NavigationProp>();

  const { pickImage, image, clearImage, pickerModalProps, hidePickerModal } = useImagePicker();
  const { process, isProcessing, currentStep, progress } = useProcessing();

  const isPremium = useAppStore((s) => s.isPremium);
  const dailyUpscaleCount = useAppStore((s) => s.dailyUpscaleCount);
  const incrementUpscaleCount = useAppStore((s) => s.incrementUpscaleCount);

  const [scale, setScale] = useState<Scale>(2);

  const upscaleInfo = useMemo(() => {
    if (!image) return null;
    return getUpscaleInfo(image.width, image.height, scale);
  }, [image, scale]);

  const inputResText = image
    ? `${image.width} x ${image.height}`
    : '- x -';

  const outputResText = upscaleInfo
    ? `${upscaleInfo.outputWidth} x ${upscaleInfo.outputHeight}`
    : '- x -';

  const usageText = isPremium
    ? '무제한'
    : `오늘 ${dailyUpscaleCount}/${FREE_DAILY_LIMIT}회 사용`;

  // ── Handlers ────────────────────────────────────────────────

  const handlePickImage = async () => {
    clearImage();
    await pickImage({ mimeTypes: IMAGE_MIME_TYPES });
  };

  const handleStartUpscale = async () => {
    if (!image) {
      showInfo('알림', '먼저 이미지를 선택해주세요.');
      return;
    }

    if (!canUpscale(isPremium, dailyUpscaleCount)) {
      showModal({
        type: 'confirm',
        title: '사용 제한',
        message: '일일 무료 사용 횟수를 초과했습니다. 프리미엄으로 업그레이드하세요.',
        confirmLabel: '프리미엄 보기',
        cancelLabel: '닫기',
        onConfirm: () => {
          hideModal();
          navigation.navigate('Main', { screen: 'Premium' });
        },
        onCancel: hideModal,
      });
      return;
    }

    try {
      const outputUri = await process('upscale', image.uri, { scale });

      if (outputUri === null) return;

      incrementUpscaleCount();

      const outputFileInfo = await getFileInfo(outputUri);
      const inputFileInfo = await getFileInfo(image.uri);

      const info = getUpscaleInfo(image.width, image.height, scale);

      navigation.navigate('Result', {
        inputUri: image.uri,
        outputUri,
        inputSize: inputFileInfo.size,
        outputSize: outputFileInfo.size,
        fileName: image.fileName,
        inputWidth: info.inputWidth,
        inputHeight: info.inputHeight,
        outputWidth: info.outputWidth,
        outputHeight: info.outputHeight,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : '업스케일 처리에 실패했습니다.';
      showError('오류', message);
    }
  };

  // ── Render ──────────────────────────────────────────────────

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>AI 업스케일</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Upload / Preview */}
        <TouchableOpacity
          style={[styles.upload, { borderColor: colors.border, backgroundColor: colors.card }]}
          activeOpacity={0.7}
          onPress={handlePickImage}
          disabled={isProcessing}
        >
          {image ? (
            <View style={styles.previewContainer}>
              <Image
                source={{ uri: image.uri }}
                style={styles.preview}
                resizeMode="contain"
              />
              <Text style={[styles.previewDimText, { color: colors.textDim }]}>
                {image.width} x {image.height} | {image.fileName}
              </Text>
            </View>
          ) : (
            <>
              <Ionicons name="cloud-upload-outline" size={40} color={colors.accent} />
              <Text style={[styles.uploadTitle, { color: colors.text }]}>
                이미지를 탭하여 업로드
              </Text>
              <Text style={[styles.uploadSub, { color: colors.textDim }]}>
                JPG · PNG · WEBP 지원
              </Text>
            </>
          )}
        </TouchableOpacity>

        {/* Scale toggle */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>확대 배율</Text>
        <View style={styles.scaleRow}>
          {([2, 4] as Scale[]).map((s) => {
            const active = scale === s;
            return (
              <TouchableOpacity
                key={s}
                onPress={() => setScale(s)}
                disabled={isProcessing}
                style={[
                  styles.scaleBtn,
                  {
                    backgroundColor: active ? colors.accent : colors.card,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  style={[styles.scaleBtnText, { color: active ? '#FFF' : colors.textSecondary }]}
                >
                  x{s}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Resolution info */}
        <Card style={styles.infoCard}>
          <View style={styles.infoRow}>
            <View style={styles.infoCol}>
              <Text style={[styles.infoLabel, { color: colors.textDim }]}>입력 해상도</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>{inputResText}</Text>
            </View>
            <Ionicons name="arrow-forward" size={20} color={colors.accent} />
            <View style={styles.infoCol}>
              <Text style={[styles.infoLabel, { color: colors.textDim }]}>
                출력 해상도 (예상)
              </Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>{outputResText}</Text>
            </View>
          </View>
        </Card>

        {/* Usage counter */}
        <Card style={styles.infoCard}>
          <View style={styles.usageRow}>
            <Ionicons
              name={isPremium ? 'diamond' : 'time-outline'}
              size={18}
              color={colors.accent}
            />
            <Text style={[styles.usageText, { color: colors.textSecondary }]}>
              일일 사용량: {usageText}
            </Text>
          </View>
        </Card>

        {/* AI model info */}
        <Card style={styles.infoCard}>
          <View style={styles.aiRow}>
            <Ionicons name="sparkles" size={18} color={colors.accent} />
            <Text style={[styles.aiText, { color: colors.textSecondary }]}>
              온디바이스 AI 모델을 사용하여 이미지 품질을 향상시킵니다. 처리 시간은 이미지 크기에
              따라 다릅니다.
            </Text>
          </View>
        </Card>

        {/* Processing indicator */}
        {isProcessing && (
          <Card style={styles.infoCard}>
            <View style={styles.processingRow}>
              <ActivityIndicator size="small" color={colors.accent} />
              <View style={styles.processingTextCol}>
                <Text style={[styles.processingStep, { color: colors.text }]}>
                  {currentStep}
                </Text>
                <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        backgroundColor: colors.accent,
                        width: `${Math.round(progress * 100)}%`,
                      },
                    ]}
                  />
                </View>
              </View>
            </View>
          </Card>
        )}

        {/* CTA */}
        <GradientButton
          title="업스케일 시작"
          onPress={handleStartUpscale}
          disabled={!image || isProcessing}
          loading={isProcessing}
          style={styles.cta}
          icon={<Ionicons name="sparkles" size={18} color="#FFF" />}
        />

        <AdBanner adUnitId={AD_UNIT_IDS.toolBanner} />
      </ScrollView>
      <AppModal {...modalProps} onClose={hideModal} />
      <AppModal {...pickerModalProps} onClose={hidePickerModal} />
    </SafeAreaView>
  );
};

// ── Styles ──────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  headerTitle: { fontSize: fontSize.h3, fontWeight: fontWeight.bold },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },

  upload: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
    marginBottom: spacing.lg,
    overflow: 'hidden',
  },
  uploadTitle: { fontSize: fontSize.body, fontWeight: fontWeight.semiBold },
  uploadSub: { fontSize: fontSize.caption },

  previewContainer: {
    alignItems: 'center',
    width: '100%',
    gap: spacing.sm,
  },
  preview: {
    width: '90%',
    height: 200,
    borderRadius: borderRadius.md,
  },
  previewDimText: { fontSize: fontSize.caption },

  sectionTitle: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.semiBold,
    marginBottom: spacing.sm,
  },

  scaleRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  scaleBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  scaleBtnText: { fontSize: fontSize.h3, fontWeight: fontWeight.bold },

  infoCard: { marginBottom: spacing.sm },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoCol: { alignItems: 'center', flex: 1 },
  infoLabel: { fontSize: fontSize.caption, marginBottom: spacing.xs },
  infoValue: { fontSize: fontSize.body, fontWeight: fontWeight.semiBold },

  usageRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  usageText: { fontSize: fontSize.bodySmall },

  aiRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  aiText: { flex: 1, fontSize: fontSize.bodySmall, lineHeight: 20 },

  processingRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  processingTextCol: { flex: 1, gap: spacing.xs },
  processingStep: { fontSize: fontSize.bodySmall },
  progressBar: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },

  cta: { marginTop: spacing.md, marginBottom: spacing.lg },

  ad: {
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  adText: { fontSize: fontSize.caption },
});
