import React, { useState, useCallback } from 'react';
import { AdBanner } from '../../components/ads/AdBanner';
import { AD_UNIT_IDS } from '../../constants/adUnitIds';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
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
import { IMAGE_MIME_TYPES } from '../../constants/mimeTypes';
import { checkPremiumAccess } from '../../utils/premiumGate';
import { PremiumGateModal } from '../../components/ui/PremiumGateModal';
import type { ImageFormat } from '../../services/imageProcessor';

const INPUT_FORMATS = ['JPG', 'PNG', 'WEBP', 'HEIC'] as const;
const OUTPUT_FORMATS = ['PNG', 'JPG', 'WEBP'] as const;

export const FormatConvertScreen: React.FC = () => {
  const { colors } = useTheme();
  const { showInfo, showError, showSuccess, hideModal, modalProps } = useModal();
  const navigation = useNavigation();
  const { pickImage, image, isLoading: isPicking, pickerModalProps, hidePickerModal } = useImagePicker();
  const { process, isProcessing } = useProcessing();
  const isPremium = useAppStore((s) => s.isPremium);

  const [inputFormat, setInputFormat] = useState<string | null>(null);
  const [outputFormat, setOutputFormat] = useState<string>('PNG');
  const [quality, setQuality] = useState(90);
  const [removeExif, setRemoveExif] = useState(false);
  const [fileSize, setFileSize] = useState<number>(0);

  // Batch mode state
  const [batchMode, setBatchMode] = useState(false);
  const [batchImages, setBatchImages] = useState<readonly string[]>([]);
  const [batchProgress, setBatchProgress] = useState<number>(0);
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  const [showPremiumModal, setShowPremiumModal] = useState(false);

  const handlePickImage = async () => {
    const picked = await pickImage({ mimeTypes: IMAGE_MIME_TYPES });
    if (picked) {
      const info = await getFileInfo(picked.uri);
      setFileSize(info.size);

      const ext = picked.fileName.split('.').pop()?.toUpperCase() ?? '';
      const matchedFormat = INPUT_FORMATS.find((f) => f === ext || (f === 'JPG' && ext === 'JPEG'));
      if (matchedFormat) {
        setInputFormat(matchedFormat);
      }
    }
  };

  const handleConvert = async () => {
    if (!image) {
      showInfo('알림', '먼저 이미지를 선택해주세요.');
      return;
    }

    const targetFormat = outputFormat.toLowerCase() as ImageFormat;

    navigation.navigate('Loading', {
      taskType: '포맷 변환',
      fileName: image.fileName,
      inputUri: image.uri,
      outputFormat,
      inputSize: fileSize,
    });

    const outputUri = await process('convert', image.uri, {
      targetFormat,
      quality,
    });

    if (outputUri) {
      const outputInfo = await getFileInfo(outputUri);
      navigation.navigate('Result', {
        outputUri,
        inputUri: image.uri,
        outputFormat,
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
    // Document picker uses SAF on Android which doesn't need media-library
    // permission, so skip the permission gate entirely.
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

  const handleBatchConvert = useCallback(async () => {
    if (batchImages.length === 0) {
      showInfo('알림', '먼저 이미지를 선택해주세요.');
      return;
    }

    setIsBatchProcessing(true);
    setBatchProgress(0);

    const targetFormat = outputFormat.toLowerCase() as ImageFormat;
    let successCount = 0;

    try {
      for (let i = 0; i < batchImages.length; i++) {
        setBatchProgress(i / batchImages.length);

        const outputUri = await process('convert', batchImages[i], {
          targetFormat,
          quality,
        });

        if (outputUri) {
          successCount += 1;
        }
      }

      setBatchProgress(1);
      showSuccess('배치 변환 완료', `${successCount}/${batchImages.length}개 이미지가 변환되었습니다.`);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : '배치 변환 중 오류가 발생했습니다.';
      showError('오류', message);
    } finally {
      setIsBatchProcessing(false);
    }
  }, [batchImages, outputFormat, quality, process, showInfo, showSuccess, showError]);

  const renderChips = (
    items: readonly string[],
    selected: string | null,
    onSelect: (v: string) => void,
  ) => (
    <View style={styles.chips}>
      {items.map((item) => {
        const active = selected === item;
        return (
          <TouchableOpacity
            key={item}
            onPress={() => onSelect(item)}
            style={[
              styles.chip,
              {
                backgroundColor: active ? colors.accent : colors.card,
                borderColor: active ? colors.accent : colors.border,
              },
            ]}
          >
            <Text
              style={[styles.chipText, { color: active ? '#FFF' : colors.textSecondary }]}
            >
              {item}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>포맷 변환</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Upload area / Batch selector */}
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
                  JPG · PNG · WEBP · HEIC 지원
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* Input format */}
        {!batchMode && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>입력 포맷</Text>
            {renderChips(INPUT_FORMATS, inputFormat, setInputFormat)}
          </>
        )}

        {/* Arrow */}
        <View style={styles.arrowWrap}>
          <Ionicons name="arrow-down" size={24} color={colors.accent} />
        </View>

        {/* Output format */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>출력 포맷</Text>
        {renderChips(OUTPUT_FORMATS, outputFormat, setOutputFormat)}

        {/* Quality */}
        <View style={styles.qualityRow}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>품질</Text>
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

        {/* EXIF toggle */}
        <Card style={styles.toggleCard}>
          <View style={styles.toggleRow}>
            <View style={styles.toggleLeft}>
              <Ionicons name="information-circle" size={20} color={colors.accent} />
              <Text style={[styles.toggleLabel, { color: colors.text }]}>EXIF 데이터 제거</Text>
            </View>
            <Switch
              value={removeExif}
              onValueChange={setRemoveExif}
              trackColor={{ false: colors.toggleTrack, true: colors.toggleTrackActive }}
              thumbColor="#FFF"
            />
          </View>
        </Card>

        {/* Batch PRO toggle */}
        <TouchableOpacity onPress={handleBatchToggle} activeOpacity={0.7}>
          <Card style={styles.toggleCard}>
            <View style={styles.toggleRow}>
              <View style={styles.toggleLeft}>
                <Ionicons name="layers" size={20} color={colors.accent} />
                <Text style={[styles.toggleLabel, { color: colors.text }]}>배치 처리</Text>
              </View>
              {batchMode ? (
                <Switch
                  value={batchMode}
                  onValueChange={handleBatchToggle}
                  trackColor={{ false: colors.toggleTrack, true: colors.toggleTrackActive }}
                  thumbColor="#FFF"
                />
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
          title={batchMode ? '배치 변환 시작' : '변환 시작'}
          onPress={batchMode ? handleBatchConvert : handleConvert}
          style={styles.cta}
          disabled={batchMode ? batchImages.length === 0 || isBatchProcessing : !image || isProcessing}
          loading={batchMode ? isBatchProcessing : isProcessing}
          icon={<Ionicons name="flash" size={18} color="#FFF" />}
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

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  chipText: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium },

  arrowWrap: { alignItems: 'center', marginVertical: spacing.sm },

  qualityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  qualityVal: { fontSize: fontSize.body, fontWeight: fontWeight.bold },

  sliderTrack: {
    height: 6,
    borderRadius: 3,
    marginBottom: spacing.xs,
  },
  sliderFill: { height: 6, borderRadius: 3 },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },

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
