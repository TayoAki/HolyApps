import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { getPassage, type Verse } from '@/src/bible/db';
import { formatRef, type ScriptureRef } from '@/src/bible/reference';
import { RefPicker } from '@/src/components/RefPicker';
import { confirm } from '@/src/components/Sheets';
import { addCard, deleteRef, replaceRef } from '@/src/db/repo';
import { fonts, space, useTheme } from '@/src/theme';
import { ListRow, Text, toast } from '@/src/ui';

/** NOTE-03 verse sheet: real KJV text, never model text, plus fix/remove for AI-found refs. */
export default function VerseSheet() {
  const p = useLocalSearchParams<{ book: string; chapter: string; vs: string; ve: string; refId?: string }>();
  const { colors } = useTheme();
  const ref: ScriptureRef = { book: Number(p.book), chapter: Number(p.chapter), verseStart: Number(p.vs), verseEnd: Number(p.ve) };
  const [verses, setVerses] = useState<Verse[]>([]);
  const [fixing, setFixing] = useState(false);
  useEffect(() => {
    getPassage(ref).then(setVerses);
  }, [p.book, p.chapter, p.vs, p.ve]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = verses.map((v) => v.text).join(' ');

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: space.xl, gap: space.md }}>
      <Text variant="title">{formatRef(ref)}</Text>
      <Text style={{ fontFamily: fonts.scripture, fontSize: 19, lineHeight: 31 }}>
        {verses.map((v) => (
          <Text key={v.id} style={{ fontFamily: fonts.scripture, fontSize: 19, lineHeight: 31 }}>
            <Text variant="caption" style={{ fontWeight: '700' }}>{`${v.verse} `}</Text>
            {v.text}{' '}
          </Text>
        ))}
      </Text>
      <Text variant="caption">King James Version</Text>
      <View style={{ marginTop: space.sm }}>
        <ListRow icon="book" title="Open in Bible" onPress={() => { router.back(); router.navigate({ pathname: '/bible', params: { book: p.book, chapter: p.chapter, verse: p.vs } }); }} />
        <ListRow icon="cards" title="Add to my review cards" onPress={async () => { await addCard({ noteId: null, type: 'scripture', front: formatRef(ref), back: text, ref }); toast('Card added'); }} />
        <ListRow icon="photo" title="Share as a verse card" onPress={() => router.push({ pathname: '/bible/card', params: { book: p.book, chapter: p.chapter, vs: p.vs, ve: p.ve } })} />
        <ListRow icon="doc" title="Copy" onPress={() => Clipboard.setStringAsync(`“${text}” — ${formatRef(ref)} (KJV)`).then(() => toast('Copied'))} />
        {p.refId ? (
          <>
            <ListRow icon="pencil" title="Fix this reference" subtitle="If the AI picked the wrong verse" onPress={() => setFixing(true)} />
            <ListRow icon="trash" title="Remove from this sermon" destructive onPress={() => confirm({ title: 'Remove this verse from the note?', confirmLabel: 'Remove', onConfirm: async () => { await deleteRef(p.refId!); router.back(); } })} />
          </>
        ) : null}
      </View>
      <RefPicker
        visible={fixing}
        mode="range"
        title="Choose the right passage"
        initial={ref}
        onClose={() => setFixing(false)}
        onPick={async (r) => {
          setFixing(false);
          await replaceRef(p.refId!, r);
          router.setParams({ book: String(r.book), chapter: String(r.chapter), vs: String(r.verseStart), ve: String(r.verseEnd) });
          toast('Reference updated');
        }}
      />
    </ScrollView>
  );
}
