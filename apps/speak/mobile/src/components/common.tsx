import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Scenario } from '@/src/api/contract';
import { characterById } from '@/src/content/characters';
import { useT } from '@/src/i18n';
import { initials, narrowDays } from '@/src/lib/util';
import { useSettings } from '@/src/store/settings';
import { playPhrase } from '@/src/talk/audio';
import { AREA_TONES, radius, space, useTheme } from '@/src/theme';
import { AREA_ICON, Icon, Text } from '@/src/ui';

/** Calm portrait: initials on a soft tone, no cartoons (TALK-01, SCEN-04). */
const PORTRAIT_TONES: Record<string, [string, string]> = {
  ana: ['#CFE3E1', '#1E5F66'],
  marcus: ['#E6D6C2', '#6B4A26'],
  grace: ['#EBD3CF', '#7A3B33'],
  luis: ['#D8E2CC', '#3F5A2A'],
  priya: ['#DAD6EA', '#463D7A'],
  tom: ['#D6DCE3', '#33445A'],
};

export function Portrait({ characterId, size = 56, style }: { characterId: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const c = characterById(characterId);
  const [bg, fg] = PORTRAIT_TONES[c.id] ?? ['#DDD', '#333'];
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }, style]} accessibilityLabel={c.name}>
      <Text style={{ fontFamily: 'Fraunces_600SemiBold', fontSize: size * 0.4, lineHeight: size * 0.5, color: fg }}>{initials(c.name)}</Text>
    </View>
  );
}

export function LevelDot({ level }: { level: string }) {
  const { colors } = useTheme();
  const n = level === 'A1' ? 1 : level === 'A2' ? 2 : 3;
  return (
    <View style={{ flexDirection: 'row', gap: 2, alignItems: 'flex-end' }} accessibilityLabel={level}>
      {[1, 2, 3].map((i) => (
        <View key={i} style={{ width: 3, height: 4 + i * 3, borderRadius: 1.5, backgroundColor: i <= n ? colors.ink : colors.line }} />
      ))}
    </View>
  );
}

/** SCEN-01 card: area tone instead of a photo, English title with the native title under it. */
export function ScenarioCard({
  scenario,
  onPress,
  done,
  locked,
  width = 168,
  large,
}: {
  scenario: Scenario;
  onPress: () => void;
  done?: boolean;
  locked?: boolean;
  width?: number | '100%';
  large?: boolean;
}) {
  const { colors, scheme } = useTheme();
  const t = useT();
  const tones = AREA_TONES[scenario.area] ?? AREA_TONES.health!;
  const [a, b] = scheme === 'dark' ? tones.dark : tones.light;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${scenario.title}. ${scenario.titleNative}`}
      onPress={onPress}
      style={({ pressed }) => [{ width, opacity: pressed ? 0.85 : 1 }]}>
      <LinearGradient colors={[a, b]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.card, large && { minHeight: 170, padding: space.xl }]}>
        <View style={styles.cardTop}>
          <View style={[styles.areaIcon, { backgroundColor: scheme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.55)' }]}>
            <Icon name={AREA_ICON[scenario.area] ?? 'talk'} size={large ? 22 : 18} color={colors.ink} />
          </View>
          {done ? <Icon name="checkCircle" size={20} color={colors.success} accessibilityLabel={t('common.done')} /> : locked ? <Icon name="lock" size={15} color={colors.muted} /> : null}
        </View>
        <View style={{ gap: 2, flex: 1, justifyContent: 'flex-end' }}>
          <Text variant={large ? 'title' : 'bodyStrong'} numberOfLines={2}>
            {scenario.title}
          </Text>
          {scenario.titleNative ? (
            <Text variant="caption" numberOfLines={1}>
              {scenario.titleNative}
            </Text>
          ) : null}
          <View style={styles.meta}>
            <Text variant="caption">{t('common.min', { n: scenario.minutes })}</Text>
            <LevelDot level={scenario.level} />
          </View>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

/** A play button that plays an English phrase slowly (PRAC-01, SCEN-02, TALK-04). */
export function PlayButton({ text, characterId, size = 18, slow = true, onPlayed }: { text: string; characterId?: string; size?: number; slow?: boolean; onPlayed?: () => void }) {
  const { colors } = useTheme();
  const t = useT();
  const [busy, setBusy] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('common.play')}: ${text}`}
      hitSlop={8}
      onPress={async () => {
        if (busy) return;
        setBusy(true);
        onPlayed?.();
        await playPhrase(text, { characterId, slow }).catch(() => {});
        setBusy(false);
      }}
      style={({ pressed }) => [styles.play, { backgroundColor: colors.surface2, width: size + 18, height: size + 18, borderRadius: (size + 18) / 2, opacity: pressed ? 0.7 : 1 }]}>
      {busy ? <ActivityIndicator size="small" color={colors.ink} /> : <Icon name="speaker" size={size} color={colors.ink} />}
    </Pressable>
  );
}

/** Mon–Sun strip; frozen days show a snowflake-free soft ring (HOME-01, HOME-03). */
export function WeekStrip({ days }: { days: { date: string; done: boolean; frozen: boolean; isToday: boolean; future: boolean; jsDay: number }[] }) {
  const { colors } = useTheme();
  const ui = useSettings((s) => s.uiLanguage);
  const names = narrowDays(ui);
  return (
    <View style={styles.week} accessibilityLabel={`${days.filter((d) => d.done).length} / 7`}>
      {days.map((d) => (
        <View key={d.date} style={{ alignItems: 'center', gap: 6, flex: 1 }}>
          <Text variant="label" color={d.isToday ? colors.ink : colors.faint} style={{ letterSpacing: 0 }}>
            {names[d.jsDay]}
          </Text>
          <View
            style={[
              styles.dot,
              {
                borderColor: d.isToday ? colors.ink : colors.line,
                backgroundColor: d.done ? colors.accent : d.frozen ? colors.accentSoft : 'transparent',
                borderStyle: d.frozen ? 'dashed' : 'solid',
              },
            ]}>
            {d.done ? <Icon name="check" size={13} color={colors.onAccent} /> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

export function SourceTag({ source }: { source: string }) {
  const { colors } = useTheme();
  const t = useT();
  const tone = source === 'lifeline' ? [colors.goldSoft, colors.gold] : source === 'correction' ? [colors.recordSoft, colors.record] : [colors.surface2, colors.muted];
  return (
    <View style={{ backgroundColor: tone[0], borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' }}>
      <Text variant="caption" color={tone[1]} style={{ fontSize: 11, fontWeight: '600' }}>
        {t(`phr.src.${source}` as never)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, minHeight: 150, gap: space.sm },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  areaIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 2 },
  play: { alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  dot: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
