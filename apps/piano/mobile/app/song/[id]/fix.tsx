import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { applyEdits, buildLevel, chordAt, chordSymbol, inKey, noteName, refitBeat, toMusicXML, triadOf, type ChordQuality, type Edit, type Level } from '@/src/arranger';
import { PianoKeys } from '@/src/components/PianoKeys';
import { ScoreView } from '@/src/components/score/ScoreView';
import type { TapNote } from '@/src/components/score/types';
import { showActions } from '@/src/components/Sheets';
import { synth } from '@/src/audio/synth';
import { updateSong, useSong } from '@/src/db/songs';
import { barLength } from '@/src/lib/useLevel';
import { uid } from '@/src/lib/util';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Card, Chip, IconButton, Row, Text, toast } from '@/src/ui';

type Selected = { tap: TapNote; srcId: string; at: number; dur: number } | null;

/** SONG-05 Fix a note: tap a note, then ▲ ▼ Octave Longer Shorter Delete Hear it; add notes; fix chords; "The beat is off". */
export default function FixNotes() {
  const { colors } = useTheme();
  const p = useLocalSearchParams<{ id: string; level?: string }>();
  const song = useSong(p.id);
  const noteNames = useSettings((s) => s.noteNames);
  const [edits, setEdits] = useState<Edit[] | null>(null);
  const [redo, setRedo] = useState<Edit[]>([]);
  const [sel, setSel] = useState<Selected>(null);
  const [adding, setAdding] = useState<{ measure: number; beat: number } | null>(null);
  const [beatHelp, setBeatHelp] = useState(false);
  const taps = useRef<number[]>([]);
  const level = (Number(p.level) || song?.currentLevel || 1) as Level;
  const current = edits ?? song?.edits ?? [];

  const view = useMemo(() => {
    if (!song?.model) return null;
    const model = current.length ? applyEdits(song.model, current) : song.model;
    const score = buildLevel(model, level, { noteNames: level <= 2 ? noteNames : 'off', ...(song.transpose !== null ? { transpose: song.transpose } : {}) });
    return { model, score, xml: toMusicXML(score) };
  }, [song?.model, song?.transpose, current, level, noteNames]);

  if (!song || !view) return null;
  const { score, model } = view;
  const bar = barLength(score);
  const scale = score.beatScale || 1;

  const push = (e: Edit) => {
    setEdits([...current, e]);
    setRedo([]);
  };

  const onTapNote = (t: TapNote) => {
    setAdding(null);
    const at = (t.measure - 1) * bar + t.beat;
    const events = t.staff === 1 ? score.rh : score.lh;
    const ev = events.find((e) => Math.abs(e.start - at) < 1e-3 && e.pitches.includes(t.pitch)) ?? events.find((e) => Math.abs(e.start - at) < 1e-3);
    if (!ev) return;
    const srcId = ev.srcIds[Math.max(0, ev.pitches.indexOf(t.pitch))]!;
    if (srcId.startsWith('chord:')) return pickChord(Number(srcId.slice(6)));
    setSel({ tap: t, srcId, at, dur: ev.dur });
    synth.play(t.pitch, 0.5);
  };

  const pickChord = (modelStart: number) => {
    const c = chordAt(model.chords, modelStart);
    const options: { root: number; quality: ChordQuality }[] = [];
    // Chords that fit the key first, then the rest (spec SONG-05.4).
    for (const [deg, q] of (model.key.mode === 'major' ? [[0, 'maj'], [5, 'maj'], [7, 'maj'], [9, 'min'], [2, 'min'], [4, 'min'], [7, '7']] : [[0, 'min'], [5, 'min'], [7, 'maj'], [3, 'maj'], [8, 'maj'], [10, 'maj'], [7, '7']]) as [number, ChordQuality][])
      options.push({ root: (model.key.tonic + deg) % 12, quality: q });
    showActions(
      [
        ...options.map((o) => ({
          label: chordSymbol((o.root + score.transpose + 120) % 12, level <= 2 ? triadOf(o.quality) : o.quality, score.key),
          onPress: () => push({ op: 'chord', start: modelStart, root: o.root, quality: o.quality }),
        })),
        { label: 'No chord here', onPress: () => push({ op: 'chord', start: modelStart, root: null, quality: null }) },
      ],
      `Chord at bar ${Math.floor((modelStart * scale) / bar) + 1}`,
      c?.root !== null && c?.quality ? `Now: ${chordSymbol((c.root + score.transpose + 120) % 12, c.quality, score.key)}` : undefined,
    );
  };

  const act = (kind: 'up' | 'down' | 'octave' | 'longer' | 'shorter' | 'delete' | 'hear') => {
    if (!sel) return;
    const id = sel.srcId;
    if (kind === 'hear') return synth.play(sel.tap.pitch, 0.7);
    if (kind === 'up' || kind === 'down') {
      const d = kind === 'up' ? 1 : -1;
      push({ op: 'pitch', noteId: id, delta: d });
      setSel({ ...sel, tap: { ...sel.tap, pitch: sel.tap.pitch + d } });
      synth.play(sel.tap.pitch + d, 0.5);
    } else if (kind === 'octave') {
      const d = sel.tap.pitch + 12 > 84 ? -12 : 12;
      push({ op: 'pitch', noteId: id, delta: d });
      setSel({ ...sel, tap: { ...sel.tap, pitch: sel.tap.pitch + d } });
    } else if (kind === 'longer' || kind === 'shorter') push({ op: 'duration', noteId: id, delta: (kind === 'longer' ? 0.5 : -0.5) / scale });
    else if (kind === 'delete') {
      push({ op: 'delete', noteId: id });
      setSel(null);
    }
  };

  const tapTempo = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 4000), now];
    if (taps.current.length >= 4) {
      const gaps = taps.current.slice(1).map((t, i) => t - taps.current[i]!);
      const bpm = Math.round(60000 / (gaps.reduce((s, g) => s + g, 0) / gaps.length));
      if (model.events?.length) {
        // Re-fit the beat from the kept notes; fixes are cleared because the bars move.
        void updateSong(song.id, { model: refitBeat(song.model!, { bpm }), edits: [] });
        setEdits([]);
        toast(`Beat set to ${bpm} BPM. The sheet was re-arranged.`);
      } else {
        push({ op: 'tempo', bpm });
        toast(`Tempo set to ${bpm} BPM.`);
      }
      taps.current = [];
    }
  };

  const save = async () => {
    await updateSong(song.id, { edits: current });
    toast('Fixes saved on every level.');
    router.back();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.sm, height: 48 }}>
        <IconButton name="close" label="Cancel" onPress={() => router.back()} />
        <Text variant="heading" style={{ flex: 1, textAlign: 'center' }}>
          Fix notes
        </Text>
        <IconButton name="undo" label="Undo" onPress={() => current.length && (setRedo([current[current.length - 1]!, ...redo]), setEdits(current.slice(0, -1)), setSel(null))} />
        <IconButton name="redo" label="Redo" onPress={() => redo.length && (setEdits([...current, redo[0]!]), setRedo(redo.slice(1)))} />
      </Row>
      <View style={{ backgroundColor: colors.info, paddingVertical: 6, paddingHorizontal: space.lg }}>
        <Text variant="caption" color="#fff" style={{ fontWeight: '600' }}>
          Tap a note to fix it. Tap an empty beat to add one. Tap a left-hand note to change its chord.
        </Text>
      </View>
      <View style={{ flex: 1, backgroundColor: colors.paper }}>
        <ScoreView
          xml={view.xml}
          zoom={0.85}
          editMode
          selected={sel ? { measure: sel.tap.measure, beat: sel.tap.beat, pitch: sel.tap.pitch } : null}
          onTapNote={onTapNote}
          onTapBar={(m) => {
            setSel(null);
            setAdding({ measure: m, beat: 0 });
          }}
          testID="fix-score"
        />
      </View>
      <View style={{ padding: space.md, gap: space.sm }}>
        {sel ? (
          <Card>
            <Text variant="bodyStrong">
              Bar {sel.tap.measure}: {noteName(sel.tap.pitch, score.key, 'letters')}
              {inKey(sel.tap.pitch, score.key) ? '' : ' (outside the key)'}
            </Text>
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              <Chip label="▲" onPress={() => act('up')} />
              <Chip label="▼" onPress={() => act('down')} />
              <Chip label="Octave" onPress={() => act('octave')} />
              <Chip label="Longer" onPress={() => act('longer')} />
              <Chip label="Shorter" onPress={() => act('shorter')} />
              <Chip label="Delete" onPress={() => act('delete')} />
              <Chip label="Hear it" icon="speaker" onPress={() => act('hear')} />
            </Row>
          </Card>
        ) : adding ? (
          <Card>
            <Text variant="bodyStrong">Add a note in bar {adding.measure}</Text>
            <Row gap={6}>
              {Array.from({ length: Math.round(bar * 2) }, (_, i) => i / 2).map((b) => (
                <Chip key={b} label={`${b % 1 ? '&' : b + 1}`} selected={adding.beat === b} onPress={() => setAdding({ ...adding, beat: b })} />
              ))}
            </Row>
            <PianoKeys
              low={60}
              high={83}
              height={90}
              onPress={(pitch) => {
                synth.play(pitch, 0.5);
                const start = ((adding.measure - 1) * bar + adding.beat) / scale;
                push({ op: 'add', id: `u${uid().slice(0, 8)}`, start, dur: 1 / scale, pitch: pitch - score.transpose });
                setAdding(null);
              }}
            />
          </Card>
        ) : beatHelp ? (
          <Card>
            <Text variant="bodyStrong">The beat is off?</Text>
            <Text variant="caption">Tap along with the song four or more times to set the tempo, or move the bar lines by half a beat.</Text>
            <Row gap={space.sm}>
              <Button title="Tap" size="md" onPress={tapTempo} style={{ flex: 1 }} />
              <Button title="Shift by half a beat" size="md" variant="secondary" onPress={() => push({ op: 'shift', beats: 0.5 / scale })} style={{ flex: 1 }} />
            </Row>
          </Card>
        ) : null}
        <Row gap={space.sm}>
          <Button title="The beat is off" size="md" variant="secondary" style={{ flex: 1 }} onPress={() => (setBeatHelp(!beatHelp), setSel(null), setAdding(null))} />
          <Button title="Report" size="md" variant="secondary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/song/[id]/report', params: { id: song.id, level: String(level), ...(sel ? { measure: String(sel.tap.measure) } : {}) } })} />
          <Button testID="fix-done" title="Done" size="md" style={{ flex: 1 }} onPress={() => void save()} />
        </Row>
      </View>
    </SafeAreaView>
  );
}
