import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text as RNText, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getChapter, type Verse } from '@/src/bible/db';
import { bookById } from '@/src/bible/books';
import { formatRef, type ScriptureRef, verseId } from '@/src/bible/reference';
import { RefPicker } from '@/src/components/RefPicker';
import { prompt } from '@/src/components/Sheets';
import { useQuery } from '@/src/db/client';
import { addCard, highlightsForChapter, removeHighlights, setHighlight, setHighlightNote } from '@/src/db/repo';
import { requirePremium } from '@/src/lib/gates';
import { useSettings } from '@/src/store/settings';
import { fonts, HIGHLIGHT_LABELS, type HighlightColor, radius, space, useTheme } from '@/src/theme';
import { Button, Icon, IconButton, Row, Segmented, Text, toast } from '@/src/ui';

const READER_THEMES = {
  paper: null,
  sepia: { bg: '#F4ECD8', ink: '#3B2F22', muted: '#7A6A55' },
  night: { bg: '#0B0D0C', ink: '#D9DED9', muted: '#7E8781' },
} as const;

export default function Bible() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ book?: string; chapter?: string; verse?: string }>();
  const { lastReader, reader, set } = useSettings();
  const [pos, setPos] = useState(lastReader);
  const [selected, setSelected] = useState<number[]>([]);
  const [picker, setPicker] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [flash, setFlash] = useState<number | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (params.book && params.chapter) {
      setPos({ book: Number(params.book), chapter: Number(params.chapter) });
      setFlash(params.verse ? Number(params.verse) : null);
    }
  }, [params.book, params.chapter, params.verse]);

  useEffect(() => {
    set({ lastReader: pos });
    setSelected([]);
    Speech.stop();
    setSpeaking(null);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [pos.book, pos.chapter]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => void Speech.stop(), []);

  const { data } = useQuery(
    async () => ({ verses: await getChapter(pos.book, pos.chapter), highlights: await highlightsForChapter(pos.book, pos.chapter) }),
    [pos.book, pos.chapter],
    ['bible'],
  );
  const hl = useMemo(() => new Map((data?.highlights ?? []).map((h) => [h.verse_id, h])), [data?.highlights]);

  const theme = READER_THEMES[reader.theme];
  const bg = theme?.bg ?? colors.bg;
  const ink = theme?.ink ?? colors.ink;
  const muted = theme?.muted ?? colors.muted;
  const fontSize = 19 * reader.fontScale;
  const book = bookById(pos.book);

  const selRef: ScriptureRef | null = selected.length
    ? { book: pos.book, chapter: pos.chapter, verseStart: Math.min(...selected), verseEnd: Math.max(...selected) }
    : null;
  const selText = (data?.verses ?? []).filter((v) => selected.includes(v.verse)).map((v) => v.text).join(' ');

  const toggle = (v: number) => setSelected((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v].sort((a, b) => a - b)));

  const go = (delta: number) => {
    let { book: b, chapter: c } = pos;
    c += delta;
    if (c < 1) {
      if (b === 1) return;
      b -= 1;
      c = bookById(b).chapters;
    } else if (c > bookById(b).chapters) {
      if (b === 66) return;
      b += 1;
      c = 1;
    }
    setPos({ book: b, chapter: c });
  };

  const listen = (verses: Verse[], from = 0) => {
    if (from >= verses.length) {
      setSpeaking(null);
      return;
    }
    setSpeaking(verses[from].verse);
    Speech.speak(verses[from].text, { rate: 0.95, onDone: () => listen(verses, from + 1), onStopped: () => setSpeaking(null), onError: () => setSpeaking(null) });
  };

  const applyColor = async (c: HighlightColor) => {
    const ids = selected.map((v) => verseId(pos.book, pos.chapter, v));
    const allSame = ids.every((id) => hl.get(id)?.color === c);
    if (allSame) await removeHighlights(ids);
    else await setHighlight(ids, c);
    setSelected([]);
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: bg }}>
      <Row style={{ paddingHorizontal: space.md, paddingVertical: space.sm }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${book.name} ${pos.chapter}. Change book or chapter`} onPress={() => setPicker(true)} style={[styles.bookButton, { backgroundColor: colors.surface2 }]}>
          <Text variant="bodyStrong">
            {book.name} {pos.chapter}
          </Text>
          <Icon name="chevronDown" size={13} />
        </Pressable>
        <Text variant="caption" style={{ marginLeft: 4 }}>
          KJV
        </Text>
        <View style={{ flex: 1 }} />
        <IconButton
          name={speaking ? 'stop' : 'speaker'}
          label={speaking ? 'Stop reading aloud' : 'Read aloud'}
          onPress={() => {
            if (speaking) {
              Speech.stop();
              setSpeaking(null);
            } else if (data?.verses) listen(data.verses);
          }}
        />
        <IconButton name="search" label="Search the Bible" onPress={() => router.push('/bible/search')} />
        <IconButton name="camera" label="Scan a passage" onPress={() => requirePremium('Renew to scan and study passages.') && router.push('/bible/scan')} />
        <IconButton name="textformat" label="Reading settings" onPress={() => setSettingsOpen(true)} />
      </Row>

      <ScrollView ref={scrollRef} contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: 220 }}>
        <RNText style={{ fontFamily: fonts.display, fontSize: 30, color: ink, marginTop: space.lg, marginBottom: space.md }} accessibilityRole="header">
          {book.id === 19 ? `Psalm ${pos.chapter}` : `${book.name} ${pos.chapter}`}
        </RNText>
        <RNText
          style={{
            fontFamily: reader.dyslexiaFont ? undefined : fonts.scripture,
            fontSize,
            lineHeight: fontSize * reader.lineHeight + (reader.dyslexiaFont ? 4 : 0),
            letterSpacing: reader.dyslexiaFont ? 0.6 : 0,
            color: ink,
          }}>
          {(data?.verses ?? []).map((v) => {
            const h = hl.get(v.id);
            const isSel = selected.includes(v.verse);
            return (
              <RNText
                key={v.id}
                onPress={() => toggle(v.verse)}
                accessibilityRole="button"
                accessibilityLabel={`Verse ${v.verse}. ${v.text}`}
                style={{
                  backgroundColor: isSel ? colors.accentSoft : h ? colors.highlight[h.color as HighlightColor] : flash === v.verse ? colors.goldSoft : speaking === v.verse ? colors.surface2 : 'transparent',
                  textDecorationLine: isSel ? 'underline' : 'none',
                  textDecorationColor: colors.accent,
                }}>
                <RNText style={{ fontSize: fontSize * 0.6, color: muted, fontWeight: '700' }}>{`${v.verse} `}</RNText>
                {v.text}
                {h?.note ? <RNText style={{ color: colors.gold }}>{' ✎'}</RNText> : null}
                {' '}
              </RNText>
            );
          })}
        </RNText>
        <Row style={{ justifyContent: 'space-between', marginTop: space.xxxl }}>
          <Button title="Previous" variant="secondary" size="md" icon="chevronLeft" onPress={() => go(-1)} disabled={pos.book === 1 && pos.chapter === 1} />
          <Button title="Next chapter" size="md" onPress={() => go(1)} disabled={pos.book === 66 && pos.chapter === 22} />
        </Row>
        <Text variant="caption" center style={{ marginTop: space.xl }}>
          King James Version · public domain
        </Text>
      </ScrollView>

      {selRef ? (
        <View style={[styles.actionBar, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="bodyStrong">{formatRef(selRef)}</Text>
            <IconButton name="close" label="Clear selection" onPress={() => setSelected([])} size={18} />
          </Row>
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            {(Object.keys(HIGHLIGHT_LABELS) as HighlightColor[]).map((c) => (
              <Pressable
                key={c}
                accessibilityRole="button"
                accessibilityLabel={`Highlight as ${HIGHLIGHT_LABELS[c]}`}
                onPress={() => applyColor(c)}
                style={[styles.swatch, { backgroundColor: colors.highlight[c] }]}>
                <Text variant="caption" style={{ fontWeight: '600' }}>
                  {HIGHLIGHT_LABELS[c]}
                </Text>
              </Pressable>
            ))}
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <ActionIcon icon="pencil" label="Note" onPress={() => prompt({ title: `Note on ${formatRef(selRef)}`, multiline: true, initial: hl.get(verseId(pos.book, pos.chapter, selRef.verseStart))?.note ?? '', onSubmit: (t) => setHighlightNote(verseId(pos.book, pos.chapter, selRef.verseStart), t).then(() => setSelected([])) })} />
            <ActionIcon icon="doc" label="Copy" onPress={() => Clipboard.setStringAsync(`“${selText}” — ${formatRef(selRef)} (KJV)`).then(() => { toast('Copied'); setSelected([]); })} />
            <ActionIcon icon="photo" label="Card" onPress={() => router.push({ pathname: '/bible/card', params: { book: String(selRef.book), chapter: String(selRef.chapter), vs: String(selRef.verseStart), ve: String(selRef.verseEnd) } })} />
            <ActionIcon icon="chat" label="Ask" onPress={() => requirePremium('Renew to ask about Scripture.') && router.push({ pathname: '/ask', params: { book: String(selRef.book), chapter: String(selRef.chapter), vs: String(selRef.verseStart), ve: String(selRef.verseEnd) } })} />
            <ActionIcon icon="sparkles" label="Study" onPress={() => requirePremium('Renew to study passages with AI.') && router.push({ pathname: '/bible/study', params: { book: String(selRef.book), chapter: String(selRef.chapter), vs: String(selRef.verseStart), ve: String(selRef.verseEnd) } })} />
            <ActionIcon
              icon="cards"
              label="Card+"
              onPress={async () => {
                await addCard({ noteId: null, type: 'scripture', front: formatRef(selRef), back: selText, ref: selRef });
                toast('Added to your review cards');
                setSelected([]);
              }}
            />
          </Row>
        </View>
      ) : null}

      <RefPicker
        visible={picker}
        mode="chapter"
        initial={{ book: pos.book, chapter: pos.chapter }}
        onClose={() => setPicker(false)}
        onPick={(r) => {
          setPicker(false);
          setPos({ book: r.book, chapter: r.chapter });
        }}
      />

      <Modal visible={settingsOpen} transparent animationType="slide" onRequestClose={() => setSettingsOpen(false)}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} onPress={() => setSettingsOpen(false)} />
        <SafeAreaView edges={['bottom']} style={[styles.settings, { backgroundColor: colors.surface }]}>
          <Text variant="heading">Reading settings</Text>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text>Text size</Text>
            <Row>
              <Button title="A−" variant="secondary" size="md" onPress={() => set({ reader: { ...reader, fontScale: Math.max(0.8, +(reader.fontScale - 0.1).toFixed(1)) } })} />
              <Text variant="mono">{Math.round(reader.fontScale * 100)}%</Text>
              <Button title="A+" variant="secondary" size="md" onPress={() => set({ reader: { ...reader, fontScale: Math.min(1.8, +(reader.fontScale + 0.1).toFixed(1)) } })} />
            </Row>
          </Row>
          <Text variant="label">Line spacing</Text>
          <Segmented
            options={[
              { value: '1.4', label: 'Tight' },
              { value: '1.6', label: 'Normal' },
              { value: '1.9', label: 'Airy' },
            ]}
            value={String(reader.lineHeight)}
            onChange={(v) => set({ reader: { ...reader, lineHeight: Number(v) } })}
          />
          <Text variant="label">Theme</Text>
          <Segmented
            options={[
              { value: 'paper', label: 'Paper' },
              { value: 'sepia', label: 'Sepia' },
              { value: 'night', label: 'Night' },
            ]}
            value={reader.theme}
            onChange={(v) => set({ reader: { ...reader, theme: v } })}
          />
          <Pressable onPress={() => set({ reader: { ...reader, dyslexiaFont: !reader.dyslexiaFont } })} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm }} accessibilityRole="switch" accessibilityState={{ checked: reader.dyslexiaFont }}>
            <Icon name={reader.dyslexiaFont ? 'checkCircle' : 'info'} color={reader.dyslexiaFont ? colors.accent : colors.faint} />
            <View style={{ flex: 1 }}>
              <Text>Easy-read mode</Text>
              <Text variant="caption">Sans-serif text with wider letter and line spacing.</Text>
            </View>
          </Pressable>
          <Button title="Done" onPress={() => setSettingsOpen(false)} />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function ActionIcon({ icon, label, onPress }: { icon: Parameters<typeof Icon>[0]['name']; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [{ alignItems: 'center', gap: 4, minWidth: 48, opacity: pressed ? 0.6 : 1 }]}>
      <Icon name={icon} size={20} color={colors.ink} />
      <Text variant="caption" style={{ fontSize: 11 }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bookButton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill },
  actionBar: { position: 'absolute', left: space.md, right: space.md, bottom: space.md, borderRadius: radius.lg, padding: space.lg, gap: space.md, borderWidth: StyleSheet.hairlineWidth, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 16, elevation: 8 },
  swatch: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill },
  settings: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, gap: space.md },
});
