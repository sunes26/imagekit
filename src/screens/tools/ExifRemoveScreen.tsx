import React, { useState } from 'react';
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
import { Card } from '../../components/ui/Card';
import { GradientButton } from '../../components/ui/GradientButton';
import { spacing, borderRadius, fontSize, fontWeight } from '../../theme';
import { formatFileSize } from '../../utils/formatting';
import { getFileInfo } from '../../services/fileService';
import { IMAGE_MIME_TYPES } from '../../constants/mimeTypes';

interface ExifField {
  label: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const PLACEHOLDER_EXIF: ExifField[] = [
  { label: '카메라', value: '감지되지 않음', icon: 'camera' },
  { label: '촬영일', value: '감지되지 않음', icon: 'calendar' },
  { label: '해상도', value: '분석 중...', icon: 'resize' },
  { label: 'GPS 위치', value: '감지되지 않음', icon: 'location' },
  { label: '조리개', value: '감지되지 않음', icon: 'aperture' },
  { label: 'ISO', value: '감지되지 않음', icon: 'speedometer' },
];

export const ExifRemoveScreen: React.FC = () => {
  const { colors } = useTheme();
  const { showInfo, hideModal, modalProps } = useModal();
  const navigation = useNavigation();
  const { pickImage, image, isLoading: isPicking, pickerModalProps, hidePickerModal } = useImagePicker();
  const { process, isProcessing } = useProcessing();

  const [fileSize, setFileSize] = useState<number>(0);
  const [exifFields, setExifFields] = useState<ExifField[]>(PLACEHOLDER_EXIF);

  const handlePickImage = async () => {
    const picked = await pickImage({ mimeTypes: IMAGE_MIME_TYPES });
    if (picked) {
      const info = await getFileInfo(picked.uri);
      setFileSize(info.size);

      // Update EXIF fields with what we can infer from the picked image
      // (expo-image-picker doesn't expose full EXIF without extra libs)
      setExifFields([
        { label: '카메라', value: '메타데이터 포함 가능', icon: 'camera' },
        { label: '촬영일', value: '메타데이터 포함 가능', icon: 'calendar' },
        { label: '해상도', value: `${picked.width} x ${picked.height}`, icon: 'resize' },
        { label: 'GPS 위치', value: '메타데이터 포함 가능', icon: 'location' },
        { label: '조리개', value: '메타데이터 포함 가능', icon: 'aperture' },
        { label: 'ISO', value: '메타데이터 포함 가능', icon: 'speedometer' },
      ]);
    }
  };

  const handleRemoveExif = async () => {
    if (!image) {
      showInfo('알림', '먼저 이미지를 선택해주세요.');
      return;
    }

    navigation.navigate('Loading', {
      taskType: 'EXIF 제거',
      fileName: image.fileName,
      inputUri: image.uri,
      inputSize: fileSize,
    });

    const outputUri = await process('exif', image.uri, { quality: 100 });

    if (outputUri) {
      const outputInfo = await getFileInfo(outputUri);
      navigation.navigate('Result', {
        outputUri,
        inputUri: image.uri,
        outputFormat: image.fileName.split('.').pop()?.toUpperCase() ?? 'JPG',
        inputSize: fileSize,
        outputSize: outputInfo.size,
        fileName: image.fileName,
      });
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>EXIF 제거</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Upload */}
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

        {/* EXIF preview */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>EXIF 데이터 미리보기</Text>
        <Card style={styles.exifCard}>
          {exifFields.map((field, i) => (
            <View
              key={field.label}
              style={[
                styles.exifRow,
                i < exifFields.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                },
              ]}
            >
              <View style={styles.exifLabelRow}>
                <Ionicons name={field.icon} size={16} color={colors.textDim} />
                <Text style={[styles.exifLabel, { color: colors.textDim }]}>{field.label}</Text>
              </View>
              <Text style={[styles.exifValue, { color: colors.text }]}>{field.value}</Text>
            </View>
          ))}
        </Card>

        {/* Warning */}
        <Card style={styles.warningCard}>
          <View style={styles.warningRow}>
            <Ionicons name="warning" size={18} color={colors.warning} />
            <Text style={[styles.warningText, { color: colors.textSecondary }]}>
              GPS 위치 정보 등 개인정보가 포함되어 있을 수 있습니다. EXIF 데이터를 제거하면 복구할 수 없습니다.
            </Text>
          </View>
        </Card>

        {/* CTA */}
        <GradientButton
          title="모든 EXIF 데이터 제거"
          onPress={handleRemoveExif}
          style={styles.cta}
          disabled={!image || isProcessing}
          loading={isProcessing}
          icon={<Ionicons name="trash" size={18} color="#FFF" />}
        />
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
  uploadTitle: { fontSize: fontSize.body, fontWeight: fontWeight.semiBold },
  uploadSub: { fontSize: fontSize.caption },
  previewImage: {
    width: '80%',
    height: 150,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },

  sectionTitle: { fontSize: fontSize.body, fontWeight: fontWeight.semiBold, marginBottom: spacing.sm },

  exifCard: { marginBottom: spacing.md },
  exifRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  exifLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  exifLabel: { fontSize: fontSize.bodySmall },
  exifValue: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium },

  warningCard: { marginBottom: spacing.lg },
  warningRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  warningText: { flex: 1, fontSize: fontSize.bodySmall, lineHeight: 20 },

  cta: { marginBottom: spacing.lg },
});
