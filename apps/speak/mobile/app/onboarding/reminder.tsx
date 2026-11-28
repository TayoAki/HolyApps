import { router } from 'expo-router';

import { ReminderPicker } from '@/src/components/ReminderPicker';
import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { useT } from '@/src/i18n';
import { rescheduleReminders, requestNotificationPermission, scheduleTrialReminder } from '@/src/services/notifications';
import { useEntitlement } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { space } from '@/src/theme';
import { Button, Text } from '@/src/ui';

/** ACT-09 Practice reminder: after the paywall, a time (7:30 pm), weekday chips, Save / Not now. */
export default function ReminderAsk() {
  const t = useT();
  const finish = () => {
    useSettings.getState().set({ onboardingDone: true, reminderAsked: true });
    router.replace('/');
  };
  const save = async () => {
    const granted = await requestNotificationPermission();
    useSettings.getState().set({ reminder: { ...useSettings.getState().reminder, enabled: granted } });
    if (granted) {
      await rescheduleReminders().catch(() => {});
      const ent = useEntitlement.getState();
      const start = useSettings.getState().trialStartedAt;
      if (ent.inTrial && start) await scheduleTrialReminder(start).catch(() => {});
    }
    finish();
  };
  return (
    <OnboardingFrame
      back={false}
      footer={
        <>
          <Button title={t('rem.save')} onPress={save} />
          <Button title={t('rem.notNow')} variant="ghost" size="md" onPress={finish} />
        </>
      }>
      <Text variant="title" style={{ marginTop: space.lg }}>
        {t('rem.title')}
      </Text>
      <Text muted>{t('rem.sub')}</Text>
      <ReminderPicker />
    </OnboardingFrame>
  );
}
