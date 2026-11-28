import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { InspirationItem } from '@/src/api/contract';
import { Clip } from '@/src/components/Clip';
import { aspectRatio, settingsSummary } from '@/src/lib/format';
import { cache } from '@/src/lib/storage';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Chip, IconButton, Row, Text, toast } from '@/src/ui';

/** INS-01 detail: the example with its exact prompt and settings, and "Use this prompt". */
export default function InspirationDetail() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width, height } = useWindowDimensions();
  const it = (cache.get<InspirationItem[]>('inspiration') ?? []).find((i) => i.id === id);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/ideas'));
  if (!it) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}><IconButton name="close" label="Close" onPress={close} /><Text muted center>That idea is gone.</Text></SafeAreaView>;
  const r = aspectRatio(it.aspect);
  const h = Math.min(height * 0.58, (Math.min(width, 520) - space.xl * 2) / r);
  const isVideo = it.mediaUrl.endsWith('.mp4');
  const use = () => {
    useSettings.getState().setDraft({ prompt: it.prompt, mode: it.mode, aspect: it.aspect, tier: it.tier, durationS: it.durationS, source: undefined, references: [] });
    toast('Prompt added. Edit it or show previews.');
    router.navigate('/');
  };
  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Row style={{ paddingHorizontal: space.md }}>
        <IconButton name="close" label="Close" onPress={close} />
        <Text variant="heading" style={{ flex: 1, textAlign: 'center' }}>{it.title}</Text>
        <View style={{ width: 40 }} />
      </Row>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.md, paddingBottom: space.xl }}>
        <View style={{ alignSelf: 'center', width: h * r, height: h, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface2 }}>
          {isVideo ? <Clip uri={it.mediaUrl} style={{ flex: 1 }} /> : <Image source={{ uri: it.mediaUrl }} style={{ flex: 1 }} contentFit="cover" />}
        </View>
        <Text selectable>{it.prompt}</Text>
        <Row gap={space.xs} style={{ flexWrap: 'wrap' }}>
          <Chip label={it.mode === 'video' ? settingsSummary(it) : it.aspect} />
          {it.tags.map((t) => <Chip key={t} label={t} />)}
        </Row>
        <Text variant="caption">Made with Proofreel from this exact prompt.</Text>
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, gap: space.sm }}>
        <Button title="Use this prompt" onPress={use} testID="use-prompt" />
        {it.animateLikeThis ? (
          <Button
            title="Animate my photo like this"
            variant="secondary"
            onPress={() => {
              useSettings.getState().setDraft({ prompt: it.prompt, mode: 'video', aspect: it.aspect, source: undefined });
              router.navigate('/?animate=1');
            }}
          />
        ) : null}
      </View>
    </SafeAreaView>
  );
}
