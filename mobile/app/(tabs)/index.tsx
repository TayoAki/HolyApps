import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { passageText } from '@/src/bible/db';
import { formatRef } from '@/src/bible/reference';
import { WeekStrip } from '@/src/components/WeekStrip';
import { useQuery } from '@/src/db/client';
import { activityDates, countDue, currentWeekStep, dailyActiveDates, listNotes, type Devotional } from '@/src/db/repo';
import { startRecordingFlow } from '@/src/lib/gates';
import { formatDate, greeting, plural } from '@/src/lib/util';
import { getOrCreateToday } from '@/src/services/devotional';
import { createSampleNote } from '@/src/services/jobs';
import { useSettings } from '@/src/store/settings';
import { dayStreak, sundayStreak, weekStrip } from '@/src/study/streaks';
import { space, useTheme } from '@/src/theme';
import { Badge, Button, Card, Icon, ProgressBar, Row, Screen, Section, Text } from '@/src/ui';

export default function Today() {
  const { colors } = useTheme();
  const settings = useSettings();
  const [devo, setDevo] = useState<Devotional | null>(null);
  const [verseText, setVerseText] = useState('');

  const { data } = useQuery(
    async () => {
      const [active, due, step, notes, captures, reviews] = await Promise.all([
        dailyActiveDates(),
        countDue(),
        currentWeekStep(),
        listNotes(),
        activityDates('capture'),
        activityDates('review'),
      ]);
      return {
        due,
        step,
        notes,
        strip: weekStrip(active),
        streak: dayStreak(active),
        sundays: sundayStreak(captures, reviews),
      };
    },
    [],
    ['notes', 'cards', 'today'],
  );

  useEffect(() => {
    getOrCreateToday()
      .then(async (d) => {
        setDevo(d);
        setVerseText(await passageText(d.ref));
      })
      .catch(() => {});
  }, [data?.notes.length]);

  const today = new Date();
  const isServiceDay = today.getDay() === settings.serviceDay - 1;
  const ready = data?.notes.filter((n) => n.status === 'ready') ?? [];
  const latest = ready[0];
  const checklist = settings.checklist;
  const doneCount = [checklist.firstNote, checklist.firstReview, checklist.reminderSet].filter(Boolean).length;

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', marginTop: space.md }}>
        <View style={{ gap: 2 }}>
          <Text variant="label">{formatDate(today.getTime(), { weekday: 'long', month: 'long', day: 'numeric' })}</Text>
          <Text variant="display">{greeting(today)}</Text>
        </View>
        <Row gap={6} style={{ backgroundColor: colors.surface, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 0.5, borderColor: colors.line }}>
          <Icon name="flame" size={15} color={colors.gold} />
          <Text variant="bodyStrong" accessibilityLabel={`${data?.streak ?? 0} day streak`}>
            {data?.streak ?? 0}
          </Text>
        </Row>
      </Row>

      <View style={{ marginTop: space.xl }}>{data ? <WeekStrip days={data.strip} /> : null}</View>

      {doneCount < 3 ? (
        <Card style={{ marginTop: space.xl }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="heading">Getting started</Text>
            <Text variant="caption">{doneCount} of 3</Text>
          </Row>
          <ProgressBar value={doneCount / 3} />
          <ChecklistItem done={checklist.firstNote} label="Make your first sermon note" onPress={() => router.push('/add')} />
          <ChecklistItem done={checklist.firstReview} label="Review its flashcards" onPress={() => router.push('/review')} />
          <ChecklistItem done={checklist.reminderSet} label="Set your Sunday reminder" onPress={() => router.push('/settings/reminders')} />
          {!data?.notes.length ? (
            <Button
              title="Open a sample sermon"
              variant="secondary"
              size="md"
              icon="sparkles"
              onPress={async () => {
                const id = await createSampleNote();
                router.push({ pathname: '/note/[id]', params: { id } });
              }}
            />
          ) : null}
        </Card>
      ) : null}

      {isServiceDay ? (
        <Card tone="accent" style={{ marginTop: space.xl }}>
          <Text variant="label" color={colors.accent}>
            Today is {settings.serviceDay === 1 ? 'Sunday' : 'service day'}
          </Text>
          <Text variant="title">Capture today&apos;s sermon</Text>
          <Text muted>Tap record when the message starts. It keeps recording with your phone locked.</Text>
          <Button title="Record" icon="mic" variant="record" onPress={() => startRecordingFlow()} style={{ marginTop: space.sm }} />
        </Card>
      ) : null}

      {data?.step ? (
        <Section title={`Sermon week · Day ${data.step.step.day} of 6`}>
          <Card
            onPress={() => router.push({ pathname: '/note/[id]/week', params: { id: data.step!.note.id, day: String(data.step!.step.day) } })}
            accessibilityLabel={`Today's sermon week step: ${data.step.step.title}`}>
            <Text variant="caption">From “{data.step.note.title}”</Text>
            <Text variant="title">{data.step.step.title}</Text>
            <Text muted numberOfLines={3}>
              {data.step.step.body}
            </Text>
            <Row style={{ justifyContent: 'space-between', marginTop: space.xs }}>
              {data.step.step.completed_at ? <Badge label="Done today" /> : <Badge label="About 3 min" tone="muted" />}
              <Icon name="chevronRight" size={16} color={colors.faint} />
            </Row>
          </Card>
        </Section>
      ) : null}

      <Section title="Daily devotional">
        <Card onPress={() => router.push('/devotional')} accessibilityLabel="Open today's devotional">
          {devo ? (
            <>
              <Text variant="caption" color={colors.gold}>
                {formatRef(devo.ref)}
              </Text>
              <Text variant="scripture" numberOfLines={4}>
                {verseText}
              </Text>
              <Row style={{ justifyContent: 'space-between', marginTop: space.xs }}>
                <Text variant="caption">Verse · Teaching · Prayer</Text>
                {devo.completed_at ? <Badge label="Amen · done" /> : <Text variant="bodyStrong" color={colors.accent}>Begin</Text>}
              </Row>
            </>
          ) : (
            <Text muted>Preparing today&apos;s verse…</Text>
          )}
        </Card>
      </Section>

      <Section title="Review">
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="heading">{data?.due ? `${plural(data.due, 'card')} due today` : 'All caught up'}</Text>
              <Text variant="caption">{data?.due ? 'About 2 minutes' : 'New cards arrive after each sermon.'}</Text>
            </View>
            <Icon name="cards" size={22} color={colors.accent} />
          </Row>
          {data?.due ? <Button title="Start review" size="md" onPress={() => router.push('/review')} /> : null}
        </Card>
      </Section>

      {latest ? (
        <Section title="Last sermon" action={<Text variant="caption" color={colors.accent} onPress={() => router.push('/notes')}>All notes</Text>}>
          <Card onPress={() => router.push({ pathname: '/note/[id]', params: { id: latest.id } })}>
            <Text variant="heading">{latest.title}</Text>
            <Text variant="caption">{[latest.preacher, formatDate(latest.recorded_at)].filter(Boolean).join(' · ')}</Text>
            {latest.big_idea ? (
              <Text muted numberOfLines={3}>
                {latest.big_idea}
              </Text>
            ) : null}
          </Card>
        </Section>
      ) : null}

      {data && data.sundays > 0 ? (
        <Text variant="caption" center style={{ marginTop: space.xl }}>
          {plural(data.sundays, 'Sunday')} in a row with notes and review
        </Text>
      ) : null}
    </Screen>
  );
}

function ChecklistItem({ done, label, onPress }: { done: boolean; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Row style={{ paddingVertical: 4 }}>
      <Icon name={done ? 'checkCircle' : 'chevronRight'} size={18} color={done ? colors.accent : colors.faint} />
      <Text style={{ flex: 1, textDecorationLine: done ? 'line-through' : 'none' }} color={done ? colors.muted : colors.ink} onPress={done ? undefined : onPress}>
        {label}
      </Text>
    </Row>
  );
}
