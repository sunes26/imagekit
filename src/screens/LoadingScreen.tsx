import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useTheme } from '../hooks/useTheme';
import { useAppStore } from '../store/useAppStore';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { spacing, borderRadius, fontSize, fontWeight } from '../theme';
import { formatFileSize } from '../utils/formatting';
import type { RootStackParamList } from '../navigation/types';

type LoadingRouteProp = RouteProp<RootStackParamList, 'Loading'>;

interface Step {
  label: string;
  threshold: number;
}

const PROCESSING_STEPS: Step[] = [
  { label: '파일 읽기 완료', threshold: 0.1 },
  { label: '포맷 분석 완료', threshold: 0.3 },
  { label: '이미지 변환 중...', threshold: 0.5 },
  { label: '결과 저장 대기', threshold: 0.9 },
];

export const LoadingScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const route = useRoute<LoadingRouteProp>();
  const processing = useAppStore((s) => s.processing);
  const resetProcessing = useAppStore((s) => s.resetProcessing);

  const taskType = route.params?.taskType ?? '이미지 처리';
  const fileName = route.params?.fileName ?? '이미지';
  const inputSize = route.params?.inputSize ?? 0;
  const outputFormat = route.params?.outputFormat ?? '';

  const progress = processing.status === 'processing' ? processing.progress : 0;
  const pct = Math.round(progress * 100);
  const currentStep = processing.currentStep || '처리 대기 중...';

  const steps = useMemo(() => {
    return PROCESSING_STEPS.map((step) => ({
      label: step.label,
      done: progress >= step.threshold + 0.1,
      active: progress >= step.threshold && progress < step.threshold + 0.1,
    }));
  }, [progress]);

  const handleCancel = () => {
    resetProcessing();
    navigation.goBack();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleCancel}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>처리 중</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.body}>
        {/* Circular progress */}
        <View style={styles.circleWrap}>
          <View style={[styles.circleOuter, { borderColor: colors.border }]}>
            <View
              style={[
                styles.circleProgress,
                {
                  borderColor: colors.accent,
                  borderLeftColor: 'transparent',
                  borderBottomColor: 'transparent',
                  transform: [{ rotate: `${pct * 3.6}deg` }],
                },
              ]}
            />
            <View style={[styles.circleInner, { backgroundColor: colors.background }]}>
              <Text style={[styles.pctText, { color: colors.accent }]}>{pct}%</Text>
            </View>
          </View>
        </View>

        <Text style={[styles.processingText, { color: colors.text }]}>{currentStep}</Text>

        {/* File info card */}
        <Card style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.textDim }]}>파일명</Text>
            <Text style={[styles.infoValue, { color: colors.text }]} numberOfLines={1}>
              {fileName}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.textDim }]}>변환 유형</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>
              {taskType}{outputFormat ? ` -> ${outputFormat}` : ''}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.textDim }]}>크기</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>
              {inputSize > 0 ? `${formatFileSize(inputSize)} -> 처리 중` : '처리 중'}
            </Text>
          </View>
        </Card>

        {/* Overall progress bar */}
        <View style={[styles.progressTrack, { backgroundColor: colors.slider }]}>
          <View
            style={[styles.progressFill, { width: `${pct}%`, backgroundColor: colors.accent }]}
          />
        </View>

        {/* Steps checklist */}
        <Text style={[styles.stepsTitle, { color: colors.text }]}>처리 단계</Text>
        <Card style={styles.stepsCard}>
          {steps.map((step) => (
            <View key={step.label} style={styles.stepRow}>
              {step.done ? (
                <Ionicons name="checkmark-circle" size={20} color={colors.success} />
              ) : step.active ? (
                <Ionicons name="ellipse" size={20} color={colors.accent} />
              ) : (
                <Ionicons name="ellipse-outline" size={20} color={colors.textDim} />
              )}
              <Text
                style={[
                  styles.stepLabel,
                  { color: step.done ? colors.success : step.active ? colors.text : colors.textDim },
                ]}
              >
                {step.label}
              </Text>
            </View>
          ))}
        </Card>

        {/* Cancel */}
        <Button
          title="취소"
          variant="secondary"
          onPress={handleCancel}
          style={styles.cancelBtn}
        />
      </View>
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

  body: { flex: 1, padding: spacing.md },

  circleWrap: { alignItems: 'center', marginBottom: spacing.md },
  circleOuter: {
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 8,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  circleProgress: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 8,
  },
  circleInner: {
    width: 110,
    height: 110,
    borderRadius: 55,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pctText: { fontSize: fontSize.h1, fontWeight: fontWeight.bold },

  processingText: {
    fontSize: fontSize.h3,
    fontWeight: fontWeight.semiBold,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },

  infoCard: { marginBottom: spacing.md },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  infoLabel: { fontSize: fontSize.bodySmall },
  infoValue: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium, maxWidth: '60%' },

  progressTrack: { height: 6, borderRadius: 3, marginBottom: spacing.lg },
  progressFill: { height: 6, borderRadius: 3 },

  stepsTitle: { fontSize: fontSize.body, fontWeight: fontWeight.semiBold, marginBottom: spacing.sm },
  stepsCard: { marginBottom: spacing.lg },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
  stepLabel: { fontSize: fontSize.bodySmall },

  cancelBtn: { marginTop: 'auto' },
});
