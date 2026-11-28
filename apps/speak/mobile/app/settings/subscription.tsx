import { router } from 'expo-router';
import { Switch, View } from 'react-native';

import { isSandboxPurchases } from '@/src/config';
import { useT } from '@/src/i18n';
import { formatDate } from '@/src/lib/util';
import { cancelTrialReminder, scheduleTrialReminder } from '@/src/services/notifications';
import { useEffect } from 'react';
import { loadPlans, openManageSubscription, resetSandboxPremium, restore, useEntitlement } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Card, Divider, ListRow, Screen, Section, Text, TopBar, toast } from '@/src/ui';

/**
 * ACC-02 Subscription management: plan and status with the date (trial ends, renews, cancelled
 * with access until), Manage subscription (store sheet), Restore, Change plan, the trial reminder.
 */
export default function Subscription() {
  const { colors } = useTheme();
  const t = useT();
  const s = useSettings();
  const ent = useEntitlement();
  const date = (ts: number | null) => (ts ? formatDate(ts, s.uiLanguage, { month: 'long', day: 'numeric' }) : '');
  useEffect(() => {
    loadPlans().catch(() => {});
  }, []);
  const weekly = ent.plans.find((p) => p.id === 'weekly');
  const annual = ent.plans.find((p) => p.id === 'annual');
  return (
    <Screen edges={['top', 'bottom']} padded={false}>
      <TopBar title={t('sub.title')} />
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.xl }}>
        {ent.premium ? (
          <Card tone="accent">
            <Text variant="heading">{t('me.pro')}</Text>
            <Text>{ent.inTrial ? t('sub.trialEnds', { date: date(ent.expiresAt) }) : ent.willRenew ? t('sub.renews', { date: date(ent.expiresAt) }) : t('sub.cancelled', { date: date(ent.expiresAt) })}</Text>
          </Card>
        ) : (
          <Card>
            <Text variant="heading">{t('sub.none')}</Text>
            <Text muted>{t('sub.noneBody')}</Text>
            <Button title={t('sub.seePlans')} onPress={() => router.push('/paywall')} />
          </Card>
        )}
        <Section>
          {ent.premium ? <ListRow icon="gear" title={t('sub.manage')} onPress={() => openManageSubscription()} /> : null}
          <Divider />
          <ListRow
            icon="refresh"
            title={t('sub.restore')}
            onPress={async () => {
              const r = await restore();
              toast(r === 'restored' ? t('sub.restored') : r === 'none' ? t('pay.restoreNone') : t('pay.restoreFailed'));
            }}
          />
          <Divider />
          <ListRow icon="cards" title={t('sub.change')} subtitle={weekly && annual ? t('sub.changeBody', { w: weekly.priceString, y: annual.priceString, perWeek: annual.perWeek }) : undefined} onPress={() => openManageSubscription()} />
          {ent.inTrial ? (
            <>
              <Divider />
              <ListRow
                icon="bell"
                title={t('sub.remind')}
                chevron={false}
                right={
                  <Switch
                    value={s.trialRemind}
                    onValueChange={(v) => {
                      s.set({ trialRemind: v });
                      if (v && s.trialStartedAt) scheduleTrialReminder(s.trialStartedAt).catch(() => {});
                      else cancelTrialReminder().catch(() => {});
                    }}
                  />
                }
              />
            </>
          ) : null}
        </Section>
        {isSandboxPurchases() && ent.premium ? (
          <Button title={t('sub.sandboxEnd')} variant="ghost" size="md" onPress={() => resetSandboxPremium()} style={{ marginTop: space.xl }} />
        ) : null}
        <Text variant="caption" color={colors.faint} style={{ marginTop: space.md }}>
          {t('help.a1')}
        </Text>
      </View>
    </Screen>
  );
}
