import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../hooks/useTheme';
import { useAppStore, TaskRecord } from '../store/useAppStore';
import { Card } from '../components/ui/Card';
import { spacing, borderRadius, fontSize, fontWeight } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

// 작업 타입 → 해당 도구 스크린 매핑
// GIF/Background-remove/PDF/EXIF 는 전용 타입이 없어 'convert' 로 기록되어
// outputFormat 으로만 구분 가능한 경우가 있어 fallback 을 추가로 둠.
const TYPE_TO_SCREEN: Record<TaskRecord['type'], keyof RootStackParamList> = {
  convert: 'FormatConvert',
  compress: 'ImageCompress',
  upscale: 'AiUpscale',
  edit: 'ImageEdit',
  pdf: 'PdfConvert',
  exif: 'ExifRemove',
};

type FilterType = 'all' | 'convert' | 'upscale' | 'edit' | 'compress';

const FILTERS: { key: FilterType; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'convert', label: '변환' },
  { key: 'upscale', label: '업스케일' },
  { key: 'edit', label: '편집' },
  { key: 'compress', label: '압축' },
];

const TYPE_LABEL: Record<string, string> = {
  convert: '포맷 변환',
  compress: '이미지 압축',
  upscale: 'AI 업스케일',
  edit: '이미지 편집',
  pdf: 'PDF 변환',
  exif: 'EXIF 제거',
};

const timeAgo = (ts: number): string => {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return '방금 전';
  if (mins < 60) return `${mins}분 전`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}시간 전`;
  return `${Math.floor(hours / 24)}일 전`;
};

export const RecentTasksScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<Nav>();
  const tasks = useAppStore((s) => s.tasks);
  const clearTasks = useAppStore((s) => s.clearTasks);
  const [filter, setFilter] = useState<FilterType>('all');

  const filtered = filter === 'all' ? tasks : tasks.filter((t) => t.type === filter);

  const handleRerun = useCallback(
    (task: TaskRecord) => {
      const screen = TYPE_TO_SCREEN[task.type];
      if (!screen) return;
      // 각 도구 화면은 파라미터를 받지 않으므로 단순 네비게이션으로 이동.
      // 사용자가 해당 도구에서 다시 파일을 선택해 재실행할 수 있다.
      navigation.navigate(screen as never);
    },
    [navigation],
  );

  const renderItem = ({ item }: { item: TaskRecord }) => (
    <Card style={styles.taskCard}>
      <View style={styles.taskRow}>
        <View style={[styles.thumb, { backgroundColor: colors.accentLight }]}>
          <Ionicons name="image" size={22} color={colors.accent} />
        </View>
        <View style={styles.taskInfo}>
          <Text style={[styles.taskName, { color: colors.text }]} numberOfLines={1}>
            {item.inputFormat.toUpperCase()} → {item.outputFormat.toUpperCase()}
          </Text>
          <Text style={[styles.taskType, { color: colors.textDim }]}>
            {TYPE_LABEL[item.type] ?? item.type}
          </Text>
          <Text style={[styles.taskMeta, { color: colors.textDim }]}>
            {(item.outputSize / 1024).toFixed(0)} KB · {timeAgo(item.timestamp)}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.rerunBtn, { backgroundColor: colors.accentLight }]}
          activeOpacity={0.7}
          onPress={() => handleRerun(item)}
        >
          <Ionicons name="refresh" size={18} color={colors.accent} />
        </TouchableOpacity>
      </View>
    </Card>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.pageTitle, { color: colors.text }]}>최근 작업</Text>
        <TouchableOpacity onPress={clearTasks}>
          <Text style={[styles.clearAll, { color: colors.error }]}>전체 삭제</Text>
        </TouchableOpacity>
      </View>

      {/* Filter chips */}
      <View style={styles.filters}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.accent : colors.card,
                  borderColor: active ? colors.accent : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? '#FFF' : colors.textSecondary },
                ]}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="time-outline" size={48} color={colors.textDim} />
            <Text style={[styles.emptyText, { color: colors.textDim }]}>
              아직 작업 기록이 없습니다
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  pageTitle: { fontSize: fontSize.h1, fontWeight: fontWeight.bold },
  clearAll: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium },

  filters: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  chipText: { fontSize: fontSize.caption, fontWeight: fontWeight.medium },

  list: { padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.xxl },

  taskCard: { marginBottom: 0 },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskInfo: { flex: 1 },
  taskName: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.semiBold },
  taskType: { fontSize: fontSize.caption, marginTop: 2 },
  taskMeta: { fontSize: fontSize.caption, marginTop: 2 },
  rerunBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  empty: { alignItems: 'center', marginTop: spacing.xxl * 2, gap: spacing.md },
  emptyText: { fontSize: fontSize.body },
});
