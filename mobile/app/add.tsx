import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';

import { handleGenerateBlock, requirePremium, startRecordingFlow } from '@/src/lib/gates';
import { generateNotes, importAudioFile } from '@/src/services/jobs';
import { space, useTheme } from '@/src/theme';
import { Divider, ListRow, Text, toast } from '@/src/ui';

/** CAP-01 "+" sheet: every way in besides one-tap Record. */
export default function AddSheet() {
  const { colors } = useTheme();
  const [hasLink, setHasLink] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // hasUrlAsync/hasStringAsync don't read the clipboard, so no paste prompt appears here.
    (Platform.OS === 'ios' ? Clipboard.hasUrlAsync() : Clipboard.hasStringAsync()).then(setHasLink).catch(() => {});
  }, []);

  const importFile = async () => {
    if (!requirePremium('Renew to turn recordings into notes.')) return;
    const res = await DocumentPicker.getDocumentAsync({ type: ['audio/*', 'video/*'], copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    if (a.size && a.size > 300 * 1024 * 1024) {
      toast('That file is over 300 MB. Trim it to the sermon and try again.');
      return;
    }
    setBusy(true);
    try {
      const id = await importAudioFile(a.uri, a.name);
      router.dismissAll();
      router.push({ pathname: '/note/[id]', params: { id } });
      handleGenerateBlock(await generateNotes(id), id);
    } catch {
      toast('We couldn’t read that file. Try an audio file like .m4a or .mp3.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, padding: space.xl, gap: space.xs }}>
      <Text variant="title" style={{ marginBottom: space.sm }}>
        Add a sermon
      </Text>
      {hasLink ? (
        <>
          <ListRow
            icon="link"
            title="Use copied link"
            subtitle="Paste the link you just copied"
            onPress={async () => {
              const url = Platform.OS === 'ios' ? await Clipboard.getUrlAsync() : await Clipboard.getStringAsync();
              router.replace({ pathname: '/import-link', params: { url: url ?? '' } });
            }}
          />
          <Divider />
        </>
      ) : null}
      <ListRow icon="mic" title="Record now" subtitle="One tap; keeps going with your phone locked" onPress={() => { router.back(); startRecordingFlow(); }} />
      <ListRow icon="link" title="Paste a link" subtitle="Podcast episode or audio link" onPress={() => router.replace('/import-link')} />
      <ListRow icon="waveform" title="Import audio or video" subtitle="From Voice Memos, Files or other apps" onPress={importFile} />
      <ListRow icon="camera" title="Scan or study a passage" subtitle="Photograph a Bible page" onPress={() => requirePremium('Renew to scan and study passages.') && router.replace('/bible/scan')} />
      <ListRow icon="keyboard" title="Type notes" subtitle="For churches that don’t allow recording" onPress={() => router.replace('/typed-note')} />
      {busy ? <ActivityIndicator style={{ marginTop: space.lg }} /> : null}
    </View>
  );
}
