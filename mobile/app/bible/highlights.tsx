import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { getBible } from '@/src/bible/db';
import { formatRef, splitVerseId } from '@/src/bible/reference';
import { useQuery } from '@/src/db/client';
import { listHighlights } from '@/src/db/repo';
import { HIGHLIGHT_LABELS, type HighlightColor, radius, space, useTheme } from '@/src/theme';
import { Chip, EmptyState, Row, Screen, Segmented, Text, TopBar } from '@/src/ui';

/** BIB-08: every highlight and verse note, filtered by colour label, Bible order or recent. */
export default function Highlights() {
  const { colors } = useTheme();
  const [color, setColor] = useState<HighlightColor | null>(null);
  const [order, setOrder] = useState<'bible' | 'recent'>('bible');
  const { data } = useQuery(
    async () => {
      const rows = await listHighlights({ color: color ?? undefined, order });
      const db = await getBible();
      return Promise.all(rows.map(async (h) => ({ ...h, text: (await db.getFirstAsync<{ text: string }>('SELECT text FROM verses WHERE id = ?', h.verse_id))?.text ?? '' })));
    },
    [color, order],
    ['bible'],
  );
  return (
    <Screen padded={false}>
      <TopBar title="My verses" />
      <View style={{ paddingHorizontal: space.xl, gap: space.md }}>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {(Object.keys(HIGHLIGHT_LABELS) as HighlightColor[]).map((c) => (
            <Chip key={c} label={HIGHLIGHT_LABELS[c]} selected={color === c} onPress={() => setColor(color === c ? null : c)} />
          ))}
        </Row>
        <Segmented options={[{ value: 'bible', label: 'Bible order' }, { value: 'recent', label: 'Most recent' }]} value={order} onChange={setOrder} />
        {data && !data.length ? <EmptyState icon="highlighter" title="No highlights yet" body="In the Bible tab, tap a verse number to select it, then pick a colour." /> : null}
        {(data ?? []).map((h) => {
          const v = splitVerseId(h.verse_id);
          return (
            <Pressable key={h.verse_id} onPress={() => router.navigate({ pathname: '/bible', params: { book: String(v.book), chapter: String(v.chapter), verse: String(v.verse) } })} style={{ flexDirection: 'row', gap: space.md }}>
              <View style={{ width: 4, borderRadius: 2, backgroundColor: colors.highlight[h.color as HighlightColor] ?? colors.goldSoft }} />
              <View style={{ flex: 1, gap: 4, paddingVertical: space.xs }}>
                <Text variant="bodyStrong">{formatRef({ book: v.book, chapter: v.chapter, verseStart: v.verse, verseEnd: v.verse })}</Text>
                <Text muted numberOfLines={3}>{h.text}</Text>
                {h.note ? (
                  <View style={{ backgroundColor: colors.surface2, borderRadius: radius.sm, padding: space.sm }}>
                    <Text>{h.note}</Text>
                  </View>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
