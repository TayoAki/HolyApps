import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import type { UnlockKind } from '@/src/api/contract';
import { modelFromMidi, modelFromMusicXML } from '@/src/arranger';
import { suggestPart } from '@/src/audio/analyse';
import { Waveform } from '@/src/components/Waveform';
import { createSong, updateSong } from '@/src/db/songs';
import { useArrangeOffer } from '@/src/lib/access';
import { formatClock } from '@/src/lib/util';
import { uploadSong } from '@/src/services/jobs';
import { saveLocalAudio } from '@/src/services/localAudio';
import { useDraft, usePaywallResult } from '@/src/store/draft';
import { getSettings, useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Chip, EmptyState, Icon, IconButton, Row, Text, toast } from '@/src/ui';

const MAX_SEC = 600;
const MIN_SEC = 10;

/** Local first pass at a title from the file name (the server's model clean-up refines it). */
function quickTitle(name: string): { title: string; artist: string } {
  let s = name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_/g, ' ').replace(/^\s*\d{1,3}\s*[-.)_ ]\s*/, '');
  s = s.replace(/[([{][^)\]}]*[)\]}]/g, ' ').replace(/\s{2,}/g, ' ').trim();
  const parts = s.split(/\s+[-–—]\s+/);
  return parts.length === 2 ? { artist: parts[0]!.trim(), title: parts[1]!.trim() } : { title: s || 'My song', artist: '' };
}

/** ADD-05: pick the part, title and artist, the personal-use tick, and Arrange. ADD-04 confirm for MIDI/MusicXML. */
export default function PickPart() {
  const { colors } = useTheme();
  const draft = useDraft((s) => s.draft);
  const offer = useArrangeOffer();
  const paywall = usePaywallResult();
  const keepRecordings = useSettings((s) => s.keepRecordings);
  const isAudio = draft?.kind === 'audio' || draft?.kind === 'recording';
  const duration = draft?.summary?.durationSec ?? draft?.durationSec ?? 0;
  const suggested = useMemo(() => (draft?.summary ? suggestPart(draft.summary) : { startSec: 0, endSec: Math.min(duration, 45) }), [draft?.summary, duration]);
  const [start, setStart] = useState(suggested.startSec);
  const [end, setEnd] = useState(suggested.endSec);
  const [preset, setPreset] = useState<'45' | 'whole' | 'start' | null>('45');
  const initial = useMemo(() => (draft ? { title: draft.title ?? quickTitle(draft.fileName).title, artist: draft.artist ?? quickTitle(draft.fileName).artist } : { title: '', artist: '' }), [draft]);
  const [title, setTitle] = useState(initial.title);
  const [artist, setArtist] = useState(initial.artist);
  const touched = useRef(false);
  const [consent, setConsent] = useState(false);
  const [why, setWhy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const player = useAudioPlayer(isAudio && draft ? { uri: draft.source.uri } : null);
  const status = useAudioPlayerStatus(player);
  const pending = useRef<null | 'arrange'>(null);

  useEffect(() => {
    setStart(suggested.startSec);
    setEnd(suggested.endSec);
  }, [suggested.startSec, suggested.endSec]);

  // Title clean-up: tags first, then the server (rules or Flash-Lite) when tags are missing.
  useEffect(() => {
    if (!draft || draft.title) return;
    api
      .cleanTitle({ fileName: draft.fileName })
      .then((r) => {
        if (touched.current) return;
        setTitle(r.title);
        setArtist(r.artist);
      })
      .catch(() => undefined);
  }, [draft]);

  // Stop playback at the end of the selection.
  useEffect(() => {
    if (status.playing && status.currentTime >= end) player.pause();
  }, [status.currentTime, status.playing, end, player]);

  // Coming back from the paywall with a purchase or Plus: carry on arranging.
  useEffect(() => {
    if (!paywall.result || pending.current !== 'arrange' || Date.now() - paywall.result.at > 60_000) return;
    pending.current = null;
    const r = paywall.result;
    paywall.set(null);
    void arrange(r.kind === 'one_song' ? 'purchase' : 'plus', r.unlockToken);
  }, [paywall.result]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!draft) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <EmptyState icon="file" title="Pick a song first" actions={<Button title="Add a song" onPress={() => router.replace('/add')} />} />
      </SafeAreaView>
    );
  }

  const len = end - start;
  const tooShort = isAudio && len < MIN_SEC;
  const setChip = (kind: '45' | 'whole' | 'start') => {
    setPreset(kind);
    if (kind === 'whole') {
      setStart(0);
      setEnd(Math.min(duration, MAX_SEC));
    } else if (kind === 'start') {
      setStart(0);
      setEnd(Math.min(duration, 45));
    } else {
      setStart(suggested.startSec);
      setEnd(suggested.endSec);
    }
  };

  async function arrange(unlock: UnlockKind, unlockToken?: string) {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      const name = title.trim() || 'My song';
      if (isAudio) {
        const song = await createSong({
          source: draft.kind === 'recording' ? 'recording' : 'file',
          title: name,
          artist: artist.trim(),
          status: 'queued',
          unlock,
          fileName: draft.source.name,
          durationMs: Math.round(duration * 1000),
          partStartMs: Math.round(start * 1000),
          partEndMs: Math.round(end * 1000),
          currentLevel: getSettings().level,
        });
        if (keepRecordings || Platform.OS === 'web') {
          const ref = await saveLocalAudio(song.id, draft.source);
          if (ref) await updateSong(song.id, { audioUri: ref });
        }
        void uploadSong(song.id, { source: draft.source, ...(unlockToken ? { unlockToken } : {}) }).catch(() => undefined);
        useDraft.getState().set(null);
        router.replace({ pathname: '/arranging/[id]', params: { id: song.id } });
      } else {
        // ADD-04: arranged on the device; registered with the server in the background (free song, quota, sync).
        const model = draft.kind === 'midi' ? modelFromMidi(draft.midi!, { melodyTrack: draft.track }) : modelFromMusicXML(draft.score!, { part: draft.track });
        const song = await createSong({
          source: draft.kind === 'midi' ? 'midi' : 'musicxml',
          title: name,
          artist: artist.trim(),
          status: 'local',
          unlock,
          fileName: draft.source.name,
          model,
          currentLevel: getSettings().level,
          meta: { tempoBpm: Math.round(model.bpm), timeSig: `${model.timeSig.beats}/${model.timeSig.beatType}`, confidence: 1 },
        });
        const opts = { source: draft.source, ...(unlockToken ? { unlockToken } : {}), ...(draft.kind === 'midi' ? { melodyTrack: draft.track } : { part: draft.track }) };
        void uploadSong(song.id, opts).catch((e) => toast(`Saved on this phone. ${friendlyError(e)}`));
        useDraft.getState().set(null);
        router.replace({ pathname: '/arranging/[id]', params: { id: song.id } });
      }
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  const onArrange = () => {
    if (!consent) {
      setError('Tick "This is for my own practice" to arrange this song.');
      return;
    }
    if (tooShort) {
      setError('Pick at least 10 seconds.');
      return;
    }
    if (offer.kind === 'purchase') {
      pending.current = 'arrange';
      router.push({ pathname: '/paywall', params: { offering: 'song_unlock', songTitle: title.trim() || 'this song', context: 'arrange' } });
      return;
    }
    void arrange(offer.kind);
  };

  const format = draft.fileName.split('.').pop()?.toUpperCase() ?? '';
  const track = draft.kind === 'midi' ? draft.midi?.tracks[draft.track ?? 0] : null;
  const part = draft.kind === 'musicxml' ? draft.score?.parts[draft.track ?? 0] : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.md, height: 48 }}>
        <IconButton name="chevronLeft" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/add'))} />
        <Text variant="heading" style={{ flex: 1, textAlign: 'center' }}>
          {isAudio ? 'Pick the part' : 'Ready to arrange'}
        </Text>
        <View style={{ width: 40 }} />
      </Row>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }} keyboardShouldPersistTaps="handled">
          <Row gap={space.md} style={[styles.fileRow, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Icon name={draft.kind === 'recording' ? 'mic' : draft.kind === 'midi' ? 'piano' : isAudio ? 'waveform' : 'doc'} size={20} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {draft.fileName}
              </Text>
              <Text variant="caption">
                {format}
                {duration ? ` · ${formatClock(duration * 1000)}` : ''}
                {track ? ` · ${track.name} (${track.noteCount} notes)` : ''}
                {part ? ` · ${part.name}` : ''}
              </Text>
            </View>
          </Row>

          {isAudio ? (
            draft.summary ? (
              <View style={{ gap: space.md }}>
                <Text variant="caption">{duration <= 50 ? 'Short clip: we will arrange all of it. Drag the handles to trim.' : preset === '45' ? 'We picked a part. Drag to change.' : 'Drag the window or its handles.'}</Text>
                <Waveform peaks={draft.summary.peaks} duration={duration} start={start} end={end} onChange={(s, e) => (setStart(s), setEnd(e), setPreset(null))} maxLen={MAX_SEC} playhead={status.playing ? status.currentTime : null} />
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text variant="mono" testID="part-times">
                    {formatClock(start * 1000)} – {formatClock(end * 1000)} · {Math.round(len)} s
                  </Text>
                  <Button
                    title={status.playing ? 'Pause' : 'Play part'}
                    icon={status.playing ? 'pause' : 'play'}
                    size="md"
                    variant="secondary"
                    onPress={() => {
                      if (status.playing) player.pause();
                      else {
                        player.seekTo(start);
                        player.play();
                      }
                    }}
                  />
                </Row>
                <Row gap={6}>
                  <Chip label="45 sec" selected={preset === '45'} onPress={() => setChip('45')} />
                  <Chip label="Whole song" selected={preset === 'whole'} onPress={() => setChip('whole')} />
                  <Chip label="From the start" selected={preset === 'start'} onPress={() => setChip('start')} />
                </Row>
                {duration > MAX_SEC ? <Text variant="caption">Pick a part up to 10 minutes.</Text> : null}
                {tooShort ? <Text variant="caption" color={colors.danger}>Pick at least 10 seconds.</Text> : null}
              </View>
            ) : (
              <Text variant="caption">We'll arrange the whole clip{duration ? ` (${formatClock(duration * 1000)})` : ''}.</Text>
            )
          ) : null}

          <View style={{ gap: space.sm }}>
            <Text variant="label">Title</Text>
            <TextInput
              testID="part-title"
              value={title}
              onChangeText={(v) => {
                touched.current = true;
                setTitle(v);
              }}
              placeholder="Song title"
              placeholderTextColor={colors.faint}
              style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]}
            />
            <Text variant="label">Artist</Text>
            <TextInput
              value={artist}
              onChangeText={(v) => {
                touched.current = true;
                setArtist(v);
              }}
              placeholder="Artist (optional)"
              placeholderTextColor={colors.faint}
              style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]}
            />
          </View>

          <Pressable testID="consent" accessibilityRole="checkbox" accessibilityState={{ checked: consent }} onPress={() => setConsent(!consent)} style={styles.consent}>
            <View style={[styles.box, { borderColor: consent ? colors.accent : colors.faint, backgroundColor: consent ? colors.accent : 'transparent' }]}>{consent ? <Icon name="check" size={14} color={colors.onAccent} /> : null}</View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text>This is for my own practice. I won't share the arrangement publicly.</Text>
              <Text variant="caption" color={colors.accent} onPress={() => setWhy(!why)}>
                Why we ask
              </Text>
              {why ? (
                <Text variant="caption">
                  An arrangement of someone else's song is for your own playing. Keyleaf never publishes arrangements, and the audio you upload is deleted from our server 24 hours after your sheet is ready.
                </Text>
              ) : null}
            </View>
          </Pressable>
          {error ? <Text color={colors.danger}>{error}</Text> : null}
        </ScrollView>
      </KeyboardAvoidingView>
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.sm, gap: space.xs }}>
        <Button testID="arrange" title={offer.label} icon="sparkles" loading={busy} onPress={onArrange} />
        {offer.kind === 'purchase' ? (
          <Text variant="caption" center color={colors.accent} onPress={() => ((pending.current = 'arrange'), router.push({ pathname: '/paywall', params: { context: 'arrange', songTitle: title } }))}>
            or get Plus
          </Text>
        ) : (
          <Text variant="caption" center>
            {offer.line}
          </Text>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fileRow: { padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 11, fontSize: 16 },
  consent: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
});
