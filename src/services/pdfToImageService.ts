/**
 * PDF → 이미지 추출 서비스 — 추상화 레이어
 *
 * Expo Go:    UnsupportedError (네이티브 PDF 렌더러 필요)
 * EAS Build:  react-native-pdf-thumbnail
 */


export type PdfOutputFormat = 'JPG' | 'PNG';
export type PdfPageRange = 'all' | number[];

export interface PdfToImageOptions {
  outputFormat: PdfOutputFormat;
  dpi: 72 | 150 | 300;
  pageRange: PdfPageRange;
  onProgress?: (current: number, total: number) => void;
}

export interface PdfToImageResult {
  uris: string[];
  pageCount: number;
}

export class PdfToImageUnsupportedError extends Error {
  constructor() {
    super(
      'PDF → 이미지 추출은 EAS Build 이후 지원됩니다.\n' +
      '현재 Expo Go 환경에서는 네이티브 PDF 렌더러를 사용할 수 없습니다.',
    );
    this.name = 'PdfToImageUnsupportedError';
  }
}

export interface PdfToImageService {
  isSupported(): boolean;
  extract(pdfUri: string, options: PdfToImageOptions): Promise<PdfToImageResult>;
}

// ─── Expo Go 구현 — 지원 불가 안내 ──────────────────────────────────────

const unsupportedService: PdfToImageService = {
  isSupported: () => false,
  async extract(_pdfUri, _options) {
    throw new PdfToImageUnsupportedError();
  },
};

// ─── Factory ──────────────────────────────────────────────────────────────
// react-native-pdf-thumbnail 패키지 Kotlin 호환성 문제로 현재 비활성화 상태입니다.

export const pdfToImageService: PdfToImageService = unsupportedService;
