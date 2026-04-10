import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import type { RemoveBgOptions, RemoveBgResult } from './backgroundRemover';

/**
 * 클라우드 기반 배경 제거 — HF Gradio Space (BRIA-RMBG-1.4)
 *
 * 무료 퍼블릭 API / Gradio 4.16.0 / queue + SSE 방식
 * Flow: 업로드 → queue/join → queue/data SSE → URL 다운로드
 */
const GRADIO_BASE = 'https://briaai-bria-rmbg-1-4.hf.space';
const FN_INDEX = 0;

const MAX_UPLOAD_RETRIES = 3;
const RETRY_DELAY_MS = 8000;
const SSE_TIMEOUT_MS = 120000;

export async function removeBackgroundCloud(
  imageUri: string,
  options: RemoveBgOptions,
): Promise<RemoveBgResult> {
  const { outputFormat, onProgress } = options;

  const lower = imageUri.toLowerCase();
  const mimeType: string = lower.includes('.png')
    ? 'image/png'
    : lower.includes('.webp')
    ? 'image/webp'
    : 'image/jpeg';
  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';

  // ── 1. 이미지 업로드 ──────────────────────────────────────────────────
  onProgress?.('이미지 업로드 중...');
  let tmpPath: string | null = null;

  for (let attempt = 1; attempt <= MAX_UPLOAD_RETRIES; attempt++) {
    try {
      tmpPath = await uploadToSpace(imageUri, `image.${ext}`, mimeType);
      break;
    } catch (e) {
      if (attempt < MAX_UPLOAD_RETRIES) {
        onProgress?.(`업로드 재시도 중... (${attempt}/${MAX_UPLOAD_RETRIES})`);
        await delay(RETRY_DELAY_MS);
      } else {
        throw new Error(`이미지 업로드 실패: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }

  if (!tmpPath) throw new Error('이미지 업로드 실패');

  // ── 2. 큐 등록 ───────────────────────────────────────────────────────
  onProgress?.('AI 배경 제거 처리 중...');
  const sessionHash = randomSessionHash();
  await joinQueue(tmpPath, sessionHash);

  // ── 3. SSE 결과 수신 ─────────────────────────────────────────────────
  onProgress?.('AI 처리 결과 대기 중...');
  const resultUrl = await waitForResult(sessionHash);

  // ── 4. 결과 다운로드 ─────────────────────────────────────────────────
  onProgress?.('결과 저장 중...');
  const transparentPath = `${FileSystem.cacheDirectory}bg_removed_${Date.now()}.png`;
  const downloadResult = await FileSystem.downloadAsync(resultUrl, transparentPath);

  if (downloadResult.status !== 200) {
    throw new Error(`결과 이미지 다운로드 실패 (${downloadResult.status})`);
  }

  // ── 5. 포맷 변환 ─────────────────────────────────────────────────────
  let finalPath = transparentPath;
  if (outputFormat === 'JPG') {
    finalPath = await applyFormat(transparentPath, outputFormat);
  }

  // ── 6. 파일 크기 반환 ────────────────────────────────────────────────
  const info = await FileSystem.getInfoAsync(finalPath);
  const size = info.exists ? (info as { size?: number }).size ?? 0 : 0;

  return { uri: finalPath, size };
}

// ── Gradio API 헬퍼 ──────────────────────────────────────────────────────

async function uploadToSpace(imageUri: string, fileName: string, mimeType: string): Promise<string> {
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

async function joinQueue(tmpPath: string, sessionHash: string): Promise<void> {
  const response = await fetch(`${GRADIO_BASE}/queue/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      data: [{ path: tmpPath, url: null, orig_name: null, mime_type: null }],
      fn_index: FN_INDEX,
      session_hash: sessionHash,
      event_data: null,
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`큐 등록 실패 (${response.status}): ${text}`);
  }
}

async function waitForResult(sessionHash: string): Promise<string> {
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
      if (parsed.msg === 'process_completed') {
        const outputData = parsed.output?.data;
        if (!Array.isArray(outputData) || outputData.length === 0) throw new Error('빈 결과 데이터');
        const first = outputData[0] as FileData | null;
        if (first?.url) return first.url;
        if (first?.path) return `${GRADIO_BASE}/file=${first.path}`;
        throw new Error('결과 URL 없음');
      }
      if (parsed.msg === 'queue_full') throw new Error('서버가 혼잡합니다. 잠시 후 다시 시도해주세요.');
    } catch (parseErr) {
      if (parseErr instanceof SyntaxError) continue;
      throw parseErr;
    }
  }

  throw new Error('AI 처리 결과를 받지 못했습니다 (시간 초과 또는 서버 오류)');
}

// ── 공통 헬퍼 ────────────────────────────────────────────────────────────

interface FileData { path?: string; url?: string; }
interface SseEvent { msg: string; output?: { data?: unknown[] }; }

function randomSessionHash(): string {
  return Math.random().toString(36).slice(2, 12);
}

async function applyFormat(
  uri: string,
  outputFormat: 'PNG' | 'JPG',
): Promise<string> {
  const result = await ImageManipulator.manipulateAsync(uri, [], {
    format: outputFormat === 'PNG' ? ImageManipulator.SaveFormat.PNG : ImageManipulator.SaveFormat.JPEG,
    compress: outputFormat === 'JPG' ? 0.92 : 1,
  });
  return result.uri;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
