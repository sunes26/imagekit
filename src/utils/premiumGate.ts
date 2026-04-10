export type PremiumFeature =
  | 'pdf'
  | 'batch'
  | 'upscale_unlimited'
  | 'gif_convert'
  | 'background_remove';

interface PremiumAccessResult {
  readonly allowed: boolean;
  readonly message: string;
}

const FEATURE_MESSAGES: Record<PremiumFeature, string> = {
  pdf: 'PDF 변환은 프리미엄 기능입니다.',
  batch: '배치 처리는 프리미엄 기능입니다.',
  upscale_unlimited: '무제한 업스케일은 프리미엄 기능입니다.',
  gif_convert: 'GIF 변환은 프리미엄 기능입니다.',
  background_remove: '배경 제거는 프리미엄 기능입니다.',
};

/**
 * Check whether the current user has access to a premium feature.
 */
export function checkPremiumAccess(
  isPremium: boolean,
  feature: PremiumFeature,
): PremiumAccessResult {
  if (isPremium) {
    return { allowed: true, message: '' };
  }

  return {
    allowed: false,
    message: FEATURE_MESSAGES[feature],
  };
}

