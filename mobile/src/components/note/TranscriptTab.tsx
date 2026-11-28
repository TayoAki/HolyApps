import { useAudioPlayerStatus } from 'expo-audio';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { usePlayer } from '@/src/components/MiniPlayer';
import { showActions } from '@/src/components/Sheets';
import { useQuery } from '@/src/db/client';
import { addCard, getTranscript, listMarks, type Note } from '@/src/db/repo';
import { formatClock } from '@/src/lib/util';
import { radius, space, useTheme } from '@/src/theme';
import { EmptyState, IconButton, Row, Text, toast } from '@/src/ui';

type Item = { kind: 'seg'; idx: number; start: number; end: number; text: string } | { kind: 'mark'; id: string; start: number; text: string; tag: string };

export function TranscriptTab({ note, onAsk, header }: { note: Note; onAsk: (quote: string) => void; header: React.ReactElement }) {
  const { colors } = useTheme();
  const { player, seek } = usePlayer();
  const [query, setQuery] = useState('');
  const [hit, setHit] = useState(0);
  const [nowMs, setNowMs] = useState(-1);
  const [follow, setFollow] = useState(true);
  const listRef = useRef<FlatList<Item>>(null);
  const { data } = useQuery(async () => ({ segs: await getTranscript(note.id), marks: await listMarks(note.id) }), [note.id]);

  const items: Item[] = useMemo(() => {
    const segs: Item[] = (data?.segs ?? []).map((s) => ({ kind: 'seg', idx: s.idx, start: s.start_ms, end: s.end_ms, text: s.text }));
    const marks: Item[] = (data?.marks ?? []).map((m) => ({ kind: 'mark', id: m.id, start: m.t_ms, text: m.text ?? 'Marked moment', tag: m.kind }));
    return [...segs, ...marks].sort((a, b) => a.start - b.start || (a.kind === 'mark' ? 1 : -1));
  }, [data]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return items.map((it, i) => (it.kind === 'seg' && it.text.toLowerCase().includes(q) ? i : -1)).filter((i) => i >= 0);
  }, [items, query]);

  useEffect(() => {
    if (matches.length) listRef.current?.scrollToIndex({ index: matches[Math.min(hit, matches.length - 1)], viewPosition: 0.3, animated: true });
  }, [hit, matches]);

  const currentIndex = useMemo(() => (nowMs < 0 ? -1 : items.findIndex((it) => it.kind === 'seg' && nowMs >= it.start && nowMs < it.end)), [items, nowMs]);
  useEffect(() => {
    if (follow && currentIndex >= 0 && !query) listRef.current?.scrollToIndex({ index: currentIndex, viewPosition: 0.35, animated: true });
  }, [currentIndex, follow, query]);

  if (data && !data.segs.length) {
    return (
      <View style={{ flex: 1 }}>
        {header}
        <EmptyState icon="doc" title="No transcript yet" body={note.source === 'typed' ? 'Typed notes don’t have a transcript.' : 'The transcript appears here as soon as transcription finishes.'} />
      </View>
    );
  }

  return (
    <>
    {player ? <StatusBridge player={player} onTime={setNowMs} /> : null}
    <FlatList
      ref={listRef}
      data={items}
      onScrollBeginDrag={() => setFollow(false)}
      onMomentumScrollEnd={() => setTimeout(() => setFollow(true), 4000)}
      keyExtractor={(it) => (it.kind === 'seg' ? `s${it.idx}` : `m${it.id}`)}
      ListHeaderComponent={
        <View>
          {header}
          <Row style={{ paddingHorizontal: space.xl, paddingBottom: space.md }}>
            <TextInput
              value={query}
              onChangeText={(t) => {
                setQuery(t);
                setHit(0);
              }}
              placeholder="Find in transcript"
              placeholderTextColor={colors.faint}
              style={[styles.search, { backgroundColor: colors.surface2, color: colors.ink }]}
            />
            {matches.length ? (
              <Row gap={0}>
                <Text variant="caption">
                  {Math.min(hit + 1, matches.length)} of {matches.length}
                </Text>
                <IconButton name="chevronDown" label="Next match" onPress={() => setHit((h) => (h + 1) % matches.length)} size={18} />
              </Row>
            ) : null}
          </Row>
        </View>
      }
      onScrollToIndexFailed={() => {}}
      contentContainerStyle={{ paddingBottom: 140 }}
      renderItem={({ item, index }) =>
        item.kind === 'mark' ? (
          <Row gap={space.md} style={{ paddingHorizontal: space.xl, paddingVertical: 4 }}>
            <Text variant="mono" color={colors.gold} style={{ width: 52 }}>
              {formatClock(item.start)}
            </Text>
            <View style={[styles.mark, { backgroundColor: colors.goldSoft }]}>
              <Text variant="caption" color={colors.gold} style={{ fontWeight: '600' }}>
                {item.tag === 'note' ? item.text : `Marked · ${item.text}`}
              </Text>
            </View>
          </Row>
        ) : (
          <Segment
            item={item}
            highlight={matches.includes(index) ? query : ''}
            current={index === currentIndex}
            playerActive={!!player}
            onPress={() => seek(item.start)}
            onLongPress={() =>
              showActions(
                [
                  { label: 'Play from here', icon: 'play', onPress: () => seek(item.start) },
                  { label: 'Make a flashcard', icon: 'cards', onPress: () => addCard({ noteId: note.id, type: 'point', front: `What did the preacher say at ${formatClock(item.start)}?`, back: item.text, sourceMs: item.start }).then(() => toast('Card added')) },
                  { label: 'Copy', icon: 'doc', onPress: () => Clipboard.setStringAsync(item.text).then(() => toast('Copied')) },
                  { label: 'Ask about this', icon: 'sparkles', onPress: () => onAsk(item.text) },
                ],
                formatClock(item.start),
              )
            }
          />
        )
      }
    />
    </>
  );
}

/** Single subscription to the player; segments get the current time as a prop. */
function StatusBridge({ player, onTime }: { player: NonNullable<ReturnType<typeof usePlayer>['player']>; onTime: (ms: number) => void }) {
  const status = useAudioPlayerStatus(player);
  const ms = status.playing || status.currentTime > 0 ? Math.round(status.currentTime * 1000) : -1;
  useEffect(() => onTime(ms), [ms, onTime]);
  return null;
}

function Segment({ item, highlight, current, onPress, onLongPress, playerActive }: { item: Extract<Item, { kind: 'seg' }>; highlight: string; current: boolean; onPress: () => void; onLongPress: () => void; playerActive: boolean }) {
  const { colors } = useTheme();
  const parts = highlight ? item.text.split(new RegExp(`(${highlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig')) : [item.text];
  return (
    <Pressable
      accessibilityRole={playerActive ? 'button' : undefined}
      accessibilityHint={playerActive ? 'Plays from this point' : undefined}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[styles.seg, current && { backgroundColor: colors.accentSoft }]}>
      <Text variant="mono" color={colors.muted} style={{ width: 52 }}>
        {formatClock(item.start)}
      </Text>
      <Text style={{ flex: 1 }} color={current ? colors.ink : colors.ink}>
        {parts.map((p, i) =>
          highlight && p.toLowerCase() === highlight.toLowerCase() ? (
            <Text key={i} style={{ backgroundColor: colors.goldSoft, fontWeight: '700' }}>
              {p}
            </Text>
          ) : (
            p
          ),
        )}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  search: { flex: 1, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 9, fontSize: 15 },
  seg: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.xl, paddingVertical: space.sm },
  mark: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, flexShrink: 1 },
});
