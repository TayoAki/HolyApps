import { router } from 'expo-router';
import { View } from 'react-native';

import { formatDate } from '@/src/lib/util';
import { isSandboxPurchases } from '@/src/config';
import { openManageSubscription, resetSandboxPremium, restore, useEntitlement } from '@/src/services/purchases';
import { space } from '@/src/theme';
import { Badge, Button, Card, ListRow, Screen, Section, Text, TopBar, toast } from '@/src/ui';

/** ACC-02: status, renewal, manage, restore; ACC-06: a short "before you go" step. */
export default function Subscription() {
  const ent = useEntitlement();
  return (
    <Screen padded={false}>
      <TopBar title="Subscription" />
      <View style={{ paddingHorizontal: space.xl, gap: space.md }}>
        <Card>
          <Badge label={ent.premium ? (ent.inTrial ? 'Free trial' : 'Premium') : 'Not subscribed'} tone={ent.premium ? 'accent' : 'gold'} />
          <Text variant="title">{ent.premium ? 'Kept Premium' : 'Your notes are safe'}</Text>
          <Text muted>
            {ent.premium
              ? ent.expiresAt
                ? `${ent.inTrial ? 'Trial ends' : ent.willRenew ? 'Renews' : 'Ends'} on ${formatDate(ent.expiresAt, { weekday: 'long', month: 'long', day: 'numeric' })}.`
                : 'Active.'
              : 'You can still read every note, verse and card. Renew to record, import, generate notes, study and ask.'}
          </Text>
          {!ent.premium ? <Button title="See plans" onPress={() => router.push('/paywall')} /> : null}
        </Card>
        <Section>
          <ListRow icon="gear" title="Manage subscription" subtitle="Change plan or cancel in your App Store account" onPress={() => (ent.premium ? router.push('/settings/cancel') : openManageSubscription())} />
          <ListRow icon="refresh" title="Restore purchases" subtitle="Bought Kept on another device?" onPress={async () => { const r = await restore(); toast(r === 'restored' ? 'Restored' : r === 'none' ? 'No purchases found for this account.' : 'Restore failed. Try again.'); }} />
        </Section>
        {__DEV__ && isSandboxPurchases() ? (
          <Section title="Sandbox (debug builds only)">
            <ListRow icon="undo" title="End sandbox premium" subtitle="Test the paywall again. No RevenueCat key is set." onPress={() => { resetSandboxPremium(); toast('Sandbox premium ended'); }} />
          </Section>
        ) : null}
      </View>
    </Screen>
  );
}
