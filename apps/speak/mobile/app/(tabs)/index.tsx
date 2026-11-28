import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ScenarioCard, WeekStrip } from '@/src/components/common';
import { todaysSituations } from '@/src/content/catalogue';
import { useQuery } from '@/src/db/client';
import { activity, duePhrases, listConversations, listCustomScenarios } from '@/src/db/repo';
import { useT, type StringKey } from '@/src/i18n';
import { daysBetween, formatDate, isoDate, parseIsoDate } from '@/src/lib/util';
import { useEntitlement } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { currentStreak, weekStrip } from '@/src/study/streaks';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Card, Icon, Row, Screen, Section, Text, type IconName } from '@/src/ui';

/**
 * HOME-01 Today: greeting and week strip, one situation to practise, yesterday's phrases when
 * due, a dated real situation coming up, and the last recap. All from local data (no network).
 * HOME-02 first-run checklist during the trial; ACC-03 expired banner; ACC-05 level-up prompt.
 */
export default function Today() {
  const { colors } = useTheme();
  const t = useT();
  const s = useSettings();
  const { premium, endedAt } = useEntitlement();
  const { data } = useQuery(
    async (db) => ({
      conversations: await listConversations(db, 100),
      due: await duePhrases(db, Date.now(), 20),
      act: await activity(db),
      custom: await listCustomScenarios(db),
    }),
    [],
    ['conversations', 'phrases', 'activity', 'custom'],
  );
  const conversations = data?.conversations ?? [];
  const doneIds = useMemo(() => new Set(conversations.filter((c) => c.learnerTurns > 0).map((c) => c.scenario.id)), [conversations]);
  const picks = useMemo(() => todaysSituations(s.uiLanguage, s.situations, doneIds, s.level), [s.uiLanguage, s.situations, doneIds, s.level]);
  const today = isoDate();
  const activeDays = (data?.act ?? []).filter((a) => a.conversations > 0 || a.reviews > 0).map((a) => a.day);
  const streak = currentStreak(activeDays, today);
  const days = weekStrip(activeDays, today, streak.frozen);
  const hour = new Date().getHours();
  const greeting = t(hour < 12 ? 'today.morning' : hour < 18 ? 'today.afternoon' : 'today.evening');
  const last = conversations.find((c) => c.learnerTurns > 0);
  const upcoming = (data?.custom ?? []).find((c) => c.when && daysBetween(new Date(), parseIsoDate(c.when)) >= 0 && daysBetween(new Date(), parseIsoDate(c.when)) <= 3);

  // HOME-02: the first 3 days (hidden after day 7 or when all are done).
  const real = conversations.filter((c) => c.learnerTurns > 0);
  const checklist: { key: StringKey; done: boolean; icon: IconName; go: () => void }[] = [
    { key: 'check.first', done: real.length > 0, icon: 'talk', go: () => router.push('/talk') },
    { key: 'check.practise', done: (data?.act ?? []).some((a) => a.reviews > 0), icon: 'phrases', go: () => router.push('/review') },
    { key: 'check.second', done: new Set(real.map((c) => c.scenario.id)).size >= 2, icon: 'sparkles', go: () => picks[0] && router.push({ pathname: '/scenario/[id]', params: { id: picks[0].id } }) },
    s.upcoming || (data?.custom ?? []).length
      ? { key: 'check.prepare', done: (data?.custom ?? []).length > 0, icon: 'calendar', go: () => router.push('/prepare') }
      : { key: 'check.reminder', done: s.reminder.enabled, icon: 'bell', go: () => router.push('/settings/reminders') },
  ];
  const showChecklist = !s.checklistHidden && Date.now() - s.installedAt < 7 * 86_400_000 && checklist.some((c) => !c.done);

  // ACC-05: after 10 conversations with few lifelines, offer the next level.
  const recent = real.slice(0, 10);
  const nextLevel = s.level === 'A1' ? 'A2' : s.level === 'A2' ? 'B1' : s.level === 'B1' ? 'B2' : null;
  const levelUp = nextLevel && recent.length >= 10 && recent.reduce((n, c) => n + c.lifelines, 0) <= 3 && s.levelUpDismissed !== s.level;

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', marginTop: space.lg }}>
        <Text variant="display" accessibilityRole="header">
          {greeting}
        </Text>
        <Row gap={4} style={[styles.streak, { backgroundColor: colors.goldSoft }]}>
          <Icon name="flame" size={14} color={colors.gold} />
          <Text variant="caption" color={colors.gold} style={{ fontWeight: '700' }}>
            {streak.days}
          </Text>
        </Row>
      </Row>
      <View style={{ marginTop: space.lg }}>
        <WeekStrip days={days} />
      </View>

      {!premium && endedAt ? (
        <Card tone="gold" style={{ marginTop: space.lg }}>
          <Text>{t('today.expired', { date: formatDate(endedAt, s.uiLanguage, { month: 'short', day: 'numeric' }) })}</Text>
          <Button title={t('sub.seePlans')} size="md" onPress={() => router.push('/paywall')} />
        </Card>
      ) : null}

      {levelUp ? (
        <Card tone="accent" style={{ marginTop: space.lg }}>
          <Text variant="bodyStrong">{t('today.levelUp', { level: nextLevel })}</Text>
          <Row gap={space.sm}>
            <Button title={t('today.moveUp')} size="md" style={{ flex: 1 }} onPress={() => s.set({ level: nextLevel, levelUpDismissed: nextLevel })} />
            <Button title={t('common.notNow')} variant="secondary" size="md" style={{ flex: 1 }} onPress={() => s.set({ levelUpDismissed: s.level })} />
          </Row>
        </Card>
      ) : null}

      {showChecklist ? (
        <Section title={t('check.title')} action={<Text variant="caption" color={colors.accent} onPress={() => s.set({ checklistHidden: true })}>{t('check.hide')}</Text>}>
          <View style={[styles.checklist, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <View style={[styles.progress, { backgroundColor: colors.surface2 }]}>
              <View style={{ width: `${(checklist.filter((c) => c.done).length / checklist.length) * 100}%`, height: 6, borderRadius: 3, backgroundColor: colors.accent }} />
            </View>
            {checklist.map((c) => (
              <Pressable key={c.key} accessibilityRole="button" accessibilityState={{ checked: c.done }} onPress={c.done ? undefined : c.go} style={styles.checkRow}>
                <Icon name={c.done ? 'checkCircle' : 'circle'} size={22} color={c.done ? colors.success : colors.faint} />
                <Text style={[{ flex: 1 }, c.done && { color: colors.muted, textDecorationLine: 'line-through' }]}>{t(c.key)}</Text>
                {!c.done ? <Icon name="chevronRight" size={14} color={colors.faint} /> : null}
              </Pressable>
            ))}
          </View>
        </Section>
      ) : null}

      {upcoming ? (
        <Section title={t('today.comingUp')}>
          <Card onPress={() => router.push({ pathname: '/scenario/[id]', params: { id: upcoming.id, custom: '1' } })}>
            <Row gap={space.md}>
              <Icon name="calendar" size={22} color={colors.accent} />
              <Text style={{ flex: 1 }}>
                {cap(t('today.comingUpBody', { day: formatDate(parseIsoDate(upcoming.when!).getTime(), s.uiLanguage, { weekday: 'long' }), title: upcoming.titleNative || upcoming.title }))}
              </Text>
              <Icon name="chevronRight" size={14} color={colors.faint} />
            </Row>
          </Card>
        </Section>
      ) : null}

      <Section title={t('today.situation')}>
        {picks[0] ? (
          <View style={{ gap: space.md }}>
            <ScenarioCard large width="100%" scenario={picks[0]} locked={!premium} onPress={() => router.push({ pathname: '/scenario/[id]', params: { id: picks[0]!.id } })} />
            <Button title={t('today.start')} icon="mic" onPress={() => router.push({ pathname: '/scenario/[id]', params: { id: picks[0]!.id } })} />
            {!premium ? (
              <Text variant="caption" center>
                {t('today.lockedNote')}
              </Text>
            ) : null}
          </View>
        ) : (
          <Text muted>{t('today.allDone')}</Text>
        )}
      </Section>

      {(data?.due.length ?? 0) > 0 ? (
        <Section title={t('today.review')}>
          <Card tone="accent" onPress={() => router.push('/review')}>
            <Row gap={space.md}>
              <Icon name="mic" size={22} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{t('today.review')}</Text>
                <Text variant="caption">{t('today.reviewCount', { n: Math.min(5, data!.due.length) })}</Text>
              </View>
              <Icon name="chevronRight" size={14} color={colors.accent} />
            </Row>
          </Card>
        </Section>
      ) : null}

      {picks.length > 1 ? (
        <Section title={t('today.others')}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }}>
            {picks.slice(1).map((p) => (
              <ScenarioCard key={p.id} scenario={p} locked={!premium} onPress={() => router.push({ pathname: '/scenario/[id]', params: { id: p.id } })} />
            ))}
          </ScrollView>
        </Section>
      ) : null}

      {last ? (
        <Section title={t('today.last')}>
          <Card onPress={() => router.push({ pathname: '/recap/[id]', params: { id: last.id } })}>
            <Text variant="bodyStrong">{last.scenario.title}</Text>
            <Text variant="caption" numberOfLines={2}>
              {last.recap?.summaryNative ?? last.recap?.wins[0] ?? formatDate(last.startedAt, s.uiLanguage)}
            </Text>
            <Text variant="caption" color={colors.accent} style={{ fontWeight: '600' }}>
              {t('today.seeRecap')}
            </Text>
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const styles = StyleSheet.create({
  streak: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  checklist: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.xs },
  progress: { height: 6, borderRadius: 3, overflow: 'hidden', marginBottom: space.sm },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
});
