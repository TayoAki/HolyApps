import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '@/src/api/client';
import type { InspirationItem, TemplateItem } from '@/src/api/contract';
import { aspectRatio } from '@/src/lib/format';
import { cache } from '@/src/lib/storage';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Chip, Icon, Row, Skeleton, Text } from '@/src/ui';

const TAGS = ['All', 'Pets', 'Memes', 'Posters', 'Cinematic', 'Cartoons', 'Food'];

/** INS-01 curated examples (no public feed) and INS-02 templates on top. */
export default function IdeasScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const firstAnswer = useSettings((s) => s.firstAnswer);
  const [items, setItems] = useState<InspirationItem[] | null>(cache.get<InspirationItem[]>('inspiration'));
  const [templates, setTemplates] = useState<TemplateItem[] | null>(cache.get<TemplateItem[]>('templates'));
  // ACT-02's answer picks which row shows first.
  const [tag, setTag] = useState(firstAnswer === 'poster' ? 'Posters' : 'All');

  useEffect(() => {
    api.inspiration().then((r) => { setItems(r.items); cache.set('inspiration', r.items); }).catch(() => {});
    api.templates().then((r) => { setTemplates(r.items); cache.set('templates', r.items); }).catch(() => {});
  }, []);

  const shown = (items ?? []).filter((i) => tag === 'All' || i.tags.includes(tag));
  const colW = (Math.min(width, 700) - space.lg * 2 - space.sm) / 2;
  const cols: InspirationItem[][] = [[], []];
  const heights = [0, 0];
  for (const it of shown) {
    const c = heights[0]! <= heights[1]! ? 0 : 1;
    cols[c]!.push(it);
    heights[c]! += colW / aspectRatio(it.aspect);
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: space.huge }}>
        <Text variant="title" style={{ paddingHorizontal: space.xl, paddingVertical: space.sm }}>
          Ideas
        </Text>
        <Text variant="label" style={{ paddingHorizontal: space.xl, marginBottom: space.sm }}>
          Templates
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.sm }}>
          {templates === null
            ? [0, 1, 2].map((i) => <Skeleton key={i} style={{ width: 130, height: 200 }} />)
            : templates.map((t) => (
                <Pressable key={t.id} accessibilityRole="button" accessibilityLabel={`Template ${t.title}`} onPress={() => router.push(`/template/${t.id}`)} style={[styles.template, { backgroundColor: colors.surface2 }]}>
                  <Image source={{ uri: t.posterUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  <View style={[styles.scrim, { backgroundColor: colors.scrim }]}>
                    <Row gap={4}>
                      <Icon name="play" size={11} color={colors.onMedia} />
                      <Text variant="captionStrong" color={colors.onMedia}>
                        {t.title}
                      </Text>
                    </Row>
                    <Text variant="caption" color={colors.onMedia} style={{ opacity: 0.85 }}>
                      {t.needs.photos} photo · {t.durationS} s
                    </Text>
                  </View>
                </Pressable>
              ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.xs, paddingVertical: space.md }}>
          {TAGS.map((t) => (
            <Chip key={t} label={t} selected={tag === t} onPress={() => setTag(t)} />
          ))}
        </ScrollView>
        {items === null ? (
          <Row gap={space.sm} style={{ paddingHorizontal: space.lg, alignItems: 'flex-start' }}>
            {[0, 1].map((c) => (
              <View key={c} style={{ gap: space.sm }}>
                <Skeleton style={{ width: colW, height: colW * 1.6 }} />
                <Skeleton style={{ width: colW, height: colW * 1.2 }} />
              </View>
            ))}
          </Row>
        ) : shown.length ? (
          <Row gap={space.sm} style={{ paddingHorizontal: space.lg, alignItems: 'flex-start' }}>
            {cols.map((col, ci) => (
              <View key={ci} style={{ gap: space.sm }}>
                {col.map((it) => (
                  <Pressable key={it.id} testID={`idea-${it.id}`} accessibilityRole="button" accessibilityLabel={it.title} onPress={() => router.push(`/inspiration/${it.id}`)} style={[styles.card, { width: colW, height: colW / aspectRatio(it.aspect), backgroundColor: colors.surface2 }]}>
                    <Image source={{ uri: it.posterUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
                    <View style={styles.badge}>
                      <Badge label={it.mode === 'video' ? 'Video' : it.mode === 'poster' ? 'Poster' : 'Image'} tone="media" />
                    </View>
                    <View style={[styles.scrim, { backgroundColor: colors.scrim }]}>
                      <Text variant="captionStrong" color={colors.onMedia} numberOfLines={1}>
                        {it.title}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            ))}
          </Row>
        ) : (
          <Text muted center style={{ padding: space.xl }}>
            No {tag.toLowerCase()} ideas yet. New ones arrive every week.
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  template: { width: 130, height: 200, borderRadius: radius.md, overflow: 'hidden', justifyContent: 'flex-end' },
  card: { borderRadius: radius.md, overflow: 'hidden', justifyContent: 'flex-end' },
  scrim: { padding: space.sm, gap: 2 },
  badge: { position: 'absolute', top: 6, left: 6 },
});
