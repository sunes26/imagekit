import React, { useState, useCallback } from 'react';
import { AdBanner } from '../../components/ads/AdBanner';
import { AD_UNIT_IDS } from '../../constants/adUnitIds';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as DocumentPicker from 'expo-document-picker';
import { useTheme } from '../../hooks/useTheme';
import { useModal } from '../../hooks/useModal';
import { AppModal } from '../../components/ui/AppModal';
import { useAppStore } from '../../store/useAppStore';
import { Card } from '../../components/ui/Card';
import { GradientButton } from '../../components/ui/GradientButton';
import { BatchSelector } from '../../components/tools/BatchSelector';
import { spacing, borderRadius, fontSize, fontWeight } from '../../theme';
import { formatFileSize } from '../../utils/formatting';
import { checkPremiumAccess } from '../../utils/premiumGate';
import { PremiumGateModal } from '../../components/ui/PremiumGateModal';
import { pickMultipleImages, UnsupportedFileTypeError } from '../../services/fileService';
import { IMAGE_MIME_TYPES } from '../../constants/mimeTypes';
import { imagesToPdf, sharePdf, getPdfInfo } from '../../services/pdfService';
import { getFileInfo } from '../../services/fileService';
import type { PageSize } from '../../services/pdfService';
import { pdfToImageService, PdfToImageUnsupportedError } from '../../services/pdfToImageService';

type Direction = 'img-to-pdf' | 'pdf-to-img';
type DPI = 72 | 150 | 300;
type OutputFmt = 'JPG' | 'PNG';
type PageRange = 'all' | 'select';

export const PdfConvertScreen: React.FC = () => {
  const { colors } = useTheme();
  const { showInfo, showError, showSuccess, hideModal, modalProps } = useModal();
  const navigation = useNavigation();
  const isPremium = useAppStore((s) => s.isPremium);

  const [direction, setDirection] = useState<Direction>('img-to-pdf');
  const [pageSize, setPageSize] = useState<PageSize>('A4');
  const [imageUris, setImageUris] = useState<readonly string[]>([]);
  const [isConverting, setIsConverting] = useState(false);
  const [resultUri, setResultUri] = useState<string | null>(null);
  const [resultSize, setResultSize] = useState<number>(0);
  const [showPremiumModal, setShowPremiumModal] = useState(false);

  // PDF-to-image state
  const [dpi, setDpi] = useState<DPI>(150);
  const [outputFmt, setOutputFmt] = useState<OutputFmt>('JPG');
  const [pageRange, setPageRange] = useState<PageRange>('all');
  const [pdfUri, setPdfUri] = useState<string | null>(null);
  const [pdfName, setPdfName] = useState<string>('');
  const [pdfSize, setPdfSize] = useState<number>(0);
  const [pdfExtractedUris, setPdfExtractedUris] = useState<string[]>([]);
  const [isPdfConverting, setIsPdfConverting] = useState(false);

  const handleAddImages = useCallback(async () => {
    try {
      const picked = await pickMultipleImages({ mimeTypes: IMAGE_MIME_TYPES });
      if (picked.length > 0) {
        const newUris = picked.map((p) => p.uri);
        setImageUris((prev) => {
          const combined = [...prev, ...newUris];
          return combined.slice(0, 20);
        });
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

  const handleRemoveImage = useCallback((index: number) => {
    setImageUris((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleConvert = useCallback(async () => {
    // Premium gate check
    const access = checkPremiumAccess(isPremium, 'pdf');
    if (!access.allowed) {
      setShowPremiumModal(true);
      return;
    }

    if (imageUris.length === 0) {
      showInfo('알림', '먼저 이미지를 선택해주세요.');
      return;
    }

    setIsConverting(true);
    setResultUri(null);

    try {
      const result = await imagesToPdf(imageUris, {
        pageSize,
        quality: 0.9,
      });

      const pdfInfo = await getPdfInfo(result.uri);

      setResultUri(result.uri);
      setResultSize(pdfInfo.size);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'PDF 변환에 실패했습니다.';
      showError('오류', message);
    } finally {
      setIsConverting(false);
    }
  }, [isPremium, navigation, imageUris, pageSize]);

  const handleShare = useCallback(async () => {
    if (!resultUri) return;

    try {
      await sharePdf(resultUri);
    } catch {
      showError('오류', 'PDF 공유에 실패했습니다.');
    }
  }, [resultUri]);

  const handleDirectionChange = useCallback((d: Direction) => {
    setDirection(d);
    setResultUri(null);
    setPdfUri(null);
    setPdfExtractedUris([]);
  }, []);

  const handlePickPdf = useCallback(async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;

      setPdfUri(asset.uri);
      setPdfName(asset.name ?? 'document.pdf');
      setPdfSize(asset.size ?? 0);
      setPdfExtractedUris([]);
    } catch (err: unknown) {
      showError('오류', 'PDF 파일을 불러오는 데 실패했습니다.');
    }
  }, []);

  const handlePdfToImage = useCallback(async () => {
    // Premium check
    const access = checkPremiumAccess(isPremium, 'pdf');
    if (!access.allowed) {
      setShowPremiumModal(true);
      return;
    }

    if (!pdfUri) {
      showInfo('알림', '먼저 PDF 파일을 선택해주세요.');
      return;
    }

    setIsPdfConverting(true);
    setPdfExtractedUris([]);

    try {
      const result = await pdfToImageService.extract(pdfUri, {
        outputFormat: outputFmt,
        dpi,
        pageRange: 'all',
      });
      setPdfExtractedUris(result.uris);
      showSuccess('PDF 변환 완료', `${result.pageCount}페이지가 이미지로 추출되었습니다.`);
    } catch (err: unknown) {
      if (err instanceof PdfToImageUnsupportedError) {
        showInfo('미지원 기능', err.message);
      } else {
        const message = err instanceof Error ? err.message : 'PDF 변환 중 오류가 발생했습니다.';
        showError('오류', message);
      }
    } finally {
      setIsPdfConverting(false);
    }
  }, [isPremium, pdfUri, outputFmt, dpi]);

  const renderChipRow = <T extends string>(
    items: readonly T[],
    selected: T,
    onSelect: (v: T) => void,
    disabled = false,
  ) => (
    <View style={styles.chips}>
      {items.map((item) => {
        const active = selected === item;
        return (
          <TouchableOpacity
            key={item}
            onPress={() => onSelect(item)}
            disabled={disabled}
            style={[
              styles.chip,
              {
                backgroundColor: active ? colors.accent : colors.card,
                borderColor: active ? colors.accent : colors.border,
                opacity: disabled ? 0.5 : 1,
              },
            ]}
          >
            <Text style={[styles.chipText, { color: active ? '#FFF' : colors.textSecondary }]}>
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
        <Text style={[styles.headerTitle, { color: colors.text }]}>PDF 변환</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Direction toggle */}
        <View style={[styles.tabRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {(['img-to-pdf', 'pdf-to-img'] as Direction[]).map((d) => {
            const active = direction === d;
            return (
              <TouchableOpacity
                key={d}
                onPress={() => handleDirectionChange(d)}
                style={[
                  styles.tab,
                  active && { backgroundColor: colors.accent },
                ]}
              >
                <Text style={[styles.tabText, { color: active ? '#FFF' : colors.textSecondary }]}>
                  {d === 'img-to-pdf' ? '이미지 → PDF' : 'PDF → 이미지'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Image-to-PDF tab ────────────────────────── */}
        {direction === 'img-to-pdf' && (
          <>
            {/* Premium gate overlay */}
            {!isPremium && (
              <Card style={styles.premiumCard}>
                <View style={styles.premiumRow}>
                  <Ionicons name="lock-closed" size={18} color={colors.warning} />
                  <Text style={[styles.premiumText, { color: colors.textSecondary }]}>
                    PDF 변환은 프리미엄 기능입니다
                  </Text>
                  <TouchableOpacity
                    onPress={() => setShowPremiumModal(true)}
                    style={[styles.upgradeBadge, { backgroundColor: colors.accentLight }]}
                  >
                    <Text style={[styles.upgradeText, { color: colors.accent }]}>PRO</Text>
                  </TouchableOpacity>
                </View>
              </Card>
            )}

            {/* Batch image selector */}
            <BatchSelector
              images={imageUris}
              onAdd={handleAddImages}
              onRemove={handleRemoveImage}
              maxCount={20}
              disabled={isConverting}
            />

            {/* Page size */}
            <Text style={[styles.sectionTitle, { color: colors.text }]}>페이지 크기</Text>
            {renderChipRow(['A4', 'Letter'] as const, pageSize, setPageSize)}

            {/* Result */}
            {resultUri && (
              <Card style={styles.resultCard}>
                <View style={styles.resultRow}>
                  <Ionicons name="checkmark-circle" size={24} color={colors.success} />
                  <View style={styles.resultInfo}>
                    <Text style={[styles.resultTitle, { color: colors.text }]}>
                      PDF 변환 완료
                    </Text>
                    <Text style={[styles.resultSub, { color: colors.textSecondary }]}>
                      {imageUris.length}페이지 · {formatFileSize(resultSize)}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={handleShare}
                  style={[styles.shareButton, { backgroundColor: colors.accentLight }]}
                >
                  <Ionicons name="share-outline" size={18} color={colors.accent} />
                  <Text style={[styles.shareText, { color: colors.accent }]}>공유</Text>
                </TouchableOpacity>
              </Card>
            )}

            {/* CTA */}
            <GradientButton
              title={isConverting ? '변환 중...' : '변환 시작'}
              onPress={handleConvert}
              style={styles.cta}
              disabled={imageUris.length === 0 || isConverting}
              loading={isConverting}
              icon={<Ionicons name="document" size={18} color="#FFF" />}
            />
          </>
        )}

        {/* ── PDF-to-Image tab ────────────────────────── */}
        {direction === 'pdf-to-img' && (
          <>
            {/* Premium gate overlay */}
            {!isPremium && (
              <Card style={styles.premiumCard}>
                <View style={styles.premiumRow}>
                  <Ionicons name="lock-closed" size={18} color={colors.warning} />
                  <Text style={[styles.premiumText, { color: colors.textSecondary }]}>
                    PDF 변환은 프리미엄 기능입니다
                  </Text>
                  <TouchableOpacity
                    onPress={() => setShowPremiumModal(true)}
                    style={[styles.upgradeBadge, { backgroundColor: colors.accentLight }]}
                  >
                    <Text style={[styles.upgradeText, { color: colors.accent }]}>PRO</Text>
                  </TouchableOpacity>
                </View>
              </Card>
            )}

            {/* PDF picker */}
            <TouchableOpacity
              style={[styles.upload, { borderColor: colors.border, backgroundColor: colors.card }]}
              activeOpacity={0.7}
              onPress={handlePickPdf}
            >
              {pdfUri ? (
                <>
                  <Ionicons name="document" size={40} color={colors.accent} />
                  <Text style={[styles.uploadTitle, { color: colors.text }]}>{pdfName}</Text>
                  <Text style={[styles.uploadSub, { color: colors.textDim }]}>
                    {formatFileSize(pdfSize)}
                  </Text>
                </>
              ) : (
                <>
                  <Ionicons name="document-outline" size={40} color={colors.accent} />
                  <Text style={[styles.uploadTitle, { color: colors.text }]}>
                    PDF 파일을 탭하여 업로드
                  </Text>
                  <Text style={[styles.uploadSub, { color: colors.textDim }]}>PDF 지원</Text>
                </>
              )}
            </TouchableOpacity>

            {/* DPI */}
            <Text style={[styles.sectionTitle, { color: colors.text }]}>해상도 (DPI)</Text>
            {renderChipRow(
              ['72', '150', '300'] as const,
              String(dpi) as '72' | '150' | '300',
              (v) => setDpi(Number(v) as DPI),
            )}

            {/* Output format */}
            <Text style={[styles.sectionTitle, { color: colors.text }]}>출력 포맷</Text>
            {renderChipRow(['JPG', 'PNG'] as const, outputFmt, setOutputFmt)}

            {/* Page range */}
            <Text style={[styles.sectionTitle, { color: colors.text }]}>페이지 범위</Text>
            <View style={styles.chips}>
              {(['all', 'select'] as PageRange[]).map((p) => {
                const active = pageRange === p;
                return (
                  <TouchableOpacity
                    key={p}
                    onPress={() => setPageRange(p)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.accent : colors.card,
                        borderColor: active ? colors.accent : colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: active ? '#FFF' : colors.textSecondary }]}>
                      {p === 'all' ? '전체' : '선택'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* EAS Build 필요 안내 */}
            {!pdfToImageService.isSupported() && (
              <Card style={StyleSheet.flatten([styles.noticeCard, { borderColor: colors.warning }])}>
                <View style={styles.noticeRow}>
                  <Ionicons name="construct-outline" size={18} color={colors.warning} />
                  <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
                    PDF → 이미지 추출은 앱 정식 빌드(EAS Build) 이후 활성화됩니다.
                  </Text>
                </View>
              </Card>
            )}

            {/* Extracted result */}
            {pdfExtractedUris.length > 0 && (
              <Card style={styles.resultCard}>
                <View style={styles.resultRow}>
                  <Ionicons name="checkmark-circle" size={24} color={colors.success} />
                  <View style={styles.resultInfo}>
                    <Text style={[styles.resultTitle, { color: colors.text }]}>
                      이미지 추출 완료
                    </Text>
                    <Text style={[styles.resultSub, { color: colors.textSecondary }]}>
                      {pdfExtractedUris.length}페이지 · {outputFmt}
                    </Text>
                  </View>
                </View>
              </Card>
            )}

            {/* CTA */}
            <GradientButton
              title={isPdfConverting ? '변환 중...' : '이미지 추출 시작'}
              onPress={handlePdfToImage}
              style={styles.cta}
              disabled={!pdfUri || isPdfConverting}
              loading={isPdfConverting}
              icon={<Ionicons name="images" size={18} color="#FFF" />}
            />
          </>
        )}

        <AdBanner adUnitId={AD_UNIT_IDS.toolBanner} />
      </ScrollView>
      <PremiumGateModal
        visible={showPremiumModal}
        feature="pdf"
        onClose={() => setShowPremiumModal(false)}
        onUpgrade={() => (navigation as any).navigate('Main', { screen: 'Premium' })}
      />
      <AppModal {...modalProps} onClose={hideModal} />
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

  sectionTitle: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.semiBold,
    marginBottom: spacing.sm,
  },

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

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  chipText: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium },

  noticeCard: { marginBottom: spacing.lg, borderWidth: 1 },
  noticeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  noticeText: { flex: 1, fontSize: fontSize.bodySmall, lineHeight: 20 },

  premiumCard: { marginBottom: spacing.lg },
  premiumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  premiumText: { flex: 1, fontSize: fontSize.bodySmall },
  upgradeBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  upgradeText: { fontSize: fontSize.tiny, fontWeight: fontWeight.bold },

  resultCard: { marginBottom: spacing.lg },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  resultInfo: { flex: 1 },
  resultTitle: { fontSize: fontSize.body, fontWeight: fontWeight.semiBold },
  resultSub: { fontSize: fontSize.caption },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  shareText: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.semiBold },


  cta: { marginBottom: spacing.lg },
});
