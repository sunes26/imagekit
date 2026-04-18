/**
 * 구독/결제 서비스 — RevenueCat 래퍼
 *
 * Expo Go:    Mock (결제 불가)
 * EAS Build:  react-native-purchases (RevenueCat)
 *
 * 설정 필요:
 * 1. RevenueCat 대시보드에서 앱 등록 후 API 키 발급
 * 2. .env에 추가:
 *    EXPO_PUBLIC_REVENUECAT_ANDROID_KEY=appl_xxxxx
 *    EXPO_PUBLIC_REVENUECAT_IOS_KEY=appl_xxxxx
 */

import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { REVENUECAT_ANDROID_KEY, REVENUECAT_IOS_KEY } from '../config/apiKeys';

export type PremiumPlan = 'monthly' | 'lifetime';

export interface PurchaseResult {
  success: boolean;
  isActive: boolean;
  plan: PremiumPlan;
  error?: string;
}

export interface CustomerStatus {
  isActive: boolean;
  plan: PremiumPlan;
  /**
   * 구독 만료일 (ISO 8601). 평생 이용권 또는 비구독 상태일 경우 null.
   */
  expirationDate: string | null;
}

export interface PurchaseOffering {
  id: string;
  title: string;
  description: string;
  priceString: string;
  plan: PremiumPlan;
}

// usePurchase 훅에서 사용하는 타입 (PurchaseOffering의 alias)
export type PurchasePackage = PurchaseOffering;

export interface PurchaseService {
  initialize(): Promise<void>;
  getOfferings(): Promise<PurchaseOffering[]>;
  getPackages(): Promise<PurchasePackage[]>;
  purchase(packageId: string): Promise<PurchaseResult>;
  restore(): Promise<PurchaseResult>;
  restorePurchases(): Promise<PurchaseResult | null>;
  getCustomerStatus(): Promise<CustomerStatus>;
  setUserId(uid: string): void;
  logOut(): Promise<void>;
}

// ─── 원화 표시 가격 (Play Console 설정 가격과 일치) ────────────────────────
// UI에서 /월 suffix를 별도 렌더링하므로 priceString에는 포함하지 않음

const KRW_PRICE_STRINGS: Record<PremiumPlan, string> = {
  monthly: '₩4,900',
  lifetime: '₩29,900',
};

// ─── Mock 구현 (Expo Go) ──────────────────────────────────────────────────

const MOCK_PACKAGES: PurchasePackage[] = [
  {
    id: 'monthly',
    title: '월간 구독',
    description: '모든 프리미엄 기능 이용',
    priceString: KRW_PRICE_STRINGS.monthly,
    plan: 'monthly',
  },
  {
    id: 'lifetime',
    title: '평생 이용권',
    description: '한 번 결제로 영구 이용',
    priceString: KRW_PRICE_STRINGS.lifetime,
    plan: 'lifetime',
  },
];

const mockPurchaseService: PurchaseService = {
  async initialize() {},
  async getOfferings() { return MOCK_PACKAGES; },
  async getPackages()  { return MOCK_PACKAGES; },
  async purchase(_packageId) {
    throw new Error('결제는 EAS Build 이후 지원됩니다.');
  },
  async restore() {
    return { success: false, isActive: false, plan: 'monthly', error: '복원은 EAS Build 이후 지원됩니다.' };
  },
  async restorePurchases() { return null; },
  async getCustomerStatus() { return { isActive: false, plan: 'monthly', expirationDate: null }; },
  setUserId: () => {},
  async logOut() {},
};

// ─── RevenueCat 구현 (EAS Build) ──────────────────────────────────────────

import Purchases, { LOG_LEVEL } from 'react-native-purchases';

function mapOfferings(offerings: Awaited<ReturnType<typeof Purchases.getOfferings>>): PurchasePackage[] {
  const current = offerings.current;
  if (!current) return [];
  return current.availablePackages.map((pkg) => {
    const plan: PremiumPlan = pkg.identifier.includes('lifetime') ? 'lifetime' : 'monthly';
    // Play Console 설정 통화와 무관하게 원화로 표시.
    // 실제 결제는 Play Store가 사용자 지역 통화로 처리하므로 표시 가격만 변경.
    const priceString = KRW_PRICE_STRINGS[plan] ?? pkg.product.priceString;
    return {
      id: pkg.identifier,
      title: pkg.product.title,
      description: pkg.product.description,
      priceString,
      plan,
    };
  });
}

const revenueCatService: PurchaseService = {
  async initialize() {
    const apiKey = Platform.OS === 'android' ? REVENUECAT_ANDROID_KEY : REVENUECAT_IOS_KEY;
    if (!apiKey) return;
    if (__DEV__) Purchases.setLogLevel(LOG_LEVEL.DEBUG);
    await Purchases.configure({ apiKey });
  },

  async getOfferings() {
    return mapOfferings(await Purchases.getOfferings());
  },

  async getPackages() {
    return mapOfferings(await Purchases.getOfferings());
  },

  async purchase(packageId) {
    const offerings = await Purchases.getOfferings();
    const pkg = offerings.current?.availablePackages.find(
      (p) => p.identifier === packageId,
    );
    if (!pkg) throw new Error('상품을 찾을 수 없습니다.');
    await Purchases.purchasePackage(pkg);
    const isLifetime = packageId.includes('lifetime');
    const plan: PremiumPlan = isLifetime ? 'lifetime' : 'monthly';
    return { success: true, isActive: true, plan };
  },

  async restore() {
    const info = await Purchases.restorePurchases();
    const entitlement = info.entitlements.active['ImageKit Premium'];
    const isActive = !!entitlement;
    const plan: PremiumPlan = entitlement?.productIdentifier.includes('lifetime') ? 'lifetime' : 'monthly';
    return { success: true, isActive, plan };
  },

  async restorePurchases() {
    const info = await Purchases.restorePurchases();
    const entitlement = info.entitlements.active['ImageKit Premium'];
    if (!entitlement) return null;
    return {
      success: true,
      isActive: true,
      plan: entitlement.productIdentifier.includes('lifetime') ? 'lifetime' : 'monthly',
    };
  },

  async getCustomerStatus() {
    const info = await Purchases.getCustomerInfo();
    const entitlement = info.entitlements.active['ImageKit Premium'];
    const isActive = !!entitlement;
    const plan: PremiumPlan = entitlement?.productIdentifier.includes('lifetime') ? 'lifetime' : 'monthly';
    // 평생 이용권은 expirationDate 가 null 로 내려오므로 그대로 전달.
    const expirationDate = entitlement?.expirationDate ?? null;
    return { isActive, plan, expirationDate };
  },

  setUserId(uid) {
    Purchases.logIn(uid);
  },

  async logOut() {
    await Purchases.logOut();
  },
};

// ─── Factory ──────────────────────────────────────────────────────────────

const isExpoGo = Constants.executionEnvironment === 'storeClient';

export const purchaseService: PurchaseService = isExpoGo
  ? mockPurchaseService
  : revenueCatService;
