import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { config, isSandboxPurchases } from '@/src/config';
import { useSongs } from '@/src/db/songs';
import { refreshMe } from '@/src/lib/access';
import { formatDate } from '@/src/lib/util';
import { openManageSubscription, requestRefund, restore, useEntitlement } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { space } from '@/src/theme';
import { Badge, Button, Card, Divider, ListRow, Screen, Section, Text, toast, TopBar } from '@/src/ui';

/** ACC-02: what you have, what you've used, how to change it. Nothing expires. */
export default function Plan() {
  const ent = useEntitlement();
  const me = useSettings((s) => s.lastMe);
  const songs = useSongs();
  useEffect(() => {
    void refreshMe();
  }, []);
  const bought = (songs ?? []).filter((s) => s.unlock === 'purchase');
  const yearly = ent.productId?.includes('yearly');
  return (
    <Screen edges={['top']}>
      <TopBar title="Plan and purchases" />
      <Card>
        {isSandboxPurchases() ? <Badge label="Sandbox" tone="gold" /> : null}
        <Text variant="title">{ent.plus ? (yearly ? 'Plus yearly' : 'Plus monthly') : 'Free'}</Text>
        {ent.plus && ent.expiresAt ? (
          <Text variant="caption">
            {ent.inTrial
              ? `Trial ends ${formatDate(ent.expiresAt, { month: 'short', day: 'numeric' })}. We'll remind you on ${formatDate(ent.expiresAt - 2 * 86_400_000, { month: 'short', day: 'numeric' })}.`
              : `${ent.willRenew ? 'Renews' : 'Ends'} ${formatDate(ent.expiresAt, { month: 'short', day: 'numeric', year: 'numeric' })}`}
          </Text>
        ) : null}
        {ent.plus ? (
          <Text variant="bodyStrong">
            This month: {me?.monthlySongs.used ?? 0} of {me?.monthlySongs.limit ?? config.plusSongsPerMonth} songs
            {me ? ` · resets ${formatDate(Date.parse(me.monthlySongs.resetsAt), { month: 'short', day: 'numeric' })}` : ''}
          </Text>
        ) : (
          <Text variant="bodyStrong">{me?.freeSongUsedOn ? `Free song: used on ${me.freeSongUsedOn.title}` : 'Free song: available'}</Text>
        )}
        <View style={{ gap: space.sm, marginTop: space.sm }}>
          {ent.plus ? (
            <>
              <Button title="Change plan" variant="secondary" size="md" onPress={openManageSubscription} />
              <Button title="Cancel" variant="ghost" size="md" onPress={openManageSubscription} />
            </>
          ) : (
            <Button title="See Plus and one-song prices" size="md" onPress={() => router.push('/paywall')} />
          )}
        </View>
      </Card>
      <Text variant="caption" style={{ marginTop: space.sm }}>
        Songs you made stay playable at every level if Plus ends. New songs and exports need Plus or a one-song purchase.
      </Text>
      <Section title="Songs you bought">
        {bought.length ? (
          bought.map((s) => <ListRow key={s.id} icon="note" title={s.title} subtitle="Yours to keep" onPress={() => router.push({ pathname: '/song/[id]', params: { id: s.id } })} />)
        ) : (
          <Text variant="caption">{me?.unlocksAvailable ? `${me.unlocksAvailable} song purchase ready to use` : 'None yet. Each song is $2.99, sold one at a time.'}</Text>
        )}
      </Section>
      <Section title="Purchases">
        <ListRow
          icon="refresh"
          title="Restore purchases"
          onPress={async () => {
            const r = await restore();
            toast(r === 'restored' ? 'Plus restored.' : r === 'none' ? 'No active Plus subscription found.' : 'Restore failed. Try again.');
          }}
        />
        <Divider />
        <ListRow icon="undo" title="Request a refund" onPress={() => void requestRefund()} />
        <Divider />
        <ListRow icon="gift" title="Redeem code" onPress={() => void openManageSubscription()} />
      </Section>
    </Screen>
  );
}
