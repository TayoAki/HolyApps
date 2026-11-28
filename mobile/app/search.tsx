import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Storage from 'expo-sqlite/kv-store';

import { distinctValues, searchNotes, type NoteHit } from '@/src/db/repo';
import { formatClock, formatDate, plural, safeJson } from '@/src/lib/util';
import { radius, space, useTheme } from '@/src/theme';
import { Chip, EmptyState, Row, Screen, Text, TopBar } from '@/src/ui';

const KINDS = [
  { value: 'all', label: 'All', kinds: undefined },
  { value: 'transcript', label: 'Transcript', kinds: ['transcript'] },
  { value: 'notes', label: 'Summary', kinds: ['summary', 'point', 'title'] },
  { value: 'mine', label: 'My notes', kinds: ['my_notes'] },
] as const;

/** LIB-02: titles, summaries, transcripts and your notes, grouped by sermon (Otter's layout). */
export default function SearchNotes() {
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const [scope, setScope] = useState<(typeof KINDS)[number]['value']>('all');
  const [preacher, setPreacher] = useState<string | null>(null);
  const [preachers, setPreachers] = useState<string[]>([]);
  const [hits, setHits] = useState<NoteHit[] | null>(null);
  const [recent, setRecent] = useState<string[]>(() => safeJson(Storage.getItemSync('kept.recentSearches'), []));

  useEffect(() => {
    distinctValues('preacher').then(setPreachers);
  }, []);

  useEffect(() => {
    const t = setTimeout(async () => {
      if (q.trim().length < 2) return setHits(null);
      const kinds = KINDS.find((k) => k.value === scope)?.kinds;
      setHits(await searchNotes(q, { kinds: kinds ? [...kinds] : undefined, preacher: preacher ?? undefined }));
    }, 200);
    return () => clearTimeout(t);
  }, [q, scope, preacher]);

  const remember = (term: string) => {
    const next = [term, ...recent.filter((r) => r !== term)].slice(0, 8);
    setRecent(next);
    Storage.setItemSync('kept.recentSearches', JSON.stringify(next));
  };

  const renderSnippet = (s: string) =>
    s.split('\u0001').map((part, i) => {
      if (i === 0) return part;
      const [hit, rest] = part.split('\u0002');
      return (
        <Text key={i}>
          <Text style={{ fontWeight: '700', backgroundColor: colors.goldSoft }}>{hit}</Text>
          {rest}
        </Text>
      );
    });

  return (
    <Screen padded={false}>
      <TopBar title="Search notes" />
      <View style={{ paddingHorizontal: space.xl, gap: space.md }}>
        <TextInput autoFocus value={q} onChangeText={setQ} onSubmitEditing={() => q.trim() && remember(q.trim())} placeholder="Words from a sermon, a verse, a speaker…" placeholderTextColor={colors.faint} style={[styles.input, { color: colors.ink, backgroundColor: colors.surface2 }]} returnKeyType="search" />
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {KINDS.map((k) => (
            <Chip key={k.value} label={k.label} selected={scope === k.value} onPress={() => setScope(k.value)} />
          ))}
          {preachers.slice(0, 4).map((p) => (
            <Chip key={p} label={p} icon="person" selected={preacher === p} onPress={() => setPreacher(preacher === p ? null : p)} />
          ))}
        </Row>
        {hits === null ? (
          recent.length ? (
            <View style={{ gap: space.sm }}>
              <Text variant="label">Recent</Text>
              {recent.map((r) => (
                <Text key={r} onPress={() => setQ(r)} color={colors.accent}>
                  {r}
                </Text>
              ))}
            </View>
          ) : null
        ) : hits.length === 0 ? (
          <EmptyState icon="search" title={`No matches for “${q}”`} body={preacher || scope !== 'all' ? 'Try removing a filter.' : 'Sermons that are still processing aren’t searchable yet.'} />
        ) : (
          <>
            <Text variant="caption">{plural(hits.length, 'sermon')}</Text>
            {hits.map((h) => (
              <View key={h.note.id} style={[styles.result, { borderColor: colors.line, backgroundColor: colors.surface }]}>
                <Pressable onPress={() => { remember(q.trim()); router.push({ pathname: '/note/[id]', params: { id: h.note.id } }); }}>
                  <Text variant="heading">{h.note.title}</Text>
                  <Text variant="caption">{[h.note.preacher, formatDate(h.note.recorded_at)].filter(Boolean).join(' · ')}</Text>
                </Pressable>
                {h.hits.map((x, i) => (
                  <Pressable key={i} onPress={() => router.push({ pathname: '/note/[id]', params: { id: h.note.id } })}>
                    <Row style={{ alignItems: 'flex-start' }}>
                      {x.t_ms != null ? <Text variant="mono" color={colors.accent}>{formatClock(x.t_ms)}</Text> : null}
                      <Text muted style={{ flex: 1 }}>{renderSnippet(x.snippet)}</Text>
                    </Row>
                  </Pressable>
                ))}
              </View>
            ))}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 16 },
  result: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
});
