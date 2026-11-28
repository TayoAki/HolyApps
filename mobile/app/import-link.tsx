import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { handleGenerateBlock } from '@/src/lib/gates';
import { importLink } from '@/src/services/jobs';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Row, Screen, Text, TopBar } from '@/src/ui';

const parseClock = (s: string): number | undefined => {
  const parts = s.trim().split(':').map(Number);
  if (!s.trim() || parts.some(Number.isNaN)) return undefined;
  const [a, b, c] = parts;
  const secs = parts.length === 3 ? a * 3600 + b * 60 + c : parts.length === 2 ? a * 60 + b : a * 60;
  return secs * 1000;
};

/** CAP-05: paste a link, optionally trim the livestream to the sermon, then generate. */
export default function ImportLink() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ url?: string }>();
  const [url, setUrl] = useState(params.url ?? '');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = /^https?:\/\/\S+\.\S+/.test(url.trim());
  const isYouTube = /youtu\.?be/.test(url);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const r = await importLink(url.trim(), { startMs: parseClock(start), endMs: parseClock(end) });
    setBusy(false);
    if (r.block) return handleGenerateBlock(r.block);
    if (r.error) return setError(r.error);
    if (r.noteId) router.replace({ pathname: '/note/[id]', params: { id: r.noteId } });
  };

  const input = [styles.input, { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.line }];
  return (
    <Screen edges={['top', 'bottom']} padded={false}>
      <TopBar title="Paste a link" close />
      <View style={{ paddingHorizontal: space.xl, gap: space.lg }}>
        <Text muted>A podcast episode, a direct audio link (.mp3, .m4a), or your church’s sermon page.</Text>
        <Row>
          <TextInput value={url} onChangeText={setUrl} placeholder="https://…" placeholderTextColor={colors.faint} autoCapitalize="none" autoCorrect={false} keyboardType="url" style={[input, { flex: 1, minWidth: 0 }]} />
          <Button title="Paste" variant="secondary" size="md" onPress={async () => setUrl((await Clipboard.getStringAsync()).trim())} />
        </Row>
        {isYouTube ? <Text variant="caption">YouTube may not be supported. If it fails, try your church’s podcast feed or download the audio.</Text> : null}
        <Text variant="label">Trim (optional)</Text>
        <Text variant="caption">Livestreams include worship and announcements. Enter where the sermon starts and ends, like 34:10.</Text>
        <Row>
          <TextInput value={start} onChangeText={setStart} placeholder="Starts at" placeholderTextColor={colors.faint} keyboardType="numbers-and-punctuation" style={[input, { flex: 1, minWidth: 0 }]} />
          <TextInput value={end} onChangeText={setEnd} placeholder="Ends at" placeholderTextColor={colors.faint} keyboardType="numbers-and-punctuation" style={[input, { flex: 1, minWidth: 0 }]} />
        </Row>
        {error ? <Text color={colors.danger}>{error}</Text> : null}
        <Button title="Generate notes" icon="sparkles" disabled={!valid} loading={busy} onPress={submit} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 16 },
});
