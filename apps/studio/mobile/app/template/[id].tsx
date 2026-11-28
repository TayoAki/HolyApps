import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { friendlyError } from '@/src/api/client';
import type { TemplateItem } from '@/src/api/contract';
import { Clip } from '@/src/components/Clip';
import { useRenderFlow } from '@/src/components/RenderFlow';
import { aspectRatio, plural, TIER_LABEL } from '@/src/lib/format';
import { cache } from '@/src/lib/storage';
import { pickAndUpload } from '@/src/services/photos';
import { useSession } from '@/src/store/session';
import { radius, space, useTheme } from '@/src/theme';
import { Button, IconButton, Row, Text, toast } from '@/src/ui';

/** INS-02: the demo, what it needs and what it costs, then Use: photo, preflight, render. No previews. */
export default function TemplateDetail() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width, height } = useWindowDimensions();
  const me = useSession((s) => s.me);
  const t = (cache.get<TemplateItem[]>('templates') ?? []).find((x) => x.id === id);
  const [photo, setPhoto] = useState<{ assetId: string; url: string } | null>(null);
  const flow = useRenderFlow({ tier: t?.tier ?? 'standard', durationS: t?.durationS ?? 4, aspect: t?.aspect ?? '9:16', audio: true }, { verb: 'Make it', enabled: !!photo });
  const close = () => (router.canGoBack() ? router.back() : router.replace('/ideas'));
  if (!t) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}><IconButton name="close" label="Close" onPress={close} /><Text muted center>That template is gone.</Text></SafeAreaView>;
  const r = aspectRatio(t.aspect);
  const h = Math.min(height * 0.5, (Math.min(width, 520) - space.xl * 2) / r);

  const pick = async () => {
    if (!me?.consents.photoRules) return router.push('/photo-rules');
    try {
      const p = await pickAndUpload();
      if (p) setPhoto({ assetId: p.assetId, url: p.url });
    } catch (e) {
      toast(friendlyError(e));
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Row style={{ paddingHorizontal: space.md }}>
        <IconButton name="close" label="Close" onPress={close} />
        <Text variant="heading" style={{ flex: 1, textAlign: 'center' }}>{t.title}</Text>
        <View style={{ width: 40 }} />
      </Row>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.md, paddingBottom: space.xl }}>
        <View style={{ alignSelf: 'center', width: h * r, height: h, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface2 }}>
          <Clip uri={t.demoUrl} style={{ flex: 1 }} />
        </View>
        <Text variant="bodyStrong" center>
          Needs {plural(t.needs.photos, 'photo')} · {t.durationS} s · uses {plural(t.seconds, 'second')} ({TIER_LABEL[t.tier]})
        </Text>
        <Text muted center>{t.prompt}</Text>
        {photo ? (
          <Row gap={space.md} style={[styles.photo, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <View style={styles.thumb}><Image source={{ uri: photo.url }} style={StyleSheet.absoluteFill} contentFit="cover" /></View>
            <Text style={{ flex: 1 }}>Your photo is the first frame.</Text>
            <Button title="Change" size="md" variant="secondary" onPress={pick} />
          </Row>
        ) : null}
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, gap: space.xs }}>
        {photo ? (
          <>
            <Button title={flow.button.title} loading={flow.busy} disabled={flow.button.disabled} onPress={() => flow.press({ prompt: t.prompt, motionPrompt: t.prompt, mode: 'animate', sourceAssetId: photo.assetId, templateId: t.id })} testID="template-go" />
            <Text variant="caption" center>{flow.button.line}</Text>
          </>
        ) : (
          <Button title="Use" onPress={pick} testID="template-use" />
        )}
      </View>
      {flow.sheets}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  photo: { padding: space.sm, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  thumb: { width: 48, height: 64, borderRadius: 8, overflow: 'hidden' },
});
