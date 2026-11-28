import { router, useLocalSearchParams } from 'expo-router';

import { Paywall } from '@/src/components/Paywall';

/** In-app paywall for gated actions (ACC-03), with the reason shown under the headline. */
export default function PaywallScreen() {
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <Paywall reason={reason} closeDelayMs={0} onPurchased={close} onClose={close} />;
}
