import { Redirect } from 'expo-router';

import { useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';

/** ACT-01: a returning user with a session skips straight to Home. */
export default function Index() {
  const token = useSession((s) => s.token);
  const onboarded = useSettings((s) => s.onboardingDone);
  if (!token) return <Redirect href="/welcome" />;
  if (!onboarded) return <Redirect href="/onboarding/need" />;
  return <Redirect href="/(tabs)" />;
}
