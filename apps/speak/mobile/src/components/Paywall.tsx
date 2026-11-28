import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PlayButton } from '@/src/components/common';
import { config, isSandboxPurchases } from '@/src/config';
import { useT } from '@/src/i18n';
import { addDays, formatDate } from '@/src/lib/util';
import { scheduleTrialReminder } from '@/src/services/notifications';
import { loadPlans, purchase, restore, useEntitlement, type Plan } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Icon, IconButton, Row, Text, toast, type IconName } from '@/src/ui';

/**
 * ACT-07 Paywall with trial timeline and reminder: comes after the free conversation, never
 * before. Yearly preselected; the billed amount is the biggest number on each card; a dated
 * Today / Day 2 / Day 3 timeline; "No charge today. We'll remind you a day before."
 * ACT-08: the first close shows a one-time offer when the exit_offer offering exists.
 */
export function Paywall({ reason, onPurchased, onClose, closeDelayMs = 2000 }: { reason?: string; onPurchased: (p: Plan) => void; onClose?: () => void; closeDelayMs?: number }) {
  const { colors } = useTheme();
  const t = useT();
  const { plans, exitPlan, loadingPlans, plansError } = useEntitlement();
  const { exitOfferSeen, firstPhrase, uiLanguage, set } = useSettings();
  const [selected, setSelected] = useState<Plan['id']>('annual');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [showClose, setShowClose] = useState(closeDelayMs === 0);
  const [exitOpen, setExitOpen] = useState(false);

  useEffect(() => {
    loadPlans();
    const tm = setTimeout(() => setShowClose(true), closeDelayMs);
    return () => clearTimeout(tm);
  }, [closeDelayMs]);

  const weekly = plans.find((p) => p.id === 'weekly');
  const annual = plans.find((p) => p.id === 'annual');
  const plan = plans.find((p) => p.id === selected) ?? plans[0];
  const savePct = weekly && annual ? Math.floor((1 - annual.price / (weekly.price * 52)) * 100) : 0;
  const trial = plan?.trialDays ?? 0;
  const chargeDate = useMemo(() => formatDate(addDays(new Date(), trial).getTime(), uiLanguage, { month: 'short', day: 'numeric' }), [trial, uiLanguage]);

  const buy = async (p: Plan | undefined | null) => {
    if (!p) return;
    setBusy(true);
    setMessage(null);
    const r = await purchase(p);
    setBusy(false);
    if (r.result === 'purchased') {
      if (p.trialDays > 0) {
        set({ trialStartedAt: Date.now() });
        scheduleTrialReminder().catch(() => {});
      }
      onPurchased(p);
    } else if (r.result === 'failed') setMessage(t('pay.failed'));
  };

  const close = () => {
    if (!exitOfferSeen && exitPlan) {
      set({ exitOfferSeen: true });
      setExitOpen(true);
      return;
    }
    onClose?.();
  };

  const timeline: { icon: IconName; title: string; body: string }[] = [
    { icon: 'bolt', title: t('pay.today'), body: t('pay.todayBody') },
    { icon: 'bell', title: t('pay.day2'), body: t('pay.day2Body') },
    { icon: 'star', title: t('pay.day3'), body: t('pay.day3Body', { date: chargeDate }) },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.md, height: 48 }}>
        {onClose && showClose ? <IconButton name="close" label={t('common.close')} onPress={close} color={colors.muted} /> : <View style={{ width: 40 }} />}
        <Pressable
          accessibilityRole="button"
          hitSlop={10}
          onPress={async () => {
            setBusy(true);
            const r = await restore();
            setBusy(false);
            if (r === 'restored' && plan) onPurchased(plan);
            else toast(r === 'none' ? t('pay.restoreNone') : t('pay.restoreFailed'));
          }}>
          <Text variant="caption" color={colors.muted}>
            {t('pay.restore')}
          </Text>
        </Pressable>
      </Row>

      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg }}>
        {isSandboxPurchases() ? <Badge label={t('pay.sandbox')} tone="gold" /> : null}
        <View style={{ gap: space.sm }}>
          <Text variant="display">{trial > 0 ? t('pay.header') : t('pay.headerNoTrial')}</Text>
          {reason ? <Text muted>{reason}</Text> : null}
        </View>

        {firstPhrase ? (
          <View style={[styles.phrase, { backgroundColor: colors.goldSoft }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="caption">{firstPhrase.native}</Text>
              <Text variant="large">{firstPhrase.en}</Text>
            </View>
            <PlayButton text={firstPhrase.en} />
          </View>
        ) : (
          <View style={{ gap: space.sm }}>
            {(['pay.benefit1', 'pay.benefit2', 'pay.benefit3'] as const).map((k, i) => (
              <Row key={k} gap={space.md}>
                <View style={[styles.benefitIcon, { backgroundColor: colors.accentSoft }]}>
                  <Icon name={(['hand', 'translate', 'talk'] as IconName[])[i]!} size={16} color={colors.accent} />
                </View>
                <Text style={{ flex: 1 }}>{t(k)}</Text>
              </Row>
            ))}
          </View>
        )}

        {trial > 0 ? (
          <View style={{ gap: 0 }}>
            {timeline.map((x, i) => (
              <Row key={x.title} gap={space.md} style={{ alignItems: 'flex-start' }}>
                <View style={{ alignItems: 'center' }}>
                  <View style={[styles.tlDot, { backgroundColor: i === 0 ? colors.accent : colors.surface2 }]}>
                    <Icon name={x.icon} size={14} color={i === 0 ? colors.onAccent : colors.ink} />
                  </View>
                  {i < timeline.length - 1 ? <View style={[styles.tlLine, { backgroundColor: colors.line }]} /> : null}
                </View>
                <View style={{ flex: 1, gap: 2, paddingBottom: space.md }}>
                  <Text variant="bodyStrong">{x.title}</Text>
                  <Text variant="caption">{x.body}</Text>
                </View>
              </Row>
            ))}
          </View>
        ) : null}

        {loadingPlans && !plans.length ? (
          <View style={{ paddingVertical: space.xxl }}>
            <ActivityIndicator />
          </View>
        ) : plansError && !plans.length ? (
          <View style={{ gap: space.sm }}>
            <Text muted>{t('pay.pricesFailed')}</Text>
            <Button title={t('common.tryAgain')} variant="secondary" onPress={() => loadPlans()} />
          </View>
        ) : (
          <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
            {annual ? (
              <PlanCard
                selected={selected === 'annual'}
                onPress={() => setSelected('annual')}
                title={t('pay.yearly')}
                price={annual.priceString}
                detail={annual.trialDays ? t('pay.yearlyDetail', { price: annual.priceString, perWeek: annual.perWeek }) : t('pay.yearlyDetailNoTrial', { price: annual.priceString, perWeek: annual.perWeek })}
                badge={savePct > 0 ? t('pay.save', { pct: savePct }) : undefined}
              />
            ) : null}
            {weekly ? (
              <PlanCard
                selected={selected === 'weekly'}
                onPress={() => setSelected('weekly')}
                title={t('pay.weekly')}
                price={weekly.priceString}
                detail={weekly.trialDays ? t('pay.weeklyDetail', { price: weekly.priceString }) : t('pay.weeklyDetailNoTrial', { price: weekly.priceString })}
              />
            ) : null}
          </View>
        )}
        {message ? <Text color={colors.danger}>{message}</Text> : null}
      </ScrollView>

      <View style={{ paddingHorizontal: space.xl, gap: space.sm, paddingTop: space.sm, paddingBottom: space.sm }}>
        <Button title={trial > 0 ? t('pay.cta') : t('pay.ctaNoTrial')} loading={busy} disabled={!plan} onPress={() => buy(plan)} />
        <Text variant="caption" center>
          {plan ? (trial > 0 ? t('pay.under') : t('pay.underNoTrial', { price: plan.priceString, period: plan.id === 'annual' ? t('pay.perYear') : t('pay.perWeek') })) : ' '}
        </Text>
        <Row style={{ justifyContent: 'center' }} gap={space.lg}>
          <Text variant="caption" color={colors.muted} onPress={() => WebBrowser.openBrowserAsync(config.termsUrl)}>
            {t('pay.terms')}
          </Text>
          <Text variant="caption" color={colors.muted} onPress={() => WebBrowser.openBrowserAsync(config.privacyUrl)}>
            {t('pay.privacy')}
          </Text>
        </Row>
      </View>

      <Modal visible={exitOpen} transparent animationType="fade" onRequestClose={() => setExitOpen(false)}>
        <View style={[styles.exitWrap, { backgroundColor: colors.overlay }]}>
          <View style={[styles.exit, { backgroundColor: colors.surface }]}>
            <Badge label={t('pay.exitBadge')} tone="gold" />
            <Text variant="title">{t('pay.exitTitle', { price: exitPlan?.priceString ?? '' })}</Text>
            {annual ? (
              <Text muted>
                <Text muted style={{ textDecorationLine: 'line-through' }}>
                  {annual.priceString}
                </Text>{' '}
                · {t('pay.exitPerWeek', { perWeek: exitPlan?.perWeek ?? '' })}
              </Text>
            ) : null}
            <Text variant="caption">{t('pay.exitNote')}</Text>
            <Button title={t('pay.exitClaim')} loading={busy} onPress={() => buy(exitPlan)} />
            <Button
              title={t('pay.exitNo')}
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
      style={[styles.plan, { borderColor: selected ? colors.accent : colors.line, backgroundColor: selected ? colors.accentSoft : colors.surface, borderWidth: selected ? 2 : StyleSheet.hairlineWidth }]}>
      <View style={[styles.radio, { borderColor: selected ? colors.accent : colors.faint }]}>{selected ? <View style={[styles.radioDot, { backgroundColor: colors.accent }]} /> : null}</View>
      <View style={{ flex: 1, gap: 4 }}>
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
  phrase: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, padding: space.lg },
  benefitIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  tlDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tlLine: { width: 2, flex: 1, minHeight: 14, marginVertical: 2 },
  exitWrap: { flex: 1, justifyContent: 'center', padding: space.xl },
  exit: { borderRadius: radius.xl, padding: space.xl, gap: space.md },
});
