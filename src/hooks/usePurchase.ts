import { useState, useEffect, useCallback } from 'react';
import { purchaseService, type PurchasePackage } from '../services/purchaseService';
import { useAppStore } from '../store/useAppStore';
import { syncPremiumToFirestore } from '../services/userService';

interface UsePurchaseResult {
  packages: PurchasePackage[];
  isLoading: boolean;
  isPurchasing: boolean;
  purchase: (packageId: string) => Promise<{ success: boolean; error?: string }>;
  restore: () => Promise<{ success: boolean; error?: string }>;
}

export function usePurchase(): UsePurchaseResult {
  const setPremiumStatus = useAppStore((s) => s.setPremiumStatus);
  const user = useAppStore((s) => s.user);

  const [packages, setPackages] = useState<PurchasePackage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPurchasing, setIsPurchasing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await purchaseService.initialize();
        const pkgs = await purchaseService.getPackages();
        if (!cancelled) setPackages(pkgs);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const purchase = useCallback(async (packageId: string) => {
    setIsPurchasing(true);
    try {
      const result = await purchaseService.purchase(packageId);
      if (result.success) {
        const status = await purchaseService.getCustomerStatus();
        setPremiumStatus(status.isActive, status.plan);
        if (user?.uid) {
          await syncPremiumToFirestore(user.uid, status.isActive, status.plan).catch(() => {});
        }
      }
      return result;
    } finally {
      setIsPurchasing(false);
    }
  }, [setPremiumStatus, user]);

  const restore = useCallback(async () => {
    setIsPurchasing(true);
    try {
      const result = await purchaseService.restore();
      if (result.success && result.isActive) {
        const status = await purchaseService.getCustomerStatus();
        setPremiumStatus(status.isActive, status.plan);
        if (user?.uid) {
          await syncPremiumToFirestore(user.uid, status.isActive, status.plan).catch(() => {});
        }
      }
      return { success: result.success, error: result.error };
    } finally {
      setIsPurchasing(false);
    }
  }, [setPremiumStatus, user]);

  return { packages, isLoading, isPurchasing, purchase, restore };
}
