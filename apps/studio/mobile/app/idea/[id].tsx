import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import type { Idea } from '@/src/api/contract';
import { aspectRatio, fmtDateTime, settingsSummary } from '@/src/lib/format';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Section, Text, TopBar } from '@/src/ui';

/** LIB-01 step 3: one idea with its previews, its takes and what was kept. */
export default function IdeaScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [idea, setIdea] = useState<Idea | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      api.idea(id).then(setIdea).catch((e) => setError(friendlyError(e)));
    }, [id]),
  );

  if (!idea) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <TopBar />
        {error ? <Text muted center>{error}</Text> : <ActivityIndicator />}
      </SafeAreaView>
    );
  }
  const r = aspectRatio(idea.aspect);
  const reuse = () => {
    useSettings.getState().setDraft({ prompt: idea.prompt, mode: idea.mode, aspect: idea.aspect, styleChips: idea.styleChips, source: undefined });
    router.navigate('/');
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar title="Idea" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge, gap: space.sm }}>
        <Text variant="title">{idea.prompt}</Text>
        <Text variant="caption">{fmtDateTime(idea.createdAt)} · {idea.mode === 'video' ? 'Video' : idea.mode === 'poster' ? 'Poster' : 'Image'} · {idea.aspect}</Text>

        {idea.renders.length ? (
          <Section title={`Takes (${idea.renders.length})`}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
              {idea.renders.map((t) => (
                <Pressable key={t.id} accessibilityRole="button" onPress={() => router.push(`/render/${t.id}`)} style={{ gap: 4, width: 110 }}>
                  <View style={[styles.thumb, { width: 110, height: 110 / r, backgroundColor: colors.surface2 }]}>
                    {t.posterUrl || t.stillUrl ? <Image source={{ uri: (t.posterUrl ?? t.stillUrl)! }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
                    <View style={{ position: 'absolute', top: 4, left: 4 }}>
                      <Badge label={t.status === 'ready' ? (t.keptAt ? 'Kept' : 'Ready') : t.status === 'refunded' ? 'Refunded' : t.status === 'failed' ? 'Failed' : 'Rendering'} tone={t.status === 'ready' ? 'media' : t.status === 'refunded' ? 'free' : t.status === 'failed' ? 'danger' : 'accent'} />
                    </View>
                  </View>
                  <Text variant="caption">{settingsSummary(t)}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </Section>
        ) : null}

        {idea.images.length ? (
          <Section title="Finals">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
              {idea.images.map((im) => (
                <Pressable key={im.assetId} accessibilityRole="button" onPress={() => router.push(`/image/${im.assetId}`)}>
                  <View style={[styles.thumb, { width: 110, height: 110 / r, backgroundColor: colors.surface2 }]}>
                    <Image source={{ uri: im.url }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </Section>
        ) : null}

        <Section title="Previews">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
            {idea.slots.map((s) => (
              <View key={s.previewId} style={[styles.thumb, { width: 74, height: 74 / r, backgroundColor: colors.surface2 }]}>
                {s.url ? <Image source={{ uri: s.url }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
              </View>
            ))}
          </View>
          {idea.history.length > idea.slots.length ? <Text variant="caption">{idea.history.length - idea.slots.length} earlier versions are kept too.</Text> : null}
          <Button title="Open the previews" variant="ink" onPress={() => router.push(`/previews/${idea.id}`)} />
          <Button title="Reuse this prompt" variant="secondary" onPress={reuse} />
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  thumb: { borderRadius: radius.sm, overflow: 'hidden' },
});
