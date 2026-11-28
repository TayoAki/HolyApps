import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useArrangeOffer } from '@/src/lib/access';
import { pickAudioFile, pickScoreFile } from '@/src/lib/pickers';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Icon, type IconName, IconButton, Row, Text } from '@/src/ui';

function Row3({ icon, title, body, onPress, testID, disabled }: { icon: IconName; title: string; body: string; onPress: () => void; testID?: string; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, borderColor: colors.line, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }]}>
      <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
        <Icon name={icon} size={22} color={colors.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="heading">{title}</Text>
        <Text variant="caption">{body}</Text>
      </View>
      <Icon name="chevronRight" size={14} color={colors.faint} />
    </Pressable>
  );
}

/** ADD-01: one entry point for every source. */
export default function AddSheet() {
  const { colors } = useTheme();
  const offer = useArrangeOffer();
  const audioOn = useSettings((s) => s.lastMe?.audioArrange ?? true);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<boolean>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom', 'top']}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.xl, paddingTop: space.md }}>
        <Text variant="title">Add a song</Text>
        <IconButton name="close" label="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </Row>
      <View style={{ padding: space.xl, gap: space.md }}>
        <Row3 testID="add-file" icon="file" title="Choose a file" body="MP3, M4A, WAV or a video from Files" onPress={() => run(pickAudioFile)} disabled={!audioOn || busy} />
        <Row3 testID="add-listen" icon="ear" title="Listen to a song playing" body="Hold your phone near the speaker" onPress={() => router.push('/add/listen')} disabled={!audioOn} />
        <Row3 testID="add-midi" icon="piano" title="Import MIDI or MusicXML" body="Exact notes from a MIDI file or a score" onPress={() => run(pickScoreFile)} disabled={busy} />
        {!audioOn ? <Text variant="caption" color={colors.danger}>Arranging from audio is paused right now. MIDI, MusicXML and the free classics still work.</Text> : null}
        {busy ? <ActivityIndicator /> : null}
        <Text variant="caption" center style={{ marginTop: space.sm }} testID="add-status">
          {offer.line}
        </Text>
        <Text variant="caption" center>
          Keyleaf arranges songs for your own practice. Links from YouTube or streaming apps aren't supported.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  icon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
