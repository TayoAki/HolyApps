import { StyleSheet, View } from 'react-native';

import { shortDay } from '@/src/lib/util';
import { useTheme } from '@/src/theme';
import { Icon, Text } from '@/src/ui';

type Day = { date: string; jsDay: number; done: boolean; isToday: boolean; future: boolean };

/** Sun–Sat strip like stoic. and 5 Minute Journal; Sunday carries the accent (capture day). */
export function WeekStrip({ days }: { days: Day[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row} accessibilityRole="summary" accessibilityLabel={`This week: ${days.filter((d) => d.done).length} of 7 days done`}>
      {days.map((d) => (
        <View key={d.date} style={styles.day}>
          <Text variant="label" color={d.isToday ? colors.ink : colors.faint} style={{ letterSpacing: 0.2 }}>
            {shortDay(d.jsDay)}
          </Text>
          <View
            style={[
              styles.dot,
              { borderColor: d.isToday ? colors.ink : colors.line, backgroundColor: d.done ? (d.jsDay === 0 ? colors.accent : colors.ink) : 'transparent' },
            ]}>
            {d.done ? <Icon name="check" size={13} color={colors.bg} /> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 6, flex: 1 },
  dot: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
