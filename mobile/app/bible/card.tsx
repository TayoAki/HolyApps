import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { passageText } from '@/src/bible/db';
import { formatRef, type ScriptureRef } from '@/src/bible/reference';
import { fonts, radius, space, useTheme } from '@/src/theme';
import { Button, Icon, IconButton, Row, Segmented, Text, toast } from '@/src/ui';

const THEMES: { name: string; colors: [string, string]; ink: string }[] = [
  { name: 'Olive', colors: ['#2C6A4E', '#173628'], ink: '#F4F1E8' },
  { name: 'Paper', colors: ['#F7F6F2', '#E9E3D3'], ink: '#1B1E1C' },
  { name: 'Midnight', colors: ['#0F2027', '#2C5364'], ink: '#EEF3F5' },
  { name: 'Dawn', colors: ['#F6D365', '#FDA085'], ink: '#2B1D12' },
  { name: 'Rose', colors: ['#EECDA3', '#EF629F'], ink: '#2A1420' },
  { name: 'Sky', colors: ['#A1C4FD', '#C2E9FB'], ink: '#14263B' },
];

/** BIB-07: verse (or key point) card for Stories or messages, with an optional app mark. */
export default function VerseCard() {
  const p = useLocalSearchParams<{ book?: string; chapter?: string; vs?: string; ve?: string; quote?: string; attribution?: string }>();
  const { colors } = useTheme();
  const ref: ScriptureRef | null = p.book ? { book: Number(p.book), chapter: Number(p.chapter), verseStart: Number(p.vs), verseEnd: Math.min(Number(p.ve), Number(p.vs) + 3) } : null;
  const [text, setText] = useState(p.quote ?? '');
  const [theme, setTheme] = useState(0);
  const [format, setFormat] = useState<'story' | 'square'>('story');
  const [mark, setMark] = useState(true);
  const [busy, setBusy] = useState(false);
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const tooLong = !!ref && Number(p.ve) - Number(p.vs) > 3;

  useEffect(() => {
    if (ref) passageText(ref).then(setText);
  }, [p.book, p.chapter, p.vs, p.ve]); // eslint-disable-line react-hooks/exhaustive-deps

  const t = THEMES[theme];
  // Largest serif size that fits the card: lines ≈ len·0.5f/width, height ≈ lines·1.45f.
  const fitArea = format === 'story' ? 112_000 : 72_000;
  const size = Math.max(13, Math.min(26, Math.floor(Math.sqrt(fitArea / Math.max(40, text.length)) * 0.92)));

  const share = async () => {
    setBusy(true);
    try {
      const uri = await captureRef(cardRef, { format: 'png', quality: 1 });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share verse card' });
    } catch {
      toast('Couldn’t create the image. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.md }}>
        <IconButton name="close" label="Close" onPress={() => router.back()} />
        <Text variant="heading" style={{ flex: 1, textAlign: 'center' }}>
          Verse card
        </Text>
        <View style={{ width: 40 }} />
      </Row>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg, alignItems: 'center' }}>
        <View ref={cardRef} collapsable={false} style={{ width: format === 'story' ? 270 : 320, aspectRatio: format === 'story' ? 9 / 16 : 1, borderRadius: radius.lg, overflow: 'hidden' }}>
          <LinearGradient colors={t.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
            <View style={styles.cardBody}>
              <Text style={{ fontFamily: fonts.scripture, fontSize: size, lineHeight: size * 1.45, color: t.ink, textAlign: 'center' }}>“{text}”</Text>
              <Text style={{ color: t.ink, opacity: 0.85, fontWeight: '600', letterSpacing: 0.6, textAlign: 'center' }}>
                {ref ? `${formatRef(ref)} · KJV` : p.attribution}
              </Text>
            </View>
            {mark ? <Text style={{ color: t.ink, opacity: 0.6, fontSize: 11, letterSpacing: 1.2, textAlign: 'center' }}>KEPT</Text> : null}
          </LinearGradient>
        </View>
        {tooLong ? <Text variant="caption">Cards fit up to 4 verses, so we used the first four.</Text> : null}
        <Row gap={space.sm} style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
          {THEMES.map((th, i) => (
            <Pressable key={th.name} accessibilityRole="button" accessibilityLabel={`${th.name} background`} accessibilityState={{ selected: i === theme }} onPress={() => setTheme(i)}>
              <LinearGradient colors={th.colors} style={[styles.swatch, { borderColor: i === theme ? colors.ink : 'transparent' }]} />
            </Pressable>
          ))}
        </Row>
        <View style={{ alignSelf: 'stretch' }}>
          <Segmented options={[{ value: 'story', label: 'Story' }, { value: 'square', label: 'Square' }]} value={format} onChange={setFormat} />
        </View>
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: mark }} onPress={() => setMark(!mark)} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center', alignSelf: 'flex-start' }}>
          <Icon name={mark ? 'checkCircle' : 'info'} color={mark ? colors.accent : colors.faint} />
          <Text>Show the Kept mark</Text>
        </Pressable>
      </ScrollView>
      <View style={{ padding: space.xl }}>
        <Button title="Share" icon="share" loading={busy} onPress={share} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, padding: 28, paddingBottom: 16, gap: 10 },
  cardBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 3 },
});
