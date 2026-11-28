import { useEffect, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { verseCount } from '@/src/bible/db';
import { BOOKS, bookById } from '@/src/bible/books';
import { type ScriptureRef } from '@/src/bible/reference';
import { radius, space, useTheme } from '@/src/theme';
import { Button, IconButton, Row, Segmented, Text } from '@/src/ui';

type Mode = 'chapter' | 'range';

/**
 * Book list → chapter grid → (optional) verse range grid.
 * Used by the reader (chapter), scan confirmation and "Fix reference" (range).
 */
export function RefPicker({
  visible,
  mode,
  initial,
  onClose,
  onPick,
  title,
}: {
  visible: boolean;
  mode: Mode;
  initial?: Partial<ScriptureRef>;
  onClose: () => void;
  onPick: (ref: ScriptureRef) => void;
  title?: string;
}) {
  const { colors } = useTheme();
  const [book, setBook] = useState<number | null>(null);
  const [chapter, setChapter] = useState<number | null>(null);
  const [range, setRange] = useState<[number, number] | null>(null);
  const [verses, setVerses] = useState(0);
  const [testament, setTestament] = useState<'OT' | 'NT'>('NT');
  const [filter, setFilter] = useState('');

  useEffect(() => {
    if (!visible) return;
    setBook(initial?.book ?? null);
    setChapter(mode === 'range' ? (initial?.chapter ?? null) : null);
    setRange(initial?.verseStart ? [initial.verseStart, initial.verseEnd ?? initial.verseStart] : null);
    setTestament(initial?.book && initial.book <= 39 ? 'OT' : 'NT');
    setFilter('');
  }, [visible, initial?.book, initial?.chapter, initial?.verseStart, initial?.verseEnd, mode]);

  useEffect(() => {
    if (book && chapter && mode === 'range') verseCount(book, chapter).then(setVerses);
  }, [book, chapter, mode]);

  const books = useMemo(
    () => BOOKS.filter((b) => (filter ? b.name.toLowerCase().includes(filter.toLowerCase()) : b.testament === testament)),
    [filter, testament],
  );

  const step: 'book' | 'chapter' | 'verse' = !book ? 'book' : !chapter ? 'chapter' : 'verse';

  const pickVerse = (v: number) => {
    if (!range || range[0] !== range[1]) setRange([v, v]);
    else setRange(v < range[0] ? [v, range[0]] : [range[0], v]);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
        <Row style={{ paddingHorizontal: space.md, paddingVertical: space.sm }}>
          {step === 'book' ? (
            <IconButton name="close" label="Close" onPress={onClose} />
          ) : (
            <IconButton
              name="chevronLeft"
              label="Back"
              onPress={() => (step === 'verse' ? setChapter(null) : setBook(null))}
            />
          )}
          <Text variant="heading" style={{ flex: 1, textAlign: 'center' }}>
            {step === 'book' ? (title ?? 'Choose a book') : step === 'chapter' ? bookById(book!).name : `${bookById(book!).name} ${chapter}`}
          </Text>
          <View style={{ width: 40 }} />
        </Row>

        {step === 'book' ? (
          <View style={{ flex: 1, paddingHorizontal: space.xl, gap: space.md }}>
            <TextInput
              value={filter}
              onChangeText={setFilter}
              placeholder="Find a book"
              placeholderTextColor={colors.faint}
              style={[styles.search, { color: colors.ink, backgroundColor: colors.surface2 }]}
              autoCorrect={false}
            />
            {!filter ? (
              <Segmented
                options={[
                  { value: 'OT', label: 'Old Testament' },
                  { value: 'NT', label: 'New Testament' },
                ]}
                value={testament}
                onChange={setTestament}
              />
            ) : null}
            <FlatList
              data={books}
              keyExtractor={(b) => String(b.id)}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setBook(item.id);
                    if (item.chapters === 1) setChapter(1);
                    if (item.chapters === 1 && mode === 'chapter') {
                      onPick({ book: item.id, chapter: 1, verseStart: 0, verseEnd: 0 });
                    }
                  }}
                  style={({ pressed }) => [styles.bookRow, { borderColor: colors.line, opacity: pressed ? 0.6 : 1 }]}>
                  <Text>{item.name}</Text>
                  <Text variant="caption">{item.chapters}</Text>
                </Pressable>
              )}
            />
          </View>
        ) : step === 'chapter' ? (
          <Grid
            count={bookById(book!).chapters}
            selected={initial?.book === book ? initial?.chapter : undefined}
            onPick={(c) => {
              if (mode === 'chapter') onPick({ book: book!, chapter: c, verseStart: 0, verseEnd: 0 });
              else {
                setChapter(c);
                setRange(null);
              }
            }}
          />
        ) : (
          <View style={{ flex: 1 }}>
            <Text variant="caption" center style={{ marginBottom: space.sm }}>
              Tap the first verse, then the last.
            </Text>
            <Grid count={verses} range={range} onPick={pickVerse} />
            <View style={{ padding: space.xl }}>
              <Button
                title={range ? `Use ${bookById(book!).name} ${chapter}:${range[0]}${range[1] > range[0] ? `–${range[1]}` : ''}` : 'Use whole chapter'}
                onPress={() => onPick({ book: book!, chapter: chapter!, verseStart: range?.[0] ?? 1, verseEnd: range?.[1] ?? verses })}
              />
            </View>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

function Grid({ count, onPick, selected, range }: { count: number; onPick: (n: number) => void; selected?: number; range?: [number, number] | null }) {
  const { colors } = useTheme();
  const items = Array.from({ length: count }, (_, i) => i + 1);
  return (
    <FlatList
      data={items}
      numColumns={6}
      keyExtractor={(n) => String(n)}
      contentContainerStyle={{ paddingHorizontal: space.lg, gap: 8 }}
      columnWrapperStyle={{ gap: 8 }}
      renderItem={({ item }) => {
        const on = item === selected || (range && item >= range[0] && item <= range[1]);
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: !!on }}
            onPress={() => onPick(item)}
            style={({ pressed }) => [styles.cell, { backgroundColor: on ? colors.ink : colors.surface, borderColor: colors.line, opacity: pressed ? 0.6 : 1 }]}>
            <Text variant="bodyStrong" color={on ? colors.bg : colors.ink}>
              {item}
            </Text>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  search: { borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 10, fontSize: 16 },
  bookRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  cell: { flex: 1, aspectRatio: 1, maxWidth: '16%', borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
});
