import { router } from 'expo-router';
import { View } from 'react-native';

import type { Level } from '@/src/arranger';
import { ClassicsRail } from '@/src/components/Classics';
import { openSong, SongCard } from '@/src/components/SongCard';
import { usePracticeStats } from '@/src/db/sessions';
import { useSongs, type Song } from '@/src/db/songs';
import { useArrangeOffer } from '@/src/lib/access';
import { songActions } from '@/src/lib/songActions';
import { LEVEL_NAMES } from '@/src/lib/useLevel';
import { greeting } from '@/src/lib/util';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Card, Icon, ProgressBar, Row, Screen, Section, Stars, Text } from '@/src/ui';

function nextBars(song: Song): string {
  const l = song.currentLevel as Level;
  const loop = song.loop && song.loop.level === l ? song.loop : null;
  if (loop) return `Bars ${loop.from}–${loop.to} next`;
  const best = song.best[l];
  const sections = best?.sections ? Object.entries(best.sections) : [];
  const weak = sections.find(([, stars]) => stars < 2);
  if (weak) return `Bars ${weak[0].replace('-', '–')} next`;
  if (sections.length) return 'Play it all the way through';
  return 'Bars 1–4 next';
}

/** PROG-01 Home: this week, Continue, Add a song you love, Free classics, Your songs. */
export default function Home() {
  const { colors } = useTheme();
  const songs = useSongs({ includeClassics: true });
  const genres = useSettings((s) => s.genres);
  const goal = useSettings((s) => s.weeklyGoalDays);
  const stats = usePracticeStats(goal);
  const offer = useArrangeOffer();
  const own = (songs ?? []).filter((s) => s.source !== 'classic');
  const playable = (songs ?? []).filter((s) => s.model && (s.status === 'ready' || s.status === 'local'));
  // Continue: the song played most recently; before any practice, the newest song of your own.
  const practised = playable.filter((s) => s.lastPracticedAt).sort((a, b) => b.lastPracticedAt! - a.lastPracticedAt!);
  const cont = practised[0] ?? playable.filter((s) => s.source !== 'classic').sort((a, b) => b.createdAt - a.createdAt)[0];
  const minutes = Math.round(stats?.minutesThisWeek ?? 0);
  const isNew = own.length === 0;

  const addCard = (
    <Card tone={isNew ? 'accent' : 'surface'} onPress={() => router.push('/add')} accessibilityLabel="Add a song you love">
      <Row gap={space.md}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="plus" size={22} color={colors.onAccent} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading">Add a song you love</Text>
          <Text variant="caption">{offer.kind === 'free' ? 'Your first song is free. All four levels, yours to keep.' : offer.line}</Text>
        </View>
        <Icon name="chevronRight" size={14} color={colors.faint} />
      </Row>
    </Card>
  );

  return (
    <Screen>
      <View style={{ gap: space.xs, paddingTop: space.lg }}>
        <Text variant="caption">{greeting()}</Text>
        <Text variant="display">Keyleaf</Text>
      </View>

      <Card style={{ marginTop: space.lg }} onPress={() => router.push('/progress')} accessibilityLabel="This week">
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="bodyStrong">This week</Text>
          <Text variant="caption">{goal ? `${stats?.goalDaysThisWeek.length ?? 0} of ${goal} days` : `${minutes} min`}</Text>
        </Row>
        <ProgressBar value={goal ? (stats?.goalDaysThisWeek.length ?? 0) / goal : Math.min(1, minutes / 30)} />
        <Text variant="caption">{minutes ? `${minutes} minutes at the piano${stats?.weekStreak ? ` · ${stats.weekStreak} ${stats.weekStreak === 1 ? 'week' : 'weeks'} in a row` : ''}` : '10 minutes counts. Play a line today?'}</Text>
      </Card>

      {isNew ? <View style={{ marginTop: space.lg }}>{addCard}</View> : null}

      {cont ? (
        <Section title="Continue">
          <Card onPress={() => openSong(cont)} accessibilityLabel={`Continue ${cont.title}`}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="title" numberOfLines={1}>
                  {cont.title}
                </Text>
                <Text variant="caption" numberOfLines={1}>
                  Level {cont.currentLevel} · {LEVEL_NAMES[cont.currentLevel]} · {nextBars(cont)}
                </Text>
              </View>
              {cont.best[cont.currentLevel] ? <Stars value={cont.best[cont.currentLevel]!.stars} /> : null}
            </Row>
            <Button
              title="Practise"
              icon="play"
              size="md"
              onPress={() => router.push({ pathname: '/practice/[id]', params: { id: cont.id, level: String(cont.currentLevel) } })}
            />
          </Card>
        </Section>
      ) : null}

      {!isNew ? <View style={{ marginTop: space.lg }}>{addCard}</View> : null}

      <Section title="Free classics" action={<Text variant="caption" color={colors.accent} onPress={() => router.push({ pathname: '/songs', params: { tab: 'classics' } })}>See all</Text>}>
        <ClassicsRail genres={genres} />
      </Section>

      {own.length ? (
        <Section title="Your songs" action={<Text variant="caption" color={colors.accent} onPress={() => router.push('/songs')}>See all</Text>}>
          <View style={{ gap: space.sm }}>
            {own.slice(0, 3).map((s) => (
              <SongCard key={s.id} song={s} onMore={() => songActions(s)} />
            ))}
          </View>
        </Section>
      ) : null}
      <View style={{ height: space.xl, borderRadius: radius.lg }} />
    </Screen>
  );
}
