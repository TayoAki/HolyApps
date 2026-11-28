import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { searchBible, type SearchHit } from '@/src/bible/db';
import { bookById } from '@/src/bible/books';
import { formatRef, parseReference } from '@/src/bible/reference';
import { requirePremium } from '@/src/lib/gates';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Chip, EmptyState, Row, Segmented, Text, TopBar } from '@/src/ui';

const TOPICS = ['Peace', 'Fear', 'Forgiveness', 'Love', 'Hope', 'Strength', 'Worry', 'Grace'];

/** BIB-03: one field for references ("jn 3 16") and words, results grouped by book. */
export default function BibleSearch() {
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const [testament, setTestament] = useState<'all' | 'OT' | 'NT'>('all');
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const ref = useMemo(() => parseReference(q), [q]);

  useEffect(() => {
    const t = setTimeout(async () => {
      if (q.trim().length < 2 || ref) return setHits(null);
      setHits(await searchBible(q, { testament: testament === 'all' ? undefined : testament, limit: 300 }));
    }, 220);
    return () => clearTimeout(t);
  }, [q, testament, ref]);

  const sections = useMemo(() => {
    const by = new Map<number, SearchHit[]>();
    for (const h of hits ?? []) by.set(h.book, [...(by.get(h.book) ?? []), h]);
    return [...by.entries()].map(([b, data]) => ({ title: `${bookById(b).name} · ${data.length}`, data }));
  }, [hits]);

  const open = (book: number, chapter: number, verse?: number) => router.navigate({ pathname: '/bible', params: { book: String(book), chapter: String(chapter), verse: verse ? String(verse) : '' } });

  const snippet = (s: string) =>
    s.split('\u0001').map((part, i) => {
      if (i === 0) return part;
      const [hit, rest] = part.split('\u0002');
      return (
        <Text key={i}>
          <Text style={{ fontWeight: '700' }}>{hit}</Text>
          {rest}
        </Text>
      );
    });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <TopBar title="Search the Bible" />
      <View style={{ paddingHorizontal: space.xl, gap: space.md, paddingBottom: space.sm }}>
        <TextInput autoFocus value={q} onChangeText={setQ} placeholder="A word, a phrase, or a reference" placeholderTextColor={colors.faint} style={[styles.input, { backgroundColor: colors.surface2, color: colors.ink }]} autoCorrect={false} returnKeyType="search" />
        {ref ? (
          <Pressable accessibilityRole="button" onPress={() => open(ref.book, ref.chapter, ref.verseStart || undefined)} style={[styles.jump, { backgroundColor: colors.accentSoft }]}>
            <Text variant="bodyStrong" color={colors.accent}>
              Go to {formatRef(ref)}
            </Text>
          </Pressable>
        ) : !q ? (
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {TOPICS.map((t) => (
              <Chip key={t} label={t} onPress={() => setQ(t)} />
            ))}
          </Row>
        ) : (
          <Segmented options={[{ value: 'all', label: 'All' }, { value: 'OT', label: 'Old Testament' }, { value: 'NT', label: 'New Testament' }]} value={testament} onChange={setTestament} />
        )}
      </View>
      {hits && !hits.length ? (
        <EmptyState
          icon="search"
          title={`No verses with “${q}”`}
          body="Try fewer words, or ask the question instead."
          actions={<Button title="Ask about this" variant="secondary" onPress={() => requirePremium('Renew to ask questions about Scripture.') && router.push({ pathname: '/ask', params: { q } })} />}
        />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(h) => String(h.id)}
          contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: 80 }}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <Text variant="label" style={{ marginTop: space.lg, marginBottom: space.xs }}>
              {section.title}
            </Text>
          )}
          renderItem={({ item }) => (
            <Pressable onPress={() => open(item.book, item.chapter, item.verse)} style={{ paddingVertical: space.sm, gap: 2 }}>
              <Text variant="bodyStrong">{formatRef({ book: item.book, chapter: item.chapter, verseStart: item.verse, verseEnd: item.verse })}</Text>
              <Text muted>{snippet(item.snippet)}</Text>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  input: { borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 16 },
  jump: { padding: space.md, borderRadius: radius.md },
});
