import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, api, friendlyError } from '@/src/api/client';
import { MISS_REASONS, type MissReason, type RenderStatus, type ReportReason } from '@/src/api/contract';
import { Clip } from '@/src/components/Clip';
import { useRenderFlow } from '@/src/components/RenderFlow';
import { showActions } from '@/src/components/Sheets';
import { aspectRatio, plural, settingsSummary, TIER_LABEL } from '@/src/lib/format';
import { saveToPhotos, shareFile } from '@/src/services/media';
import { enablePush, pushSupported } from '@/src/services/notifications';
import { applyBalance, refreshMe, untrackRender, useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Chip, Icon, IconButton, type IconName, ProgressBar, Row, Sheet, Text, toast } from '@/src/ui';

export const MISS_LABEL: Record<MissReason, string> = {
  ignored_prompt: 'Ignored my prompt',
  weird_motion: 'Weird motion or bodies',
  not_like_preview: 'Looks different from the preview',
  bad_quality: 'Bad quality',
  other: 'Other',
};
const REPORT_LABEL: Record<ReportReason, string> = { sexual: 'Sexual content', minor: 'Shows a minor', real_person: 'A real person without consent', hateful: 'Hateful', other: 'Something else' };
const TERMINAL = ['ready', 'failed', 'refunded', 'cancelled'];

export default function RenderScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [r, setR] = useState<RenderStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const notifyAsked = useSettings((s) => s.notifyAsked);
  const set = useSettings((s) => s.set);
  const [notifySheet, setNotifySheet] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await api.renderStatus(id);
      setR(s);
      setLoadError(null);
      if (TERMINAL.includes(s.status)) {
        untrackRender(id);
        void refreshMe();
      }
      return s;
    } catch (e) {
      setLoadError(friendlyError(e));
      return null;
    }
  }, [id]);

  // GEN-01: poll every 3 s only while this screen is open and the render is running.
  useFocusEffect(
    useCallback(() => {
      let stop = false;
      let t: ReturnType<typeof setTimeout>;
      const tick = async () => {
        const s = await load();
        if (!stop && (!s || !TERMINAL.includes(s.status))) t = setTimeout(tick, 3000);
      };
      void tick();
      return () => {
        stop = true;
        clearTimeout(t);
      };
    }, [load]),
  );

  // ACT-06: the notification ask, once, when the first render starts.
  useEffect(() => {
    if (r && !TERMINAL.includes(r.status) && !notifyAsked) setNotifySheet(true);
    // Done before they answered: the question is moot, show the result.
    if (r && TERMINAL.includes(r.status)) setNotifySheet(false);
  }, [r?.status, notifyAsked]);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!r) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xl }}>
        <Text muted>{loadError ?? 'Loading…'}</Text>
        {loadError ? <Button title="Close" variant="secondary" onPress={leave} /> : null}
      </SafeAreaView>
    );
  }

  return (
    <>
      {TERMINAL.includes(r.status) ? <Result r={r} setR={setR} reload={load} onClose={leave} /> : <Progress r={r} onLeave={leave} setR={setR} />}
      <Sheet visible={notifySheet} onClose={() => setNotifySheet(false)} title="You can leave" testID="notify-sheet">
        <Text>We'll send you the clip when it's ready. It keeps going with the app closed.</Text>
        <Button
          title="Notify me"
          testID="notify-me"
          onPress={async () => {
            set({ notifyAsked: true });
            setNotifySheet(false);
            if (!pushSupported()) {
              toast('Notifications work in the iPhone and Android app. Your clip will be in Library.');
              return;
            }
            const res = await enablePush();
            set({ notifyEnabled: res === 'granted' });
            if (res === 'denied') toast('No problem. Your clip will be waiting in Library with a badge.');
          }}
        />
        <Button
          title="I'll wait here"
          variant="ghost"
          onPress={() => {
            set({ notifyAsked: true });
            setNotifySheet(false);
          }}
        />
      </Sheet>
    </>
  );
}

/* ----------------------------------------------------------- GEN-01 */

function Progress({ r, onLeave, setR }: { r: RenderStatus; onLeave: () => void; setR: (r: RenderStatus) => void }) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const zoom = useRef(new Animated.Value(1)).current;
  const [cancelling, setCancelling] = useState(false);
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(zoom, { toValue: 1.12, duration: 14_000, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(zoom, { toValue: 1, duration: 14_000, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [zoom]);
  const elapsed = (Date.now() - Date.parse(r.createdAt)) / 1000;
  const slow = elapsed > 180;
  const pct = Math.round((r.progress ?? 0) * 100);
  const stage = r.status === 'queued' ? 'Queued' : r.status === 'finalizing' ? 'Finishing' : (r.stage ?? 'Making frames');
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }} testID="render-progress">
      {r.stillUrl ? (
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: zoom }] }]}>
          <Image source={{ uri: r.stillUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
        </Animated.View>
      ) : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.35)' }]} />
      <SafeAreaView style={{ flex: 1, justifyContent: 'space-between' }} edges={['top', 'bottom']}>
        <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.md }}>
          <IconButton name="chevronDown" label="Leave" color={colors.onMedia} onPress={onLeave} />
          <Badge label={`${TIER_LABEL[r.tier]} · ${r.durationS} s`} tone="media" />
        </Row>
        <View style={{ paddingHorizontal: space.xl, paddingBottom: space.lg, gap: space.md, maxWidth: Math.min(width, 520), alignSelf: 'center', width: '100%' }}>
          <Text variant="display" color={colors.onMedia}>
            {stage}
            {r.progress ? ` · ${pct}%` : ''}
          </Text>
          <ProgressBar value={r.status === 'queued' ? 0.03 : Math.max(0.05, r.progress ?? 0.05)} color={colors.onMedia} track="rgba(255,255,255,0.25)" height={6} />
          <Text color={colors.onMedia} style={{ opacity: 0.9 }}>
            {slow ? "Taking longer than usual. We'll refund it if it isn't done in 10 minutes." : r.etaS ? `About ${r.etaS > 90 ? `${Math.round(r.etaS / 60)} minutes` : `${Math.max(5, Math.round(r.etaS / 5) * 5)} seconds`}` : 'About a minute'}
          </Text>
          <Text variant="caption" color={colors.onMedia} style={{ opacity: 0.8 }}>
            You can leave. It keeps going, and it's in Library when it's done.
          </Text>
          <Row gap={space.sm}>
            <Button title="Leave" variant="onMedia" style={{ flex: 1 }} onPress={onLeave} testID="leave" />
            {r.status === 'queued' ? (
              <Button
                title="Cancel"
                variant="onMedia"
                style={{ flex: 1 }}
                loading={cancelling}
                onPress={async () => {
                  setCancelling(true);
                  try {
                    setR(await api.cancel(r.id));
                    void refreshMe();
                  } catch (e) {
                    toast(friendlyError(e));
                  }
                  setCancelling(false);
                }}
              />
            ) : null}
          </Row>
          <Text variant="caption" color={colors.onMedia} style={{ opacity: 0.75 }} center>
            {r.chargedSeconds > 0 ? `${plural(r.chargedSeconds, 'second')} used. Refunded automatically if it fails.` : 'This one is free. Nothing to refund.'}
          </Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

/* ------------------------------------------------ RES-01 / GEN-03 */

function Result({ r, setR, reload, onClose }: { r: RenderStatus; setR: (r: RenderStatus) => void; reload: () => Promise<RenderStatus | null>; onClose: () => void }) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const me = useSession((s) => s.me);
  const settings = useSettings();
  const [saving, setSaving] = useState<'save' | 'share' | null>(null);
  const [share, setShare] = useState(false);
  const [miss, setMiss] = useState(false);
  const [thumbs, setThumbs] = useState<'up' | 'down' | null>(null);
  const [downSheet, setDownSheet] = useState(false);
  const [report, setReport] = useState(false);
  const [firstKeep, setFirstKeep] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const take = useRenderFlow({ tier: r.tier, durationS: r.durationS as 4, aspect: r.aspect, audio: r.audio }, { verb: 'Another take', enabled: r.status === 'ready' || r.status === 'refunded' });
  // PRV-03: from a Draft, the same still and motion in Standard (same seed where the model has one).
  const draftLen = useSettings((s) => s.draft.durationS);
  const standard = useRenderFlow({ tier: 'standard', durationS: r.tier === 'draft' ? draftLen : (r.durationS as 4), aspect: r.aspect, audio: r.audio }, { verb: 'Make it in Standard', enabled: r.tier === 'draft' && (r.status === 'ready' || r.status === 'refunded') });

  const ready = r.status === 'ready';
  const failed = r.status === 'failed' || r.status === 'cancelled';
  const refunded = r.status === 'refunded';
  const mediaW = Math.min(width - space.xl * 2, 480);
  const mediaH = Math.min(mediaW / aspectRatio(r.aspect), height * 0.55);
  const mediaWFit = Math.min(mediaW, mediaH * aspectRatio(r.aspect));

  const afterKeep = (first: boolean) => {
    if (!first) return;
    // ACT-03 step 5 (Free) and ACT-05: after the first kept clip, the light paywall, then sign-in.
    if (me?.plan === 'free' && !settings.firstKeepPaywallShown) {
      settings.set({ firstKeepPaywallShown: true });
      setFirstKeep(true);
    } else if (!me?.signedIn && !settings.signInAsked) {
      settings.set({ signInAsked: true });
      router.push('/signin?from=keep');
    }
  };

  const save = async () => {
    if (!r.exportUrl) return;
    setSaving('save');
    try {
      const k = await api.keep(r.id, 'save');
      const res = await saveToPhotos(r.exportUrl, r.id, 'video');
      if (res === 'denied') toast('Allow Photos access in Settings to save clips.');
      else toast(res === 'saved' ? 'Saved to Photos' : 'Downloaded');
      setR({ ...r, keptAt: new Date().toISOString(), miss: { ...r.miss, allowed: false, reason: 'Refund window closed: you saved or shared this clip.' } });
      afterKeep(k.firstKeep);
    } catch (e) {
      toast(friendlyError(e));
    }
    setSaving(null);
  };

  const shareTo = async (target: 'tiktok' | 'instagram' | 'messages' | 'more') => {
    if (!r.exportUrl) return;
    if (target === 'tiktok' && !settings.tiktokTipShown) {
      settings.set({ tiktokTipShown: true });
      toast("Tip: turn on TikTok's AI-generated label when you post.");
    }
    setShare(false);
    setSaving('share');
    try {
      const k = await api.keep(r.id, 'share');
      await shareFile(r.exportUrl, r.id, 'video');
      setR({ ...r, keptAt: new Date().toISOString(), miss: { ...r.miss, allowed: false, reason: 'Refund window closed: you saved or shared this clip.' } });
      afterKeep(k.firstKeep);
    } catch (e) {
      toast(friendlyError(e));
    }
    setSaving(null);
  };

  const more = () =>
    showActions([
      { label: 'Details', icon: 'info', onPress: () => router.push(`/item/${r.id}`) },
      ...(r.posterAssetId && r.posterUrl
        ? [{ label: 'Use as reference', icon: 'photo' as IconName, onPress: () => useAsReference(r) }]
        : []),
      { label: 'Report', icon: 'flag', destructive: true, onPress: () => setReport(true) },
    ]);

  const retry = async () => {
    setRetrying(true);
    try {
      const res = await api.retry(r.id);
      applyBalance(res.balance);
      router.replace(`/render/${res.renderId}`);
    } catch (e) {
      toast(friendlyError(e));
    }
    setRetrying(false);
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }} testID="render-result">
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.md }}>
        <IconButton name="close" label="Close" onPress={onClose} />
        <Text variant="heading">{ready ? 'Your clip' : refunded ? 'Refunded' : failed ? (r.status === 'cancelled' ? 'Cancelled' : "This one didn't work") : ''}</Text>
        <IconButton name="more" label="More" onPress={more} />
      </Row>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xxl, gap: space.md }}>
        <View style={{ alignSelf: 'center', width: mediaWFit, height: mediaH, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface2 }}>
          {(ready || refunded) && r.videoUrl ? (
            <Clip uri={r.videoUrl} style={{ flex: 1 }} testID="result-clip" />
          ) : r.stillUrl ? (
            <Image source={{ uri: r.stillUrl }} style={[StyleSheet.absoluteFill, failed && { opacity: 0.45 }]} contentFit="cover" />
          ) : null}
          {refunded ? (
            <View style={{ position: 'absolute', top: 10, left: 10 }}>
              <Badge label="Refunded · low-res reference" tone="media" />
            </View>
          ) : r.tier === 'draft' && ready ? (
            <View style={{ position: 'absolute', top: 10, left: 10 }}>
              <Badge label="Draft · 480p" tone="media" />
            </View>
          ) : null}
        </View>

        {ready ? (
          <>
            <Row gap={space.sm}>
              <Button title="Save" icon="save" variant="ink" style={{ flex: 1 }} loading={saving === 'save'} onPress={save} testID="save" />
              <Button title="Share" icon="share" style={{ flex: 1 }} loading={saving === 'share'} onPress={() => setShare(true)} testID="share" />
            </Row>
            {r.watermarkedExport ? (
              <Text variant="caption" center>
                Exports from Free have a small mark.{' '}
                <Text variant="captionStrong" onPress={() => router.push('/paywall?reason=Clean%20exports%20come%20with%20Plus.')}>
                  Remove it with Plus
                </Text>
              </Text>
            ) : null}
          </>
        ) : null}

        {failed ? (
          <View style={[styles.failBox, { backgroundColor: colors.surface, borderColor: colors.line }]} testID="failed-box">
            <Text variant="title">{r.status === 'cancelled' ? 'You cancelled it.' : (r.error?.message ?? 'The video service could not finish it.')}</Text>
            {r.refund ? (
              <Row gap={space.sm}>
                <Icon name="refund" size={18} color={colors.free} />
                <Text variant="bodyStrong" color={colors.free}>
                  {r.error?.code === 'declined' && r.refund.seconds === r.chargedSeconds ? 'No seconds used. ' : ''}
                  {plural(r.refund.seconds, 'second')} returned
                </Text>
              </Row>
            ) : null}
            <Text variant="caption">It's in your ledger: “+{r.refund?.seconds ?? 0} s · Refunded: {(r.refund?.reason ?? '').replace(/\.$/, '').toLowerCase()}”.</Text>
            {r.retryAvailable ? <Button title="Try again · free" variant="ink" loading={retrying} onPress={retry} testID="retry" /> : null}
            {r.tier === 'best' ? <Button title="Try Standard instead" variant="secondary" onPress={() => router.replace(r.ideaId ? `/previews/${r.ideaId}` : '/')} /> : null}
            {!r.retryAvailable ? <Button title={r.ideaId ? 'Back to the previews' : 'Back to Create'} variant="secondary" onPress={() => router.replace(r.ideaId ? `/previews/${r.ideaId}` : '/')} /> : null}
          </View>
        ) : null}

        {refunded ? (
          <View style={[styles.failBox, { backgroundColor: colors.freeSoft, borderColor: 'transparent' }]}>
            <Text variant="title" color={colors.free}>
              {plural(r.refund?.seconds ?? 0, 'second')} {r.refund?.seconds === 1 ? 'is' : 'are'} back.
            </Text>
            <Text variant="caption" color={colors.free}>
              {r.refund?.reason}. {plural(me?.balance.missRefundsLeft ?? r.miss.refundsLeft, 'refund')} left this {me?.plan === 'free' ? 'week' : 'period'}.
            </Text>
            {r.ideaId ? <Button title="Try again with a different take" variant="ink" onPress={() => router.replace(`/previews/${r.ideaId}`)} /> : null}
            <Button title="Edit the prompt" variant="secondary" onPress={() => { useSettings.getState().setDraft({ prompt: r.prompt }); router.replace('/'); }} />
          </View>
        ) : null}

        {/* RES-01 row: prompt, settings chip, thumbs */}
        <Pressable accessibilityRole="button" onPress={() => setExpanded(!expanded)}>
          <Text numberOfLines={expanded ? undefined : 2}>{r.prompt}</Text>
        </Pressable>
        <Row style={{ justifyContent: 'space-between' }}>
          <Chip label={settingsSummary({ tier: r.tier, durationS: r.durationS, aspect: r.aspect })} />
          {ready ? (
            <Row gap={space.xs}>
              <IconButton name="thumbUp" label="Good" filled={thumbs === 'up'} onPress={async () => { setThumbs('up'); await api.feedback(r.id, { thumbs: 'up' }).catch(() => {}); toast('Thanks'); }} />
              <IconButton name="thumbDown" label="Not good" filled={thumbs === 'down'} onPress={() => setDownSheet(true)} />
            </Row>
          ) : null}
        </Row>

        {/* RES-05 next steps */}
        {ready || refunded ? (
          <View style={{ gap: space.sm }}>
            <Text variant="label">Next</Text>
            {r.tier === 'draft' ? (
              <Button
                title={standard.button.title}
                icon="sparkles"
                loading={standard.busy}
                disabled={standard.button.disabled}
                onPress={() => standard.press({ prompt: r.prompt, ...(r.motionPrompt ? { motionPrompt: r.motionPrompt } : {}), mode: 'video', parentRenderId: r.id, ...(r.ideaId ? { ideaId: r.ideaId } : {}) })}
                testID="make-standard"
              />
            ) : null}
            <Button
              title={take.button.action === 'topup' ? `Another take · needs ${take.quote?.shortBy ?? ''} more s` : take.button.title}
              variant="secondary"
              icon="reroll"
              loading={take.busy}
              disabled={take.button.disabled}
              onPress={() => take.press({ prompt: r.prompt, ...(r.motionPrompt ? { motionPrompt: r.motionPrompt } : {}), mode: 'video', parentRenderId: r.id, ...(r.ideaId ? { ideaId: r.ideaId } : {}) })}
            />
            {r.posterAssetId ? <Button title="Use as reference" variant="secondary" icon="photo" onPress={() => useAsReference(r)} /> : null}
          </View>
        ) : null}

        {/* RES-03 entry */}
        {ready ? (
          r.miss.allowed ? (
            <Text variant="bodyStrong" center accessibilityRole="button" onPress={() => setMiss(true)} style={{ paddingVertical: space.sm }} testID="miss-link">
              Not what you asked for? Get your {plural(r.chargedSeconds, 'second')} back.
            </Text>
          ) : (
            <Text variant="caption" center>
              {r.miss.reason}
            </Text>
          )
        ) : null}
      </ScrollView>

      <ShareSheet visible={share} onClose={() => setShare(false)} onTarget={shareTo} watermark={r.watermarkedExport} />
      <MissSheet
        visible={miss}
        r={r}
        onClose={() => setMiss(false)}
        onDone={async (res) => {
          applyBalance(res.balance);
          await reload();
        }}
      />
      <ReasonSheet
        visible={downSheet}
        title="What was off?"
        onClose={() => setDownSheet(false)}
        onSubmit={async (reason) => {
          setDownSheet(false);
          setThumbs('down');
          await api.feedback(r.id, { thumbs: 'down', reason }).catch(() => {});
          toast('Thanks. This helps us pick better models.');
        }}
      />
      <ReportSheet
        visible={report}
        onClose={() => setReport(false)}
        onSubmit={async (reason) => {
          setReport(false);
          try {
            await api.report({ assetId: r.id, reason });
            toast("Thanks. We'll review it within 24 hours.");
            if (reason === 'minor' || reason === 'sexual') onClose();
          } catch (e) {
            toast(friendlyError(e));
          }
        }}
      />
      <Sheet visible={firstKeep} onClose={() => setFirstKeep(false)} title="Nice. Want more like this?">
        <Text>Plus gives you 150 seconds of video a month, clips up to 10 seconds, clean exports and 5 misses refunded.</Text>
        <Button title="See plans" onPress={() => { setFirstKeep(false); router.push('/paywall?from=keep'); }} />
        <Button
          title="Not now"
          variant="ghost"
          onPress={() => {
            setFirstKeep(false);
            if (!me?.signedIn && !settings.signInAsked) {
              settings.set({ signInAsked: true });
              router.push('/signin?from=keep');
            }
          }}
        />
      </Sheet>
      {take.sheets}
      {standard.sheets}
    </SafeAreaView>
  );
}

function useAsReference(r: RenderStatus) {
  const s = useSettings.getState();
  s.setDraft({ mode: 'video', source: undefined, prompt: r.prompt, references: [{ assetId: r.posterAssetId!, url: r.posterUrl!, role: 'subject' }] });
  toast('Added as a "Keep this subject" reference.');
  router.replace('/');
}

/** RES-02: share targets; each opens the system share sheet with the export. */
function ShareSheet({ visible, onClose, onTarget, watermark }: { visible: boolean; onClose: () => void; onTarget: (t: 'tiktok' | 'instagram' | 'messages' | 'more') => void; watermark: boolean }) {
  const { colors } = useTheme();
  const targets: { id: 'tiktok' | 'instagram' | 'messages' | 'more'; label: string; icon: IconName }[] = [
    { id: 'tiktok', label: 'TikTok', icon: 'tiktok' },
    { id: 'instagram', label: 'Instagram', icon: 'instagram' },
    { id: 'messages', label: 'Messages', icon: 'message' },
    { id: 'more', label: 'More', icon: 'more' },
  ];
  return (
    <Sheet visible={visible} onClose={onClose} title="Share">
      <Row style={{ justifyContent: 'space-between' }}>
        {targets.map((t) => (
          <Pressable key={t.id} accessibilityRole="button" accessibilityLabel={`Share to ${t.label}`} onPress={() => onTarget(t.id)} style={{ alignItems: 'center', gap: 6, width: 72 }}>
            <View style={[styles.target, { backgroundColor: colors.surface2 }]}>
              <Icon name={t.icon} size={22} />
            </View>
            <Text variant="caption">{t.label}</Text>
          </Pressable>
        ))}
      </Row>
      {watermark ? (
        <Text variant="caption" center>
          This export has a small Proofreel mark.{' '}
          <Text variant="captionStrong" onPress={() => { onClose(); router.push('/paywall?reason=Clean%20exports%20come%20with%20Plus.'); }}>
            Remove the mark with Plus
          </Text>
        </Text>
      ) : null}
    </Sheet>
  );
}

/** RES-03: five reasons, the button stays off until one is picked. */
function MissSheet({ visible, r, onClose, onDone }: { visible: boolean; r: RenderStatus; onClose: () => void; onDone: (res: { refundedSeconds: number; balance: never; missRefundsLeft: number }) => Promise<void> }) {
  const { colors } = useTheme();
  const [reason, setReason] = useState<MissReason | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ seconds: number; left: number } | null>(null);
  const plan = useSession((s) => s.me?.plan);
  const close = () => {
    setReason(null);
    setNote('');
    setDone(null);
    onClose();
  };
  return (
    <Sheet visible={visible} onClose={close} title={done ? `${plural(done.seconds, 'second')} ${done.seconds === 1 ? 'is' : 'are'} back` : 'What went wrong?'} testID="miss-sheet">
      {done ? (
        <>
          <Row gap={space.sm}>
            <Icon name="refund" size={18} color={colors.free} />
            <Text color={colors.free} variant="bodyStrong">
              {plural(done.left, 'refund')} left this {plan === 'free' ? 'week' : 'period'}.
            </Text>
          </Row>
          <Text variant="caption">The clip stays in the idea as a low-res reference.</Text>
          {r.ideaId ? <Button title="Try again with a different take" variant="ink" onPress={() => { close(); router.replace(`/previews/${r.ideaId}`); }} /> : null}
          <Button title="Edit the prompt" variant="secondary" onPress={() => { close(); useSettings.getState().setDraft({ prompt: r.prompt }); router.replace('/'); }} />
        </>
      ) : (
        <>
          {MISS_REASONS.map((m) => (
            <Pressable
              key={m}
              accessibilityRole="radio"
              accessibilityState={{ checked: reason === m }}
              onPress={() => setReason(m)}
              style={[styles.radioRow, { borderColor: reason === m ? colors.ink : colors.line, borderWidth: reason === m ? 2 : StyleSheet.hairlineWidth }]}>
              <View style={[styles.radio, { borderColor: reason === m ? colors.ink : colors.faint }]}>{reason === m ? <View style={[styles.radioDot, { backgroundColor: colors.ink }]} /> : null}</View>
              <Text>{MISS_LABEL[m]}</Text>
            </Pressable>
          ))}
          {reason === 'other' ? (
            <TextInput value={note} onChangeText={setNote} placeholder="Tell us what was off (optional)" placeholderTextColor={colors.faint} multiline style={[styles.note, { color: colors.ink, borderColor: colors.line }]} />
          ) : null}
          <Button
            testID="miss-submit"
            title={`Get ${plural(r.chargedSeconds, 'second')} back`}
            variant="free"
            disabled={!reason}
            loading={busy}
            onPress={async () => {
              if (!reason) return;
              setBusy(true);
              try {
                const res = await api.miss(r.id, { reason, ...(note.trim() ? { note: note.trim() } : {}) });
                setDone({ seconds: res.refundedSeconds, left: res.missRefundsLeft });
                await onDone(res as never);
              } catch (e) {
                toast(e instanceof ApiError ? e.message : friendlyError(e));
              }
              setBusy(false);
            }}
          />
          <Text variant="caption" center>
            Refunds are for the first 24 hours, before you save or share. Free: 1 a week · Plus: 5 a month · Pro: 15 a month.
          </Text>
        </>
      )}
    </Sheet>
  );
}

function ReasonSheet({ visible, title, onClose, onSubmit }: { visible: boolean; title: string; onClose: () => void; onSubmit: (r: MissReason) => void }) {
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {MISS_REASONS.map((m) => (
        <Pressable key={m} accessibilityRole="button" onPress={() => onSubmit(m)} style={[styles.radioRow, { borderColor: colors.line, borderWidth: StyleSheet.hairlineWidth }]}>
          <Text>{MISS_LABEL[m]}</Text>
        </Pressable>
      ))}
      <Text variant="caption">This doesn't refund anything; it tells us which models to trust.</Text>
    </Sheet>
  );
}

function ReportSheet({ visible, onClose, onSubmit }: { visible: boolean; onClose: () => void; onSubmit: (r: ReportReason) => void }) {
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title="Report this clip">
      {(Object.keys(REPORT_LABEL) as ReportReason[]).map((k) => (
        <Pressable key={k} accessibilityRole="button" onPress={() => onSubmit(k)} style={[styles.radioRow, { borderColor: colors.line, borderWidth: StyleSheet.hairlineWidth }]}>
          <Text>{REPORT_LABEL[k]}</Text>
        </Pressable>
      ))}
      <Text variant="caption">Reports for a minor or sexual content hide the clip from your library while we review it.</Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  failBox: { borderRadius: radius.lg, padding: space.lg, gap: space.sm, borderWidth: StyleSheet.hairlineWidth },
  target: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  radioRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  note: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, minHeight: 64, textAlignVertical: 'top' },
});
