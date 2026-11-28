import { router } from 'expo-router';

import type { GenerateBlock } from '@/src/services/jobs';
import { useEntitlement } from '@/src/services/purchases';
import { micPermission, useRecording } from '@/src/services/recorder';

/** Gated actions open the paywall with context (ACC-03). Returns true when allowed. */
export function requirePremium(reason: string): boolean {
  if (useEntitlement.getState().premium) return true;
  router.push({ pathname: '/paywall', params: { reason } });
  return false;
}

/** One tap from the Record tab (CAP-01). Handles premium, mic priming and denial. */
export async function startRecordingFlow() {
  if (useRecording.getState().status !== 'idle') {
    router.push('/record');
    return;
  }
  if (!requirePremium('Renew to record this Sunday’s sermon.')) return;
  const perm = await micPermission();
  if (perm === 'granted') router.push({ pathname: '/record', params: { autostart: '1' } });
  else router.push({ pathname: '/mic-permission', params: { denied: perm === 'denied' ? '1' : '0' } });
}

export function handleGenerateBlock(block: GenerateBlock | null, noteId?: string) {
  if (!block) return;
  if (block === 'needs_premium') router.push({ pathname: '/paywall', params: { reason: 'Renew to turn recordings into notes.' } });
  else if (block === 'needs_consent') router.push({ pathname: '/consent', params: noteId ? { noteId } : {} });
}
