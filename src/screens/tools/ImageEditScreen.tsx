/**
 * ImageEditScreen
 *
 * UI based on Figma design: "앱 디자인 기반 — 편집 화면 6종"
 * - 도구 선택 → 컨트롤 조작 시 즉시 미리보기 반영 (크롭만 "적용" 버튼 유지)
 * - 크롭 / 회전 / 뒤집기 / 필터 / 밝기 / 대비
 */

import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  PanResponder,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../hooks/useTheme';
import { useModal } from '../../hooks/useModal';
import { AppModal } from '../../components/ui/AppModal';
import { useImagePicker } from '../../hooks/useImagePicker';
import { useProcessing } from '../../hooks/useProcessing';
import { GradientButton } from '../../components/ui/GradientButton';
import { spacing, borderRadius, fontSize, fontWeight } from '../../theme';
import { getFileInfo } from '../../services/fileService';
import { IMAGE_MIME_TYPES } from '../../constants/mimeTypes';
import type { FlipDirection, FilterType } from '../../services/imageProcessor';
import { AdBanner } from '../../components/ads/AdBanner';
import { AD_UNIT_IDS } from '../../constants/adUnitIds';
import { FreeCropOverlay } from '../../components/crop/FreeCropOverlay';
import { containerCropToImageCrop, type CropBox } from '../../components/crop/cropUtils';

// ─── 타입 / 상수 ────────────────────────────────────────────────────────────

type ToolKey = 'crop' | 'rotate' | 'flip' | 'filter' | 'brightness' | 'contrast';

interface ToolItem {
  key: ToolKey;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
}

const TOOLS: ToolItem[] = [
  { key: 'crop',       icon: 'crop',          label: '크롭'   },
  { key: 'rotate',     icon: 'sync',          label: '회전'   },
  { key: 'flip',       icon: 'swap-vertical', label: '뒤집기' },
  { key: 'filter',     icon: 'color-filter',  label: '필터'   },
  { key: 'brightness', icon: 'sunny',         label: '밝기'   },
  { key: 'contrast',   icon: 'contrast',      label: '대비'   },
];

const RATIOS = ['자유', '1:1', '4:3', '16:9', '3:4'] as const;
type Ratio = (typeof RATIOS)[number];

interface FilterOption {
  key: FilterType;
  label: string;
  thumbColor: string;
  accentColor: string;
}

const FILTER_OPTIONS: FilterOption[] = [
  { key: 'grayscale', label: '흑백',   thumbColor: '#4A4A52', accentColor: '#8A8A96' },
  { key: 'sepia',     label: '세피아', thumbColor: '#6B4A20', accentColor: '#A07840' },
  { key: 'vivid',     label: '비비드', thumbColor: '#1A3A6A', accentColor: '#3A7ACC' },
  { key: 'cool',      label: '쿨톤',   thumbColor: '#152444', accentColor: '#4A88CC' },
];

const BRIGHTNESS_PRESETS = [-50, -25, 0, 25, 50];

const CONTRAST_PRESETS: { label: string; value: number }[] = [
  { label: '부드럽게', value: -30 },
  { label: '기본',    value: 0   },
  { label: '선명하게', value: 30  },
  { label: '강렬하게', value: 60  },
];

// ─── 컴포넌트 ─────────────────────────────────────────────────────────────

export const ImageEditScreen: React.FC = () => {
  const { colors } = useTheme();
  const { showInfo, hideModal, modalProps } = useModal();
  const navigation = useNavigation();
  const {
    pickImage,
    image,
    isLoading: isPicking,
    pickerModalProps,
    hidePickerModal,
  } = useImagePicker();
  const { process, isProcessing } = useProcessing();

  // ── 도구 상태 ────────────────────────────────────────────────────────────
  const [selectedTool, setSelectedTool] = useState<ToolKey>('crop');
  const [ratio, setRatio] = useState<Ratio>('자유');
  const [flipDirection, setFlipDirection] = useState<FlipDirection>('horizontal');
  const [selectedFilter, setSelectedFilter] = useState<FilterType>('grayscale');
  const [brightness, setBrightness] = useState<number>(0);
  const [contrast, setContrast] = useState<number>(0);

  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<number>(0);
  // Tracks pixel dimensions (updated after each rotation/crop)
  const [currentDimensions, setCurrentDimensions] = useState<{ width: number; height: number } | null>(null);
  // Actual rendered size of the preview container (captured via onLayout)
  const [previewLayout, setPreviewLayout] = useState<{ width: number; height: number }>({ width: 342, height: 244 });
  // Base image URI when entering filter/brightness/contrast tools so options are comparable
  const [toolBaseUri, setToolBaseUri] = useState<string | null>(null);

  // Free crop state
  const [freeCropBox, setFreeCropBox] = useState<CropBox | null>(null);
  const [isCropDragging, setIsCropDragging] = useState(false);
  // Absolute screen position of preview container (for FreeCropOverlay PanResponder)
  const [previewPagePos, setPreviewPagePos] = useState({ x: 0, y: 0 });
  const previewContainerRef = useRef<View>(null);

  // Refs for closure-safe access inside async callbacks / debounce timers
  const previewUriRef = useRef<string | null>(null);
  const toolBaseUriRef = useRef<string | null>(null);
  const adjustTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { previewUriRef.current = previewUri; }, [previewUri]);
  useEffect(() => { toolBaseUriRef.current = toolBaseUri; }, [toolBaseUri]);

  const displayUri = previewUri ?? image?.uri ?? null;

  // ── 이미지 선택 ──────────────────────────────────────────────────────────
  const handlePickImage = async () => {
    const picked = await pickImage({ mimeTypes: IMAGE_MIME_TYPES });
    if (picked) {
      const info = await getFileInfo(picked.uri);
      setFileSize(info.size);
      setPreviewUri(null);
      setCurrentDimensions({ width: picked.width, height: picked.height });
      setToolBaseUri(null);
    }
  };

  const handlePreviewLayout = useCallback((_e: LayoutChangeEvent) => {
    previewContainerRef.current?.measure((_fx, _fy, w, h, px, py) => {
      if (w > 0 && h > 0) {
        setPreviewLayout({ width: w, height: h });
        setPreviewPagePos({ x: px, y: py });
      }
    });
  }, []);

  // ── 도구 선택 ─────────────────────────────────────────────────────────────
  const handleSelectTool = (key: ToolKey) => {
    setSelectedTool(key);
    // Save current image as base when entering filter/adjustment tools
    // so switching between options always starts from the same source image
    if (key === 'filter' || key === 'brightness' || key === 'contrast') {
      const base = previewUriRef.current ?? image?.uri ?? null;
      setToolBaseUri(base);
    } else {
      setToolBaseUri(null);
    }
  };

  // ── 즉시 적용 함수들 ──────────────────────────────────────────────────────

  const applyRotation = useCallback(async (deg: number) => {
    if (!image || isProcessing) return;
    const sourceUri = previewUriRef.current ?? image.uri;
    const dims = currentDimensions ?? { width: image.width, height: image.height };
    const outputUri = await process('edit', sourceUri, { action: 'rotate', degrees: deg }, true);
    if (outputUri) {
      setPreviewUri(outputUri);
      setCurrentDimensions(Math.abs(deg) % 180 !== 0
        ? { width: dims.height, height: dims.width }
        : { width: dims.width, height: dims.height });
    }
  }, [image, isProcessing, currentDimensions, process]);

  const applyFlip = useCallback(async (dir: FlipDirection) => {
    if (!image || isProcessing) return;
    const sourceUri = previewUriRef.current ?? image.uri;
    const outputUri = await process('edit', sourceUri, { action: 'flip', flipDirection: dir }, true);
    if (outputUri) setPreviewUri(outputUri);
  }, [image, isProcessing, process]);

  const applyFilter = useCallback(async (filterType: FilterType) => {
    if (!image) return;
    const base = toolBaseUriRef.current ?? previewUriRef.current ?? image.uri;
    const outputUri = await process('edit', base, { action: 'filter', filterType }, true);
    if (outputUri) setPreviewUri(outputUri);
  }, [image, process]);

  const applyAdjustment = useCallback((filterType: 'brightness' | 'contrast', value: number) => {
    if (!image) return;
    if (adjustTimerRef.current) clearTimeout(adjustTimerRef.current);
    adjustTimerRef.current = setTimeout(async () => {
      const base = toolBaseUriRef.current ?? previewUriRef.current ?? image.uri;
      const outputUri = await process('edit', base, { action: 'filter', filterType, value }, true);
      if (outputUri) setPreviewUri(outputUri);
    }, 400);
  }, [image, process]);

  // ── 크롭 적용 (유일하게 버튼 확인이 필요한 도구) ────────────────────────────
  const handleApplyCrop = async () => {
    if (!image) {
      showInfo('알림', '먼저 이미지를 선택해주세요.');
      return;
    }
    const sourceUri = previewUriRef.current ?? image.uri;
    const dims = currentDimensions ?? { width: image.width, height: image.height };

    let cropRect: { originX: number; originY: number; width: number; height: number } | null = null;

    if (ratio === '자유') {
      // Free-drag crop: convert container coords → image pixel coords
      if (!freeCropBox) {
        showInfo('알림', '크롭 영역을 드래그하여 조절해주세요.');
        return;
      }
      cropRect = containerCropToImageCrop(freeCropBox, previewLayout, dims);
    } else {
      cropRect = getCropRect(dims.width, dims.height, ratio);
    }

    if (cropRect) {
      const outputUri = await process('edit', sourceUri, { action: 'crop', crop: cropRect });
      if (outputUri) {
        setPreviewUri(outputUri);
        setCurrentDimensions({ width: cropRect.width, height: cropRect.height });
      }
    }
  };

  // ── 저장 (결과 화면으로) ──────────────────────────────────────────────────
  const handleSave = async () => {
    if (!image) {
      showInfo('알림', '먼저 이미지를 선택해주세요.');
      return;
    }
    const saveUri = previewUri ?? image.uri;
    const outputInfo = await getFileInfo(saveUri);
    navigation.navigate('Result', {
      outputUri: saveUri,
      inputUri: image.uri,
      outputFormat: 'PNG',
      inputSize: fileSize,
      outputSize: outputInfo.size,
      fileName: image.fileName,
    });
  };

  // (no currentTool needed — CTA button is crop-only);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {/* ── 헤더 ── */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>이미지 편집</Text>
        {image ? (
          <TouchableOpacity
            onPress={handleSave}
            disabled={isProcessing}
            style={[styles.headerSaveBtn, isProcessing && { opacity: 0.4 }]}
          >
            <Text style={[styles.headerSaveText, { color: colors.accent }]}>저장</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.headerBtn} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!isCropDragging}
      >
        {/* ── 이미지 미리보기 ── */}
        <TouchableOpacity
          ref={previewContainerRef}
          style={[styles.preview, { backgroundColor: colors.card }]}
          onPress={handlePickImage}
          onLayout={handlePreviewLayout}
          disabled={isPicking || isProcessing}
          activeOpacity={0.85}
        >
          {displayUri ? (
            <>
              <Image
                source={{ uri: displayUri }}
                style={styles.previewImage}
                resizeMode="contain"
              />
              {/* 크롭 오버레이 */}
              {selectedTool === 'crop' && ratio === '자유' && (
                <FreeCropOverlay
                  containerWidth={previewLayout.width}
                  containerHeight={previewLayout.height}
                  containerPageX={previewPagePos.x}
                  containerPageY={previewPagePos.y}
                  onCropChange={setFreeCropBox}
                  onDragStateChange={setIsCropDragging}
                />
              )}
              {selectedTool === 'crop' && ratio !== '자유' && (
                <CropOverlay ratio={ratio} colors={colors} layout={previewLayout} />
              )}
              {/* 뒤집기 오버레이 */}
              {selectedTool === 'flip' && (
                <FlipOverlay direction={flipDirection} />
              )}
              {/* 처리 중 로딩 오버레이 */}
              {isProcessing && (
                <View style={styles.loadingOverlay} pointerEvents="none">
                  <ActivityIndicator size="large" color="#FFFFFF" />
                </View>
              )}
            </>
          ) : (
            /* 빈 상태 */
            <View style={styles.emptyPreview}>
              <View style={styles.gridOverlay}>
                {[0.33, 0.66].map((pos) => (
                  <React.Fragment key={`h${pos}`}>
                    <View style={[styles.gridLineH, { top: `${pos * 100}%` as any, backgroundColor: colors.border }]} />
                    <View style={[styles.gridLineV, { left: `${pos * 100}%` as any, backgroundColor: colors.border }]} />
                  </React.Fragment>
                ))}
              </View>
              <Ionicons name="image-outline" size={42} color={colors.textDim} />
              <Text style={[styles.previewHint, { color: colors.textDim }]}>
                {isPicking ? '불러오는 중...' : '이미지를 탭하여 업로드'}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* ── 편집 도구 버튼 그리드 ── */}
        <Text style={[styles.sectionLabel, { color: colors.textDim }]}>편집 도구</Text>
        <View style={styles.toolGrid}>
          {TOOLS.map((tool) => {
            const active = selectedTool === tool.key;
            return (
              <TouchableOpacity
                key={tool.key}
                onPress={() => handleSelectTool(tool.key)}
                disabled={isProcessing}
                style={[
                  styles.toolItem,
                  {
                    backgroundColor: colors.card,
                    borderColor: active ? colors.accent : colors.border,
                    borderWidth: active ? 2 : 1,
                  },
                ]}
              >
                <Ionicons
                  name={tool.icon}
                  size={20}
                  color={active ? colors.accent : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.toolLabel,
                    { color: active ? colors.accent : colors.textSecondary },
                  ]}
                >
                  {tool.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── 도구별 컨트롤 패널 ── */}
        <View style={styles.controlPanel}>
          {selectedTool === 'crop' && (
            <CropControls
              ratio={ratio}
              onRatioChange={setRatio}
              colors={colors}
            />
          )}
          {selectedTool === 'rotate' && (
            <RotateControls
              onRotate={applyRotation}
              isProcessing={isProcessing}
              colors={colors}
            />
          )}
          {selectedTool === 'flip' && (
            <FlipControls
              direction={flipDirection}
              onApply={(dir) => { setFlipDirection(dir); applyFlip(dir); }}
              isProcessing={isProcessing}
              colors={colors}
            />
          )}
          {selectedTool === 'filter' && (
            <FilterControls
              selected={selectedFilter}
              onSelect={(f) => { setSelectedFilter(f); applyFilter(f); }}
              isProcessing={isProcessing}
              colors={colors}
            />
          )}
          {selectedTool === 'brightness' && (
            <SliderControls
              label="밝기"
              value={brightness}
              onChange={(v) => { setBrightness(v); applyAdjustment('brightness', v); }}
              presets={BRIGHTNESS_PRESETS.map((v) => ({ label: v > 0 ? `+${v}` : `${v}`, value: v }))}
              isProcessing={isProcessing}
              colors={colors}
            />
          )}
          {selectedTool === 'contrast' && (
            <SliderControls
              label="대비"
              value={contrast}
              onChange={(v) => { setContrast(v); applyAdjustment('contrast', v); }}
              presets={CONTRAST_PRESETS.map((p) => ({
                label: p.label,
                sub: p.value > 0 ? `+${p.value}` : `${p.value}`,
                value: p.value,
              }))}
              isProcessing={isProcessing}
              colors={colors}
            />
          )}
        </View>

        {/* ── 크롭만 "적용" 버튼 유지 ── */}
        {selectedTool === 'crop' && (
          <GradientButton
            title="✦  크롭 적용"
            onPress={handleApplyCrop}
            loading={isProcessing}
            disabled={isProcessing}
            style={styles.ctaBtn}
          />
        )}

        {/* ── 광고 배너 ── */}
        <AdBanner adUnitId={AD_UNIT_IDS.toolBanner} />
      </ScrollView>

      <AppModal {...modalProps} onClose={hideModal} />
      <AppModal {...pickerModalProps} onClose={hidePickerModal} />
    </SafeAreaView>
  );
};

// ─── 서브 컴포넌트 ─────────────────────────────────────────────────────────

/* 크롭 오버레이 (이미지 위) */
function CropOverlay({
  ratio,
  colors,
  layout,
}: {
  ratio: Ratio;
  colors: any;
  layout: { width: number; height: number };
}) {
  const frame = getRatioFrame(ratio, layout);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* 어두운 마스크 4면 */}
      <View style={[styles.cropMask, { top: 0, left: 0, right: 0, height: `${frame.topPct}%` as any }]} />
      <View style={[styles.cropMask, { bottom: 0, left: 0, right: 0, height: `${frame.topPct}%` as any }]} />
      <View style={[styles.cropMask, { top: `${frame.topPct}%` as any, bottom: `${frame.topPct}%` as any, left: 0, width: `${frame.leftPct}%` as any }]} />
      <View style={[styles.cropMask, { top: `${frame.topPct}%` as any, bottom: `${frame.topPct}%` as any, right: 0, width: `${frame.leftPct}%` as any }]} />
      {/* 흰 크롭 테두리 */}
      <View
        style={[
          styles.cropBorder,
          {
            top: `${frame.topPct}%` as any,
            left: `${frame.leftPct}%` as any,
            right: `${frame.leftPct}%` as any,
            bottom: `${frame.topPct}%` as any,
            borderColor: '#FFFFFF',
          },
        ]}
      />
      {/* 3×3 그리드 */}
      {[0.333, 0.666].map((pos) => (
        <React.Fragment key={pos}>
          <View
            style={[
              styles.cropGridH,
              {
                top: `${frame.topPct + (100 - frame.topPct * 2) * pos}%` as any,
                left: `${frame.leftPct}%` as any,
                right: `${frame.leftPct}%` as any,
              },
            ]}
          />
          <View
            style={[
              styles.cropGridV,
              {
                left: `${frame.leftPct + (100 - frame.leftPct * 2) * pos}%` as any,
                top: `${frame.topPct}%` as any,
                bottom: `${frame.topPct}%` as any,
              },
            ]}
          />
        </React.Fragment>
      ))}
      {/* 코너 핸들 */}
      {[
        { top: `${frame.topPct}%`, left: `${frame.leftPct}%` },
        { top: `${frame.topPct}%`, right: `${frame.leftPct}%` },
        { bottom: `${frame.topPct}%`, left: `${frame.leftPct}%` },
        { bottom: `${frame.topPct}%`, right: `${frame.leftPct}%` },
      ].map((pos, i) => (
        <View key={i} style={[styles.cropCorner, pos as any]} />
      ))}
    </View>
  );
}

/* 뒤집기 오버레이 (이미지 위) */
function FlipOverlay({ direction }: { direction: FlipDirection }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {direction === 'horizontal' ? (
        <>
          <View style={styles.flipLineV} />
          <Text style={[styles.flipArrow, { left: 12 }]}>◀</Text>
          <Text style={[styles.flipArrow, { right: 12 }]}>▶</Text>
        </>
      ) : (
        <>
          <View style={styles.flipLineH} />
          <Text style={[styles.flipArrow, { top: 12, alignSelf: 'center' }]}>▲</Text>
          <Text style={[styles.flipArrow, { bottom: 12, alignSelf: 'center' }]}>▼</Text>
        </>
      )}
    </View>
  );
}

/* 크롭 비율 컨트롤 */
function CropControls({
  ratio,
  onRatioChange,
  colors,
}: {
  ratio: Ratio;
  onRatioChange: (r: Ratio) => void;
  colors: any;
}) {
  return (
    <View>
      <Text style={[styles.ctrlLabel, { color: colors.textDim }]}>비율</Text>
      <View style={styles.ratioRow}>
        {RATIOS.map((r) => {
          const active = ratio === r;
          return (
            <TouchableOpacity
              key={r}
              onPress={() => onRatioChange(r)}
              style={[
                styles.ratioChip,
                {
                  backgroundColor: active ? colors.accent : colors.card,
                  borderColor: active ? colors.accent : colors.border,
                },
              ]}
            >
              <Text style={[styles.ratioChipText, { color: active ? '#FFF' : colors.textSecondary }]}>
                {r}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

/* 회전 컨트롤 — 버튼 누르면 즉시 회전 적용 */
function RotateControls({
  onRotate,
  isProcessing,
  colors,
}: {
  onRotate: (deg: number) => void;
  isProcessing: boolean;
  colors: any;
}) {
  return (
    <View>
      <Text style={[styles.ctrlLabel, { color: colors.textDim }]}>빠른 회전</Text>
      <View style={styles.rotateBtnRow}>
        <TouchableOpacity
          onPress={() => onRotate(-90)}
          disabled={isProcessing}
          style={[styles.rotateBtn, { backgroundColor: colors.card, borderColor: colors.border, opacity: isProcessing ? 0.4 : 1 }]}
        >
          <Text style={[styles.rotateBtnText, { color: colors.textSecondary }]}>↺  왼쪽 90°</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onRotate(90)}
          disabled={isProcessing}
          style={[styles.rotateBtn, { backgroundColor: colors.card, borderColor: colors.border, opacity: isProcessing ? 0.4 : 1 }]}
        >
          <Text style={[styles.rotateBtnText, { color: colors.textSecondary }]}>오른쪽 90°  ↻</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/* 뒤집기 컨트롤 — 버튼 누르면 즉시 적용 */
function FlipControls({
  direction,
  onApply,
  isProcessing,
  colors,
}: {
  direction: FlipDirection;
  onApply: (d: FlipDirection) => void;
  isProcessing: boolean;
  colors: any;
}) {
  return (
    <View>
      <Text style={[styles.ctrlLabel, { color: colors.textDim }]}>뒤집기 방향</Text>
      <View style={styles.flipBtnRow}>
        {(['horizontal', 'vertical'] as FlipDirection[]).map((dir) => {
          const active = direction === dir;
          const icon = dir === 'horizontal' ? '↔' : '↕';
          const label = dir === 'horizontal' ? '수평 뒤집기' : '수직 뒤집기';
          return (
            <TouchableOpacity
              key={dir}
              onPress={() => onApply(dir)}
              disabled={isProcessing}
              style={[
                styles.flipBtn,
                {
                  backgroundColor: active ? colors.accentLight : colors.card,
                  borderColor: active ? colors.accent : colors.border,
                  borderWidth: active ? 2 : 1,
                  opacity: isProcessing ? 0.4 : 1,
                },
              ]}
            >
              <Text style={[styles.flipBtnIcon, { color: active ? colors.accent : colors.textSecondary }]}>
                {icon}
              </Text>
              <Text style={[styles.flipBtnLabel, { color: active ? colors.accent : colors.textSecondary }]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

/* 필터 컨트롤 — 썸네일 탭 시 즉시 적용 */
function FilterControls({
  selected,
  onSelect,
  isProcessing,
  colors,
}: {
  selected: FilterType;
  onSelect: (f: FilterType) => void;
  isProcessing: boolean;
  colors: any;
}) {
  return (
    <View>
      <Text style={[styles.ctrlLabel, { color: colors.textDim }]}>필터 선택</Text>
      <View style={styles.filterRow}>
        {FILTER_OPTIONS.map((f) => {
          const active = selected === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => onSelect(f.key)}
              disabled={isProcessing}
              style={[styles.filterItem, { opacity: isProcessing && !active ? 0.4 : 1 }]}
            >
              {/* 썸네일 */}
              <View
                style={[
                  styles.filterThumb,
                  { backgroundColor: f.thumbColor },
                  active && { borderColor: colors.accent, borderWidth: 2 },
                ]}
              >
                {active && (
                  <View style={[styles.filterCheckBadge, { backgroundColor: colors.accent }]}>
                    <Text style={styles.filterCheckText}>✓</Text>
                  </View>
                )}
              </View>
              <Text
                style={[
                  styles.filterLabel,
                  { color: active ? colors.accent : colors.textDim },
                  active && { fontWeight: fontWeight.semiBold },
                ]}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

/* 슬라이더 컨트롤 (밝기 / 대비 공용) — 드래그 + -/+ 버튼 + 프리셋 */
function SliderControls({
  label,
  value,
  onChange,
  presets,
  isProcessing,
  colors,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  presets: { label: string; sub?: string; value: number }[];
  isProcessing: boolean;
  colors: any;
}) {
  const clamp = (v: number) => Math.max(-100, Math.min(100, v));
  const fillPct = ((value + 100) / 200) * 100;

  // Refs to hold latest props/state — avoids stale closures in panResponder
  const trackWidthRef = useRef(0);
  const trackPageXRef = useRef(0);   // absolute left edge of track on screen
  const trackRef = useRef<View>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
  const isProcessingRef = useRef(isProcessing);
  useEffect(() => { isProcessingRef.current = isProcessing; }, [isProcessing]);

  // dragStart: captured on grant so move is delta-based (pageX never jumps outside view)
  const dragStartRef = useRef({ pageX: 0, value: 0 });

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !isProcessingRef.current,
      onMoveShouldSetPanResponder: () => !isProcessingRef.current,
      onPanResponderGrant: (e) => {
        const w = trackWidthRef.current;
        if (w === 0) return;
        // Tap: set value from absolute position within track
        const relX = Math.max(0, Math.min(e.nativeEvent.pageX - trackPageXRef.current, w));
        const tapped = Math.round(-100 + (relX / w) * 200);
        const clamped = Math.max(-100, Math.min(100, tapped));
        dragStartRef.current = { pageX: e.nativeEvent.pageX, value: clamped };
        onChangeRef.current(clamped);
      },
      onPanResponderMove: (e) => {
        const w = trackWidthRef.current;
        if (w === 0) return;
        // Delta from grant position — pageX is screen-absolute, never jumps
        const deltaX = e.nativeEvent.pageX - dragStartRef.current.pageX;
        const deltaValue = (deltaX / w) * 200;
        const next = Math.max(-100, Math.min(100,
          Math.round(dragStartRef.current.value + deltaValue),
        ));
        onChangeRef.current(next);
      },
    })
  ).current;

  return (
    <View>
      {/* 라벨 + 현재 값 */}
      <View style={styles.sliderHeaderRow}>
        <Text style={[styles.ctrlLabel, { color: colors.textDim }]}>{label}</Text>
        <View style={styles.sliderAdjustRow}>
          <TouchableOpacity
            onPress={() => onChange(clamp(value - 5))}
            disabled={isProcessing}
            style={[styles.adjBtn, { opacity: isProcessing ? 0.4 : 1 }]}
          >
            <Ionicons name="remove-circle-outline" size={22} color={colors.textDim} />
          </TouchableOpacity>
          <Text style={[styles.sliderValue, { color: colors.accent }]}>
            {value > 0 ? `+${value}` : `${value}`}
          </Text>
          <TouchableOpacity
            onPress={() => onChange(clamp(value + 5))}
            disabled={isProcessing}
            style={[styles.adjBtn, { opacity: isProcessing ? 0.4 : 1 }]}
          >
            <Ionicons name="add-circle-outline" size={22} color={colors.textDim} />
          </TouchableOpacity>
        </View>
      </View>
      {/* 드래그 가능한 슬라이더 트랙 */}
      <View
        ref={trackRef}
        {...panResponder.panHandlers}
        onLayout={() => {
          trackRef.current?.measure((_fx, _fy, w, _h, px) => {
            trackWidthRef.current = w;
            trackPageXRef.current = px;
          });
        }}
        style={[styles.sliderTrack, { backgroundColor: colors.slider, opacity: isProcessing ? 0.4 : 1 }]}
      >
        <View
          style={[styles.sliderFill, { width: `${fillPct}%`, backgroundColor: colors.accent }]}
        />
        <View
          style={[
            styles.sliderThumb,
            { left: `${fillPct}%` as any, backgroundColor: colors.text },
          ]}
        />
      </View>
      <View style={styles.sliderTickRow}>
        {['-100', '0', '+100'].map((tick) => (
          <Text key={tick} style={[styles.sliderTick, { color: colors.textDim }]}>{tick}</Text>
        ))}
      </View>
      {/* 프리셋 버튼 */}
      <View style={styles.presetRow}>
        {presets.map((p) => {
          const active = value === p.value;
          return (
            <TouchableOpacity
              key={p.value}
              onPress={() => onChange(p.value)}
              disabled={isProcessing}
              style={[
                styles.presetBtn,
                {
                  backgroundColor: active ? colors.accentLight : colors.card,
                  borderColor: active ? colors.accent : colors.border,
                  opacity: isProcessing && !active ? 0.4 : 1,
                },
              ]}
            >
              <Text style={[styles.presetBtnLabel, { color: active ? colors.accent : colors.textSecondary }]}>
                {p.label}
              </Text>
              {p.sub !== undefined && (
                <Text style={[styles.presetBtnSub, { color: active ? colors.accent : colors.textDim }]}>
                  {p.sub}
                </Text>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// ─── 헬퍼 ─────────────────────────────────────────────────────────────────

/**
 * 이미지 실제 픽셀에서 크롭 사각형 계산 (center crop).
 */
function getCropRect(
  width: number,
  height: number,
  ratio: Ratio,
): { originX: number; originY: number; width: number; height: number } | null {
  let targetW = width;
  let targetH = height;

  switch (ratio) {
    case '1:1': {
      const size = Math.min(width, height);
      targetW = size; targetH = size;
      break;
    }
    case '4:3': {
      if (width / height > 4 / 3) {
        targetH = height;
        targetW = Math.floor((height * 4) / 3);
      } else {
        targetW = width;
        targetH = Math.floor((width * 3) / 4);
      }
      break;
    }
    case '16:9': {
      if (width / height > 16 / 9) {
        targetH = height;
        targetW = Math.floor((height * 16) / 9);
      } else {
        targetW = width;
        targetH = Math.floor((width * 9) / 16);
      }
      break;
    }
    case '3:4': {
      if (width / height > 3 / 4) {
        targetH = height;
        targetW = Math.floor((height * 3) / 4);
      } else {
        targetW = width;
        targetH = Math.floor((width * 4) / 3);
      }
      break;
    }
    case '자유':
    default:
      return null;
  }

  return {
    originX: Math.floor((width - targetW) / 2),
    originY: Math.floor((height - targetH) / 2),
    width: targetW,
    height: targetH,
  };
}

/**
 * 미리보기 이미지 위에 크롭 프레임 오버레이 표시용 비율 계산 (%).
 * Uses the actual rendered layout dimensions so it stays correct on all screen sizes.
 */
function getRatioFrame(
  ratio: Ratio,
  layout: { width: number; height: number },
): { topPct: number; leftPct: number } {
  const { width: cW, height: cH } = layout;
  if (cW === 0 || cH === 0) return { topPct: 0, leftPct: 0 };
  const previewAspect = cW / cH;

  let targetAspect: number;
  switch (ratio) {
    case '1:1':  targetAspect = 1;       break;
    case '4:3':  targetAspect = 4 / 3;   break;
    case '16:9': targetAspect = 16 / 9;  break;
    case '3:4':  targetAspect = 3 / 4;   break;
    default:     return { topPct: 0, leftPct: 0 };
  }

  if (previewAspect > targetAspect) {
    // 컨테이너가 더 넓음 → 좌우 마스크
    const visibleW = cH * targetAspect;
    const leftPct = ((cW - visibleW) / 2 / cW) * 100;
    return { topPct: 0, leftPct };
  } else {
    // 컨테이너가 더 좁음 → 상하 마스크
    const visibleH = cW / targetAspect;
    const topPct = ((cH - visibleH) / 2 / cH) * 100;
    return { topPct, leftPct: 0 };
  }
}

// ─── 스타일 ────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1 },

  // 헤더
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  headerBtn: { width: 56, alignItems: 'flex-start' },
  headerTitle: { fontSize: fontSize.h3, fontWeight: fontWeight.bold },
  headerSaveBtn: {
    width: 56,
    height: 32,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSaveText: { fontSize: fontSize.body, fontWeight: fontWeight.semiBold },

  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxl },

  // 미리보기
  preview: {
    height: 244,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.lg,
    overflow: 'hidden',
  },
  previewImage: { width: '100%', height: '100%' },
  emptyPreview: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridOverlay: { ...StyleSheet.absoluteFillObject },
  gridLineH: {
    position: 'absolute',
    left: 0, right: 0,
    height: StyleSheet.hairlineWidth,
  },
  gridLineV: {
    position: 'absolute',
    top: 0, bottom: 0,
    width: StyleSheet.hairlineWidth,
  },
  previewHint: { fontSize: fontSize.bodySmall, marginTop: spacing.sm },

  // 크롭 오버레이
  cropMask: {
    position: 'absolute',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  cropBorder: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  cropGridH: {
    position: 'absolute',
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  cropGridV: {
    position: 'absolute',
    width: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  cropCorner: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderColor: '#FFFFFF',
    borderTopWidth: 2.5,
    borderLeftWidth: 2.5,
  },

  // 뒤집기 오버레이
  flipLineV: {
    position: 'absolute',
    top: 0, bottom: 0,
    left: '50%',
    width: 2,
    backgroundColor: 'rgba(115,64,255,0.85)',
    borderStyle: 'dashed',
  },
  flipLineH: {
    position: 'absolute',
    left: 0, right: 0,
    top: '50%',
    height: 2,
    backgroundColor: 'rgba(115,64,255,0.85)',
    borderStyle: 'dashed',
  },
  flipArrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -10,
    fontSize: 18,
    color: '#7340FF',
  },

  // 처리 중 로딩 오버레이
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // 오버레이 배지
  overlayBadge: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
  },
  overlayBadgeText: {
    color: '#FFF',
    fontSize: fontSize.caption,
    fontWeight: fontWeight.semiBold,
  },

  // 도구 그리드
  sectionLabel: {
    fontSize: fontSize.caption,
    fontWeight: fontWeight.semiBold,
    marginBottom: spacing.sm,
  },
  toolGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  toolItem: {
    width: '31%',
    flexGrow: 1,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    gap: spacing.xs,
  },
  toolLabel: {
    fontSize: 11,
    fontWeight: fontWeight.semiBold,
  },

  // 컨트롤 패널
  controlPanel: { marginBottom: spacing.md },
  ctrlLabel: {
    fontSize: fontSize.caption,
    fontWeight: fontWeight.semiBold,
    marginBottom: spacing.sm,
  },

  // 비율 칩
  ratioRow: { flexDirection: 'row', gap: spacing.sm },
  ratioChip: {
    flex: 1,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  ratioChipText: { fontSize: 11, fontWeight: fontWeight.semiBold },

  // 회전
  rotateBtnRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  rotateBtn: {
    flex: 1,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  rotateBtnSm: {
    width: 72,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  rotateBtnText: { fontSize: 11 },
  angleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  angleValue: { fontSize: 16, fontWeight: fontWeight.bold },

  // 뒤집기
  flipBtnRow: { flexDirection: 'row', gap: spacing.sm },
  flipBtn: {
    flex: 1,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.md,
    gap: spacing.xs,
  },
  flipBtnIcon: { fontSize: 28 },
  flipBtnLabel: { fontSize: 12, fontWeight: fontWeight.semiBold },

  // 필터
  filterRow: { flexDirection: 'row', gap: spacing.sm },
  filterItem: { flex: 1, alignItems: 'center' },
  filterThumb: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.xs,
    overflow: 'hidden',
  },
  filterCheckBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterCheckText: { color: '#FFF', fontSize: 10, fontWeight: fontWeight.bold },
  filterLabel: { fontSize: 10, textAlign: 'center' },

  // 슬라이더
  sliderHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  sliderAdjustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  adjBtn: { padding: 2 },
  sliderValue: {
    fontSize: 16,
    fontWeight: fontWeight.bold,
    minWidth: 44,
    textAlign: 'center',
  },
  sliderTrack: {
    height: 6,
    borderRadius: 3,
    marginBottom: spacing.xs,
    overflow: 'visible',
    position: 'relative',
  },
  sliderFill: { height: 6, borderRadius: 3 },
  sliderThumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    top: -5,
    marginLeft: -8,
  },
  sliderTickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  sliderTick: { fontSize: 10 },

  // 프리셋
  presetRow: { flexDirection: 'row', gap: spacing.sm },
  presetBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    alignItems: 'center',
  },
  presetBtnLabel: { fontSize: 11, fontWeight: fontWeight.semiBold },
  presetBtnSub: { fontSize: 10, marginTop: 2 },

  // CTA
  ctaBtn: { marginTop: spacing.md },

  // 광고 배너
  adBanner: {
    marginTop: spacing.lg,
    height: 68,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  adLabel: { fontSize: 9 },
  adText: { fontSize: fontSize.caption },
});
