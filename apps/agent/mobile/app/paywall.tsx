import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PLAN_LIMITS } from '@/src/api/contract';
import { config, isSandboxPurchases } from '@/src/config';
import { useT } from '@/src/i18n';
import { credits as fmt } from '@/src/lib/format';
import { loadPlans, purchase, restore, usePlans, type StorePlan } from '@/src/services/purchases';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Icon, IconButton, Row, Segmented, Text, toast } from '@/src/ui';

/**
 * ACT-07: Plus | Pro, a three-row comparison, yearly and monthly cards with the billed amount
 * largest, a CTA that follows the card, the disclosure line, and Restore, Terms, Privacy.
 */
export default function PaywallScreen() {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const params = useLocalSearchParams<{ tier?: 'plus' | 'pro'; reason?: string }>();
  const { plans, loading, error } = usePlans();
  const [tier, setTier] = useState<'plus' | 'pro'>(params.tier === 'pro' ? 'pro' : 'plus');
  const [period, setPeriod] = useState<'annual' | 'monthly'>('annual');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void loadPlans('default');
  }, []);

  const yearly = plans.find((p) => p.tier === tier && p.period === 'annual');
  const monthly = plans.find((p) => p.tier === tier && p.period === 'monthly');
  const plan = period === 'annual' ? yearly : monthly;
  const save = yearly && monthly ? Math.round((1 - yearly.price / (monthly.price * 12)) * 100) : 0;
  const lim = PLAN_LIMITS[tier];
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const buy = async (p: StorePlan | undefined) => {
    if (!p) return;
    setBusy(true);
    const r = await purchase(p);
    setBusy(false);
    if (r.result === 'purchased') {
      toast(t('paywall.purchased', { plan: t(`me.plans.${r.plan ?? tier}`), n: fmt(r.granted ?? lim.monthlyCredits, locale) }));
      close();
    } else if (r.result === 'failed') toast(t('paywall.failed'));
  };

  const reason = params.reason === 'best' ? t('paywall.reasonBest') : params.reason === 'repeat' ? t('paywall.reasonRepeat') : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.md, height: 48 }}>
        <IconButton name="close" label={t('common.close')} onPress={close} color={colors.muted} />
        <Pressable
          accessibilityRole="button"
          onPress={async () => {
            setBusy(true);
            const r = await restore();
            setBusy(false);
            toast(r === 'restored' ? t('paywall.restored') : r === 'none' ? t('paywall.restoreNone') : t('paywall.failed'));
            if (r === 'restored') close();
          }}>
          <Text variant="captionStrong" color={colors.muted}>
            {t('paywall.restore')}
          </Text>
        </Pressable>
      </Row>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        {isSandboxPurchases() ? <Badge label={t('paywall.sandbox')} tone="warn" /> : null}
        <Text variant="display">{t('paywall.headline')}</Text>
        {reason ? <Text muted>{reason}</Text> : null}
        <Segmented options={[{ value: 'plus', label: t('paywall.plus') }, { value: 'pro', label: t('paywall.pro') }]} value={tier} onChange={setTier} />
        <View style={[styles.table, { borderColor: colors.line, backgroundColor: colors.surface }]}>
          <Compare label={t('paywall.rowCredits')} value={fmt(lim.monthlyCredits, locale)} />
          <Compare label={t('paywall.rowParallel')} value={String(lim.parallelTasks)} />
          <Compare label={t('paywall.rowBest')} value={tier === 'pro' ? t('paywall.included') : '—'} on={tier === 'pro'} />
          <Compare label={t('paywall.rowSchedules')} value={String(lim.schedules)} last />
        </View>
        <Text variant="caption">{tier === 'plus' ? t('paywall.line') : t('paywall.linePro')}</Text>
        {loading && !plans.length ? (
          <ActivityIndicator />
        ) : error && !plans.length ? (
          <View style={{ gap: space.sm }}>
            <Text muted>{t('paywall.loadFailed')}</Text>
            <Button title={t('common.tryAgain')} variant="secondary" onPress={() => loadPlans('default')} />
          </View>
        ) : (
          <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
            {yearly ? (
              <PlanCard
                selected={period === 'annual'}
                onPress={() => setPeriod('annual')}
                title={t('paywall.yearly')}
                price={yearly.priceString}
                detail={`${t('paywall.perMonth', { price: yearly.perMonth ?? '' })}${yearly.trialDays ? ` · ${t('paywall.trial')}` : ''}`}
                badge={save > 0 ? t('paywall.save', { n: save }) : undefined}
              />
            ) : null}
            {monthly ? <PlanCard selected={period === 'monthly'} onPress={() => setPeriod('monthly')} title={t('paywall.monthly')} price={monthly.priceString} detail={t('paywall.perMonth', { price: monthly.priceString })} /> : null}
          </View>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, gap: space.sm, paddingTop: space.sm, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        <Button
          title={plan?.trialDays ? t('paywall.ctaTrial') : t('paywall.cta', { price: plan?.priceString ?? '', period: plan?.period === 'annual' ? t('paywall.year') : t('paywall.month') })}
          loading={busy}
          disabled={!plan}
          onPress={() => buy(plan)}
        />
        <Text variant="caption" center>
          {plan ? (plan.trialDays ? t('paywall.disclosureTrial', { price: plan.priceString }) : t('paywall.disclosure', { price: plan.priceString, period: plan.period === 'annual' ? t('paywall.year') : t('paywall.month') })) : ' '}
        </Text>
        <Row style={{ justifyContent: 'center' }} gap={space.lg}>
          <Text variant="caption" onPress={() => WebBrowser.openBrowserAsync(config.termsUrl)}>
            {t('me.terms')}
          </Text>
          <Text variant="caption" onPress={() => WebBrowser.openBrowserAsync(config.privacyUrl)}>
            {t('me.privacyPolicy')}
          </Text>
        </Row>
      </View>
    </SafeAreaView>
  );
}

function Compare({ label, value, on, last }: { label: string; value: string; on?: boolean; last?: boolean }) {
  const { colors } = useTheme();
  return (
    <Row style={[styles.compare, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line }]}>
      <Text style={{ flex: 1 }}>{label}</Text>
      {on ? <Icon name="checkCircle" size={16} color={colors.success} /> : null}
      <Text variant="bodyStrong">{value}</Text>
    </Row>
  );
}

function PlanCard({ selected, onPress, title, price, detail, badge }: { selected: boolean; onPress: () => void; title: string; price: string; detail: string; badge?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.plan, { borderColor: selected ? colors.ink : colors.line, backgroundColor: colors.surface, borderWidth: selected ? 2 : StyleSheet.hairlineWidth }]}>
      <View style={[styles.radio, { borderColor: selected ? colors.ink : colors.faint }]}>{selected ? <View style={[styles.dot, { backgroundColor: colors.ink }]} /> : null}</View>
      <View style={{ flex: 1, gap: 2 }}>
        <Row>
          <Text variant="bodyStrong">{title}</Text>
          {badge ? <Badge label={badge} tone="success" /> : null}
        </Row>
        <Text variant="caption">{detail}</Text>
      </View>
      <Text variant="title">{price}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, paddingHorizontal: space.lg },
  compare: { paddingVertical: space.md, gap: space.sm },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
