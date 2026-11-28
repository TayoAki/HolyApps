import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '@/src/api/client';
import { DURATIONS, TIERS, type Aspect, type DurationS, type QuoteResponse, type Tier } from '@/src/api/contract';
import { ASPECT_LABEL, plural, TIER_DETAIL, TIER_LABEL } from '@/src/lib/format';
import { useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, Row, Text, TopBar } from '@/src/ui';

const SHAPES: Aspect[] = ['9:16', '4:5', '1:1', '16:9'];

/** CRE-03: people choose a tier, not a model. The server picks the model behind each tier. */
export default function SettingsSheet() {
  const { colors } = useTheme();
  const draft = useSettings((s) => s.draft);
  const setDraft = useSettings((s) => s.setDraft);
  const me = useSession((s) => s.me);
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const video = draft.mode === 'video' || draft.mode === 'animate';
  const tiers = me?.limits.tiers ?? ['draft', 'standard'];
  const maxD = me?.limits.maxDurationS ?? 4;

  useEffect(() => {
    if (!video) return;
    api.quote({ kind: 'render', tier: draft.tier, durationS: draft.durationS, aspect: draft.aspect, audio: draft.audio }).then(setQuote).catch(() => setQuote(null));
  }, [draft.tier, draft.durationS, draft.aspect, draft.audio, video]);

  const locked = (reason: string) => router.push(`/paywall?reason=${encodeURIComponent(reason)}`);

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar title={video ? 'Video settings' : 'Shape'} close />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg }}>
        {video ? (
          <>
            <View style={{ gap: space.sm }}>
              <Text variant="label">Quality</Text>
              {TIERS.map((t: Tier) => {
                const allowed = tiers.includes(t);
                const sel = draft.tier === t;
                return (
                  <Pressable
                    key={t}
                    testID={`tier-${t}`}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: sel, disabled: !allowed }}
                    onPress={() => (allowed ? setDraft({ tier: t }) : locked('Best quality comes with Pro.'))}
                    style={[styles.row, { backgroundColor: colors.surface, borderColor: sel ? colors.ink : colors.line, borderWidth: sel ? 2 : StyleSheet.hairlineWidth }]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Row gap={space.sm}>
                        <Text variant="bodyStrong">{TIER_LABEL[t]}</Text>
                        {!allowed ? <Icon name="lock" size={13} color={colors.gold} /> : null}
                        {!allowed ? (
                          <Text variant="captionStrong" color={colors.gold}>
                            Pro
                          </Text>
                        ) : null}
                      </Row>
                      <Text variant="caption">{TIER_DETAIL[t]}</Text>
                    </View>
                    {sel ? <Icon name="checkCircle" size={20} /> : null}
                  </Pressable>
                );
              })}
            </View>

            <View style={{ gap: space.sm }}>
              <Text variant="label">Length</Text>
              <Row gap={space.sm}>
                {DURATIONS.map((d: DurationS) => {
                  const allowed = d <= maxD;
                  const sel = draft.durationS === d;
                  return (
                    <Pressable
                      key={d}
                      testID={`duration-${d}`}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: sel, disabled: !allowed }}
                      accessibilityLabel={`${d} seconds${allowed ? '' : ', comes with Plus'}`}
                      onPress={() => (allowed ? setDraft({ durationS: d }) : locked('Clips over 4 seconds come with Plus.'))}
                      style={[styles.pick, { backgroundColor: sel ? colors.ink : colors.surface, borderColor: colors.line }]}>
                      <Text variant="bodyStrong" color={sel ? colors.bg : allowed ? colors.ink : colors.faint}>
                        {d} s
                      </Text>
                      {!allowed ? <Icon name="lock" size={11} color={colors.faint} /> : null}
                    </Pressable>
                  );
                })}
              </Row>
            </View>
          </>
        ) : null}

        <View style={{ gap: space.sm }}>
          <Text variant="label">Shape</Text>
          <Row gap={space.sm}>
            {(draft.mode === 'poster' ? (['3:4', '4:5', '1:1', '9:16'] as Aspect[]) : SHAPES).map((a) => {
              const sel = draft.aspect === a;
              const [w, h] = a.split(':').map(Number) as [number, number];
              const scale = 26 / Math.max(w, h);
              return (
                <Pressable
                  key={a}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: sel }}
                  accessibilityLabel={`${ASPECT_LABEL[a]} ${a}`}
                  onPress={() => setDraft({ aspect: a })}
                  style={[styles.shape, { backgroundColor: sel ? colors.ink : colors.surface, borderColor: colors.line }]}>
                  <View style={{ width: w * scale, height: h * scale, borderRadius: 3, borderWidth: 2, borderColor: sel ? colors.bg : colors.ink }} />
                  <Text variant="caption" color={sel ? colors.bg : colors.muted}>
                    {a}
                  </Text>
                </Pressable>
              );
            })}
          </Row>
        </View>

        {video ? (
          <Row style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: StyleSheet.hairlineWidth }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">Sound</Text>
              <Text variant="caption">Where the model can make it. Same price.</Text>
            </View>
            <Switch trackColor={{ true: colors.free, false: colors.line }} thumbColor="#FFFFFF" value={draft.audio} onValueChange={(v) => setDraft({ audio: v })} accessibilityLabel="Sound" />
          </Row>
        ) : null}
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, gap: space.sm, paddingTop: space.sm }}>
        {video ? (
          <Text center variant="bodyStrong" testID="settings-price">
            {quote ? `${draft.durationS} s at ${TIER_LABEL[draft.tier]} uses ${plural(quote.seconds, 'second')}.` : ' '}
          </Text>
        ) : null}
        <Button title="Done" variant="ink" onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md },
  pick: { flex: 1, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  shape: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
});
