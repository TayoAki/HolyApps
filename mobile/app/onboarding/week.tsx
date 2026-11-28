import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { formatTime, shortDay } from '@/src/lib/util';
import { requestNotificationPermission, rescheduleReminders } from '@/src/services/notifications';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Chip, Icon, Row, Text } from '@/src/ui';

/** ACT-06 + DAY-04: set the service time and daily time, preview the notifications, then ask. */
export default function SetYourWeek() {
  const { colors } = useTheme();
  const s = useSettings();
  const [asking, setAsking] = useState(false);
  const step = (h: number, m: number, delta: number) => {
    const t = (h * 60 + m + delta + 1440) % 1440;
    return { h: Math.floor(t / 60), m: t % 60 };
  };
  const reminderAt = step(s.serviceHour, s.serviceMinute, -s.remindMinutesBefore);

  const finish = async (allow: boolean) => {
    if (allow) {
      setAsking(true);
      const ok = await requestNotificationPermission();
      setAsking(false);
      if (ok) {
        s.set({ checklist: { ...s.checklist, reminderSet: true } });
        await rescheduleReminders();
      }
    }
    router.push('/onboarding/setup');
  };

  return (
    <OnboardingFrame
      progress={10 / 12}
      footer={
        <>
          <Button title="Allow and save" icon="bell" loading={asking} onPress={() => finish(true)} />
          <Button title="Not now" variant="ghost" onPress={() => finish(false)} />
        </>
      }>
      <Text variant="display">Set your week</Text>

      <View style={{ gap: space.sm }}>
        <Text variant="label">Main service</Text>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <Chip key={d} label={shortDay(d - 1)} selected={s.serviceDay === d} onPress={() => s.set({ serviceDay: d })} />
          ))}
        </Row>
        <TimeStepper
          label="Starts at"
          hour={s.serviceHour}
          minute={s.serviceMinute}
          onChange={(delta) => {
            const t = step(s.serviceHour, s.serviceMinute, delta);
            s.set({ serviceHour: t.h, serviceMinute: t.m });
          }}
        />
      </View>

      <View style={{ gap: space.sm }}>
        <Text variant="label">Daily step</Text>
        <TimeStepper
          label="Remind me at"
          hour={s.dailyHour}
          minute={s.dailyMinute}
          onChange={(delta) => {
            const t = step(s.dailyHour, s.dailyMinute, delta);
            s.set({ dailyHour: t.h, dailyMinute: t.m });
          }}
        />
      </View>

      <View style={{ gap: space.sm }}>
        <Text variant="label">You’ll get</Text>
        <MockNotification when={`${shortDay(s.serviceDay - 1)} ${formatTime(reminderAt.h, reminderAt.m)}`} title="Ready to capture today’s sermon?" body="Tap Record before the message begins." />
        <MockNotification when={formatTime(s.dailyHour, s.dailyMinute)} title="Your daily step is ready" body="Today’s verse, a short teaching and 6 review cards." />
      </View>
      <Text variant="caption">No spam. Change or turn these off anytime in Settings.</Text>
    </OnboardingFrame>
  );

  function MockNotification({ when, title, body }: { when: string; title: string; body: string }) {
    return (
      <View style={[styles.mock, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <View style={[styles.appIcon, { backgroundColor: colors.accent }]}>
          <Icon name="book" size={16} color={colors.onAccent} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="label">Kept</Text>
            <Text variant="caption">{when}</Text>
          </Row>
          <Text variant="bodyStrong">{title}</Text>
          <Text variant="caption">{body}</Text>
        </View>
      </View>
    );
  }
}

function TimeStepper({ label, hour, minute, onChange }: { label: string; hour: number; minute: number; onChange: (deltaMinutes: number) => void }) {
  const { colors } = useTheme();
  return (
    <Row style={[styles.stepper, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Text style={{ flex: 1 }}>{label}</Text>
      <Button title="−" variant="secondary" size="md" onPress={() => onChange(-15)} accessibilityHint="15 minutes earlier" />
      <Text variant="bodyStrong" style={{ minWidth: 84, textAlign: 'center' }}>
        {formatTime(hour, minute)}
      </Text>
      <Button title="+" variant="secondary" size="md" onPress={() => onChange(15)} accessibilityHint="15 minutes later" />
    </Row>
  );
}

const styles = StyleSheet.create({
  mock: { flexDirection: 'row', gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  appIcon: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  stepper: { padding: space.sm, paddingLeft: space.lg, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
});
