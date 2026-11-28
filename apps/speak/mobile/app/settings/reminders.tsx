import { Switch, View } from 'react-native';

import { ReminderPicker } from '@/src/components/ReminderPicker';
import { useT } from '@/src/i18n';
import { notificationPermission, rescheduleReminders, requestNotificationPermission } from '@/src/services/notifications';
import { useSettings } from '@/src/store/settings';
import { space } from '@/src/theme';
import { ListRow, Screen, Section, Text, TopBar, toast } from '@/src/ui';

/** ACT-09 settings: turn the daily reminder on or off, its time and days. */
export default function Reminders() {
  const t = useT();
  const s = useSettings();
  const toggle = async (on: boolean) => {
    if (on && (await notificationPermission()) !== 'granted' && !(await requestNotificationPermission())) {
      toast(t('rem.denied'));
      return;
    }
    s.set({ reminder: { ...s.reminder, enabled: on } });
    await rescheduleReminders().catch(() => {});
  };
  return (
    <Screen edges={['top', 'bottom']} padded={false}>
      <TopBar title={t('me.reminders')} />
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.xl }}>
        <ListRow icon="bell" title={t('rem.enabled')} chevron={false} right={<Switch value={s.reminder.enabled} onValueChange={toggle} />} />
        <Section>
          <ReminderPicker />
        </Section>
        <Text variant="caption" style={{ marginTop: space.lg }}>
          {t('rem.sub')}
        </Text>
      </View>
    </Screen>
  );
}
