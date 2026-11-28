import { router, useLocalSearchParams } from 'expo-router';

import { Paywall } from '@/src/components/Paywall';
import { refreshMe } from '@/src/lib/access';
import { usePaywallResult } from '@/src/store/draft';
import { toast } from '@/src/ui';

/**
 * ACT-05 placements: after the first line (first_song), at Arrange for another song (arrange,
 * offering song_unlock), Levels 3-4 of a classic, MusicXML/MIDI export, play-along.
 */
export default function PaywallScreen() {
  const p = useLocalSearchParams<{ context?: string; songTitle?: string; offering?: string; reason?: string; next?: string }>();
  const close = () => {
    if (p.next) router.replace(p.next as never);
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  const reason =
    p.reason ??
    (p.context === 'arrange'
      ? 'Your free song is used. Get Plus, or buy just this song.'
      : p.context === 'export'
        ? 'MusicXML and MIDI export come with Plus.'
        : p.context === 'first_song'
          ? `Your first song is yours to keep. Add the next one with Plus, or buy songs one at a time.`
          : undefined);
  return (
    <Paywall
      songTitle={p.context === 'arrange' ? p.songTitle : undefined}
      reason={reason}
      offering={p.offering === 'song_unlock' ? 'song_unlock' : 'default'}
      allowOneSong={p.context !== 'classic_level' && p.context !== 'export'}
      onClose={close}
      onDone={(o) => {
        usePaywallResult.getState().set(o.kind === 'one_song' ? { kind: 'one_song', unlockToken: o.unlockToken } : { kind: 'plus' });
        void refreshMe();
        toast(o.kind === 'plus' ? 'Plus is on. Enjoy your songs.' : 'Song unlocked. Yours to keep.');
        close();
      }}
    />
  );
}
