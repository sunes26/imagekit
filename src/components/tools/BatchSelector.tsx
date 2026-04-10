import React from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { spacing, borderRadius, fontSize, fontWeight } from '../../theme';

interface BatchSelectorProps {
  readonly images: readonly string[];
  readonly onAdd: () => void;
  readonly onRemove: (index: number) => void;
  readonly maxCount?: number;
  readonly disabled?: boolean;
}

const DEFAULT_MAX_COUNT = 20;

export const BatchSelector: React.FC<BatchSelectorProps> = ({
  images,
  onAdd,
  onRemove,
  maxCount = DEFAULT_MAX_COUNT,
  disabled = false,
}) => {
  const { colors } = useTheme();
  const canAddMore = images.length < maxCount && !disabled;

  return (
    <View style={styles.container}>
      {/* Count label */}
      <Text style={[styles.countLabel, { color: colors.textSecondary }]}>
        {images.length}장 선택됨 (최대 {maxCount}장)
      </Text>

      {/* Horizontal thumbnail list */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {images.map((uri, index) => (
          <View key={`${uri}-${index}`} style={styles.thumbWrapper}>
            <Image
              source={{ uri }}
              style={[styles.thumbnail, { borderColor: colors.border }]}
              resizeMode="cover"
            />
            {!disabled && (
              <TouchableOpacity
                onPress={() => onRemove(index)}
                style={[styles.removeButton, { backgroundColor: colors.error }]}
                hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
              >
                <Ionicons name="close" size={12} color="#FFF" />
              </TouchableOpacity>
            )}
          </View>
        ))}

        {/* Add button */}
        {canAddMore && (
          <TouchableOpacity
            onPress={onAdd}
            style={[
              styles.addButton,
              {
                borderColor: colors.accent,
                backgroundColor: colors.accentLight,
              },
            ]}
            activeOpacity={0.7}
          >
            <Ionicons name="add" size={28} color={colors.accent} />
            <Text style={[styles.addText, { color: colors.accent }]}>추가</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {images.length === 0 && (
        <TouchableOpacity
          onPress={onAdd}
          disabled={disabled}
          style={[
            styles.emptyState,
            {
              borderColor: colors.border,
              backgroundColor: colors.card,
            },
          ]}
          activeOpacity={0.7}
        >
          <Ionicons name="images-outline" size={36} color={colors.accent} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            이미지 추가
          </Text>
          <Text style={[styles.emptySub, { color: colors.textDim }]}>
            탭하여 이미지를 선택하세요
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const THUMB_SIZE = 80;

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.lg,
  },
  countLabel: {
    fontSize: fontSize.bodySmall,
    fontWeight: fontWeight.medium,
    marginBottom: spacing.sm,
  },
  scrollContent: {
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  thumbWrapper: {
    position: 'relative',
  },
  thumbnail: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  removeButton: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButton: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: {
    fontSize: fontSize.tiny,
    fontWeight: fontWeight.semiBold,
    marginTop: 2,
  },
  emptyState: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  emptyTitle: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.semiBold,
  },
  emptySub: {
    fontSize: fontSize.caption,
  },
});
