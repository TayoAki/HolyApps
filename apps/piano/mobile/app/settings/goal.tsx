import { Platform, Switch, View } from 'react-native';

import { rescheduleReminders } from '@/src/services/notifications';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Chip, Row, Screen, Section, Text, toast, TopBar } from '@/src/ui';
import { formatTime } from '@/src/lib/util';

const WEEKDAYS: [number, string][] = [
  [2, 'M'],
  [3, 'T'],
  [4, 'W'],
  [5, 'T'],
  [6, 'F'],
  [7, 'S'],
  [1, 'S'],
];

/** PROG-02 weekly goal (2, 3 or 5 days; 10 minutes counts) and PROG-03 reminders. */
export default function Goal() {
  const { colors } = useTheme();
  const goal = useSettings((s) => s.weeklyGoalDays);
  const reminder = useSettings((s) => s.reminder);
  const set = useSettings((s) => s.set);
  const save = (r: typeof reminder) => {
    set({ reminder: r });
    void rescheduleReminders().catch(() => undefined);
  };
  return (
    <Screen edges={['top']}>
      <TopBar title="Weekly goal and reminders" />
      <Text variant="title">How many days a week can you play?</Text>
      <Text muted>10 minutes counts. Weeks in a row count, not days, so a busy Tuesday doesn't break anything.</Text>
      <Row gap={space.sm} style={{ marginTop: space.md }}>
        {[2, 3, 5].map((d) => (
          <Chip key={d} label={`${d} days`} selected={goal === d} onPress={() => set({ weeklyGoalDays: d, reminder: { ...reminder, weekdays: d === 2 ? [3, 6] : d === 3 ? [2, 4, 6] : [2, 3, 4, 5, 6] } })} />
        ))}
      </Row>
      <Section title="Reminders">
        <Row style={{ justifyContent: 'space-between' }}>
          <Text>Remind me to practise</Text>
          <Switch value={reminder.enabled} onValueChange={(v) => save({ ...reminder, enabled: v })} accessibilityLabel="Practice reminders" />
        </Row>
        <Text variant="caption">When do you usually play?</Text>
        <Row gap={space.sm}>
          <Button title="−" size="md" variant="secondary" onPress={() => save({ ...reminder, ...stepTime(reminder.hour, reminder.minute, -30) })} />
          <Text variant="title">{formatTime(reminder.hour, reminder.minute)}</Text>
          <Button title="+" size="md" variant="secondary" onPress={() => save({ ...reminder, ...stepTime(reminder.hour, reminder.minute, 30) })} />
        </Row>
        <Row gap={6}>
          {WEEKDAYS.map(([w, l], i) => {
            const on = reminder.weekdays.includes(w);
            return (
              <View key={i} style={{ flex: 1 }}>
                <Chip label={l} selected={on} onPress={() => save({ ...reminder, weekdays: on ? reminder.weekdays.filter((x) => x !== w) : [...reminder.weekdays, w] })} />
              </View>
            );
          })}
        </Row>
        <Text variant="caption" color={colors.muted}>
          {Platform.OS === 'web' ? 'Reminders are sent by the iPhone and Android app.' : 'The reminder names your song and the next bars, like "Bars 9–16 of Ode to Joy are waiting. 10 minutes?"'}
        </Text>
        {Platform.OS === 'web' ? null : <Button title="Save" size="md" onPress={() => toast('Reminders saved.')} />}
      </Section>
    </Screen>
  );
}

function stepTime(h: number, m: number, delta: number) {
  const t = (h * 60 + m + delta + 1440) % 1440;
  return { hour: Math.floor(t / 60), minute: t % 60 };
}
