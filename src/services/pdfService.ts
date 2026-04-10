import { printToFileAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';
import { File as ExpoFile } from 'expo-file-system';

export type PageSize = 'A4' | 'Letter';

export interface PdfOptions {
  readonly pageSize: PageSize;
  readonly quality: number;
}

export interface PdfResult {
  readonly uri: string;
  readonly pageCount: number;
}

export interface PdfInfo {
  readonly uri: string;
  readonly size: number;
  readonly exists: boolean;
}

// ── Page dimensions (CSS pixels at 72 DPI) ──────────────────

const PAGE_DIMENSIONS: Record<PageSize, { width: number; height: number }> = {
  A4: { width: 595, height: 842 },
  Letter: { width: 612, height: 792 },
};

// ── Public API ───────────────────────────────────────────────

/**
 * Convert an array of image URIs into a single PDF file.
 * Each image is placed on its own page, scaled to fit the page size.
 */
export async function imagesToPdf(
  imageUris: readonly string[],
  options: PdfOptions,
): Promise<PdfResult> {
  if (imageUris.length === 0) {
    throw new Error('변환할 이미지가 없습니다.');
  }

  const { pageSize, quality } = options;
  const dims = PAGE_DIMENSIONS[pageSize];

  // Margin in CSS pixels
  const margin = 20;
  const contentWidth = dims.width - margin * 2;
  const contentHeight = dims.height - margin * 2;

  const imagePages = imageUris.map(
    (uri) => `
      <div style="
        page-break-after: always;
        width: ${dims.width}px;
        height: ${dims.height}px;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: ${margin}px;
        box-sizing: border-box;
      ">
        <img
          src="${uri}"
          style="
            max-width: ${contentWidth}px;
            max-height: ${contentHeight}px;
            object-fit: contain;
          "
        />
      </div>
    `,
  );

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          * { margin: 0; padding: 0; }
          @page { size: ${pageSize}; margin: 0; }
          body { margin: 0; padding: 0; }
        </style>
      </head>
      <body>
        ${imagePages.join('')}
      </body>
    </html>
  `;

  const result = await printToFileAsync({
    html,
    width: dims.width,
    height: dims.height,
  });

  return {
    uri: result.uri,
    pageCount: imageUris.length,
  };
}

/**
 * Get basic info about a PDF file (size, existence).
 */
export async function getPdfInfo(uri: string): Promise<PdfInfo> {
  try {
    const file = new ExpoFile(uri);
    if (!file.exists) {
      return { uri, size: 0, exists: false };
    }
    const info = file.info();
    return {
      uri,
      size: info.size ?? 0,
      exists: true,
    };
  } catch {
    return { uri, size: 0, exists: false };
  }
}

/**
 * Share a PDF file via the system share sheet.
 */
export async function sharePdf(uri: string): Promise<void> {
  await shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: 'PDF 파일 공유',
    UTI: 'com.adobe.pdf',
  });
}
