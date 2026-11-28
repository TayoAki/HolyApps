import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/src/i18n';
import { formatTime, weekdayChips } from '@/src/lib/util';
import { reminderBody } from '@/src/services/notifications';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Icon, IconButton, Text } from '@/src/ui';

/** ACT-09: one time (half-hour steps) and weekday chips. Works the same on every platform. */
export function ReminderPicker() {
  const { colors } = useTheme();
  const t = useT();
  const { reminder, uiLanguage, set } = useSettings();
  const step = (d: number) => {
    let m = reminder.hour * 60 + reminder.minute + d;
    m = (m + 24 * 60) % (24 * 60);
    set({ reminder: { ...reminder, hour: Math.floor(m / 60), minute: m % 60 } });
  };
  const toggleDay = (w: number) => {
    const has = reminder.days.includes(w);
    const days = has ? reminder.days.filter((x) => x !== w) : [...reminder.days, w];
    if (days.length) set({ reminder: { ...reminder, days } });
  };
  return (
    <View style={{ gap: space.lg }}>
      <View style={[styles.time, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <IconButton name="chevronLeft" label="-30 min" onPress={() => step(-30)} filled />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text variant="label">{t('rem.time')}</Text>
          <Text variant="display" accessibilityLiveRegion="polite">
            {formatTime(reminder.hour, reminder.minute, uiLanguage)}
          </Text>
        </View>
        <IconButton name="chevronRight" label="+30 min" onPress={() => step(30)} filled />
      </View>
      <View style={{ gap: space.sm }}>
        <Text variant="label">{t('rem.days')}</Text>
        <View style={styles.days}>
          {weekdayChips(uiLanguage).map((d) => {
            const on = reminder.days.includes(d.weekday);
            return (
              <Pressable
                key={d.weekday}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => toggleDay(d.weekday)}
                style={[styles.day, { backgroundColor: on ? colors.ink : colors.surface, borderColor: on ? colors.ink : colors.line }]}>
                <Text variant="caption" color={on ? colors.bg : colors.ink} style={{ fontWeight: '600' }}>
                  {d.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
        <Icon name="bell" size={16} color={colors.muted} />
        <Text variant="caption" style={{ flex: 1 }}>
          {reminderBody(0)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  time: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: space.lg },
  days: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  day: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
});
