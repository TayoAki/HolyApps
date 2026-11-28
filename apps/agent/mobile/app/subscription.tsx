import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isSandboxPurchases } from '@/src/config';
import { useT } from '@/src/i18n';
import { shortDate } from '@/src/lib/format';
import { openManageSubscription, restore, sandboxEvent, usePlans } from '@/src/services/purchases';
import { useSession } from '@/src/store/session';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Text, TopBar, toast } from '@/src/ui';

/** ACC-04: current plan, renew date, price, change plan, restore, and the store's manage page. */
export default function Subscription() {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const me = useSession((s) => s.me);
  const plans = usePlans((s) => s.plans);
  const [busy, setBusy] = useState(false);
  const sub = me?.subscription;
  const plan = me?.plan ?? 'free';
  const price = plans.find((p) => p.productId === sub?.productId)?.priceString;
  const name = t(`me.plans.${plan}`);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <TopBar title={t('subscription.title')} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.md, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Text variant="label">{t('subscription.current')}</Text>
          <Text variant="title">
            {name}
            {sub?.period ? ` · ${sub.period === 'annual' ? t('paywall.yearly') : t('paywall.monthly')}` : ''}
          </Text>
          {plan === 'free' ? <Text muted>{t('subscription.freeBody')}</Text> : null}
          {price ? <Text>{price}</Text> : null}
          {sub?.expiresAt && plan !== 'free' ? <Text variant="caption">{sub.inTrial ? t('subscription.trialEnds', { date: shortDate(sub.expiresAt, locale) }) : sub.willRenew ? t('subscription.renews', { date: shortDate(sub.expiresAt, locale) }) : ''}</Text> : null}
        </View>
        {sub && plan !== 'free' && !sub.willRenew && sub.expiresAt ? (
          <View style={[styles.banner, { backgroundColor: colors.warnSoft }]}>
            <Text color={colors.warn}>{t('subscription.ends', { plan: name, date: shortDate(sub.expiresAt, locale) })}</Text>
          </View>
        ) : null}
        <Button title={t('subscription.changePlan')} onPress={() => router.push({ pathname: '/paywall', params: { tier: plan === 'plus' ? 'pro' : 'plus' } })} />
        <Button
          title={t('subscription.restore')}
          variant="secondary"
          loading={busy}
          onPress={async () => {
            setBusy(true);
            const r = await restore();
            setBusy(false);
            toast(r === 'restored' ? t('paywall.restored') : r === 'none' ? t('paywall.restoreNone') : t('paywall.failed'));
          }}
        />
        <Button title={Platform.OS === 'android' ? t('subscription.manageAndroid') : t('subscription.manageIos')} variant="ghost" icon="external" onPress={() => void openManageSubscription()} />
        {isSandboxPurchases() && plan !== 'free' ? (
          <View style={{ gap: space.sm, marginTop: space.lg }}>
            <Button title={t('subscription.sandboxCancel')} size="md" variant="secondary" onPress={() => void sandboxEvent('CANCELLATION')} />
            <Button title={t('subscription.sandboxExpire')} size="md" variant="secondary" onPress={() => void sandboxEvent('EXPIRATION')} />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  banner: { borderRadius: radius.md, padding: space.md },
});
