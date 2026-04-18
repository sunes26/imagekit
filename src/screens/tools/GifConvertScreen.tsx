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
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../navigation/types';
import { useTheme } from '../../hooks/useTheme';
import { useModal } from '../../hooks/useModal';
import { AppModal } from '../../components/ui/AppModal';
import { useImagePicker } from '../../hooks/useImagePicker';
import { Card } from '../../components/ui/Card';
import { GradientButton } from '../../components/ui/GradientButton';
import { spacing, borderRadius, fontSize, fontWeight } from '../../theme';
import { formatFileSize } from '../../utils/formatting';
import { getFileInfo } from '../../services/fileService';
import { gifConvertService, GifConvertUnsupportedError } from '../../services/gifConvertService';
import { GIF_MIME_TYPES, VIDEO_MIME_TYPES } from '../../constants/mimeTypes';
import { useAppStore, type TaskRecord } from '../../store/useAppStore';

type Direction = 'gif-to-mp4' | 'mp4-to-gif';
type Quality = 'low' | 'medium' | 'high';
type FPS = 10 | 15 | 24 | 30;

const QUALITY_LABELS: Record<Quality, string> = {
  low: '낮음',
  medium: '보통',
  high: '높음',
};

const FPS_OPTIONS: FPS[] = [10, 15, 24, 30];

function replaceExtension(fileName: string | undefined, newExt: string): string {
  const safeName = fileName && fileName.length > 0 ? fileName : 'converted';
  const dot = safeName.lastIndexOf('.');
  if (dot < 0) return `${safeName}.${newExt}`;
  return `${safeName.slice(0, dot)}.${newExt}`;
}

export const GifConvertScreen: React.FC = () => {
  const { colors } = useTheme();
  const { showInfo, showError, hideModal, modalProps } = useModal();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { pickImage, image, clearImage, isLoading: isPicking, pickerModalProps, hidePickerModal } = useImagePicker();
  const addTask = useAppStore((s) => s.addTask);

  const [direction, setDirection] = useState<Direction>('gif-to-mp4');
  const [quality, setQuality] = useState<Quality>('medium');
  const [fps, setFps] = useState<FPS>(15);
  const [fileSize, setFileSize] = useState<number>(0);
  const [isConverting, setIsConverting] = useState(false);
  const [progressText, setProgressText] = useState<string>('');

  const handlePickImage = async () => {
    // Filter the system picker by extension based on the current direction:
    // - gif-to-mp4 → only GIF files selectable
    // - mp4-to-gif → only MP4 / MOV files selectable
    const mimeTypes = direction === 'gif-to-mp4' ? GIF_MIME_TYPES : VIDEO_MIME_TYPES;
    const picked = await pickImage({ mimeTypes });
    if (picked) {
      const info = await getFileInfo(picked.uri);
      setFileSize(info.size);
    }
  };

  const handleConvert = useCallback(async () => {
    if (!image) {
      showInfo('알림', '먼저 파일을 선택해주세요.');
      return;
    }

    setIsConverting(true);
    setProgressText('변환 준비 중...');

    try {
      const result = await gifConvertService.convert(image.uri, {
        direction,
        fps,
        quality,
        onProgress: (step) => setProgressText(step),
      });

      const targetExt = direction === 'gif-to-mp4' ? 'mp4' : 'gif';
      const inputExt = direction === 'gif-to-mp4' ? 'gif' : 'mp4';
      const outputFormat = targetExt.toUpperCase();
      const outputFileName = replaceExtension(image.fileName, targetExt);
      const mediaType: 'gif' | 'video' = direction === 'gif-to-mp4' ? 'video' : 'gif';

      // 최근 작업 목록에 기록 — 다른 도구 화면들과 동일한 흐름 유지.
      const task: TaskRecord = {
        id: `task_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
        type: 'convert',
        inputUri: image.uri,
        outputUri: result.uri,
        timestamp: Date.now(),
        inputSize: fileSize,
        outputSize: result.size,
        inputFormat: inputExt,
        outputFormat: targetExt,
        status: 'success',
      };
      addTask(task);

      navigation.navigate('Result', {
        inputUri: image.uri,
        outputUri: result.uri,
        inputSize: fileSize,
        outputSize: result.size,
        outputFormat,
        fileName: outputFileName,
        mediaType,
      });
    } catch (err: unknown) {
      if (err instanceof GifConvertUnsupportedError) {
        showInfo('미지원 기능', err.message);
      } else {
        const message = err instanceof Error ? err.message : '변환 중 오류가 발생했습니다.';
        showError('오류', message);
      }
    } finally {
      setIsConverting(false);
      setProgressText('');
    }
  }, [image, direction, fps, quality, fileSize, navigation, showInfo, showError, addTask]);

  const handleDirectionChange = useCallback((d: Direction) => {
    setDirection((prev) => {
      // Clear the previously picked file when the direction actually changes,
      // since a GIF is not a valid input for MP4→GIF (and vice versa).
      if (prev !== d) {
        clearImage();
        setFileSize(0);
      }
      return d;
    });
  }, [clearImage]);

  const renderFpsChips = () => (
    <View style={styles.chips}>
      {FPS_OPTIONS.map((f) => {
        const active = fps === f;
        return (
          <TouchableOpacity
            key={f}
            onPress={() => setFps(f)}
            style={[
              styles.chip,
              {
                backgroundColor: active ? colors.accent : colors.card,
                borderColor: active ? colors.accent : colors.border,
              },
            ]}
          >
            <Text style={[styles.chipText, { color: active ? '#FFF' : colors.textSecondary }]}>
              {f} fps
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const renderQualityChips = () => (
    <View style={styles.chips}>
      {(Object.keys(QUALITY_LABELS) as Quality[]).map((q) => {
        const active = quality === q;
        return (
          <TouchableOpacity
            key={q}
            onPress={() => setQuality(q)}
            style={[
              styles.chip,
              {
                backgroundColor: active ? colors.accent : colors.card,
                borderColor: active ? colors.accent : colors.border,
              },
            ]}
          >
            <Text style={[styles.chipText, { color: active ? '#FFF' : colors.textSecondary }]}>
              {QUALITY_LABELS[q]}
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
        <Text style={[styles.headerTitle, { color: colors.text }]}>GIF ↔ MP4 변환</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Direction toggle */}
        <View style={[styles.tabRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {(['gif-to-mp4', 'mp4-to-gif'] as Direction[]).map((d) => {
            const active = direction === d;
            return (
              <TouchableOpacity
                key={d}
                onPress={() => handleDirectionChange(d)}
                style={[styles.tab, active && { backgroundColor: colors.accent }]}
              >
                <Text style={[styles.tabText, { color: active ? '#FFF' : colors.textSecondary }]}>
                  {d === 'gif-to-mp4' ? 'GIF → MP4' : 'MP4 → GIF'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Upload area */}
        <TouchableOpacity
          style={[styles.upload, { borderColor: colors.border, backgroundColor: colors.card }]}
          activeOpacity={0.7}
          onPress={handlePickImage}
          disabled={isPicking}
        >
          {image ? (
            <>
              {direction === 'gif-to-mp4' ? (
                <Image
                  source={{ uri: image.uri }}
                  style={styles.previewImage}
                  resizeMode="contain"
                />
              ) : (
                <View style={[styles.videoPreview, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Ionicons name="play-circle" size={56} color={colors.accent} />
                </View>
              )}
              <Text style={[styles.uploadTitle, { color: colors.text }]}>{image.fileName}</Text>
              <Text style={[styles.uploadSub, { color: colors.textDim }]}>
                {image.width > 0 && image.height > 0
                  ? `${image.width} x ${image.height} · ${formatFileSize(fileSize)}`
                  : formatFileSize(fileSize)}
              </Text>
            </>
          ) : (
            <>
              <Ionicons name="film-outline" size={40} color={colors.accent} />
              <Text style={[styles.uploadTitle, { color: colors.text }]}>
                {isPicking
                  ? '파일 불러오는 중...'
                  : direction === 'gif-to-mp4'
                  ? 'GIF 파일을 탭하여 업로드'
                  : 'MP4 파일을 탭하여 업로드'}
              </Text>
              <Text style={[styles.uploadSub, { color: colors.textDim }]}>
                {direction === 'gif-to-mp4' ? 'GIF 지원' : 'MP4 · MOV 지원'}
              </Text>
            </>
          )}
        </TouchableOpacity>

        {/* FPS */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>프레임 레이트</Text>
        {renderFpsChips()}

        {/* Quality */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>출력 품질</Text>
        {renderQualityChips()}

        {/* Info card */}
        <Card style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Ionicons name="information-circle" size={18} color={colors.accent} />
            <Text style={[styles.infoText, { color: colors.textSecondary }]}>
              {direction === 'gif-to-mp4'
                ? 'GIF를 MP4로 변환하면 용량을 최대 80% 절약할 수 있습니다.'
                : 'MP4를 GIF로 변환하면 어디서나 재생 가능한 애니메이션이 됩니다.'}
            </Text>
          </View>
        </Card>

        {/* EAS Build 필요 안내 */}
        {!gifConvertService.isSupported() && (
          <Card style={StyleSheet.flatten([styles.noticeCard, { borderColor: colors.warning }])}>
            <View style={styles.infoRow}>
              <Ionicons name="construct-outline" size={18} color={colors.warning} />
              <Text style={[styles.infoText, { color: colors.textSecondary }]}>
                GIF ↔ MP4 변환 기능은 현재 준비 중입니다. 빠른 시일 내에 지원 예정입니다.
              </Text>
            </View>
          </Card>
        )}

        {/* 변환 진행률 */}
        {isConverting && progressText ? (
          <Text style={[styles.progressText, { color: colors.textSecondary }]}>{progressText}</Text>
        ) : null}

        {/* CTA */}
        <GradientButton
          title={isConverting ? '변환 중...' : direction === 'gif-to-mp4' ? 'MP4로 변환' : 'GIF로 변환'}
          onPress={handleConvert}
          style={styles.cta}
          disabled={!image || isConverting}
          loading={isConverting}
          icon={<Ionicons name="repeat" size={18} color="#FFF" />}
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

  tabRow: {
    flexDirection: 'row',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    padding: 3,
    marginBottom: spacing.lg,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    borderRadius: borderRadius.sm,
  },
  tabText: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.semiBold },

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
  videoPreview: {
    width: '80%',
    height: 150,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    marginBottom: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadTitle: { fontSize: fontSize.body, fontWeight: fontWeight.semiBold },
  uploadSub: { fontSize: fontSize.caption },

  sectionTitle: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.semiBold,
    marginBottom: spacing.sm,
  },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  chipText: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium },

  infoCard: { marginBottom: spacing.sm },
  noticeCard: { marginBottom: spacing.lg, borderWidth: 1 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  infoText: { flex: 1, fontSize: fontSize.bodySmall, lineHeight: 20 },

  cta: { marginBottom: spacing.lg },
  progressText: {
    textAlign: 'center',
    fontSize: fontSize.bodySmall,
    marginBottom: spacing.sm,
  },
});
