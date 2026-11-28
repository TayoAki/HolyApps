import { router, useLocalSearchParams } from 'expo-router';

import { Paywall } from '@/src/components/Paywall';

/** ACC-03: Start from a locked state opens the paywall with the situation as the reason. */
export default function PaywallScreen() {
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <Paywall reason={reason} closeDelayMs={0} onPurchased={close} onClose={close} />;
}
