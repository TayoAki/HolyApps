import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import { config, isSandboxPurchases } from '@/src/config';
import { addDays, formatDate } from '@/src/lib/util';
import { scheduleTrialReminder } from '@/src/services/notifications';
import { loadPlans, purchase, restore, useEntitlement, type Plan } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Icon, type IconName, Row, Text, toast } from '@/src/ui';

const BENEFITS: [IconName, string][] = [
  ['note', 'Any song, at all four levels'],
  ['ear', 'Practise with your piano listening'],
  ['printer', 'Print and export'],
];

export type PaywallOutcome = { kind: 'plus' } | { kind: 'one_song'; unlockToken: string };

/**
 * ACT-05: Plus yearly (7-day trial, selected), Plus monthly, and "Just this song?" one song at
 * $2.99, in one list. No coins. "Not now" from the first frame, Restore, Terms, Privacy, the fair
 * use line and a dated trial timeline with a reminder toggle.
 */
export function Paywall({
  songTitle,
  reason,
  offering = 'default',
  allowOneSong = true,
  onDone,
  onClose,
}: {
  songTitle?: string;
  reason?: string;
  offering?: 'default' | 'song_unlock';
  allowOneSong?: boolean;
  onDone: (o: PaywallOutcome) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const { plans, loadingPlans, plansError } = useEntitlement();
  const trialReminder = useSettings((s) => s.trialReminder);
  const set = useSettings((s) => s.set);
  const [selected, setSelected] = useState<Plan['id']>(offering === 'song_unlock' && allowOneSong ? 'one_song' : 'yearly');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    void loadPlans(offering);
    api
      .health()
      .then(() => setOnline(true))
      .catch(() => setOnline(isSandboxPurchases()));
  }, [offering]);

  const yearly = plans.find((p) => p.id === 'yearly');
  const monthly = plans.find((p) => p.id === 'monthly');
  const one = allowOneSong ? plans.find((p) => p.id === 'one_song') : undefined;
  const plan = plans.find((p) => p.id === selected) ?? yearly;
  const trial = plan?.trialDays ?? 0;

  const timeline = useMemo(() => {
    const today = new Date();
    return [
      { icon: 'bolt' as IconName, title: 'Today', body: 'Plus starts: new songs, all levels, export.' },
      { icon: 'bell' as IconName, title: `Day 5 · ${formatDate(addDays(today, 4).getTime(), { month: 'short', day: 'numeric' })}`, body: 'We remind you before the trial ends.' },
      { icon: 'star' as IconName, title: `Day 7 · ${formatDate(addDays(today, 7).getTime(), { month: 'short', day: 'numeric' })}`, body: `Trial ends, you're charged ${yearly?.priceString ?? '$39.99'}. Cancel anytime before.` },
    ];
  }, [yearly?.priceString]);

  const buy = async () => {
    if (!plan) return;
    setBusy(true);
    setMessage(null);
    const r = await purchase(plan);
    if (r.result === 'purchased') {
      if (plan.id === 'one_song') {
        try {
          const u = await api.songUnlock(r.transactionId ?? `tx_${Date.now()}`);
          setBusy(false);
          onDone({ kind: 'one_song', unlockToken: u.unlockToken });
        } catch (e) {
          setBusy(false);
          setMessage(`Your purchase went through, but we couldn't confirm it yet. ${friendlyError(e)} Tap Restore to try again.`);
        }
        return;
      }
      if (plan.trialDays > 0 && trialReminder) scheduleTrialReminder(plan.trialDays).catch(() => undefined);
      setBusy(false);
      onDone({ kind: 'plus' });
      return;
    }
    setBusy(false);
    if (r.result === 'pending') setMessage('Waiting for approval. Your song stays in "Ready to arrange" until then.');
    else if (r.result === 'failed') setMessage(r.message ?? 'The purchase did not go through. You have not been charged.');
  };

  const cta = !plan ? 'Continue' : plan.id === 'one_song' ? `Buy this song for ${plan.priceString}` : trial > 0 ? 'Start 7 days free' : `Subscribe for ${plan.priceString} a month`;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.lg, height: 48 }}>
        <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10} testID="paywall-not-now">
          <Text variant="bodyStrong" color={colors.muted}>
            Not now
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={async () => {
            setBusy(true);
            const r = await restore();
            setBusy(false);
            if (r === 'restored') onDone({ kind: 'plus' });
            else toast(r === 'none' ? 'No active Plus subscription found. Songs you bought stay in your library.' : 'Restore failed. Check your connection and try again.');
          }}>
          <Text variant="caption" color={colors.muted}>
            Restore purchases
          </Text>
        </Pressable>
      </Row>

      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg }}>
        {isSandboxPurchases() ? <Badge label="Sandbox · purchases are simulated" tone="gold" /> : null}
        <View style={{ gap: space.sm }}>
          <Text variant="display">Keep going with more songs.</Text>
          {reason ? <Text muted>{reason}</Text> : null}
        </View>
        <View style={{ gap: space.md }}>
          {BENEFITS.map(([icon, text]) => (
            <Row key={text} gap={space.md}>
              <View style={[styles.benefitIcon, { backgroundColor: colors.accentSoft }]}>
                <Icon name={icon} size={16} color={colors.accent} />
              </View>
              <Text style={{ flex: 1 }}>{text}</Text>
            </Row>
          ))}
        </View>

        {loadingPlans && !plans.length ? (
          <View style={{ paddingVertical: space.xxl }}>
            <ActivityIndicator />
          </View>
        ) : plansError && !plans.length ? (
          <View style={{ gap: space.sm }}>
            <Text muted>Prices didn’t load. {plansError}</Text>
            <Button title="Try again" variant="secondary" onPress={() => loadPlans(offering)} />
          </View>
        ) : (
          <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
            {yearly ? (
              <PlanCard
                testID="plan-yearly"
                selected={selected === 'yearly'}
                onPress={() => setSelected('yearly')}
                title="Plus yearly"
                price={yearly.priceString}
                detail={yearly.trialDays ? `${yearly.trialDays} days free, then ${yearly.priceString} a year (${yearly.perMonth})` : `${yearly.priceString} a year (${yearly.perMonth})`}
                badge="Best value"
              />
            ) : null}
            {selected === 'yearly' && yearly?.trialDays ? (
              <View style={[styles.timeline, { borderColor: colors.line }]}>
                {timeline.map((t, i) => (
                  <Row key={t.title} gap={space.md} style={{ alignItems: 'flex-start' }}>
                    <View style={{ alignItems: 'center' }}>
                      <View style={[styles.tlDot, { backgroundColor: i === 0 ? colors.accent : colors.surface2 }]}>
                        <Icon name={t.icon} size={13} color={i === 0 ? colors.onAccent : colors.ink} />
                      </View>
                      {i < timeline.length - 1 ? <View style={[styles.tlLine, { backgroundColor: colors.line }]} /> : null}
                    </View>
                    <View style={{ flex: 1, gap: 1, paddingBottom: 6 }}>
                      <Text variant="bodyStrong" style={{ fontSize: 15 }}>
                        {t.title}
                      </Text>
                      <Text variant="caption">{t.body}</Text>
                    </View>
                  </Row>
                ))}
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text variant="caption" style={{ flex: 1 }} color={colors.ink}>
                    Remind me before my trial ends
                  </Text>
                  <Switch value={trialReminder} onValueChange={(v) => set({ trialReminder: v })} accessibilityLabel="Remind me before my trial ends" />
                </Row>
              </View>
            ) : null}
            {monthly ? <PlanCard testID="plan-monthly" selected={selected === 'monthly'} onPress={() => setSelected('monthly')} title="Plus monthly" price={monthly.priceString} detail="Billed monthly, no trial" /> : null}
            {one ? (
              <>
                <Row style={{ marginTop: space.sm }}>
                  <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.line }} />
                  <Text variant="label">Just this song?</Text>
                  <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.line }} />
                </Row>
                <PlanCard
                  testID="plan-one-song"
                  selected={selected === 'one_song'}
                  onPress={() => setSelected('one_song')}
                  title={songTitle ? `One song: ${songTitle}` : 'One song'}
                  price={one.priceString}
                  detail="Yours to keep · all four levels · printable"
                />
              </>
            ) : null}
          </View>
        )}
        <Text variant="caption" center>
          Plus includes up to {config.plusSongsPerMonth} new songs a month. Songs you've made stay yours if you cancel.
        </Text>
        {message ? <Text color={colors.danger}>{message}</Text> : null}
      </ScrollView>

      <View style={{ paddingHorizontal: space.xl, gap: space.sm, paddingTop: space.sm }}>
        <Button testID="paywall-buy" title={online ? cta : 'Connect to the internet to buy'} loading={busy} disabled={!plan || !online} onPress={buy} />
        <Text variant="caption" center>
          {plan?.id === 'one_song'
            ? `${plan.priceString} once. No subscription, no coins.`
            : plan?.id === 'monthly'
              ? `${plan.priceString} a month. Renews monthly. Cancel anytime in Settings.`
              : `${yearly?.trialDays ?? 7} days free, then ${yearly?.priceString ?? '$39.99'} a year. Renews yearly. Cancel anytime in Settings.`}
        </Text>
        <Row style={{ justifyContent: 'center' }} gap={space.lg}>
          <Text variant="caption" color={colors.muted} onPress={() => WebBrowser.openBrowserAsync(config.termsUrl)}>
            Terms
          </Text>
          <Text variant="caption" color={colors.muted} onPress={() => WebBrowser.openBrowserAsync(config.privacyUrl)}>
            Privacy
          </Text>
        </Row>
      </View>
    </SafeAreaView>
  );
}

function PlanCard({ selected, onPress, title, price, detail, badge, testID }: { selected: boolean; onPress: () => void; title: string; price: string; detail: string; badge?: string; testID?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.plan, { borderColor: selected ? colors.accent : colors.line, backgroundColor: colors.surface, borderWidth: selected ? 2 : StyleSheet.hairlineWidth }]}>
      <View style={[styles.radio, { borderColor: selected ? colors.accent : colors.faint }]}>{selected ? <View style={[styles.radioDot, { backgroundColor: colors.accent }]} /> : null}</View>
      <View style={{ flex: 1, gap: 2 }}>
        <Row style={{ flexWrap: 'wrap' }}>
          <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
            {title}
          </Text>
          {badge ? <Badge label={badge} tone="accent" /> : null}
        </Row>
        <Text variant="caption">{detail}</Text>
      </View>
      <Text variant="heading">{price}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  benefitIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  timeline: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: space.lg, gap: 4 },
  tlDot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  tlLine: { width: 2, flex: 1, minHeight: 12, marginTop: 2 },
});
