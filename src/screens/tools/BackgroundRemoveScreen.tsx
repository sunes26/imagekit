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
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../hooks/useTheme';
import { useModal } from '../../hooks/useModal';
import { AppModal } from '../../components/ui/AppModal';
import { useImagePicker } from '../../hooks/useImagePicker';
import { Card } from '../../components/ui/Card';
import { GradientButton } from '../../components/ui/GradientButton';
import { spacing, borderRadius, fontSize, fontWeight } from '../../theme';
import { formatFileSize } from '../../utils/formatting';
import { getFileInfo } from '../../services/fileService';
import { IMAGE_MIME_TYPES } from '../../constants/mimeTypes';
import { removeBackground } from '../../services/backgroundRemover';

type OutputFormat = 'PNG' | 'JPG';
type BackgroundColor = 'transparent' | 'white' | 'black';

const BG_OPTIONS: { value: BackgroundColor; label: string; color: string }[] = [
  { value: 'transparent', label: '투명', color: 'transparent' },
  { value: 'white', label: '흰색', color: '#FFFFFF' },
  { value: 'black', label: '검정', color: '#000000' },
];

export const BackgroundRemoveScreen: React.FC = () => {
  const { colors } = useTheme();
  const { showInfo, showError, hideModal, modalProps } = useModal();
  const navigation = useNavigation();
  const { pickImage, image, isLoading: isPicking, pickerModalProps, hidePickerModal } = useImagePicker();

  const [outputFormat, setOutputFormat] = useState<OutputFormat>('PNG');
  const [bgColor, setBgColor] = useState<BackgroundColor>('transparent');
  const [refineEdges, setRefineEdges] = useState(true);
  const [fileSize, setFileSize] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState<string>('');
  const [resultUri, setResultUri] = useState<string | null>(null);
  const [resultSize, setResultSize] = useState<number>(0);

  const handlePickImage = async () => {
    const picked = await pickImage({ mimeTypes: IMAGE_MIME_TYPES });
    if (picked) {
      const info = await getFileInfo(picked.uri);
      setFileSize(info.size);
      setResultUri(null);
    }
  };

  const handleRemoveBackground = useCallback(async () => {
    if (!image) {
      showInfo('알림', '먼저 이미지를 선택해주세요.');
      return;
    }

    setIsProcessing(true);
    setProgressText('');
    setResultUri(null);

    try {
      const result = await removeBackground(image.uri, {
        outputFormat,
        bgColor,
        onProgress: setProgressText,
      });

      setResultUri(result.uri);
      setResultSize(result.size);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '배경 제거 중 오류가 발생했습니다.';
      showError('오류', message);
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  }, [image, outputFormat, bgColor, showInfo, showError]);

  const handleSaveResult = useCallback(async () => {
    if (!resultUri) return;

    const outputInfo = await getFileInfo(resultUri);
    navigation.navigate('Result', {
      outputUri: resultUri,
      inputUri: image?.uri,
      outputFormat,
      inputSize: fileSize,
      outputSize: outputInfo.size,
      fileName: image?.fileName,
    });
  }, [resultUri, image, outputFormat, fileSize, navigation]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>배경 제거</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Upload area */}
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
              <Text style={[styles.uploadTitle, { color: colors.text }]}>{image.fileName}</Text>
              <Text style={[styles.uploadSub, { color: colors.textDim }]}>
                {image.width} x {image.height} · {formatFileSize(fileSize)}
              </Text>
            </>
          ) : (
            <>
              <Ionicons name="person-remove-outline" size={40} color={colors.accent} />
              <Text style={[styles.uploadTitle, { color: colors.text }]}>
                {isPicking ? '이미지 불러오는 중...' : '이미지를 탭하여 업로드'}
              </Text>
              <Text style={[styles.uploadSub, { color: colors.textDim }]}>
                JPG · PNG · WEBP 지원
              </Text>
            </>
          )}
        </TouchableOpacity>

        {/* AI Badge */}
        <Card style={styles.aiBadgeCard}>
          <View style={styles.aiBadgeRow}>
            <View style={[styles.aiBadge, { backgroundColor: colors.accentLight }]}>
              <Ionicons name="sparkles" size={14} color={colors.accent} />
              <Text style={[styles.aiBadgeText, { color: colors.accent }]}>AI 기반</Text>
            </View>
            <Text style={[styles.aiDesc, { color: colors.textSecondary }]}>
              딥러닝으로 배경을 자동 감지하여 정밀하게 제거합니다
            </Text>
          </View>
        </Card>

        {/* Output format */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>출력 포맷</Text>
        <View style={styles.chips}>
          {(['PNG', 'JPG'] as OutputFormat[]).map((fmt) => {
            const active = outputFormat === fmt;
            return (
              <TouchableOpacity
                key={fmt}
                onPress={() => setOutputFormat(fmt)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.accent : colors.card,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? '#FFF' : colors.textSecondary }]}>
                  {fmt}
                  {fmt === 'PNG' && (
                    <Text style={{ fontSize: fontSize.tiny }}> (투명 지원)</Text>
                  )}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Background color */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>배경 색상</Text>
        <View style={styles.chips}>
          {BG_OPTIONS.map((opt) => {
            const active = bgColor === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                onPress={() => setBgColor(opt.value)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.accent : colors.card,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                {opt.value !== 'transparent' && (
                  <View
                    style={[
                      styles.colorDot,
                      {
                        backgroundColor: opt.color,
                        borderColor: active ? 'rgba(255,255,255,0.5)' : colors.border,
                      },
                    ]}
                  />
                )}
                {opt.value === 'transparent' && (
                  <Ionicons
                    name="grid-outline"
                    size={12}
                    color={active ? '#FFF' : colors.textSecondary}
                  />
                )}
                <Text style={[styles.chipText, { color: active ? '#FFF' : colors.textSecondary }]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Edge refinement toggle */}
        <Card style={styles.toggleCard}>
          <View style={styles.toggleRow}>
            <View style={styles.toggleLeft}>
              <Ionicons name="cut" size={20} color={colors.accent} />
              <View>
                <Text style={[styles.toggleLabel, { color: colors.text }]}>엣지 정밀 처리</Text>
                <Text style={[styles.toggleSub, { color: colors.textSecondary }]}>
                  머리카락·털 등 복잡한 경계를 정밀하게 처리
                </Text>
              </View>
            </View>
            <Switch
              value={refineEdges}
              onValueChange={setRefineEdges}
              trackColor={{ false: colors.toggleTrack, true: colors.toggleTrackActive }}
              thumbColor="#FFF"
            />
          </View>
        </Card>

        {/* Result preview */}
        {resultUri && (
          <Card style={styles.resultCard}>
            <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: spacing.sm }]}>
              결과 미리보기
            </Text>
            <View
              style={[
                styles.resultPreview,
                { backgroundColor: bgColor === 'black' ? '#000' : bgColor === 'white' ? '#FFF' : colors.card },
              ]}
            >
              <Image
                source={{ uri: resultUri }}
                style={styles.resultImage}
                resizeMode="contain"
              />
            </View>
            <View style={styles.resultMeta}>
              <Ionicons name="checkmark-circle" size={18} color={colors.success} />
              <Text style={[styles.resultMetaText, { color: colors.textSecondary }]}>
                배경 제거 완료 · {formatFileSize(resultSize)}
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleSaveResult}
              style={[styles.saveBtn, { backgroundColor: colors.accentLight }]}
            >
              <Ionicons name="download-outline" size={18} color={colors.accent} />
              <Text style={[styles.saveBtnText, { color: colors.accent }]}>결과 저장</Text>
            </TouchableOpacity>
          </Card>
        )}

        {/* CTA */}
        <GradientButton
          title={isProcessing ? (progressText || 'AI 처리 중...') : '배경 제거 시작'}
          onPress={handleRemoveBackground}
          style={styles.cta}
          disabled={!image || isProcessing}
          loading={isProcessing}
          icon={<Ionicons name="sparkles" size={18} color="#FFF" />}
        />

        <AdBanner adUnitId={AD_UNIT_IDS.toolBanner} />
      </ScrollView>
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
  previewImage: {
    width: '80%',
    height: 150,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  uploadTitle: { fontSize: fontSize.body, fontWeight: fontWeight.semiBold },
  uploadSub: { fontSize: fontSize.caption },

  aiBadgeCard: { marginBottom: spacing.lg },
  aiBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: borderRadius.sm,
  },
  aiBadgeText: { fontSize: fontSize.tiny, fontWeight: fontWeight.bold },
  aiDesc: { flex: 1, fontSize: fontSize.bodySmall, lineHeight: 18 },

  sectionTitle: { fontSize: fontSize.body, fontWeight: fontWeight.semiBold, marginBottom: spacing.sm },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  chipText: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
  },

  toggleCard: { marginBottom: spacing.lg },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  toggleLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  toggleLabel: { fontSize: fontSize.body },
  toggleSub: { fontSize: fontSize.caption, marginTop: 2 },

  resultCard: { marginBottom: spacing.lg },
  resultPreview: {
    height: 200,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  resultImage: { width: '100%', height: '100%' },
  resultMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  resultMetaText: { fontSize: fontSize.bodySmall },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  saveBtnText: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.semiBold },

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
