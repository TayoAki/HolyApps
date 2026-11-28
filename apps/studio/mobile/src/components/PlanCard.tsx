import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { showActions } from '@/src/components/Sheets';
import { isSandboxPurchases } from '@/src/config';
import { fmtDay } from '@/src/lib/format';
import { manageSubscription, sandboxPlanAction, useStore } from '@/src/services/purchases';
import { useSession } from '@/src/store/session';
import { space, useTheme } from '@/src/theme';
import { Badge, Button, Card, Icon, Row, Text, toast } from '@/src/ui';

const NAME = { free: 'Free', plus: 'Plus', pro: 'Pro' } as const;

/** PAY-03: plan, price, renewal sentence, what renews, and Manage or cancel in one tap. */
export function PlanCard() {
  const { colors } = useTheme();
  const me = useSession((s) => s.me);
  const plans = useStore((s) => s.plans);
  const [busy, setBusy] = useState(false);
  if (!me) return null;
  const rules = me.catalog.plans.find((p) => p.id === me.plan);
  const option = plans.find((p) => p.productId === me.productId);
  const price = option ? `${option.priceString}/${option.period === 'year' ? 'year' : 'month'}` : me.productId?.includes('annual') ? '$99.99/year' : me.plan === 'pro' ? '$34.99/month' : '$14.99/month';

  if (me.plan === 'free') {
    return (
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="title">Free</Text>
          <Badge label="Current plan" tone="muted" />
        </Row>
        <Text variant="caption">
          {me.catalog.free.secondsPerDay} seconds and {me.catalog.free.previewsPerDay} previews every day, clips up to {me.catalog.free.maxDurationS} s, a small mark on exports.
        </Text>
        <Button title="See Plus and Pro" variant="ink" size="md" onPress={() => router.push('/paywall')} testID="see-plans" />
      </Card>
    );
  }

  const manage = async () => {
    setBusy(true);
    const r = await manageSubscription();
    setBusy(false);
    if (r === 'sandbox') {
      showActions(
        [
          { label: 'Cancel plan (sandbox)', destructive: true, onPress: () => sandboxPlanAction('cancel').then(() => toast('Cancelled. Your seconds stay until the end of the period.')) },
          { label: 'Renew now (sandbox)', onPress: () => sandboxPlanAction('renew').then(() => toast('Renewed.')) },
          { label: 'End plan now (sandbox)', onPress: () => sandboxPlanAction('expire').then(() => toast('Back on Free.')) },
          { label: 'Payment problem (sandbox)', onPress: () => sandboxPlanAction('billing_issue') },
        ],
        'Sandbox subscription',
        'On a phone this opens the App Store subscription sheet.',
      );
    }
  };

  return (
    <Card testID="plan-card">
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="title">{NAME[me.plan]}</Text>
        <Text variant="bodyStrong">{price}</Text>
      </Row>
      {me.billingIssue ? (
        <Row gap={space.sm}>
          <Icon name="warning" size={14} color={colors.danger} />
          <Text variant="caption" color={colors.danger} style={{ flex: 1 }}>
            The store couldn't take the last payment. Update it in your App Store account to keep your plan.
          </Text>
        </Row>
      ) : null}
      <Text variant="caption" color={colors.ink}>
        {me.willRenew
          ? `Renews ${fmtDay(me.renewsAt)} for ${option?.priceString ?? price.split('/')[0]}.`
          : `${NAME[me.plan]} ends ${fmtDay(me.renewsAt)}. Your seconds stay until then. Bought seconds never expire.`}
      </Text>
      {rules ? (
        <Text variant="caption">
          Each month: {rules.secondsPerMonth} seconds, {rules.previewsPerMonth.toLocaleString()} previews, {rules.missRefundsPerMonth} misses refunded.
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title="Manage or cancel" size="md" variant="secondary" style={{ flex: 1 }} loading={busy} onPress={manage} testID="manage-plan" />
        {me.plan === 'plus' ? <Button title="Pro" size="md" variant="secondary" onPress={() => router.push('/paywall')} /> : null}
      </View>
      {isSandboxPurchases() ? <Text variant="caption">Sandbox: changes are simulated through the server's sandbox endpoint.</Text> : null}
    </Card>
  );
}
