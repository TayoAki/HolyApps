import { create } from 'zustand';

import type { UsageResponse } from '@/src/api/contract';
import { api } from '@/src/api/client';
import { getSettings } from '@/src/store/settings';

/** ACC-03: the server is the source of truth for the daily live limit and the free trial. */
export const useUsage = create<{ usage: UsageResponse | null }>(() => ({ usage: null }));

export async function refreshUsage() {
  try {
    const usage = await api.usage();
    useUsage.setState({ usage });
    if (usage.trialConversationUsed && !getSettings().trialConversationUsed) getSettings().set({ trialConversationUsed: true });
  } catch {
    /* offline: keep the last answer */
  }
}
