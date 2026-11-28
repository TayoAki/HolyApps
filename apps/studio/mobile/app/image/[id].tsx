import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import type { LibraryDetail } from '@/src/api/contract';
import { showActions } from '@/src/components/Sheets';
import { aspectRatio } from '@/src/lib/format';
import { saveToPhotos, shareFile } from '@/src/services/media';
import { useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, IconButton, Row, Text, toast } from '@/src/ui';

/** RES-01 for stills and posters: Save, Share, Make it move, Edit (EDT-01). */
export default function ImageResult() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width, height } = useWindowDimensions();
  const me = useSession((s) => s.me);
  const [d, setD] = useState<LibraryDetail | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    api.libraryItem(id).then(setD).catch((e) => toast(friendlyError(e)));
  }, [id]);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/library'));
  if (!d) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}><ActivityIndicator /></SafeAreaView>;

  const r = aspectRatio(d.aspect);
  const h = Math.min(height * 0.6, (Math.min(width, 520) - space.xl * 2) / r);
  const url = d.exportUrl ?? d.mediaUrl!;
  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }} testID="image-result">
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.md }}>
        <IconButton name="close" label="Close" onPress={close} />
        <Text variant="heading">{d.kind === 'poster' ? 'Your poster' : 'Your image'}</Text>
        <IconButton name="more" label="More" onPress={() => showActions([{ label: 'Details', icon: 'info', onPress: () => router.push(`/item/${d.id}`) }])} />
      </Row>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.md, paddingBottom: space.xxl }}>
        <View style={{ alignSelf: 'center', width: h * r, height: h, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface2 }}>
          <Image source={{ uri: d.mediaUrl }} style={{ flex: 1 }} contentFit="cover" />
        </View>
        <Row gap={space.sm}>
          <Button title="Save" icon="save" variant="ink" style={{ flex: 1 }} loading={busy === 'save'} onPress={async () => { setBusy('save'); try { const s = await saveToPhotos(url, d.id, 'image'); toast(s === 'saved' ? 'Saved to Photos' : s === 'denied' ? 'Allow Photos access in Settings.' : 'Downloaded'); } catch (e) { toast(friendlyError(e)); } setBusy(null); }} />
          <Button title="Share" icon="share" style={{ flex: 1 }} loading={busy === 'share'} onPress={async () => { setBusy('share'); try { await shareFile(url, d.id, 'image'); } catch (e) { toast(friendlyError(e)); } setBusy(null); }} />
        </Row>
        {me?.limits.watermark ? <Text variant="caption" center>Exports from Free have a small mark.</Text> : null}
        <Text variant="label">Next</Text>
        <Button
          title="Make it move"
          icon="play"
          variant="secondary"
          onPress={() => {
            useSettings.getState().setDraft({ mode: 'animate', source: { assetId: d.referenceAssetId ?? d.id, url: d.mediaUrl!, role: 'start' }, aspect: d.aspect, prompt: d.kind === 'poster' ? 'The lights sway gently and the camera pushes in slowly. Keep all text unchanged.' : '' });
            router.navigate('/');
          }}
        />
        <Button title="Brush edit" icon="brush" variant="secondary" onPress={() => router.push(`/edit/${d.referenceAssetId ?? d.id}?kind=asset`)} />
        <Text variant="caption">{d.cost.previews ? `Made for ${d.cost.previews} previews.` : ''}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
