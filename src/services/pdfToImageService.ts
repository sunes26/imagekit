/**
 * PDF → 이미지 추출 서비스 — 추상화 레이어
 *
 * Expo Go:    UnsupportedError (네이티브 PDF 렌더러 필요)
 * EAS Build:  react-native-pdf-page-image
 */

import Constants from 'expo-constants';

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

// ─── EAS Build 구현 (react-native-pdf-page-image) ────────────────────────

import PdfPageImage from 'react-native-pdf-page-image';

const nativePdfService: PdfToImageService = {
  isSupported: () => true,

  async extract(pdfUri, options) {
    const { pageRange, onProgress } = options;

    // 전체 페이지 생성
    const allPages: Array<{ uri: string; width: number; height: number }> =
      await PdfPageImage.generateAllPages(pdfUri);
    const pageCount = allPages.length;

    const pages =
      pageRange === 'all'
        ? allPages
        : pageRange.map((i) => allPages[i]).filter(Boolean);

    const uris: string[] = [];
    for (let i = 0; i < pages.length; i++) {
      uris.push(pages[i].uri);
      onProgress?.(i + 1, pages.length);
    }

    return { uris, pageCount };
  },
};

// ─── Factory ──────────────────────────────────────────────────────────────

const isExpoGo = Constants.executionEnvironment === 'storeClient';

export const pdfToImageService: PdfToImageService = isExpoGo
  ? unsupportedService
  : nativePdfService;
