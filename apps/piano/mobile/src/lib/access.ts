import { useEffect } from 'react';

import { api } from '@/src/api/client';
import { config } from '@/src/config';
import { useEntitlement } from '@/src/services/purchases';
import { getSettings, useSettings } from '@/src/store/settings';

export async function refreshMe() {
  try {
    const me = await api.me();
    getSettings().set({ lastMe: me });
    return me;
  } catch {
    return getSettings().lastMe;
  }
}

export type ArrangeOffer =
  | { kind: 'free'; label: string; line: string }
  | { kind: 'plus'; label: string; line: string }
  | { kind: 'purchase'; label: string; line: string; reason: 'free_used' | 'quota' };

/** What Arrange costs right now (ADD-01 status line, ADD-05 button). Never in coins. */
export function useArrangeOffer(): ArrangeOffer {
  const me = useSettings((s) => s.lastMe);
  const plus = useEntitlement((s) => s.plus);
  useEffect(() => {
    void refreshMe();
  }, [plus]);
  const limit = me?.monthlySongs.limit ?? config.plusSongsPerMonth;
  const used = me?.monthlySongs.used ?? 0;
  if (plus) {
    if (used >= limit) return { kind: 'purchase', label: 'Arrange for $2.99', line: `You've made ${used} songs this month`, reason: 'quota' };
    return { kind: 'plus', label: 'Arrange', line: `This month: ${used} of ${limit} songs` };
  }
  if (!me || me.freeSongAvailable) return { kind: 'free', label: 'Arrange (free song)', line: '1 free song left' };
  return { kind: 'purchase', label: 'Arrange for $2.99', line: 'Next song: $2.99 or Plus', reason: 'free_used' };
}
