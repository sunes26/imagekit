import { useCallback, useRef } from 'react';
import { useAppStore, type TaskRecord } from '../store/useAppStore';
import { getFileInfo } from '../services/fileService';
import * as imageProcessor from '../services/imageProcessor';
import { filterService } from '../services/filterService';
import { upscaleImage, type UpscaleScale } from '../services/aiUpscaler';

export type ProcessingType = 'convert' | 'compress' | 'edit' | 'exif' | 'upscale';

export interface ConvertOptions {
  targetFormat: imageProcessor.ImageFormat;
  quality: number;
}

export interface CompressOptions {
  quality: number;
}

export interface EditOptions {
  action: 'crop' | 'rotate' | 'flip' | 'filter';
  crop?: imageProcessor.CropRect;
  degrees?: number;
  flipDirection?: imageProcessor.FlipDirection;
  filterType?: imageProcessor.FilterType;
  /** –100…+100: used for brightness / contrast adjustment */
  value?: number;
}

export interface UpscaleOptions {
  scale: UpscaleScale;
}

export type ProcessingOptions = ConvertOptions | CompressOptions | EditOptions | UpscaleOptions;

interface UseProcessingResult {
  process: (
    type: ProcessingType,
    inputUri: string,
    options: ProcessingOptions,
    skipHistory?: boolean,
  ) => Promise<string | null>;
  cancel: () => void;
  isProcessing: boolean;
  progress: number;
  result: string | null;
  error: string | null;
  currentStep: string;
}

export function useProcessing(): UseProcessingResult {
  const processing = useAppStore((s) => s.processing);
  const startProcessing = useAppStore((s) => s.startProcessing);
  const updateProgress = useAppStore((s) => s.updateProgress);
  const completeProcessing = useAppStore((s) => s.completeProcessing);
  const failProcessing = useAppStore((s) => s.failProcessing);
  const resetProcessing = useAppStore((s) => s.resetProcessing);
  const addTask = useAppStore((s) => s.addTask);

  const cancelledRef = useRef(false);

  const process = useCallback(
    async (
      type: ProcessingType,
      inputUri: string,
      options: ProcessingOptions,
      skipHistory = false,
    ): Promise<string | null> => {
      cancelledRef.current = false;
      startProcessing(inputUri);

      try {
        // Step 1: Reading file
        updateProgress(0.1, '파일 읽기 중...');
        const inputInfo = await getFileInfo(inputUri);
        if (cancelledRef.current) return null;

        // Step 2: Analyzing
        updateProgress(0.3, '포맷 분석 중...');
        if (cancelledRef.current) return null;

        // Step 3: Processing
        updateProgress(0.5, '이미지 처리 중...');
        let outputUri: string;

        switch (type) {
          case 'convert': {
            const convertOpts = options as ConvertOptions;
            outputUri = await imageProcessor.convertFormat(
              inputUri,
              convertOpts.targetFormat,
              convertOpts.quality / 100,
            );
            break;
          }
          case 'compress': {
            const compressOpts = options as CompressOptions;
            outputUri = await imageProcessor.compressImage(
              inputUri,
              compressOpts.quality / 100,
            );
            break;
          }
          case 'edit': {
            const editOpts = options as EditOptions;
            outputUri = await executeEditAction(inputUri, editOpts);
            break;
          }
          case 'exif': {
            outputUri = await imageProcessor.removeExif(inputUri);
            break;
          }
          case 'upscale': {
            const upscaleOpts = options as UpscaleOptions;
            outputUri = await upscaleImage(
              inputUri,
              upscaleOpts.scale,
              ({ progress, step }) => {
                if (!cancelledRef.current) {
                  updateProgress(progress, step);
                }
              },
            );
            break;
          }
          default:
            throw new Error(`알 수 없는 처리 유형: ${type}`);
        }

        if (cancelledRef.current) return null;

        // Step 4: Saving result
        updateProgress(0.9, '결과 저장 중...');
        const outputInfo = await getFileInfo(outputUri);

        if (cancelledRef.current) return null;

        // Step 5: Complete
        completeProcessing(outputUri);

        // Add to task history (skip for intermediate preview operations)
        if (!skipHistory) {
          const task: TaskRecord = {
            id: `task_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
            type,
            inputUri,
            outputUri,
            timestamp: Date.now(),
            inputSize: inputInfo.size,
            outputSize: outputInfo.size,
            inputFormat: extractFormat(inputUri),
            outputFormat: extractFormat(outputUri),
            status: 'success',
          };
          addTask(task);
        }

        return outputUri;
      } catch (err: unknown) {
        if (cancelledRef.current) return null;

        const message =
          err instanceof Error ? err.message : '이미지 처리에 실패했습니다.';
        failProcessing(message);

        return null;
      }
    },
    [startProcessing, updateProgress, completeProcessing, failProcessing, addTask],
  );

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    resetProcessing();
  }, [resetProcessing]);

  return {
    process,
    cancel,
    isProcessing: processing.status === 'processing',
    progress: processing.progress,
    result: processing.outputUri,
    error: processing.error,
    currentStep: processing.currentStep,
  };
}

// ── Helpers ─────────────────────────────────────────────────

async function executeEditAction(
  uri: string,
  options: EditOptions,
): Promise<string> {
  switch (options.action) {
    case 'crop': {
      if (!options.crop) throw new Error('크롭 영역이 지정되지 않았습니다.');
      return imageProcessor.cropImage(uri, options.crop);
    }
    case 'rotate': {
      const degrees = options.degrees ?? 90;
      return imageProcessor.rotateImage(uri, degrees);
    }
    case 'flip': {
      const direction = options.flipDirection ?? 'horizontal';
      return imageProcessor.flipImage(uri, direction);
    }
    case 'filter': {
      const filterType = options.filterType ?? 'grayscale';
      const value = options.value ?? 0;
      return filterService.applyFilter(uri, filterType, value);
    }
    default:
      throw new Error('알 수 없는 편집 작업입니다.');
  }
}

function extractFormat(uri: string): string {
  const ext = uri.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'jpeg') return 'jpg';
  return ext;
}
