import * as FileSystem from 'expo-file-system/legacy';
import { getImageInfo, type ImageInfo } from './imageProcessor';

/**
 * AI 업스케일러 — Real-ESRGAN (HF Gradio Space)
 *
 * Space: https://huggingface.co/spaces/Nick088/Real-ESRGAN_Pytorch
 * 모델: Real-ESRGAN (실제 AI 슈퍼해상도 — 단순 리사이징이 아님)
 * 무료 퍼블릭 / ZeroGPU / Gradio 4.x queue 방식
 *
 * 입력: 이미지 파일 + scale (2 | 4)
 * 출력: 업스케일된 이미지 URI
 */
const GRADIO_BASE = 'https://nick088-real-esrgan-pytorch.hf.space';
const FN_INDEX = 0; // /predict 엔드포인트

const MAX_UPLOAD_RETRIES = 3;
const RETRY_DELAY_MS = 10000; // ZeroGPU 콜드 스타트 대기
const SSE_TIMEOUT_MS = 180000; // 3분 (고해상도 이미지 처리 시간)

export type UpscaleScale = 2 | 4;

const FREE_DAILY_LIMIT = 3;

export interface UpscaleInfo {
  inputWidth: number;
  inputHeight: number;
  outputWidth: number;
  outputHeight: number;
  estimatedSizeMB: number;
}

export interface UpscaleProgress {
  progress: number;
  step: string;
}

type ProgressCallback = (update: UpscaleProgress) => void;

// ── Public API ───────────────────────────────────────────────────────────

export function canUpscale(isPremium: boolean, dailyCount: number): boolean {
  if (isPremium) return true;
  return dailyCount < FREE_DAILY_LIMIT;
}

export function getUpscaleInfo(
  width: number,
  height: number,
  scale: UpscaleScale,
): UpscaleInfo {
  const outputWidth = width * scale;
  const outputHeight = height * scale;
  const estimatedSizeMB = (outputWidth * outputHeight * 4) / (1024 * 1024);

  return {
    inputWidth: width,
    inputHeight: height,
    outputWidth,
    outputHeight,
    estimatedSizeMB: Math.round(estimatedSizeMB * 10) / 10,
  };
}

/**
 * Real-ESRGAN으로 이미지를 AI 업스케일합니다.
 * 단순 리사이징이 아닌 딥러닝 기반 슈퍼해상도 처리입니다.
 */
export async function upscaleImage(
  uri: string,
  scale: UpscaleScale,
  onProgress?: ProgressCallback,
): Promise<string> {
  // ── 1. 이미지 정보 확인 ──────────────────────────────────────────────
  onProgress?.({ progress: 0.05, step: '이미지 분석 중...' });
  const info: ImageInfo = await getImageInfo(uri);

  const lower = uri.toLowerCase();
  const mimeType: string = lower.includes('.png')
    ? 'image/png'
    : lower.includes('.webp')
    ? 'image/webp'
    : 'image/jpeg';
  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';

  // ── 2. 이미지 업로드 ─────────────────────────────────────────────────
  onProgress?.({ progress: 0.15, step: 'AI 서버에 이미지 업로드 중...' });
  let tmpPath: string | null = null;

  for (let attempt = 1; attempt <= MAX_UPLOAD_RETRIES; attempt++) {
    try {
      tmpPath = await uploadToSpace(uri, `image.${ext}`, mimeType);
      break;
    } catch (e) {
      if (attempt < MAX_UPLOAD_RETRIES) {
        onProgress?.({ progress: 0.15, step: `업로드 재시도 중... (${attempt}/${MAX_UPLOAD_RETRIES})` });
        await delay(RETRY_DELAY_MS);
      } else {
        throw new Error(`이미지 업로드 실패: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }

  if (!tmpPath) throw new Error('이미지 업로드 실패');

  // ── 3. Real-ESRGAN 업스케일 요청 ─────────────────────────────────────
  onProgress?.({ progress: 0.3, step: `Real-ESRGAN ${scale}x AI 처리 중...` });

  const sessionHash = randomSessionHash();
  await joinQueue(tmpPath, scale, sessionHash, ext);

  // ── 4. 결과 수신 (SSE) ───────────────────────────────────────────────
  onProgress?.({ progress: 0.5, step: 'AI 슈퍼해상도 처리 중... (30초~2분 소요)' });
  const resultUrl = await waitForResult(sessionHash, onProgress);

  // ── 5. 결과 다운로드 ─────────────────────────────────────────────────
  onProgress?.({ progress: 0.9, step: '결과 저장 중...' });

  const outputPath = `${FileSystem.cacheDirectory}upscaled_${scale}x_${Date.now()}.png`;
  const downloadResult = await FileSystem.downloadAsync(resultUrl, outputPath);

  if (downloadResult.status !== 200) {
    throw new Error(`결과 이미지 다운로드 실패 (${downloadResult.status})`);
  }

  onProgress?.({ progress: 1.0, step: `${info.width * scale}×${info.height * scale} 업스케일 완료` });

  return outputPath;
}

// ── Gradio API 헬퍼 ──────────────────────────────────────────────────────

async function uploadToSpace(
  imageUri: string,
  fileName: string,
  mimeType: string,
): Promise<string> {
  const formData = new FormData();
  formData.append('files', { uri: imageUri, name: fileName, type: mimeType } as unknown as Blob);

  const response = await fetch(`${GRADIO_BASE}/upload`, { method: 'POST', body: formData });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`업로드 오류 (${response.status}): ${text}`);
  }

  const paths: string[] = await response.json();
  if (!Array.isArray(paths) || paths.length === 0) throw new Error('업로드 응답이 비어있습니다');

  return paths[0];
}

async function joinQueue(
  tmpPath: string,
  scale: UpscaleScale,
  sessionHash: string,
  origExt: string,
): Promise<void> {
  const response = await fetch(`${GRADIO_BASE}/queue/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fn_index: FN_INDEX,
      data: [
        {
          path: tmpPath,
          meta: { _type: 'gradio.FileData' },
          orig_name: `image.${origExt}`,
        },
        scale, // size_modifier: 2 | 4 | 8
      ],
      session_hash: sessionHash,
      event_data: null,
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`큐 등록 실패 (${response.status}): ${text}`);
  }
}

async function waitForResult(
  sessionHash: string,
  onProgress?: ProgressCallback,
): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SSE_TIMEOUT_MS);

  let sseText: string;
  try {
    const response = await fetch(
      `${GRADIO_BASE}/queue/data?session_hash=${sessionHash}`,
      { signal: controller.signal },
    );
    if (!response.ok) throw new Error(`결과 스트림 오류 (${response.status})`);
    sseText = await response.text();
  } finally {
    clearTimeout(timeout);
  }

  for (const line of sseText.split('\n')) {
    if (!line.startsWith('data: ')) continue;
    const raw = line.slice(6).trim();
    if (!raw) continue;

    try {
      const parsed = JSON.parse(raw) as SseEvent;

      // 큐 대기 중 진행 상황 업데이트
      if (parsed.msg === 'estimation' && typeof parsed.rank === 'number') {
        onProgress?.({
          progress: 0.55,
          step: `AI 모델 대기 중... (대기 ${parsed.rank}번)`,
        });
        continue;
      }

      if (parsed.msg === 'process_starts') {
        onProgress?.({ progress: 0.65, step: 'Real-ESRGAN 처리 시작...' });
        continue;
      }

      if (parsed.msg === 'process_completed') {
        const outputData = parsed.output?.data;
        if (!Array.isArray(outputData) || outputData.length === 0) {
          throw new Error('빈 결과 데이터');
        }
        const first = outputData[0] as FileData | null;
        if (first?.url) return first.url;
        if (first?.path) return `${GRADIO_BASE}/file=${first.path}`;
        throw new Error('결과 URL 없음');
      }

      if (parsed.msg === 'queue_full') {
        throw new Error('서버가 혼잡합니다. 잠시 후 다시 시도해주세요.');
      }
    } catch (parseErr) {
      if (parseErr instanceof SyntaxError) continue;
      throw parseErr;
    }
  }

  throw new Error('AI 업스케일 결과를 받지 못했습니다 (시간 초과 또는 서버 오류)');
}

// ── 타입 ─────────────────────────────────────────────────────────────────

interface FileData { path?: string; url?: string; }
interface SseEvent {
  msg: string;
  output?: { data?: unknown[] };
  rank?: number;
  queue_size?: number;
}

// ── 헬퍼 ─────────────────────────────────────────────────────────────────

function randomSessionHash(): string {
  return Math.random().toString(36).slice(2, 12);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
