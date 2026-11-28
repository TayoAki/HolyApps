import { useEffect, useState } from 'react';
import { Linking, Switch, View } from 'react-native';

import { formatTime, shortDay } from '@/src/lib/util';
import { notificationPermission, requestNotificationPermission, rescheduleReminders } from '@/src/services/notifications';
import { type Reminders, useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Card, Chip, Row, Screen, Section, Text, TopBar } from '@/src/ui';

/** DAY-04: reminder cards with toggles and a preview of each notification (TIDE's layout). */
export default function RemindersScreen() {
  const { colors } = useTheme();
  const s = useSettings();
  const [perm, setPerm] = useState<'granted' | 'denied' | 'undetermined'>('granted');
  useEffect(() => {
    notificationPermission().then(setPerm);
  }, []);
  useEffect(() => {
    rescheduleReminders().catch(() => {});
  }, [s.reminders, s.serviceDay, s.serviceHour, s.serviceMinute, s.dailyHour, s.dailyMinute, s.remindMinutesBefore]);

  const toggle = (k: keyof Reminders, v: boolean) => s.set({ reminders: { ...s.reminders, [k]: v }, checklist: { ...s.checklist, reminderSet: true } });
  const shift = (h: number, m: number, d: number) => {
    const t = (h * 60 + m + d + 1440) % 1440;
    return [Math.floor(t / 60), t % 60] as const;
  };

  return (
    <Screen padded={false}>
      <TopBar title="Reminders" />
      <View style={{ paddingHorizontal: space.xl, gap: space.md }}>
        {perm !== 'granted' ? (
          <Card tone="gold">
            <Text variant="heading">Notifications are off</Text>
            <Text muted>Turn them on to get your Sunday reminder and daily step.</Text>
            <Button title={perm === 'denied' ? 'Open Settings' : 'Turn on'} size="md" onPress={async () => (perm === 'denied' ? Linking.openSettings() : setPerm((await requestNotificationPermission()) ? 'granted' : 'denied'))} />
          </Card>
        ) : null}

        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="heading">Sunday service</Text>
            <Switch value={s.reminders.sunday} onValueChange={(v) => toggle('sunday', v)} trackColor={{ true: colors.accent }} />
          </Row>
          <Text variant="caption">“Ready to capture today’s sermon?”</Text>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <Chip key={d} label={shortDay(d - 1)} selected={s.serviceDay === d} onPress={() => s.set({ serviceDay: d })} />
            ))}
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text>Service starts</Text>
            <Row>
              <Button title="−" variant="secondary" size="md" onPress={() => { const [h, m] = shift(s.serviceHour, s.serviceMinute, -15); s.set({ serviceHour: h, serviceMinute: m }); }} />
              <Text variant="bodyStrong" style={{ minWidth: 80, textAlign: 'center' }}>{formatTime(s.serviceHour, s.serviceMinute)}</Text>
              <Button title="+" variant="secondary" size="md" onPress={() => { const [h, m] = shift(s.serviceHour, s.serviceMinute, 15); s.set({ serviceHour: h, serviceMinute: m }); }} />
            </Row>
          </Row>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {[0, 15, 30, 60].map((m) => (
              <Chip key={m} label={m ? `${m} min before` : 'At start'} selected={s.remindMinutesBefore === m} onPress={() => s.set({ remindMinutesBefore: m })} />
            ))}
          </Row>
        </Card>

        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="heading">Daily step</Text>
            <Switch value={s.reminders.daily} onValueChange={(v) => toggle('daily', v)} trackColor={{ true: colors.accent }} />
          </Row>
          <Text variant="caption">“Your daily step is ready”: verse, teaching, prayer and cards due</Text>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text>Time</Text>
            <Row>
              <Button title="−" variant="secondary" size="md" onPress={() => { const [h, m] = shift(s.dailyHour, s.dailyMinute, -15); s.set({ dailyHour: h, dailyMinute: m }); }} />
              <Text variant="bodyStrong" style={{ minWidth: 80, textAlign: 'center' }}>{formatTime(s.dailyHour, s.dailyMinute)}</Text>
              <Button title="+" variant="secondary" size="md" onPress={() => { const [h, m] = shift(s.dailyHour, s.dailyMinute, 15); s.set({ dailyHour: h, dailyMinute: m }); }} />
            </Row>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text>Include review cards</Text>
            <Switch value={s.reminders.cards} onValueChange={(v) => toggle('cards', v)} trackColor={{ true: colors.accent }} />
          </Row>
        </Card>

        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="heading">Midweek recap</Text>
            <Switch value={s.reminders.midweek} onValueChange={(v) => toggle('midweek', v)} trackColor={{ true: colors.accent }} />
          </Row>
          <Text variant="caption">“Take two minutes with Sunday’s big idea” at 7:00 PM</Text>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {[3, 4, 5].map((d) => (
              <Chip key={d} label={shortDay(d - 1)} selected={s.reminders.midweekDay === d} onPress={() => s.set({ reminders: { ...s.reminders, midweekDay: d } })} />
            ))}
          </Row>
        </Card>
        <Section>
          <Text variant="caption">Reminders are scheduled on your phone. Nothing is sent to our servers.</Text>
        </Section>
      </View>
    </Screen>
  );
}
