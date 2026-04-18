import React, { useState, useCallback } from 'react';
import { AdBanner } from '../../components/ads/AdBanner';
import { AD_UNIT_IDS } from '../../constants/adUnitIds';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../hooks/useTheme';
import { useModal } from '../../hooks/useModal';
import { AppModal } from '../../components/ui/AppModal';
import { useImagePicker } from '../../hooks/useImagePicker';
import { useProcessing } from '../../hooks/useProcessing';
import { useAppStore } from '../../store/useAppStore';
import { Card } from '../../components/ui/Card';
import { GradientButton } from '../../components/ui/GradientButton';
import { BatchSelector } from '../../components/tools/BatchSelector';
import { spacing, borderRadius, fontSize, fontWeight } from '../../theme';
import { formatFileSize } from '../../utils/formatting';
import {
  getFileInfo,
  pickMultipleImages,
  UnsupportedFileTypeError,
} from '../../services/fileService';
import { estimateCompressedSize } from '../../services/imageProcessor';
import { checkPremiumAccess } from '../../utils/premiumGate';
import { PremiumGateModal } from '../../components/ui/PremiumGateModal';
import { IMAGE_MIME_TYPES } from '../../constants/mimeTypes';

export const ImageCompressScreen: React.FC = () => {
  const { colors } = useTheme();
  const { showInfo, showError, showSuccess, hideModal, modalProps } = useModal();
  const navigation = useNavigation();
  const { pickImage, image, isLoading: isPicking, pickerModalProps, hidePickerModal } = useImagePicker();
  const { process, isProcessing } = useProcessing();
  const isPremium = useAppStore((s) => s.isPremium);

  const [quality, setQuality] = useState(70);
  const [fileSize, setFileSize] = useState<number>(0);

  // Batch mode state
  const [batchMode, setBatchMode] = useState(false);
  const [batchImages, setBatchImages] = useState<readonly string[]>([]);
  const [batchProgress, setBatchProgress] = useState<number>(0);
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  const [showPremiumModal, setShowPremiumModal] = useState(false);

  const estimatedSize = fileSize > 0
    ? estimateCompressedSize(fileSize, quality / 100)
    : 0;
  const savedBytes = fileSize - estimatedSize;
  const savedPct = fileSize > 0 ? Math.round((savedBytes / fileSize) * 100) : 0;

  const handlePickImage = async () => {
    const picked = await pickImage({ mimeTypes: IMAGE_MIME_TYPES });
    if (picked) {
      const info = await getFileInfo(picked.uri);
      setFileSize(info.size);
    }
  };

  const handleCompress = async () => {
    if (!image) {
      showInfo('알림', '먼저 이미지를 선택해주세요.');
      return;
    }

    navigation.navigate('Loading', {
      taskType: '이미지 압축',
      fileName: image.fileName,
      inputUri: image.uri,
      inputSize: fileSize,
    });

    const outputUri = await process('compress', image.uri, { quality });

    if (outputUri) {
      const outputInfo = await getFileInfo(outputUri);
      navigation.navigate('Result', {
        outputUri,
        inputUri: image.uri,
        outputFormat: 'JPG',
        inputSize: fileSize,
        outputSize: outputInfo.size,
        fileName: image.fileName,
      });
    }
  };

  const handleBatchToggle = useCallback(() => {
    if (!batchMode) {
      const access = checkPremiumAccess(isPremium, 'batch');
      if (!access.allowed) {
        setShowPremiumModal(true);
        return;
      }
      setBatchMode(true);
    } else {
      setBatchMode(false);
      setBatchImages([]);
      setBatchProgress(0);
    }
  }, [batchMode, isPremium]);

  const handleBatchAdd = useCallback(async () => {
    try {
      const picked = await pickMultipleImages({ mimeTypes: IMAGE_MIME_TYPES });
      if (picked.length > 0) {
        const newUris = picked.map((p) => p.uri);
        setBatchImages((prev) => [...prev, ...newUris].slice(0, 20));
      }
    } catch (err: unknown) {
      if (err instanceof UnsupportedFileTypeError) {
        showError('지원하지 않는 파일', err.message);
      } else {
        const message = err instanceof Error ? err.message : '파일을 불러오는데 실패했습니다.';
        showError('오류', message);
      }
    }
  }, [showError]);

  const handleBatchRemove = useCallback((index: number) => {
    setBatchImages((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleBatchCompress = useCallback(async () => {
    if (batchImages.length === 0) {
      showInfo('알림', '먼저 이미지를 선택해주세요.');
      return;
    }

    setIsBatchProcessing(true);
    setBatchProgress(0);

    let successCount = 0;

    try {
      for (let i = 0; i < batchImages.length; i++) {
        setBatchProgress(i / batchImages.length);

        const outputUri = await process('compress', batchImages[i], { quality });

        if (outputUri) {
          successCount += 1;
        }
      }

      setBatchProgress(1);
      showSuccess('배치 압축 완료', `${successCount}/${batchImages.length}개 이미지가 압축되었습니다.`);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : '배치 압축 중 오류가 발생했습니다.';
      showError('오류', message);
    } finally {
      setIsBatchProcessing(false);
    }
  }, [batchImages, quality, process, showInfo, showSuccess, showError]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>이미지 압축</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Upload / Batch selector */}
        {batchMode ? (
          <BatchSelector
            images={batchImages}
            onAdd={handleBatchAdd}
            onRemove={handleBatchRemove}
            maxCount={20}
            disabled={isBatchProcessing}
          />
        ) : (
          <TouchableOpacity
            style={[styles.upload, { borderColor: colors.border, backgroundColor: colors.card }]}
            activeOpacity={0.7}
            onPress={handlePickImage}
            disabled={isPicking}
          >
            {image ? (
              <>
                <Image
                  source={{ uri: image.uri }}
                  style={styles.previewImage}
                  resizeMode="contain"
                />
                <Text style={[styles.uploadTitle, { color: colors.text }]}>
                  {image.fileName}
                </Text>
                <Text style={[styles.uploadSub, { color: colors.textDim }]}>
                  {image.width} x {image.height} · {formatFileSize(fileSize)}
                </Text>
              </>
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={40} color={colors.accent} />
                <Text style={[styles.uploadTitle, { color: colors.text }]}>
                  {isPicking ? '이미지 불러오는 중...' : '이미지를 탭하여 업로드'}
                </Text>
                <Text style={[styles.uploadSub, { color: colors.textDim }]}>
                  JPG · PNG · WEBP 지원
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* Quality slider */}
        <View style={styles.qualityRow}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>압축 품질</Text>
          <Text style={[styles.qualityVal, { color: colors.accent }]}>{quality}%</Text>
        </View>
        <View style={[styles.sliderTrack, { backgroundColor: colors.slider }]}>
          <View
            style={[styles.sliderFill, { width: `${quality}%`, backgroundColor: colors.accent }]}
          />
        </View>
        <View style={styles.sliderLabels}>
          <TouchableOpacity onPress={() => setQuality(Math.max(10, quality - 10))}>
            <Ionicons name="remove-circle-outline" size={22} color={colors.textDim} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setQuality(Math.min(100, quality + 10))}>
            <Ionicons name="add-circle-outline" size={22} color={colors.textDim} />
          </TouchableOpacity>
        </View>

        {/* Estimate (single mode only) */}
        {!batchMode && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>예상 결과</Text>
            <Card style={styles.estimateCard}>
              {/* Original */}
              <View style={styles.barRow}>
                <Text style={[styles.barLabel, { color: colors.textSecondary }]}>원본</Text>
                <View style={[styles.barTrack, { backgroundColor: colors.slider }]}>
                  <View style={[styles.barFill, { width: '100%', backgroundColor: colors.textDim }]} />
                </View>
                <Text style={[styles.barVal, { color: colors.text }]}>
                  {fileSize > 0 ? formatFileSize(fileSize) : '- MB'}
                </Text>
              </View>
              {/* Compressed */}
              <View style={styles.barRow}>
                <Text style={[styles.barLabel, { color: colors.textSecondary }]}>압축</Text>
                <View style={[styles.barTrack, { backgroundColor: colors.slider }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: fileSize > 0 ? `${(estimatedSize / fileSize) * 100}%` : '0%',
                        backgroundColor: colors.accent,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.barVal, { color: colors.text }]}>
                  {fileSize > 0 ? formatFileSize(estimatedSize) : '- MB'}
                </Text>
              </View>

              <Text style={[styles.savedText, { color: colors.success }]}>
                {fileSize > 0
                  ? `약 ${savedPct}% 절약 (-${formatFileSize(savedBytes)})`
                  : '이미지를 선택하면 예상 결과를 확인할 수 있습니다'}
              </Text>
            </Card>
          </>
        )}

        {/* Batch PRO toggle */}
        <TouchableOpacity onPress={handleBatchToggle} activeOpacity={0.7}>
          <Card style={styles.toggleCard}>
            <View style={styles.toggleRow}>
              <View style={styles.toggleLeft}>
                <Ionicons name="layers" size={20} color={colors.accent} />
                <Text style={[styles.toggleLabel, { color: colors.text }]}>배치 처리</Text>
              </View>
              {batchMode ? (
                <View style={[styles.activeBadge, { backgroundColor: colors.accent }]}>
                  <Text style={styles.activeBadgeText}>ON</Text>
                </View>
              ) : (
                <View style={[styles.proBadge, { backgroundColor: colors.accentLight }]}>
                  <Text style={[styles.proText, { color: colors.accent }]}>PRO</Text>
                </View>
              )}
            </View>
          </Card>
        </TouchableOpacity>

        {/* Batch progress */}
        {batchMode && isBatchProcessing && (
          <View style={styles.batchProgressWrap}>
            <View style={[styles.batchProgressTrack, { backgroundColor: colors.slider }]}>
              <View
                style={[
                  styles.batchProgressFill,
                  {
                    width: `${Math.round(batchProgress * 100)}%`,
                    backgroundColor: colors.accent,
                  },
                ]}
              />
            </View>
            <Text style={[styles.batchProgressText, { color: colors.textSecondary }]}>
              {Math.round(batchProgress * 100)}% 완료
            </Text>
          </View>
        )}

        {/* CTA */}
        <GradientButton
          title={batchMode ? '배치 압축 시작' : '압축 시작'}
          onPress={batchMode ? handleBatchCompress : handleCompress}
          style={styles.cta}
          disabled={batchMode ? batchImages.length === 0 || isBatchProcessing : !image || isProcessing}
          loading={batchMode ? isBatchProcessing : isProcessing}
          icon={<Ionicons name="contract" size={18} color="#FFF" />}
        />

        <AdBanner adUnitId={AD_UNIT_IDS.toolBanner} />
      </ScrollView>

      <PremiumGateModal
        visible={showPremiumModal}
        feature="batch"
        onClose={() => setShowPremiumModal(false)}
        onUpgrade={() => (navigation as any).navigate('Main', { screen: 'Premium' })}
      />
      <AppModal {...modalProps} onClose={hideModal} />
      <AppModal {...pickerModalProps} onClose={hidePickerModal} />
    </SafeAreaView>
  );
};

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
  },
  uploadTitle: { fontSize: fontSize.body, fontWeight: fontWeight.semiBold },
  uploadSub: { fontSize: fontSize.caption },
  previewImage: {
    width: '80%',
    height: 150,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },

  sectionTitle: { fontSize: fontSize.body, fontWeight: fontWeight.semiBold, marginBottom: spacing.sm },

  qualityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  qualityVal: { fontSize: fontSize.body, fontWeight: fontWeight.bold },

  sliderTrack: { height: 6, borderRadius: 3, marginBottom: spacing.xs },
  sliderFill: { height: 6, borderRadius: 3 },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },

  estimateCard: { marginBottom: spacing.lg },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  barLabel: { fontSize: fontSize.caption, width: 30 },
  barTrack: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden' },
  barFill: { height: 10, borderRadius: 5 },
  barVal: { fontSize: fontSize.caption, fontWeight: fontWeight.semiBold, width: 60, textAlign: 'right' },

  savedText: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.semiBold, marginTop: spacing.xs },

  toggleCard: { marginBottom: spacing.sm },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toggleLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  toggleLabel: { fontSize: fontSize.body },

  proBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  proText: { fontSize: fontSize.tiny, fontWeight: fontWeight.bold },

  activeBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  activeBadgeText: {
    fontSize: fontSize.tiny,
    fontWeight: fontWeight.bold,
    color: '#FFF',
  },

  batchProgressWrap: {
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  batchProgressTrack: {
    height: 6,
    borderRadius: 3,
    marginBottom: spacing.xs,
  },
  batchProgressFill: {
    height: 6,
    borderRadius: 3,
  },
  batchProgressText: {
    fontSize: fontSize.caption,
    textAlign: 'center',
  },

  cta: { marginBottom: spacing.lg },

  ad: {
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  adText: { fontSize: fontSize.caption },
});
