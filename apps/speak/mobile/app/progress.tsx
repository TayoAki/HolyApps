import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AREAS } from '@/src/content/catalogue';
import { useQuery } from '@/src/db/client';
import { activity, listConversations, listPhrases } from '@/src/db/repo';
import { useT, type StringKey } from '@/src/i18n';
import { addDays, isoDate, narrowDays, startOfDay } from '@/src/lib/util';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { AREA_ICON, EmptyState, Icon, IconButton, Row, Screen, Section, Text } from '@/src/ui';

/**
 * HOME-04 Progress: minutes spoken this week against the daily goal, conversations and
 * situations by area, phrases saved, lifelines per conversation trending down, a level card.
 * Bars are plain Views; all data is local.
 */
export default function Progress() {
  const { colors } = useTheme();
  const t = useT();
  const s = useSettings();
  const { data } = useQuery(async (db) => ({ act: await activity(db), convs: await listConversations(db, 1000), phrases: await listPhrases(db) }), [], ['activity', 'conversations', 'phrases']);
  const monday = startOfDay();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i);
    const a = data?.act.find((x) => x.day === isoDate(d));
    return { jsDay: d.getDay(), min: (a?.spokenSec ?? 0) / 60, today: isoDate(d) === isoDate() };
  });
  const goal = s.dailyMinutes;
  const max = Math.max(goal * 1.3, ...week.map((w) => w.min), 1);
  const convs = (data?.convs ?? []).filter((c) => c.learnerTurns > 0);
  const byArea = AREAS.map((a) => ({ a, n: new Set(convs.filter((c) => c.scenario.area === a).map((c) => c.scenario.id)).size })).filter((x) => x.n > 0);
  const first = convs.length ? convs[convs.length - 1]!.startedAt : Date.now();
  const firstWeek = convs.filter((c) => c.startedAt < first + 7 * 86_400_000).reduce((n, c) => n + c.lifelines, 0);
  const thisWeek = convs.filter((c) => c.startedAt >= monday.getTime()).reduce((n, c) => n + c.lifelines, 0);
  const names = narrowDays(s.uiLanguage);
  const next = s.level === 'A1' ? 'A2' : s.level === 'A2' ? 'B1' : 'B2';

  return (
    <Screen edges={['top', 'bottom']}>
      <Row style={{ marginTop: space.sm }}>
        <IconButton name="chevronLeft" label={t('common.back')} onPress={() => router.back()} />
      </Row>
      <Text variant="display">{t('prog.title')}</Text>
      {!convs.length ? <EmptyState icon="chart" title={t('prog.title')} body={t('prog.empty')} /> : null}

      <Section title={t('prog.minutes')}>
        <View style={[styles.chart, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <View style={styles.bars}>
            <View style={[styles.goal, { bottom: (goal / max) * 120, borderColor: colors.success }]} />
            {week.map((w, i) => (
              <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                <View style={{ height: 120, justifyContent: 'flex-end' }}>
                  <View style={{ width: 18, height: Math.max(3, (w.min / max) * 120), borderRadius: 6, backgroundColor: w.min >= goal ? colors.accent : w.today ? colors.gold : colors.surface2 }} />
                </View>
                <Text variant="caption" color={w.today ? colors.ink : colors.faint}>
                  {names[w.jsDay]}
                </Text>
              </View>
            ))}
          </View>
          <Text variant="caption" color={colors.success}>
            {t('prog.goal', { n: goal })}
          </Text>
        </View>
      </Section>

      <View style={styles.tiles}>
        <Tile value={String(convs.length)} label={t('prog.conversations')} />
        <Tile value={String(data?.phrases.length ?? 0)} label={t('prog.phrases')} />
      </View>

      {byArea.length ? (
        <Section title={t('prog.byArea')}>
          {byArea.map((x) => (
            <Row key={x.a} gap={space.md}>
              <Icon name={AREA_ICON[x.a] ?? 'talk'} size={18} color={colors.accent} />
              <Text style={{ flex: 1 }}>{t(`area.${x.a}` as StringKey)}</Text>
              <Text variant="bodyStrong">{x.n}</Text>
            </Row>
          ))}
        </Section>
      ) : null}

      {convs.length ? (
        <Section title={t('prog.lifelines')}>
          <Text>{convs.length > 3 && thisWeek < firstWeek ? t('prog.lifelinesTrend', { a: firstWeek, b: thisWeek }) : t('prog.lifelinesFew')}</Text>
        </Section>
      ) : null}

      <Section title={t('prog.level')}>
        <View style={[styles.level, { backgroundColor: colors.accentSoft }]}>
          <Text variant="hero" color={colors.accent}>
            {s.level}
          </Text>
          <Text style={{ flex: 1 }}>{t('prog.next', { level: next })}</Text>
        </View>
      </Section>
    </Screen>
  );
}

function Tile({ value, label }: { value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Text variant="display">{value}</Text>
      <Text variant="caption">{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.sm },
  bars: { flexDirection: 'row', alignItems: 'flex-end' },
  goal: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1.5, borderStyle: 'dashed', marginBottom: 24 },
  tiles: { flexDirection: 'row', gap: space.md, marginTop: space.xxl },
  tile: { flex: 1, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: 2 },
  level: { flexDirection: 'row', alignItems: 'center', gap: space.lg, borderRadius: radius.lg, padding: space.lg },
});
