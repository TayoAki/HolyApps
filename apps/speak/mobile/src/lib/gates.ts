import { router } from 'expo-router';

import { tr } from '@/src/i18n';
import { useEntitlement } from '@/src/services/purchases';

/** ACC-03: gated actions open the paywall with the scenario at the top. Returns true when allowed. */
export function requirePro(reason?: string): boolean {
  if (useEntitlement.getState().premium) return true;
  router.push({ pathname: '/paywall', params: reason ? { reason } : {} });
  return false;
}

export type ConversationParams = {
  kind: 'trial' | 'scenario' | 'custom' | 'free';
  scenarioId?: string;
  customId?: string;
  characterId?: string;
  topic?: string;
  mode?: 'live' | 'standard';
  inputMode?: 'handsfree' | 'hold';
  from?: 'onboarding';
};

/** Opens the conversation modal (TALK-01) after the gate. */
export function startConversation(p: ConversationParams, title?: string): boolean {
  if (p.kind !== 'trial' && !requirePro(title ? tr('pay.headerNoTrial') : undefined)) return false;
  router.push({ pathname: '/conversation', params: p as Record<string, string> });
  return true;
}
