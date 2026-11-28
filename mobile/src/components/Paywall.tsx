import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { config, isSandboxPurchases } from '@/src/config';
import { addDays, formatDate, plural } from '@/src/lib/util';
import { scheduleTrialReminder } from '@/src/services/notifications';
import { loadPlans, purchase, restore, useEntitlement, type Plan } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Icon, type IconName, IconButton, Row, Text, toast } from '@/src/ui';

const BENEFITS: [IconName, string][] = [
  ['notes', 'Notes, transcript and every verse from each sermon'],
  ['cards', 'Flashcards and a six-day plan built from your sermon'],
  ['camera', 'Scan a page, ask questions, study any passage'],
  ['book', 'Offline Bible with highlights and verse cards'],
];

/**
 * ACT-07 paywall: two plan cards (trial on the card, not a toggle), a dated timeline for the
 * trial, a disclosure line that follows the selected plan, Restore/Terms/Privacy.
 * ACT-08: the first close shows a one-time offer when an "exit_offer" offering exists.
 */
export function Paywall({
  reason,
  onPurchased,
  onClose,
  closeDelayMs = 2500,
}: {
  reason?: string;
  onPurchased: () => void;
  onClose?: () => void;
  closeDelayMs?: number;
}) {
  const { colors } = useTheme();
  const { plans, exitPlan, loadingPlans, plansError } = useEntitlement();
  const { exitOfferSeen, set } = useSettings();
  const [selected, setSelected] = useState<Plan['id']>('weekly');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [showClose, setShowClose] = useState(closeDelayMs === 0);
  const [exitOpen, setExitOpen] = useState(false);

  useEffect(() => {
    loadPlans();
    const t = setTimeout(() => setShowClose(true), closeDelayMs);
    return () => clearTimeout(t);
  }, [closeDelayMs]);

  const weekly = plans.find((p) => p.id === 'weekly');
  const annual = plans.find((p) => p.id === 'annual');
  const plan = plans.find((p) => p.id === selected) ?? plans[0];
  const savePct = weekly && annual ? Math.round((1 - annual.price / (weekly.price * 52)) * 100) : 0;
  const trial = plan?.trialDays ?? 0;

  const timeline = useMemo(() => {
    const today = new Date();
    return [
      { icon: 'checkCircle' as IconName, title: 'Plan created', body: 'Your reminders and study plan are ready.', done: true },
      { icon: 'bolt' as IconName, title: 'Today', body: 'Full access: record, notes, cards and studies.' },
      { icon: 'bell' as IconName, title: formatDate(addDays(today, trial - 1).getTime(), { weekday: 'long', month: 'short', day: 'numeric' }), body: 'We remind you before your trial ends.' },
      { icon: 'star' as IconName, title: formatDate(addDays(today, trial).getTime(), { weekday: 'long', month: 'short', day: 'numeric' }), body: `Billing starts at ${plan?.priceString ?? ''}/week. Cancel anytime before.` },
    ];
  }, [trial, plan?.priceString]);

  const buy = async (p: Plan | undefined | null) => {
    if (!p) return;
    setBusy(true);
    setMessage(null);
    const r = await purchase(p);
    setBusy(false);
    if (r.result === 'purchased') {
      if (p.trialDays > 0) scheduleTrialReminder().catch(() => {});
      onPurchased();
    } else if (r.result === 'failed') setMessage(r.message ?? 'The purchase did not go through. You have not been charged.');
  };

  const close = () => {
    if (!exitOfferSeen && exitPlan) {
      set({ exitOfferSeen: true });
      setExitOpen(true);
      return;
    }
    onClose?.();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.md, height: 48 }}>
        {onClose && showClose ? <IconButton name="close" label="Close" onPress={close} color={colors.muted} /> : <View style={{ width: 40 }} />}
        <Pressable
          accessibilityRole="button"
          onPress={async () => {
            setBusy(true);
            const r = await restore();
            setBusy(false);
            if (r === 'restored') onPurchased();
            else toast(r === 'none' ? 'No active subscription found for this Apple ID.' : 'Restore failed. Check your connection and try again.');
          }}>
          <Text variant="caption" color={colors.muted}>
            Restore
          </Text>
        </Pressable>
      </Row>

      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg }}>
        {isSandboxPurchases() ? <Badge label="Sandbox · purchases are simulated" tone="gold" /> : null}
        <View style={{ gap: space.sm }}>
          <Text variant="display">Remember every sermon</Text>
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
            <Button title="Try again" variant="secondary" onPress={() => loadPlans()} />
          </View>
        ) : (
          <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
            {weekly ? (
              <PlanCard
                selected={selected === 'weekly'}
                onPress={() => setSelected('weekly')}
                title={weekly.trialDays ? `${plural(weekly.trialDays, 'day')} free` : 'Weekly'}
                price={weekly.priceString}
                detail={weekly.trialDays ? `then ${weekly.priceString} per week` : 'billed weekly'}
              />
            ) : null}
            {annual ? (
              <PlanCard
                selected={selected === 'annual'}
                onPress={() => setSelected('annual')}
                title="Yearly"
                price={annual.priceString}
                detail={`${annual.perWeek}, billed yearly`}
                badge={savePct > 0 ? `Save ${savePct}%` : undefined}
              />
            ) : null}
          </View>
        )}

        {plan && trial > 0 ? (
          <View style={{ gap: space.md }}>
            {timeline.map((t, i) => (
              <Row key={t.title} gap={space.md} style={{ alignItems: 'flex-start' }}>
                <View style={{ alignItems: 'center' }}>
                  <View style={[styles.tlDot, { backgroundColor: t.done ? colors.accent : colors.surface2 }]}>
                    <Icon name={t.icon} size={14} color={t.done ? colors.onAccent : colors.ink} />
                  </View>
                  {i < timeline.length - 1 ? <View style={[styles.tlLine, { backgroundColor: colors.line }]} /> : null}
                </View>
                <View style={{ flex: 1, gap: 2, paddingBottom: space.sm }}>
                  <Text variant="bodyStrong" style={t.done ? { textDecorationLine: 'line-through', color: colors.muted } : undefined}>
                    {t.title}
                  </Text>
                  <Text variant="caption">{t.body}</Text>
                </View>
              </Row>
            ))}
          </View>
        ) : null}
        {message ? <Text color={colors.danger}>{message}</Text> : null}
      </ScrollView>

      <View style={{ paddingHorizontal: space.xl, gap: space.sm, paddingTop: space.sm }}>
        <Button title={trial > 0 ? 'Start free trial' : 'Continue'} loading={busy} disabled={!plan} onPress={() => buy(plan)} />
        <Text variant="caption" center>
          {plan
            ? trial > 0
              ? `${plural(trial, 'day')} free, then ${plan.priceString}/week. Cancel anytime.`
              : `${plan.priceString} billed ${plan.id === 'annual' ? 'yearly' : 'weekly'}. Cancel anytime.`
            : ' '}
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

      <Modal visible={exitOpen} transparent animationType="fade" onRequestClose={() => setExitOpen(false)}>
        <View style={[styles.exitWrap, { backgroundColor: colors.overlay }]}>
          <View style={[styles.exit, { backgroundColor: colors.surface }]}>
            <Badge label="One-time offer" tone="gold" />
            <Text variant="title">Your first year for {exitPlan?.priceString}</Text>
            {annual ? (
              <Text muted>
                <Text muted style={{ textDecorationLine: 'line-through' }}>{annual.priceString}</Text> · {exitPlan?.perWeek}. This offer is only shown once.
              </Text>
            ) : null}
            <Button title="Claim offer" loading={busy} onPress={() => buy(exitPlan)} />
            <Button
              title="No thanks"
              variant="ghost"
              onPress={() => {
                setExitOpen(false);
                onClose?.();
              }}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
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
      <View style={[styles.radio, { borderColor: selected ? colors.ink : colors.faint }]}>{selected ? <View style={[styles.radioDot, { backgroundColor: colors.ink }]} /> : null}</View>
      <View style={{ flex: 1, gap: 2 }}>
        <Row>
          <Text variant="bodyStrong">{title}</Text>
          {badge ? <Badge label={badge} tone="accent" /> : null}
        </Row>
        <Text variant="caption">{detail}</Text>
      </View>
      <Text variant="title">{price}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  benefitIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  tlDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tlLine: { width: 2, flex: 1, minHeight: 16, marginTop: 2 },
  exitWrap: { flex: 1, justifyContent: 'center', padding: space.xl },
  exit: { borderRadius: radius.xl, padding: space.xl, gap: space.md },
});
