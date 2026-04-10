import { removeBackgroundCloud } from './backgroundRemover.cloud';
import { removeBackgroundOnDevice, DeviceNotSupportedError } from './backgroundRemover.device';

/**
 * 배경 제거 오케스트레이터 — 폴백 체인
 *
 * 1순위: 클라우드 (HF Gradio Space - BRIA-RMBG-1.4)
 *    ↓ 네트워크 오류 / 서버 다운 / 타임아웃 시 자동 전환
 * 2순위: 온디바이스 (MLKit/Vision — EAS Build 필요)
 *    ↓ EAS Build 전이거나 구버전 OS인 경우
 * 3순위: 에러 표시
 */

export type BgColor = 'transparent' | 'white' | 'black';
export type OutputFormat = 'PNG' | 'JPG';

export interface RemoveBgOptions {
  outputFormat: OutputFormat;
  bgColor: BgColor;
  onProgress?: (step: string) => void;
}

export interface RemoveBgResult {
  uri: string;
  size: number;
}

export async function removeBackground(
  imageUri: string,
  options: RemoveBgOptions,
): Promise<RemoveBgResult> {
  // ── 1순위: 클라우드 API ──────────────────────────────────────────────
  try {
    return await removeBackgroundCloud(imageUri, options);
  } catch (cloudErr) {
    // 온디바이스 폴백 시도
    options.onProgress?.('클라우드 처리 실패, 온디바이스로 전환 중...');
  }

  // ── 2순위: 온디바이스 (EAS Build 이후 활성화) ─────────────────────────
  try {
    return await removeBackgroundOnDevice(imageUri, options);
  } catch (deviceErr) {
    if (deviceErr instanceof DeviceNotSupportedError) {
      // 온디바이스 미지원 환경 → 최종 에러
      throw new Error(
        '배경 제거에 실패했습니다.\n네트워크 연결을 확인하거나 잠시 후 다시 시도해주세요.',
      );
    }
    // 온디바이스 처리 중 오류
    throw new Error(
      `배경 제거 실패: ${deviceErr instanceof Error ? deviceErr.message : String(deviceErr)}`,
    );
  }
}
