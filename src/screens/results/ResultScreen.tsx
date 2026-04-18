import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore } from '../../store/useAppStore';
import { Card } from '../../components/ui/Card';
import { GradientButton } from '../../components/ui/GradientButton';
import { Button } from '../../components/ui/Button';
import { useModal } from '../../hooks/useModal';
import { AppModal } from '../../components/ui/AppModal';
import { spacing, borderRadius, fontSize, fontWeight } from '../../theme';
import { formatFileSize } from '../../utils/formatting';
import { saveToGallery, shareFile } from '../../services/fileService';
import { ensureSavePermission } from '../../utils/permissions';
import type { RootStackParamList } from '../../navigation/types';

type ResultRouteProp = RouteProp<RootStackParamList, 'Result'>;

export const ResultScreen: React.FC = () => {
  const { colors } = useTheme();
  const { showSuccess, showError, showWarning, hideModal, modalProps } = useModal();
  const navigation = useNavigation();
  const route = useRoute<ResultRouteProp>();
  const isPremium = useAppStore((s) => s.isPremium);
  const processing = useAppStore((s) => s.processing);

  const outputUri = route.params?.outputUri ?? processing.outputUri ?? null;
  const inputSize = route.params?.inputSize ?? 0;
  const outputSize = route.params?.outputSize ?? 0;
  const outputFormat = route.params?.outputFormat ?? '';
  const fileName = route.params?.fileName ?? '처리된 파일';
  const mediaType = route.params?.mediaType ?? 'image';
  const isVideo = mediaType === 'video';
  const mediaNoun = isVideo ? '동영상' : '이미지';

  const [showAd, setShowAd] = useState(!isPremium);
  const [countdown, setCountdown] = useState(3);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!showAd) return;
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown, showAd]);

  const handleSaveToGallery = useCallback(async () => {
    if (!outputUri) {
      showError('오류', `저장할 ${mediaNoun}이 없습니다.`);
      return;
    }

    setIsSaving(true);
    try {
      const hasPermission = await ensureSavePermission();
      if (!hasPermission) {
        showWarning('권한 필요', '갤러리에 저장하려면 미디어 라이브러리 접근 권한이 필요합니다.');
        return;
      }

      const result = await saveToGallery(outputUri);
      // sharing 폴백은 share sheet 자체가 UX를 처리하므로 별도 alert 불필요
      if (result.method === 'gallery') {
        showSuccess('저장 완료', `${mediaNoun}이 갤러리에 저장되었습니다.`);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '저장에 실패했습니다.';
      showError('저장 실패', message);
    } finally {
      setIsSaving(false);
    }
  }, [outputUri, mediaNoun, showError, showSuccess, showWarning]);

  const handleShare = useCallback(async () => {
    if (!outputUri) return;

    try {
      await shareFile(outputUri);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '공유에 실패했습니다.';
      showError('공유 실패', message);
    }
  }, [outputUri]);

  const handleGoHome = useCallback(() => {
    navigation.navigate('Main' as never);
  }, [navigation]);

  const savedPct = inputSize > 0 && outputSize > 0
    ? Math.round(((inputSize - outputSize) / inputSize) * 100)
    : 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ width: 24 }} />
        <Text style={[styles.headerTitle, { color: colors.text }]}>변환 완료</Text>
        <TouchableOpacity onPress={handleGoHome}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.body}>
        {/* Success icon or media preview */}
        <View style={styles.iconWrap}>
          {outputUri && isVideo ? (
            <View
              style={[
                styles.videoPreview,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={[styles.playCircle, { backgroundColor: `${colors.accent}20` }]}>
                <Ionicons name="play" size={44} color={colors.accent} />
              </View>
              <Text style={[styles.videoLabel, { color: colors.textDim }]}>동영상</Text>
            </View>
          ) : outputUri ? (
            <Image
              source={{ uri: outputUri }}
              style={styles.resultImage}
              resizeMode="contain"
            />
          ) : (
            <View style={[styles.successCircle, { backgroundColor: `${colors.success}20` }]}>
              <Ionicons name="checkmark-circle" size={64} color={colors.success} />
            </View>
          )}
        </View>

        <Text style={[styles.title, { color: colors.text }]}>변환이 완료되었습니다</Text>

        {/* File info */}
        <Card style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.textDim }]}>파일명</Text>
            <Text style={[styles.infoValue, { color: colors.text }]} numberOfLines={1}>
              {fileName}
            </Text>
          </View>
          {outputFormat ? (
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: colors.textDim }]}>포맷</Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>{outputFormat}</Text>
            </View>
          ) : null}
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.textDim }]}>원본 크기</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>
              {inputSize > 0 ? formatFileSize(inputSize) : '-'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.textDim }]}>결과 크기</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>
              {outputSize > 0 ? formatFileSize(outputSize) : '-'}
            </Text>
          </View>
          {savedPct > 0 && (
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: colors.textDim }]}>절약</Text>
              <Text style={[styles.infoValue, { color: colors.success }]}>
                {savedPct}% ({formatFileSize(inputSize - outputSize)})
              </Text>
            </View>
          )}
        </Card>

        {/* Save / Share / Home */}
        <GradientButton
          title="갤러리에 저장"
          onPress={handleSaveToGallery}
          style={styles.saveBtn}
          loading={isSaving}
          disabled={!outputUri}
          icon={<Ionicons name="download" size={18} color="#FFF" />}
        />
        <Button
          title="공유하기"
          variant="secondary"
          onPress={handleShare}
          style={styles.shareBtn}
          disabled={!outputUri}
          icon={<Ionicons name="share-outline" size={18} color={colors.text} />}
        />
        <Button
          title={`다른 ${mediaNoun} 처리`}
          variant="ghost"
          onPress={handleGoHome}
          style={styles.homeBtn}
          icon={<Ionicons name="home-outline" size={18} color={colors.text} />}
        />
      </View>

      {/* Ad overlay modal */}
      <Modal visible={showAd} transparent animationType="fade">
        <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.adModal, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.adTitle, { color: colors.textDim }]}>광고 영역 320x250</Text>
            <View style={[styles.adPlaceholder, { backgroundColor: colors.bannerAd }]}>
              <Text style={[styles.adPlaceholderText, { color: colors.textDim }]}>
                AdMob 광고
              </Text>
            </View>
            <TouchableOpacity
              disabled={countdown > 0}
              onPress={() => setShowAd(false)}
              style={[
                styles.skipBtn,
                { backgroundColor: countdown > 0 ? colors.border : colors.accent },
              ]}
            >
              <Text style={styles.skipBtnText}>
                {countdown > 0 ? `건너뛰기 (${countdown}초)` : '건너뛰기'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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

  body: { flex: 1, padding: spacing.md, alignItems: 'center' },

  iconWrap: { marginVertical: spacing.lg, alignItems: 'center' },
  successCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultImage: {
    width: 200,
    height: 200,
    borderRadius: borderRadius.md,
  },
  videoPreview: {
    width: 200,
    height: 200,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  playCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoLabel: {
    fontSize: fontSize.bodySmall,
    fontWeight: fontWeight.medium,
  },

  title: {
    fontSize: fontSize.h2,
    fontWeight: fontWeight.bold,
    marginBottom: spacing.lg,
  },

  infoCard: { width: '100%', marginBottom: spacing.lg },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs + 2,
  },
  infoLabel: { fontSize: fontSize.bodySmall },
  infoValue: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium, maxWidth: '60%' },

  saveBtn: { width: '100%', marginBottom: spacing.sm },
  shareBtn: { width: '100%', marginBottom: spacing.sm },
  homeBtn: { width: '100%' },

  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  adModal: {
    width: 320,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
  },
  adTitle: { fontSize: fontSize.bodySmall },
  adPlaceholder: {
    width: 280,
    height: 200,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adPlaceholderText: { fontSize: fontSize.body },
  skipBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderRadius: borderRadius.sm,
  },
  skipBtnText: { color: '#FFF', fontSize: fontSize.bodySmall, fontWeight: fontWeight.semiBold },
});
