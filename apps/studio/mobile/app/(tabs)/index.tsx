import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import { MAX_PROMPT_CHARS, STYLE_CHIPS, type InspirationItem, type QuoteResponse, type StyleChip } from '@/src/api/contract';
import { useRenderFlow } from '@/src/components/RenderFlow';
import { settingsSummary } from '@/src/lib/format';
import { freePill, previewsButton, previewsLine, secondsPill } from '@/src/lib/price';
import { cache } from '@/src/lib/storage';
import { pickAndUpload } from '@/src/services/photos';
import { useSession } from '@/src/store/session';
import { useSettings, type Draft } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Chip, Icon, IconButton, Pill, Row, Segmented, Sheet, Skeleton, Text, toast } from '@/src/ui';

const STYLE_LABELS: Record<StyleChip, string> = { cinematic: 'Cinematic', cartoon: 'Cartoon', anime: 'Anime', handheld: 'Handheld phone', claymation: 'Claymation', product: 'Product shot' };
const PLACEHOLDER: Record<Draft['mode'], string> = {
  video: 'Describe the scene and what moves',
  image: 'Describe the picture you want',
  poster: 'What is it for? Put the words to show in "quotes"',
  animate: 'What should move in your photo?',
};

/** CRE-01: Create home. The composer is always ready, with a few starting points above it. */
export default function CreateScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ animate?: string }>();
  const me = useSession((s) => s.me);
  const offline = useSession((s) => s.offline);
  const running = useSession((s) => s.running);
  const draft = useSettings((s) => s.draft);
  const setDraft = useSettings((s) => s.setDraft);
  const recent = useSettings((s) => s.recentIdeas);
  const [ideas, setIdeas] = useState<InspirationItem[] | null>(cache.get<InspirationItem[]>('inspiration'));
  const [previewQuote, setPreviewQuote] = useState<QuoteResponse | null>(null);
  const [help, setHelp] = useState<{ options: string[] | null; chosen: number } | null>(null);
  const [inputH, setInputH] = useState(72);

  const animate = draft.mode === 'animate';
  const flow = useRenderFlow(
    { tier: draft.tier, durationS: draft.durationS, aspect: draft.aspect, audio: draft.audio },
    { enabled: animate || !!draft.prompt.trim(), onEditPrompt: (p) => p && setDraft({ prompt: p }) },
  );

  useEffect(() => {
    api
      .inspiration()
      .then((r) => {
        setIdeas(r.items);
        cache.set('inspiration', r.items);
      })
      .catch(() => {});
  }, []);

  // ACT-02 "Animate a photo" lands here and goes straight to the photo rules and picker.
  useEffect(() => {
    if (params.animate === '1') startAnimate();
  }, [params.animate]);

  const previewsLeft = me?.balance.previews;
  useEffect(() => {
    if (animate) return;
    api
      .quote({ kind: 'previews', aspect: draft.aspect, count: 4 })
      .then(setPreviewQuote)
      .catch(() => setPreviewQuote(null));
  }, [animate, draft.aspect, previewsLeft]);

  const startAnimate = async () => {
    if (!useSession.getState().me?.consents.photoRules) {
      router.push('/photo-rules?next=animate');
      return;
    }
    try {
      const photo = await pickAndUpload();
      if (photo) setDraft({ mode: 'animate', source: { assetId: photo.assetId, url: photo.url, role: 'start' }, aspect: photo.w > photo.h ? '16:9' : '9:16' });
    } catch (e) {
      toast(friendlyError(e));
    }
  };

  const addReference = async () => {
    if (!me?.consents.photoRules) return router.push('/photo-rules?next=reference');
    if (draft.references.length >= 4) return toast('Up to 4 reference photos.');
    try {
      const photo = await pickAndUpload();
      if (photo) setDraft({ references: [...draft.references, { assetId: photo.assetId, url: photo.url, role: 'style' }] });
    } catch (e) {
      toast(friendlyError(e));
    }
  };

  const onChangePrompt = (t: string) => {
    if (t.length > MAX_PROMPT_CHARS) {
      toast('We kept the first 2,000 characters.');
      setDraft({ prompt: t.slice(0, MAX_PROMPT_CHARS) });
    } else setDraft({ prompt: t });
  };

  const pb = previewsButton({ quote: previewQuote, offline });
  const runningIds = Object.keys(running);

  const showPreviews = () => {
    if (!draft.prompt.trim()) return toast('Describe what you want to make first.');
    if (pb.action === 'paywall') return router.push('/topup?kind=previews');
    router.push('/previews/new');
  };

  const target = useMemo(
    () => ({ prompt: draft.prompt.trim() || 'Bring this photo to life', mode: draft.mode, ...(animate && draft.source ? { sourceAssetId: draft.source.assetId, motionPrompt: draft.prompt.trim() || undefined } : {}) }),
    [draft.prompt, draft.mode, draft.source, animate],
  );

  const openHelp = async () => {
    if (!draft.prompt.trim()) return toast('Write a few words first, then we can help.');
    setHelp({ options: null, chosen: 0 });
    try {
      const r = await api.promptHelp(draft.prompt, draft.mode);
      setHelp({ options: r.options, chosen: 0 });
    } catch (e) {
      setHelp(null);
      toast(friendlyError(e));
    }
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Header: free today, seconds, running renders (CRE-01, PAY-04) */}
      <Row style={styles.header}>
        <Text variant="title">Create</Text>
        <Row gap={space.xs} style={{ flexShrink: 1, justifyContent: 'flex-end' }}>
          {runningIds.length ? (
            <Pill tone="accent" icon="clock" label={`${runningIds.length} rendering`} onPress={() => router.push(runningIds.length === 1 ? `/render/${runningIds[0]}` : '/library')} testID="running-pill" />
          ) : null}
          <Pill tone={me && (me.balance.freeSecondsToday > 0 || me.balance.previewsToday > 0) ? 'free' : 'muted'} label={freePill(me?.balance)} onPress={() => router.push('/seconds')} testID="free-pill" />
          <Pill icon="timer" label={secondsPill(me?.balance)} onPress={() => router.push('/seconds')} testID="seconds-pill" />
        </Row>
      </Row>
      {offline ? (
        <Row gap={space.sm} style={[styles.offline, { backgroundColor: colors.surface2 }]}>
          <Icon name="offline" size={14} color={colors.muted} />
          <Text variant="caption">You're offline. Showing your last known balance.</Text>
        </Row>
      ) : null}

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={0}>
        <ScrollView contentContainerStyle={{ paddingBottom: space.lg }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {/* CRE-04 hero */}
          <Pressable
            accessibilityRole="button"
            onPress={startAnimate}
            testID="animate-hero"
            style={({ pressed }) => [styles.hero, { backgroundColor: colors.ink, opacity: pressed ? 0.9 : 1 }]}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text variant="title" color={colors.bg}>
                Animate a photo
              </Text>
              <Text variant="caption" color={colors.bg} style={{ opacity: 0.75 }}>
                Your photo is the first frame. Pick it, say what moves.
              </Text>
            </View>
            <View style={[styles.heroIcon, { backgroundColor: colors.accent }]}>
              <Icon name="animate" size={24} color={colors.onAccent} />
            </View>
          </Pressable>

          {/* Start from an idea (INS-01 cards) */}
          <Text variant="label" style={styles.sectionTitle}>
            Start from an idea
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.sm }}>
            {ideas === null
              ? [0, 1, 2].map((i) => <Skeleton key={i} style={{ width: 120, height: 190 }} />)
              : ideas.slice(0, 6).map((it) => (
                  <Pressable
                    key={it.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Use idea: ${it.title}`}
                    onPress={() => {
                      setDraft({ prompt: it.prompt, mode: it.mode, aspect: it.aspect, source: undefined, references: [] });
                      toast('Prompt added. Edit it or show previews.');
                    }}
                    style={({ pressed }) => [styles.ideaCard, { backgroundColor: colors.surface2, opacity: pressed ? 0.85 : 1 }]}>
                    <Image source={{ uri: it.posterUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
                    <View style={[styles.ideaScrim, { backgroundColor: colors.scrim }]}>
                      {it.mode === 'video' ? <Icon name="play" size={12} color={colors.onMedia} /> : null}
                      <Text variant="captionStrong" color={colors.onMedia} numberOfLines={2}>
                        {it.title}
                      </Text>
                    </View>
                  </Pressable>
                ))}
          </ScrollView>

          {/* Continue: the last two ideas with their chosen still */}
          {recent.length ? (
            <>
              <Text variant="label" style={styles.sectionTitle}>
                Continue
              </Text>
              <View style={{ paddingHorizontal: space.xl, gap: space.sm }}>
                {recent.slice(0, 2).map((r) => (
                  <Pressable
                    key={r.ideaId}
                    accessibilityRole="button"
                    onPress={() => router.push(`/previews/${r.ideaId}`)}
                    style={({ pressed }) => [styles.continueRow, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.85 : 1 }]}>
                    <View style={[styles.continueThumb, { backgroundColor: colors.surface2 }]}>
                      {r.thumbUrl ? <Image source={{ uri: r.thumbUrl }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
                    </View>
                    <Text style={{ flex: 1 }} numberOfLines={2}>
                      {r.prompt}
                    </Text>
                    <Icon name="chevronRight" size={14} color={colors.faint} />
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
        </ScrollView>

        {/* CRE-02 composer, pinned */}
        <View style={[styles.composer, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Segmented
            options={[
              { value: 'video', label: 'Video' },
              { value: 'image', label: 'Image' },
              { value: 'poster', label: 'Poster' },
            ]}
            value={animate ? 'video' : draft.mode}
            onChange={(m) => setDraft({ mode: m as Draft['mode'], source: undefined, aspect: m === 'poster' ? '3:4' : draft.aspect === '3:4' ? '9:16' : draft.aspect })}
          />
          {animate && draft.source ? (
            <Row gap={space.sm}>
              <View style={styles.refThumb}>
                <Image source={{ uri: draft.source.url }} style={StyleSheet.absoluteFill} contentFit="cover" />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="captionStrong">Start from this</Text>
                <Text variant="caption">Your photo is the first frame. No previews needed.</Text>
              </View>
              <IconButton name="close" label="Remove photo" size={16} filled onPress={() => setDraft({ mode: 'video', source: undefined })} />
            </Row>
          ) : !animate ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, alignItems: 'center' }}>
              {draft.references.map((r, i) => (
                <Pressable
                  key={r.assetId}
                  accessibilityRole="button"
                  accessibilityLabel={`Reference ${i + 1}: ${r.role === 'style' ? 'Look like this' : 'Keep this subject'}. Tap to change.`}
                  onPress={() => {
                    const refs = [...draft.references];
                    refs[i] = { ...r, role: r.role === 'style' ? 'subject' : 'style' };
                    setDraft({ references: refs });
                  }}
                  onLongPress={() => setDraft({ references: draft.references.filter((x) => x.assetId !== r.assetId) })}
                  style={{ alignItems: 'center', gap: 2 }}>
                  <View style={styles.refThumb}>
                    <Image source={{ uri: r.url }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  </View>
                  <Text variant="caption" style={{ fontSize: 10 }}>
                    {r.role === 'style' ? 'Look like this' : 'Keep this subject'}
                  </Text>
                </Pressable>
              ))}
              <Pressable accessibilityRole="button" accessibilityLabel="Add a reference photo" onPress={addReference} style={[styles.refAdd, { borderColor: colors.line }]}>
                <Icon name="plus" size={16} />
              </Pressable>
              {!draft.references.length ? <Text variant="caption">Add a reference photo</Text> : null}
            </ScrollView>
          ) : null}
          <TextInput
            testID="prompt-input"
            value={draft.prompt}
            onChangeText={onChangePrompt}
            placeholder={PLACEHOLDER[draft.mode]}
            placeholderTextColor={colors.faint}
            multiline
            maxLength={MAX_PROMPT_CHARS + 200}
            onContentSizeChange={(e) => Platform.OS !== 'web' && setInputH(Math.max(72, Math.min(132, Math.ceil(e.nativeEvent.contentSize.height) + 8)))}
            // On web the reported content height feeds back on itself, so it stays at four lines and scrolls.
            style={[styles.input, { color: colors.ink, height: Platform.OS === 'web' ? 96 : inputH }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
            accessibilityLabel="Prompt"
          />
          {draft.prompt.length > 1500 ? (
            <Text variant="caption" style={{ alignSelf: 'flex-end' }}>
              {draft.prompt.length.toLocaleString()} / {MAX_PROMPT_CHARS.toLocaleString()}
            </Text>
          ) : null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.xs, alignItems: 'center' }}>
            <Chip icon="wand" label="Help me write it" onPress={openHelp} />
            {draft.mode !== 'image' && draft.mode !== 'poster' ? <Chip icon="sliders" label={settingsSummary(draft)} onPress={() => router.push('/settings-sheet')} /> : <Chip icon="aspect" label={draft.aspect} onPress={() => router.push('/settings-sheet')} />}
            {STYLE_CHIPS.map((c) => (
              <Chip
                key={c}
                label={STYLE_LABELS[c]}
                selected={draft.styleChips.includes(c)}
                onPress={() => setDraft({ styleChips: draft.styleChips.includes(c) ? draft.styleChips.filter((x) => x !== c) : [...draft.styleChips, c] })}
              />
            ))}
          </ScrollView>
          {animate ? (
            <>
              <Button testID="priced-button" title={draft.source ? flow.button.title : 'Pick a photo'} loading={flow.busy} disabled={draft.source ? flow.button.disabled : false} onPress={() => (draft.source ? flow.press(target) : startAnimate())} />
              <Text variant="caption" center onPress={() => flow.openBreakdown(target)} accessibilityRole="button">
                {draft.source ? flow.button.line : 'Your own photo, or one you have permission to use.'}
              </Text>
            </>
          ) : (
            <>
              <Button testID="previews-button" title={pb.title} disabled={pb.disabled || !draft.prompt.trim()} onPress={showPreviews} />
              <Row style={{ justifyContent: 'space-between' }}>
                <Text variant="caption" style={{ flex: 1 }}>
                  {previewsLine(me?.balance, me?.catalog.free.previewsPerDay ?? 8)}
                </Text>
                {draft.mode === 'video' && draft.prompt.trim() ? (
                  <Text variant="captionStrong" accessibilityRole="button" onPress={() => flow.press({ prompt: draft.prompt.trim(), mode: 'video' })}>
                    Skip previews · {flow.quote ? `${flow.quote.seconds} s` : '…'}
                  </Text>
                ) : null}
              </Row>
            </>
          )}
        </View>
      </KeyboardAvoidingView>

      {/* CRE-05: three rewrites as radio cards */}
      <Sheet visible={!!help} onClose={() => setHelp(null)} title="Help me write it">
        {!help?.options ? (
          [0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 72 }} />)
        ) : (
          <>
            <Text variant="caption">Yours: “{draft.prompt.slice(0, 120)}{draft.prompt.length > 120 ? '…' : ''}”</Text>
            {help.options.map((o, i) => (
              <Pressable
                key={i}
                accessibilityRole="radio"
                accessibilityState={{ checked: help.chosen === i }}
                onPress={() => setHelp({ ...help, chosen: i })}
                style={[styles.radioCard, { borderColor: help.chosen === i ? colors.ink : colors.line, borderWidth: help.chosen === i ? 2 : StyleSheet.hairlineWidth }]}>
                <Text>{o}</Text>
              </Pressable>
            ))}
            <Row gap={space.sm}>
              <Button title="Cancel" variant="secondary" style={{ flex: 1 }} onPress={() => setHelp(null)} />
              <Button
                title="Apply"
                variant="ink"
                style={{ flex: 1 }}
                onPress={() => {
                  setDraft({ prompt: help.options![help.chosen]! });
                  setHelp(null);
                }}
              />
            </Row>
          </>
        )}
      </Sheet>
      {flow.sheets}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', paddingHorizontal: space.xl, paddingVertical: space.sm, gap: space.sm },
  offline: { marginHorizontal: space.xl, paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.sm, marginBottom: space.xs },
  hero: { marginHorizontal: space.xl, marginTop: space.sm, borderRadius: radius.lg, padding: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.md },
  heroIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { paddingHorizontal: space.xl, marginTop: space.xl, marginBottom: space.sm },
  ideaCard: { width: 120, height: 190, borderRadius: radius.md, overflow: 'hidden', justifyContent: 'flex-end' },
  ideaScrim: { padding: space.sm, gap: 2 },
  continueRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.sm, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  continueThumb: { width: 44, height: 64, borderRadius: 8, overflow: 'hidden' },
  composer: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, borderBottomWidth: 0, padding: space.lg, gap: space.sm },
  refThumb: { width: 44, height: 44, borderRadius: 10, overflow: 'hidden', backgroundColor: '#0002' },
  refAdd: { width: 44, height: 44, borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  input: { fontSize: 16, lineHeight: 22, textAlignVertical: 'top', paddingVertical: 4 },
  radioCard: { borderRadius: radius.md, padding: space.md },
});
