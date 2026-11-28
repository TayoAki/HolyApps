import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { identifyPassage, passageText, type PassageCandidate } from '@/src/bible/db';
import { formatRef, parseReference, type ScriptureRef } from '@/src/bible/reference';
import { RefPicker } from '@/src/components/RefPicker';
import { fonts, palettes, radius, space } from '@/src/theme';
import { Button, Chip, EmptyState, Icon, IconButton, Row, Segmented, Text } from '@/src/ui';

const c = palettes.dark;

type Phase = { kind: 'camera' } | { kind: 'reading'; uri: string } | { kind: 'confirm'; uri: string | null; candidates: PassageCandidate[] } | { kind: 'type' };

/** On-device text recognition. The photo never leaves the phone (BIB-04). */
async function recognise(uri: string): Promise<string[]> {
  try {
    // Lazy so the app still runs where the native module isn't built in (Expo Go, web).
    const mod = require('expo-text-extractor') as { isSupported: boolean; extractTextFromImage: (u: string) => Promise<string[]> };
    if (!mod.isSupported) return [];
    return await mod.extractTextFromImage(uri);
  } catch {
    return [];
  }
}

export default function Scan() {
  const [perm, requestPerm] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>({ kind: 'camera' });
  const [pages, setPages] = useState<'1' | '2'>('1');
  const [torch, setTorch] = useState(false);
  const camRef = useRef<ComponentRef<typeof CameraView>>(null);

  const read = async (uri: string) => {
    setPhase({ kind: 'reading', uri });
    const lines = await recognise(uri);
    const candidates = lines.length ? await identifyPassage(lines) : [];
    setPhase({ kind: 'confirm', uri, candidates });
  };

  const capture = async () => {
    const photo = await camRef.current?.takePictureAsync({ quality: 0.8, skipProcessing: false });
    if (photo?.uri) read(photo.uri);
  };

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (!r.canceled && r.assets[0]) read(r.assets[0].uri);
  };

  if (phase.kind === 'type') return <TypeReference onBack={() => setPhase({ kind: 'camera' })} />;
  if (phase.kind === 'reading') {
    return (
      <SafeAreaView style={[styles.root, { justifyContent: 'center', alignItems: 'center', gap: space.lg }]}>
        <Image source={{ uri: phase.uri }} style={{ width: 160, height: 220, borderRadius: radius.md, opacity: 0.6 }} contentFit="cover" />
        <ActivityIndicator color={c.ink} />
        <Text color={c.ink}>Reading the page on your phone…</Text>
      </SafeAreaView>
    );
  }
  if (phase.kind === 'confirm') return <Confirm uri={phase.uri} candidates={phase.candidates} onRescan={() => setPhase({ kind: 'camera' })} />;

  if (!perm) return <SafeAreaView style={styles.root} />;
  if (!perm.granted) {
    return (
      <SafeAreaView style={[styles.root, { padding: space.xl }]}>
        <IconButton name="close" label="Close" color={c.ink} onPress={() => router.back()} />
        <EmptyState
          icon="camera"
          title="Scan a page of your Bible"
          body="Kept reads the photo on your phone to find the passage. It’s never uploaded."
          actions={
            <>
              {perm.canAskAgain ? <Button title="Allow camera" onPress={requestPerm} /> : <Button title="Open Settings" onPress={() => Linking.openSettings()} />}
              <Button title="Choose a photo instead" variant="secondary" onPress={pick} />
              <Button title="Type the reference" variant="ghost" onPress={() => setPhase({ kind: 'type' })} />
            </>
          }
        />
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      <CameraView ref={camRef} style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} />
      <SafeAreaView style={{ flex: 1, justifyContent: 'space-between' }}>
        <Row style={{ paddingHorizontal: space.md, justifyContent: 'space-between' }}>
          <IconButton name="close" label="Close" color="#fff" onPress={() => router.back()} />
          <View style={{ width: 200 }}>
            <Segmented options={[{ value: '1', label: '1 page' }, { value: '2', label: '2 pages' }]} value={pages} onChange={setPages} />
          </View>
          <IconButton name="bolt" label={torch ? 'Turn light off' : 'Turn light on'} color={torch ? '#FFD666' : '#fff'} onPress={() => setTorch(!torch)} />
        </Row>
        <View style={{ alignItems: 'center', gap: space.md }}>
          <View style={[styles.frame, pages === '2' && { width: '92%' }]}>
            {pages === '2' ? <View style={styles.spine} /> : null}
          </View>
          <Text color="#fff" center style={styles.hint}>
            {pages === '2' ? 'Line up the middle of the Bible with the dotted line' : 'Fit the verses inside the frame'}
          </Text>
        </View>
        <Row style={{ justifyContent: 'space-around', paddingBottom: space.xl }}>
          <IconButton name="photo" label="Choose from photos" color="#fff" onPress={pick} size={26} />
          <Pressable accessibilityRole="button" accessibilityLabel="Take photo" onPress={capture} style={styles.shutter}>
            <View style={styles.shutterInner} />
          </Pressable>
          <IconButton name="keyboard" label="Type the reference instead" color="#fff" onPress={() => setPhase({ kind: 'type' })} size={26} />
        </Row>
      </SafeAreaView>
    </View>
  );
}

function Confirm({ uri, candidates, onRescan }: { uri: string | null; candidates: PassageCandidate[]; onRescan: () => void }) {
  const [ref, setRef] = useState<ScriptureRef | null>(candidates[0]?.ref ?? null);
  const [text, setText] = useState('');
  const [picker, setPicker] = useState(false);
  const lowConfidence = (candidates[0]?.confidence ?? 0) < 0.5;
  const load = (r: ScriptureRef) => setRef(r);
  useEffect(() => {
    if (ref) passageText(ref).then(setText);
  }, [ref]);

  const study = () => ref && router.replace({ pathname: '/bible/study', params: { book: String(ref.book), chapter: String(ref.chapter), vs: String(ref.verseStart), ve: String(ref.verseEnd) } });

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <IconButton name="close" label="Close" color={c.ink} onPress={() => router.back()} />
        </Row>
        {ref ? (
          <>
            <Text variant="display" color={c.ink}>
              Is this {formatRef(ref)}?
            </Text>
            <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
              {uri ? <Image source={{ uri }} style={styles.thumb} contentFit="cover" /> : null}
              <Text color={c.ink} style={{ flex: 1, fontFamily: fonts.scripture, fontSize: 16, lineHeight: 25 }} numberOfLines={10}>
                {text}
              </Text>
            </Row>
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              <Chip label="Change book, chapter or verses" icon="pencil" onPress={() => setPicker(true)} />
            </Row>
            {lowConfidence && candidates.length > 1 ? (
              <View style={{ gap: space.sm }}>
                <Text variant="label" color={c.muted}>
                  Or did you mean
                </Text>
                {candidates.slice(1).map((cand) => (
                  <Chip key={cand.preview} label={cand.preview} onPress={() => load(cand.ref)} />
                ))}
              </View>
            ) : null}
            <Button title="Study this passage" icon="sparkles" onPress={study} />
            <Button title="Choose a different passage" variant="secondary" onPress={() => setPicker(true)} />
            <Button title="Rescan" variant="ghost" onPress={onRescan} />
          </>
        ) : (
          <EmptyState
            icon="camera"
            title="We couldn’t match a passage"
            body="Try more light or a flatter page, or choose the passage yourself."
            actions={
              <>
                <Button title="Choose the passage" onPress={() => setPicker(true)} />
                <Button title="Retake" variant="secondary" onPress={onRescan} />
              </>
            }
          />
        )}
      </ScrollView>
      <RefPicker
        visible={picker}
        mode="range"
        initial={ref ?? undefined}
        title="Which passage?"
        onClose={() => setPicker(false)}
        onPick={(r) => {
          setPicker(false);
          load(r);
        }}
      />
    </SafeAreaView>
  );
}

function TypeReference({ onBack }: { onBack: () => void }) {
  const [q, setQ] = useState('');
  const ref = parseReference(q);
  return (
    <SafeAreaView style={[styles.root, { padding: space.xl, gap: space.lg }]}>
      <IconButton name="chevronLeft" label="Back" color={c.ink} onPress={onBack} />
      <Text variant="display" color={c.ink}>
        Type the reference
      </Text>
      <TextInput autoFocus value={q} onChangeText={setQ} placeholder="e.g. Psalm 23 or John 3:16-21" placeholderTextColor={c.faint} style={[styles.input, { color: c.ink, backgroundColor: c.surface }]} />
      <Button
        title={ref ? `Study ${formatRef(ref)}` : 'Study this passage'}
        disabled={!ref}
        onPress={() => ref && router.replace({ pathname: '/bible/study', params: { book: String(ref.book), chapter: String(ref.chapter), vs: String(ref.verseStart || 1), ve: String(ref.verseEnd || (ref.verseStart ? ref.verseStart : 0)) } })}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.bg },
  frame: { width: '78%', aspectRatio: 0.78, borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)', borderRadius: radius.lg, alignItems: 'center' },
  spine: { width: 0, height: '100%', borderLeftWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.8)' },
  hint: { backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, overflow: 'hidden' },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff' },
  thumb: { width: 90, height: 120, borderRadius: radius.sm },
  input: { borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 14, fontSize: 18 },
});
