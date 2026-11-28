import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, api, friendlyError } from '@/src/api/client';
import type { Aspect, Mode, PreviewEvent, QuoteResponse } from '@/src/api/contract';
import { useRenderFlow } from '@/src/components/RenderFlow';
import { prompt as promptDialog } from '@/src/components/Sheets';
import { aspectRatio, settingsSummary } from '@/src/lib/format';
import { imageButton, previewsLine } from '@/src/lib/price';
import { refreshMe, useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Chip, Icon, IconButton, Row, Skeleton, Text, toast } from '@/src/ui';

type Slot = { index: number; status: 'pending' | 'ready' | 'failed' | 'rolling'; previewId?: string; url?: string; framePrompt?: string; motionPrompt?: string; note?: string };

const emptySlots = (): Slot[] => [0, 1, 2, 3].map((index) => ({ index, status: 'pending' }));

/**
 * PRV-01: four still previews stream in; PRV-02: pick one, re-roll one, change one, or ask for
 * more like it. The priced button (CRE-06) animates the chosen still, or makes it HD for
 * Image and Poster ideas.
 */
export default function PreviewsScreen() {
  const { colors } = useTheme();
  const { ideaId: param } = useLocalSearchParams<{ ideaId: string }>();
  const { width, height } = useWindowDimensions();
  const draft = useSettings((s) => s.draft);
  const setDraft = useSettings((s) => s.setDraft);
  const me = useSession((s) => s.me);
  const offline = useSession((s) => s.offline);

  const [ideaId, setIdeaId] = useState<string | null>(param === 'new' ? null : param);
  const [mode, setMode] = useState<Mode>(draft.mode === 'animate' ? 'video' : draft.mode);
  const [aspect, setAspect] = useState<Aspect>(draft.aspect);
  const [prompt, setPrompt] = useState(draft.prompt);
  const [slots, setSlots] = useState<Slot[]>(emptySlots());
  const [selected, setSelected] = useState<number | null>(null);
  const [motion, setMotion] = useState('');
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [more, setMore] = useState(false);
  const [hdQuote, setHdQuote] = useState<QuoteResponse | null>(null);
  const [hdBusy, setHdBusy] = useState(false);
  const started = useRef(false);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);

  const flow = useRenderFlow(
    { tier: draft.tier, durationS: draft.durationS, aspect, audio: draft.audio },
    { enabled: mode === 'video', onEditPrompt: (p) => editPrompt(p) },
  );
  // PRV-03: a 4-second 480p Draft checks the motion for half the price before Standard.
  const motionDraft = useRenderFlow({ tier: 'draft', durationS: 4, aspect, audio: draft.audio }, { verb: 'Try the motion', enabled: mode === 'video' && draft.tier !== 'draft' });

  const run = async (idea: string | null) => {
    setError(null);
    setSelected(null);
    setSlots(emptySlots());
    try {
      await api.previews(
        { prompt: prompt.trim(), mode, aspect, ...(draft.styleChips.length ? { styleChips: draft.styleChips } : {}), ...(draft.references.length ? { referenceAssetIds: draft.references.map((r) => r.assetId) } : {}), ...(idea ? { ideaId: idea } : {}) },
        (e: PreviewEvent) => {
          if (e.type === 'plan') {
            setIdeaId(e.ideaId);
            setSlots((s) => s.map((x, i) => ({ ...x, previewId: e.previewIds[i], framePrompt: e.framePrompts[i], motionPrompt: e.motionPrompts[i] })));
            rememberIdea(e.ideaId);
          } else if (e.type === 'tile') {
            setSlots((s) => s.map((x) => (x.index === e.index ? { ...x, status: 'ready', url: e.url, previewId: e.previewId } : x)));
            if (e.index === 0) rememberIdea(undefined, e.url);
          } else if (e.type === 'tile_failed') {
            setSlots((s) => s.map((x) => (x.index === e.index ? { ...x, status: 'failed', note: e.message } : x)));
          } else if (e.type === 'done') {
            setLeft(e.previewsLeftToday);
            void refreshMe();
          } else if (e.type === 'error') setError({ code: e.code, message: e.message });
        },
      );
    } catch (e) {
      setError({ code: e instanceof ApiError ? e.code : 'server_error', message: friendlyError(e) });
    }
  };

  const rememberIdea = (id?: string, thumbUrl?: string) => {
    const s = useSettings.getState();
    const key = id ?? ideaRef.current;
    if (!key) return;
    ideaRef.current = key;
    const rest = s.recentIdeas.filter((r) => r.ideaId !== key);
    const prev = s.recentIdeas.find((r) => r.ideaId === key);
    s.set({ recentIdeas: [{ ideaId: key, prompt: prompt.trim(), mode, thumbUrl: thumbUrl ?? prev?.thumbUrl }, ...rest].slice(0, 6) });
  };
  const ideaRef = useRef<string | null>(ideaId);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (param === 'new') {
      void run(null);
      return;
    }
    // An existing idea: show its current tiles (LIB-02, the Create tab's Continue row).
    api
      .idea(param)
      .then((idea) => {
        setPrompt(idea.prompt);
        setMode(idea.mode);
        setAspect(idea.aspect);
        setSlots(idea.slots.map((t) => ({ index: t.index, status: t.status === 'ready' ? 'ready' : t.status === 'failed' ? 'failed' : 'pending', previewId: t.previewId, url: t.url, framePrompt: t.framePrompt, motionPrompt: t.motionPrompt })));
      })
      .catch((e) => setError({ code: 'not_found', message: friendlyError(e) }));
  }, [param]);

  // Image and Poster: the HD final's price (RES-05 "Make it HD · 3 previews").
  const previewsNow = me?.balance.previews;
  useEffect(() => {
    if (mode === 'video') return;
    api.quote({ kind: 'image', aspect, hd: true }).then(setHdQuote).catch(() => setHdQuote(null));
  }, [mode, aspect, previewsNow]);

  const choose = (i: number) => {
    const s = slots[i];
    if (!s || s.status !== 'ready') return;
    setSelected(i);
    setMotion(s.motionPrompt ?? '');
    // Bring "What moves?" into view under the grid.
    setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 120);
  };

  const reroll = async (i: number, newPrompt?: string) => {
    const s = slots[i];
    if (!s?.previewId) return;
    setSlots((all) => all.map((x) => (x.index === i ? { ...x, status: 'rolling' } : x)));
    try {
      const r = await api.reroll(s.previewId, newPrompt);
      setSlots((all) => all.map((x) => (x.index === i ? { ...x, status: 'ready', previewId: r.previewId, url: r.url, framePrompt: newPrompt ?? x.framePrompt } : x)));
      setLeft(r.previewsLeftToday);
      void refreshMe();
    } catch (e) {
      setSlots((all) => all.map((x) => (x.index === i ? { ...x, status: s.url ? 'ready' : 'failed' } : x)));
      if (e instanceof ApiError && e.code === 'not_enough') router.push('/topup?kind=previews');
      else toast(friendlyError(e));
    }
  };

  const changeOne = (i: number) => {
    const s = slots[i];
    if (!s) return;
    promptDialog({ title: 'Change this one', message: 'Edit what this still shows. Re-rolling it uses 1 preview.', initial: s.framePrompt, multiline: true, confirmLabel: 'Re-roll', onSubmit: (v) => reroll(i, v) });
  };

  const moreLikeThis = async () => {
    if (selected === null) return;
    const s = slots[selected];
    if (!s?.previewId) return;
    setMore(true);
    setSlots((all) => all.map((x) => (x.index === selected ? x : { ...x, status: 'rolling' })));
    try {
      const r = await api.moreLikeThis(s.previewId);
      setSlots((all) => all.map((x) => {
        const t = r.tiles.find((tt) => tt.index === x.index);
        return t ? { index: t.index, status: t.status === 'ready' ? 'ready' : 'failed', previewId: t.previewId, url: t.url, framePrompt: t.framePrompt, motionPrompt: t.motionPrompt } : x;
      }));
      setLeft(r.previewsLeftToday);
      void refreshMe();
    } catch (e) {
      setSlots((all) => all.map((x) => (x.status === 'rolling' ? { ...x, status: x.url ? 'ready' : 'failed' } : x)));
      if (e instanceof ApiError && e.code === 'not_enough') router.push('/topup?kind=previews');
      else toast(friendlyError(e));
    }
    setMore(false);
  };

  function editPrompt(p?: string) {
    promptDialog({
      title: 'Edit the prompt',
      message: 'New previews use 4 previews.',
      initial: p ?? prompt,
      multiline: true,
      confirmLabel: 'Show 4 previews',
      onSubmit: (v) => {
        setPrompt(v);
        setDraft({ prompt: v });
        setTimeout(() => void run(ideaRef.current), 0);
      },
    });
  }

  const makeHd = async () => {
    const b = imageButton({ quote: hdQuote, offline, poster: mode === 'poster' });
    if (b.action === 'paywall') return router.push('/topup?kind=previews');
    if (selected === null) return;
    const s = slots[selected]!;
    setHdBusy(true);
    try {
      const img = await api.image({ previewId: s.previewId!, prompt: prompt.trim(), aspect, mode: mode === 'poster' ? 'poster' : 'image', hd: true, ...(ideaRef.current ? { ideaId: ideaRef.current } : {}) });
      void refreshMe();
      router.push(`/image/${img.assetId}`);
    } catch (e) {
      toast(friendlyError(e));
    }
    setHdBusy(false);
  };

  // Tile size: two columns, capped so the grid and the button fit on a phone.
  const r = aspectRatio(aspect);
  const maxW = (Math.min(width, 520) - space.lg * 2 - space.sm) / 2;
  const maxH = Math.max(150, (height - 330) / 2);
  const tileH = Math.min(maxW / r, maxH);
  const tileW = tileH * r;
  const sel = selected !== null ? slots[selected] : null;
  const anyReady = slots.some((s) => s.status === 'ready');
  const hdBtn = imageButton({ quote: hdQuote, offline, poster: mode === 'poster' });
  const target = { prompt: prompt.trim(), motionPrompt: motion.trim() || undefined, mode, ideaId: ideaRef.current ?? undefined, previewId: sel?.previewId };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Row style={styles.top}>
        <IconButton name="close" label="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Text variant="heading" style={{ flex: 1, textAlign: 'center' }}>
          {anyReady ? 'Pick a shot' : 'Making previews'}
        </Text>
        {mode === 'video' ? <Chip icon="sliders" label={settingsSummary({ ...draft, aspect })} onPress={() => router.push('/settings-sheet')} /> : <View style={{ width: 40 }} />}
      </Row>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView ref={scroller} contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.md }} keyboardShouldPersistTaps="handled">
          {error && error.code !== 'not_found' && !anyReady ? (
            <ErrorState
              error={error}
              onRetry={() => void run(ideaRef.current)}
              onEdit={() => editPrompt()}
              onPlus={() => router.push('/topup?kind=previews')}
            />
          ) : (
            <View style={[styles.grid, { width: tileW * 2 + space.sm }]}>
              {slots.map((s) => {
                const isSel = selected === s.index;
                return (
                  <Pressable
                    key={s.index}
                    testID={`tile-${s.index}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSel, busy: s.status !== 'ready' }}
                    accessibilityLabel={`Preview ${s.index + 1}${s.status === 'ready' ? '' : ', loading'}`}
                    onPress={() => choose(s.index)}
                    onLongPress={() => changeOne(s.index)}
                    style={[styles.tile, { width: tileW, height: tileH, borderColor: isSel ? colors.accent : 'transparent', backgroundColor: colors.surface2 }]}>
                    {s.url && s.status !== 'pending' ? <Image source={{ uri: s.url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
                    {s.status === 'pending' ? <Skeleton style={StyleSheet.absoluteFill} /> : null}
                    {s.status === 'rolling' ? (
                      <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: colors.scrim }]}>
                        <ActivityIndicator color={colors.onMedia} />
                      </View>
                    ) : null}
                    {s.status === 'failed' ? (
                      <View style={[StyleSheet.absoluteFill, styles.center, { padding: space.md, gap: space.sm }]}>
                        <Icon name="warning" size={20} color={colors.muted} />
                        <Text variant="caption" center>
                          {s.note ?? "This one didn't come out. It didn't count."}
                        </Text>
                        <Button title="Retry" size="md" variant="secondary" icon="reroll" onPress={() => reroll(s.index)} />
                      </View>
                    ) : null}
                    {s.status === 'ready' ? (
                      <Pressable accessibilityRole="button" accessibilityLabel={`Re-roll preview ${s.index + 1}, uses 1 preview`} hitSlop={6} onPress={() => reroll(s.index)} style={[styles.reroll, { backgroundColor: colors.scrim }]}>
                        <Icon name="reroll" size={15} color={colors.onMedia} />
                      </Pressable>
                    ) : null}
                    {isSel ? (
                      <View style={[styles.check, { backgroundColor: colors.accent }]}>
                        <Icon name="check" size={14} color={colors.onAccent} />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          )}

          <Pressable accessibilityRole="button" accessibilityLabel="Edit the prompt" onPress={() => editPrompt()} style={[styles.promptCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Text numberOfLines={3} style={{ flex: 1 }}>
              {prompt}
            </Text>
            <Icon name="pencil" size={16} color={colors.muted} />
          </Pressable>
          <Text variant="caption" testID="previews-left">
            {left !== null && me ? previewsLine({ ...me.balance, previewsToday: left }, me.catalog.free.previewsPerDay) : previewsLine(me?.balance, me?.catalog.free.previewsPerDay ?? 8)}
            {anyReady && selected === null ? '  Tap the one you like.' : ''}
          </Text>

          {sel ? (
            <View style={{ gap: space.sm }}>
              {mode === 'video' ? (
                <>
                  <Text variant="label">What moves?</Text>
                  <TextInput
                    testID="motion-input"
                    value={motion}
                    onChangeText={setMotion}
                    multiline
                    placeholder="The dog flips the pancake, steam rises"
                    placeholderTextColor={colors.faint}
                    style={[styles.motion, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]}
                  />
                </>
              ) : null}
              <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
                {mode === 'video' && draft.tier !== 'draft' ? (
                  <Chip
                    icon="play"
                    label={motionDraft.quote ? `Try the motion · ${motionDraft.quote.seconds} s` : 'Try the motion'}
                    onPress={() => motionDraft.press(target)}
                  />
                ) : null}
                <Chip icon="layers" label={more ? 'Making 3 more…' : 'More like this · 3 previews'} onPress={more ? undefined : moreLikeThis} />
                <Chip icon="pencil" label="Change this one" onPress={() => changeOne(sel.index)} />
                {sel.previewId && sel.url ? <Chip icon="brush" label="Brush edit · 2 previews" onPress={() => router.push(`/edit/${sel.previewId}?url=${encodeURIComponent(sel.url!)}`)} /> : null}
              </Row>
            </View>
          ) : null}
        </ScrollView>

        <View style={[styles.bar, { borderColor: colors.line, backgroundColor: colors.bg }]}>
          {mode === 'video' ? (
            <>
              <Button testID="priced-button" title={sel ? flow.button.title : 'Pick a shot first'} disabled={!sel || flow.button.disabled} loading={flow.busy} onPress={() => flow.press(target)} />
              <Text variant="caption" center accessibilityRole="button" onPress={() => sel && flow.openBreakdown(target)} testID="cost-line">
                {sel ? `${flow.button.line}  See what it costs` : 'Previews are free. Video seconds are only spent on the one you pick.'}
              </Text>
            </>
          ) : (
            <>
              <Button testID="hd-button" title={sel ? hdBtn.title : 'Pick one first'} disabled={!sel || hdBtn.disabled} loading={hdBusy} onPress={makeHd} />
              <Text variant="caption" center>
                {sel ? hdBtn.line : 'Pick the one you like, then make it HD.'}
              </Text>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
      {flow.sheets}
      {motionDraft.sheets}
    </SafeAreaView>
  );
}

function ErrorState({ error, onRetry, onEdit, onPlus }: { error: { code: string; message: string }; onRetry: () => void; onEdit: () => void; onPlus: () => void }) {
  const { colors } = useTheme();
  const out = error.code === 'not_enough';
  const declined = error.code === 'declined';
  return (
    <View style={[styles.errorBox, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Icon name={out ? 'timer' : declined ? 'shield' : 'warning'} size={26} color={colors.ink} />
      <Text variant="title" center>
        {out ? "You're out of previews for today" : declined ? "We can't make this one" : 'Previews are slow right now'}
      </Text>
      <Text muted center>
        {error.message}
      </Text>
      {declined ? <Badge label="No previews used" tone="free" /> : null}
      {out ? <Button title="Get more previews" onPress={onPlus} /> : declined ? <Button title="Edit prompt" variant="ink" onPress={onEdit} /> : <Button title="Try again" variant="ink" onPress={onRetry} />}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: space.md, paddingVertical: space.xs, gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, alignSelf: 'center' },
  tile: { borderRadius: radius.md, overflow: 'hidden', borderWidth: 3 },
  center: { alignItems: 'center', justifyContent: 'center' },
  reroll: { position: 'absolute', top: 6, right: 6, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  check: { position: 'absolute', top: 6, left: 6, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  promptCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  motion: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, minHeight: 64, fontSize: 15, textAlignVertical: 'top' },
  bar: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.xs, borderTopWidth: StyleSheet.hairlineWidth },
  errorBox: { alignItems: 'center', gap: space.md, padding: space.xl, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, marginTop: space.lg },
});
