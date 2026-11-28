import { router } from 'expo-router';

import { Paywall } from '@/src/components/Paywall';

/** ACT-07 in onboarding: after the free conversation and the plan, never before speaking. */
export default function OnboardingPaywall() {
  return (
    <Paywall
      onPurchased={(p) => router.replace({ pathname: '/onboarding/welcome-in', params: { trial: p.trialDays > 0 ? '1' : '0' } })}
      // Closed (after the one-time offer): the app opens in its locked state (ACC-03), via the reminder ask.
      onClose={() => router.replace('/onboarding/reminder')}
    />
  );
}
