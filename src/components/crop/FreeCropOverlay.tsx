import React, { useRef, useState, useEffect } from 'react';
import { View, StyleSheet, PanResponder } from 'react-native';
import {
  type CropBox,
  type HandleZone,
  detectHandleZone,
  applyDeltaToCropBox,
  getDefaultCropBox,
} from './cropUtils';

const HANDLE = 20;   // visual corner handle leg length
const HANDLE_W = 3;  // corner handle thickness

interface FreeCropOverlayProps {
  containerWidth: number;
  containerHeight: number;
  /** Absolute screen X of the preview container (from measure()) */
  containerPageX: number;
  /** Absolute screen Y of the preview container (from measure()) */
  containerPageY: number;
  onCropChange: (box: CropBox) => void;
  onDragStateChange: (isDragging: boolean) => void;
}

export function FreeCropOverlay({
  containerWidth,
  containerHeight,
  containerPageX,
  containerPageY,
  onCropChange,
  onDragStateChange,
}: FreeCropOverlayProps) {
  // Refs so PanResponder closure never goes stale
  const containerWidthRef  = useRef(containerWidth);
  const containerHeightRef = useRef(containerHeight);
  const containerPageXRef  = useRef(containerPageX);
  const containerPageYRef  = useRef(containerPageY);
  useEffect(() => { containerWidthRef.current  = containerWidth;  }, [containerWidth]);
  useEffect(() => { containerHeightRef.current = containerHeight; }, [containerHeight]);
  useEffect(() => { containerPageXRef.current  = containerPageX;  }, [containerPageX]);
  useEffect(() => { containerPageYRef.current  = containerPageY;  }, [containerPageY]);

  const cropBoxRef = useRef<CropBox>(getDefaultCropBox(containerWidth, containerHeight));
  const [cropBox, setCropBox] = useState<CropBox>(cropBoxRef.current);

  const activeZoneRef = useRef<HandleZone>(null);
  const dragStartRef  = useRef({ pageX: 0, pageY: 0, box: cropBoxRef.current });

  // Reset crop box when container dimensions change significantly
  useEffect(() => {
    if (containerWidth > 0 && containerHeight > 0) {
      const newBox = getDefaultCropBox(containerWidth, containerHeight);
      cropBoxRef.current = newBox;
      setCropBox(newBox);
      onCropChange(newBox);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerWidth, containerHeight]);

  const panResponder = useRef(
    PanResponder.create({
      // Capture gestures before ScrollView
      onStartShouldSetPanResponder:         () => true,
      onStartShouldSetPanResponderCapture:  () => true,
      onMoveShouldSetPanResponder:          () => activeZoneRef.current !== null,
      onMoveShouldSetPanResponderCapture:   () => activeZoneRef.current !== null,

      onPanResponderGrant: (e) => {
        const { pageX, pageY } = e.nativeEvent;
        const relX = pageX - containerPageXRef.current;
        const relY = pageY - containerPageYRef.current;
        const zone = detectHandleZone(relX, relY, cropBoxRef.current);
        activeZoneRef.current = zone;
        dragStartRef.current  = { pageX, pageY, box: { ...cropBoxRef.current } };
        if (zone) onDragStateChange(true);
      },

      onPanResponderMove: (e) => {
        const zone = activeZoneRef.current;
        if (!zone) return;
        const { pageX, pageY } = e.nativeEvent;
        const dx = pageX - dragStartRef.current.pageX;
        const dy = pageY - dragStartRef.current.pageY;
        const bounds = {
          width:  containerWidthRef.current,
          height: containerHeightRef.current,
        };
        const newBox = applyDeltaToCropBox(zone, dragStartRef.current.box, dx, dy, bounds);
        cropBoxRef.current = newBox;
        setCropBox(newBox);
        onCropChange(newBox);
      },

      onPanResponderRelease: () => {
        activeZoneRef.current = null;
        onDragStateChange(false);
      },
      onPanResponderTerminate: () => {
        activeZoneRef.current = null;
        onDragStateChange(false);
      },
    }),
  ).current;

  const { x, y, width, height } = cropBox;

  return (
    <View style={StyleSheet.absoluteFill} {...panResponder.panHandlers} pointerEvents="box-only">
      {/* Dark mask — 4 sides around the crop box */}
      <View style={[styles.mask, { top: 0,          left: 0, right: 0, height: y }]} />
      <View style={[styles.mask, { top: y + height, left: 0, right: 0, bottom: 0 }]} />
      <View style={[styles.mask, { top: y,          left: 0, width: x, height }]} />
      <View style={[styles.mask, { top: y, left: x + width, right: 0, height }]} />

      {/* Crop box border + grid */}
      <View style={[styles.cropBorder, { left: x, top: y, width, height }]}>
        {/* 3×3 grid lines */}
        {[0.333, 0.666].map((pos) => (
          <React.Fragment key={pos}>
            <View style={[styles.gridH, { top: `${pos * 100}%` as any }]} />
            <View style={[styles.gridV, { left: `${pos * 100}%` as any }]} />
          </React.Fragment>
        ))}

        {/* Corner handles — top-left */}
        <View style={[styles.cornerH, { top: 0, left: 0, width: HANDLE }]} />
        <View style={[styles.cornerV, { top: 0, left: 0, height: HANDLE }]} />
        {/* top-right */}
        <View style={[styles.cornerH, { top: 0, right: 0, width: HANDLE }]} />
        <View style={[styles.cornerV, { top: 0, right: 0, height: HANDLE }]} />
        {/* bottom-left */}
        <View style={[styles.cornerH, { bottom: 0, left: 0, width: HANDLE }]} />
        <View style={[styles.cornerV, { bottom: 0, left: 0, height: HANDLE }]} />
        {/* bottom-right */}
        <View style={[styles.cornerH, { bottom: 0, right: 0, width: HANDLE }]} />
        <View style={[styles.cornerV, { bottom: 0, right: 0, height: HANDLE }]} />

        {/* Edge midpoint handles */}
        <View style={[styles.edgeDot, { top: -4, alignSelf: 'center' }]} />
        <View style={[styles.edgeDot, { bottom: -4, alignSelf: 'center' }]} />
        <View style={[styles.edgeDot, { left: -4, top: height / 2 - 4 }]} />
        <View style={[styles.edgeDot, { right: -4, top: height / 2 - 4 }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mask: {
    position: 'absolute',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  cropBorder: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    overflow: 'visible',
  },
  gridH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  gridV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  cornerH: {
    position: 'absolute',
    height: HANDLE_W,
    backgroundColor: '#FFFFFF',
  },
  cornerV: {
    position: 'absolute',
    width: HANDLE_W,
    backgroundColor: '#FFFFFF',
  },
  edgeDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
});
