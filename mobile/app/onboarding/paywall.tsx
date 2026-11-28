import { router } from 'expo-router';

import { Paywall } from '@/src/components/Paywall';
import { useSettings } from '@/src/store/settings';

/**
 * Onboarding paywall (ACT-07). Soft variant: the close button appears after a short delay and
 * leads into the app with gated actions. For a hard paywall, pass onClose={undefined}.
 */
export default function OnboardingPaywall() {
  const set = useSettings((s) => s.set);
  return (
    <Paywall
      onPurchased={() => router.replace('/onboarding/first-note')}
      onClose={() => {
        set({ onboardingDone: true });
        router.replace('/');
      }}
    />
  );
}
