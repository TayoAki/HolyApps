import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { CLASSICS, type ClassicPiece } from '@/src/arranger';
import { ClassicTile, openClassic, THEME_LABEL } from '@/src/components/Classics';
import { showActions } from '@/src/components/Sheets';
import { SongCard } from '@/src/components/SongCard';
import { useSongs } from '@/src/db/songs';
import { isArranging } from '@/src/services/jobs';
import { songActions } from '@/src/lib/songActions';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Chip, EmptyState, Icon, Row, Screen, Section, Segmented, Text } from '@/src/ui';

type Filter = 'all' | 'progress' | 'mastered';
type Sort = 'practised' | 'added' | 'title';

/** LIB-01 Songs library, LIB-02 Free classics shelf, LIB-03 search. */
export default function Songs() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<'mine' | 'classics'>(params.tab === 'classics' ? 'classics' : 'mine');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('practised');
  const [q, setQ] = useState('');
  const [source, setSource] = useState<'all' | 'file' | 'recording' | 'midi' | 'musicxml'>('all');
  const songs = useSongs();
  const query = q.trim().toLowerCase();

  const mine = useMemo(() => {
    let list = songs ?? [];
    if (filter === 'progress') list = list.filter((s) => !isArranging(s) && s.masteredLevel < 4);
    if (filter === 'mastered') list = list.filter((s) => s.masteredLevel > 0);
    if (source !== 'all') list = list.filter((s) => s.source === source);
    if (query) list = list.filter((s) => `${s.title} ${s.artist}`.toLowerCase().includes(query));
    const sorted = [...list];
    if (sort === 'added') sorted.sort((a, b) => b.createdAt - a.createdAt);
    if (sort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === 'practised') sorted.sort((a, b) => (b.lastPracticedAt ?? 0) - (a.lastPracticedAt ?? 0) || b.createdAt - a.createdAt);
    return sorted;
  }, [songs, filter, sort, query, source]);

  const classics = useMemo(() => CLASSICS.filter((c) => !query || `${c.title} ${c.composer}`.toLowerCase().includes(query)), [query]);
  const byTheme = (theme: ClassicPiece['theme']) => classics.filter((c) => c.theme === theme);
  const noResults = !!query && !mine.length && !classics.length;

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', paddingTop: space.lg }}>
        <Text variant="display">Songs</Text>
        <Button title="Add" icon="plus" size="md" variant="secondary" onPress={() => router.push('/add')} />
      </Row>
      <View style={{ marginTop: space.md, gap: space.md }}>
        <Row gap={space.sm} style={{ backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: space.md, borderWidth: 1, borderColor: colors.line }}>
          <Icon name="search" size={16} color={colors.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search your songs and classics"
            placeholderTextColor={colors.faint}
            style={{ flex: 1, paddingVertical: 10, color: colors.ink, fontSize: 16 }}
            accessibilityLabel="Search songs"
          />
        </Row>
        <Segmented
          options={[
            { value: 'mine', label: 'My songs' },
            { value: 'classics', label: 'Free classics' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {noResults ? (
        <EmptyState
          icon="search"
          title="Not here?"
          body="Add it from a file or by listening to it play."
          actions={
            <>
              <Button title="Choose a file" icon="file" onPress={() => router.push('/add')} />
              <Button title="Listen to it playing" icon="ear" variant="secondary" onPress={() => router.push('/add/listen')} />
            </>
          }
        />
      ) : tab === 'mine' ? (
        <>
          {songs && songs.length ? (
            <Row style={{ marginTop: space.lg, justifyContent: 'space-between' }}>
              <Row gap={6}>
                <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
                <Chip label="In progress" selected={filter === 'progress'} onPress={() => setFilter('progress')} />
                <Chip label="Mastered" selected={filter === 'mastered'} onPress={() => setFilter('mastered')} />
              </Row>
              <Chip
                label={sort === 'practised' ? 'Recent' : sort === 'added' ? 'Added' : 'A–Z'}
                icon="chevronDown"
                onPress={() =>
                  showActions(
                    [
                      { label: 'Recently practised', onPress: () => setSort('practised') },
                      { label: 'Recently added', onPress: () => setSort('added') },
                      { label: 'Title', onPress: () => setSort('title') },
                      { label: 'All sources', onPress: () => setSource('all') },
                      { label: 'Files only', onPress: () => setSource('file') },
                      { label: 'Recordings only', onPress: () => setSource('recording') },
                      { label: 'MIDI only', onPress: () => setSource('midi') },
                      { label: 'MusicXML only', onPress: () => setSource('musicxml') },
                    ],
                    'Sort and filter',
                  )
                }
              />
            </Row>
          ) : null}
          {songs && !songs.length ? (
            <EmptyState
              icon="note"
              title="Add a song you love"
              body="A file, a song playing nearby, or a MIDI file becomes sheet music at four levels in about a minute."
              actions={
                <>
                  <Button title="Add a song" icon="plus" onPress={() => router.push('/add')} />
                  <Button title="How it works" variant="ghost" onPress={() => router.push('/settings/help')} />
                </>
              }
            />
          ) : (
            <View style={{ gap: space.sm, marginTop: space.md }}>
              {mine.map((s) => (
                <SongCard key={s.id} song={s} onMore={() => songActions(s)} />
              ))}
              {songs && songs.length && !mine.length ? <Text muted center style={{ paddingVertical: space.xl }}>No songs here yet.</Text> : null}
            </View>
          )}
        </>
      ) : (
        <>
          {(['holiday', 'first', 'famous'] as const).map((theme) =>
            byTheme(theme).length ? (
              <Section key={theme} title={THEME_LABEL[theme]}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                  {byTheme(theme).map((c) => (
                    <View key={c.id} style={{ width: '48.5%' }}>
                      <ClassicTile piece={c} wide onPress={() => void openClassic(c.id)} />
                    </View>
                  ))}
                </View>
              </Section>
            ) : null,
          )}
          <Text variant="caption" center style={{ marginTop: space.xl }}>
            Public-domain pieces, encoded for Keyleaf. Levels 1 and 2 are free; 3 and 4 come with Plus.
          </Text>
        </>
      )}
    </Screen>
  );
}
