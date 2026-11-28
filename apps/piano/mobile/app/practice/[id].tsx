import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as StoreReview from 'expo-store-review';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '@/src/api/client';
import type { CoachTipResponse } from '@/src/api/contract';
import { noteName, pitchLabel, type Hands, type Level, type PracticeStep } from '@/src/arranger';
import { ExpectedNoteDetector } from '@/src/practice/detector';
import { useMicStream } from '@/src/audio/mic';
import { connectMidi, listMidiSources, midiSupported } from '@/src/audio/midi';
import { synth, Transport } from '@/src/audio/synth';
import { showActions } from '@/src/components/Sheets';
import { keyRange, PianoKeys } from '@/src/components/PianoKeys';
import { ScoreView } from '@/src/components/score/ScoreView';
import type { ScoreHandle } from '@/src/components/score/types';
import { addSession, setSessionTip } from '@/src/db/sessions';
import { updateSong, useSong, type LevelBest } from '@/src/db/songs';
import { barLength, LEVEL_NAMES, posOf, stepsFor, useLevel } from '@/src/lib/useLevel';
import { formatClock } from '@/src/lib/util';
import { PlayAlongScorer, sectionStars, WaitEngine, weakestRun, type InputKind } from '@/src/practice/engine';
import { keyToPitch } from '@/src/practice/keymap';
import { templateTipLocal } from '@/src/practice/tips';
import { getSettings, useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, Card, Chip, EmptyState, Icon, IconButton, Row, Stars, Text } from '@/src/ui';

type Summary = {
  expected: number;
  hit: number;
  stars: number;
  seconds: number;
  bars: { measure: number; expected: number; hit: number; waitsOver2s: number; wrong: number; meanLateMs: number }[];
  weak: { from: number; to: number } | null;
  score?: number;
  onTime?: number;
  loops?: number;
  cleanPasses?: number;
};

const INPUT_LABEL: Record<InputKind, string> = { mic: 'Mic', midi: 'Keyboard', touch: 'Keys', tap: 'Tap' };

/** PRAC-01 setup and count-in, PRAC-02 wait mode, PRAC-03 MIDI, PRAC-04 loop, PRAC-05 summary, PRAC-07 play-through, ACT-04 first line. */
export default function Practice() {
  // Keep the screen on while practising (a MuseScore reviewer lost the screen mid-practice).
  useEffect(() => {
    void activateKeepAwakeAsync('practice').catch(() => undefined);
    return () => {
      try {
        void Promise.resolve(deactivateKeepAwake('practice')).catch(() => undefined);
      } catch {
        /* not active */
      }
    };
  }, []);
  const { colors } = useTheme();
  const p = useLocalSearchParams<{ id: string; level?: string; mode?: string; hands?: string; tempo?: string; from?: string; to?: string; first?: string; loop?: string }>();
  const song = useSong(p.id);
  const level = (Number(p.level) || song?.currentLevel || 1) as Level;
  const first = p.first === '1';
  const settings = useSettings();
  const [mode, setMode] = useState<'wait' | 'play'>(p.mode === 'play' && !first ? 'play' : 'wait');
  const [hands, setHands] = useState<Hands>((p.hands as Hands) || (level === 1 || first ? 'right' : 'both'));
  const [tempo, setTempo] = useState(Number(p.tempo) || (p.mode === 'play' ? 70 : 100));
  const [input, setInput] = useState<InputKind>(settings.inputDefault);
  const [loop, setLoop] = useState<{ from: number; to: number } | null>(null);
  const [picking, setPicking] = useState<'from' | 'to' | null>(p.loop === 'pick' ? 'from' : null);
  const [pickFrom, setPickFrom] = useState<number | null>(null);
  const [metronome, setMetronome] = useState(false);
  // PRAC-08: the app plays the other hand (with the mic only through headphones).
  const [accompany, setAccompany] = useState(false);
  const [phase, setPhase] = useState<'setup' | 'countin' | 'running' | 'summary'>(first ? 'running' : 'setup');
  const [setupOpen, setSetupOpen] = useState(!first);
  const [stepIdx, setStepIdx] = useState(0);
  const [heard, setHeard] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number | null>(null);
  const [hint, setHint] = useState<0 | 1 | 2>(0);
  const [streak, setStreak] = useState<number | null>(null);
  const [countBeat, setCountBeat] = useState<number | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [tip, setTip] = useState<CoachTipResponse | null>(null);
  const [octave, setOctave] = useState(0);
  const [midiName, setMidiName] = useState<string | null>(null);
  const [loopCount, setLoopCount] = useState(0);
  const score = useRef<ScoreHandle>(null);
  const engine = useRef<WaitEngine | null>(null);
  const scorer = useRef<PlayAlongScorer | null>(null);
  const transport = useRef(new Transport()).current;
  const detector = useRef<ExpectedNoteDetector | null>(null);
  const startedAt = useRef(Date.now());
  const sessionId = useRef<string | null>(null);

  const { score: levelScore, xml } = useLevel(song, level);
  const range = useMemo(() => {
    if (!levelScore) return null;
    if (loop) return loop;
    if (first) return { from: 1, to: Math.min(4, levelScore.measures) };
    const from = Math.max(1, Number(p.from) || 1);
    const to = Math.min(levelScore.measures, Number(p.to) || levelScore.measures);
    return { from, to: Math.max(from, to) };
  }, [levelScore, loop, first, p.from, p.to]);
  const steps = useMemo(() => stepsFor(levelScore, hands, range ?? undefined), [levelScore, hands, range]);
  const current: PracticeStep | null = phase === 'running' && mode === 'wait' ? (steps[stepIdx] ?? null) : null;
  const keys = useMemo(() => keyRange(steps.flatMap((s) => s.pitches)), [steps]);
  const otherSteps = useMemo(() => (hands === 'both' ? [] : stepsFor(levelScore, hands === 'right' ? 'left' : 'right', range ?? undefined)), [levelScore, hands, range]);
  const playOther = (fromAt: number, toAt: number) => {
    if (!accompany || !levelScore) return;
    const spb = 60 / levelScore.bpm;
    for (const o of otherSteps) if (o.at >= fromAt - 1e-6 && o.at < toAt - 1e-6) for (const p of o.pitches) synth.note(p, synth.now() + 0.02 + (o.at - fromAt) * spb, Math.min(1.5, o.dur * spb), 0.5);
  };

  // Landscape for practice on phones (PRAC-01); the web preview stays as it is.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => undefined);
    return () => void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => undefined);
  }, []);

  /* ------------------------------------------------------------ inputs */

  const onNote = useCallback(
    (pitch: number) => {
      if (phase !== 'running') return;
      if (mode === 'play') {
        const r = scorer.current?.noteOn(pitch, transport.beat());
        if (r?.result === 'wrong') flashWrong(pitch);
        else if (r && r.step !== undefined && (r.result === 'on_time' || r.result === 'close')) {
          const st = steps[r.step]!;
          score.current?.mark({ ...posOf(levelScore!, st.at), pitches: [pitch], state: 'hit' });
        }
        return;
      }
      const e = engine.current;
      if (!e) return;
      const before = e.index;
      for (const ev of e.noteOn(pitch, Date.now())) {
        if (ev.type === 'hit') {
          const st = steps[ev.step]!;
          score.current?.mark({ ...posOf(levelScore!, st.at), pitches: [ev.pitch], state: 'hit' });
          setHeard((h) => [...h, ev.pitch]);
        } else if (ev.type === 'wrong') flashWrong(ev.pitch);
        else if (ev.type === 'step') {
          const prev = steps[before];
          if (prev) playOther(prev.at, ev.step > before ? steps[ev.step]!.at : prev.at + prev.dur);
          setStepIdx(ev.step);
          setHeard([]);
          setHint(0);
        } else if (ev.type === 'streak') {
          setStreak(ev.count);
          setTimeout(() => setStreak(null), 1800);
        } else if (ev.type === 'loop') {
          setLoopCount(ev.count);
          score.current?.clearMarks();
        } else if (ev.type === 'done') void finish();
      }
      if (e.index !== before) detector.current?.setExpected(e.current?.pitches ?? []);
    },
    [phase, mode, steps, levelScore], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const onNoteRef = useRef(onNote);
  onNoteRef.current = onNote;

  function flashWrong(pitch: number) {
    setWrong(pitch);
    setTimeout(() => setWrong((w) => (w === pitch ? null : w)), 600);
  }

  // Microphone (PRAC-02): Goertzel on the expected notes only.
  const mic = useMicStream((frame, sr) => {
    if (!detector.current || detector.current.sampleRate !== sr) {
      const sc = getSettings().soundCheck;
      detector.current = new ExpectedNoteDetector({ sampleRate: sr, noiseFloorDb: sc?.noiseFloorDb ?? -70, tuningCents: sc?.tuningCents ?? 0, sensitivity: getSettings().sensitivity });
      detector.current.setExpected(engine.current?.current?.pitches ?? steps.map((s) => s.pitches).flat().slice(0, 1));
    }
    for (const d of detector.current.push(frame)) onNoteRef.current(d.pitch);
  });

  useEffect(() => {
    if (input === 'mic' && (phase === 'running' || phase === 'countin')) void mic.start();
    else mic.stop();
  }, [input, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // MIDI keyboard (PRAC-03): Web MIDI on the web build; CoreMIDI module on phones (planned).
  useEffect(() => {
    if (input !== 'midi' || !midiSupported()) return;
    let off: (() => void) | null = null;
    void listMidiSources()
      .then(async (list) => {
        const src = list.find((s) => s.name === settings.midiSourceName) ?? list[0];
        if (!src) return;
        setMidiName(src.name);
        off = await connectMidi(src.id, (n) => n.on && onNoteRef.current(n.pitch));
      })
      .catch(() => undefined);
    return () => off?.();
  }, [input]); // eslint-disable-line react-hooks/exhaustive-deps

  // Computer keyboard as piano keys (web, iPad keyboards).
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey) return;
      if (e.key === 'z') return setOctave((o) => Math.max(-2, o - 1));
      if (e.key === 'x') return setOctave((o) => Math.min(2, o + 1));
      if (e.key === ' ' && input === 'tap') return skip();
      const pitch = keyToPitch(e.key, octave);
      if (pitch === null) return;
      synth.play(pitch, 0.6);
      onNoteRef.current(pitch);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [octave, input]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hints after 4 s and 8 s without the expected notes.
  useEffect(() => {
    if (phase !== 'running' || mode !== 'wait') return;
    const t = setInterval(() => {
      const e = engine.current;
      if (e) setHint(e.hintLevel(Date.now()));
    }, 300);
    return () => clearInterval(t);
  }, [phase, mode]);

  // Cursor follows the transport in play-along mode.
  const [playStep, setPlayStep] = useState<PracticeStep | null>(null);
  useEffect(() => {
    if (mode !== 'play' || (phase !== 'running' && phase !== 'countin')) return;
    const t = setInterval(() => {
      const b = transport.beat();
      const bar = barLength(levelScore!);
      const start = (range!.from - 1) * bar;
      if (b < start) setCountBeat(Math.floor((b - start) / 1) + levelScore!.timeSig.beats + 1);
      else {
        if (phase === 'countin') setPhase('running');
        setCountBeat(null);
        let idx = -1;
        for (let i = 0; i < steps.length; i++) if (steps[i]!.at <= b + 1e-6) idx = i;
        setPlayStep(idx >= 0 ? steps[idx]! : null);
      }
    }, 40);
    return () => clearInterval(t);
  }, [mode, phase, steps, levelScore, range, transport]);

  /* ------------------------------------------------------------ session */

  const begin = useCallback(() => {
    if (!levelScore || !steps.length) return;
    score.current?.clearMarks();
    setSummary(null);
    setTip(null);
    setStepIdx(0);
    setHeard([]);
    setHint(0);
    setLoopCount(0);
    setSetupOpen(false);
    startedAt.current = Date.now();
    if (mode === 'wait') {
      engine.current = new WaitEngine(steps, { input, loop: !!loop, now: Date.now() });
      detector.current?.setExpected(steps[0]!.pitches);
      setPhase('running');
    } else {
      scorer.current = new PlayAlongScorer(steps, { input, bpm: levelScore.bpm, tempoPct: tempo, latencyMs: settings.latencyMs });
      const bar = barLength(levelScore);
      setPhase('countin');
      // PRAC-01: one bar of count-in; the app's own sound plays the other hand only with headphones (not here).
      transport.start(
        { steps: accompany ? otherSteps : [], bpm: levelScore.bpm, tempoPct: tempo, beatsPerBar: levelScore.timeSig.beats, fromBeat: (range!.from - 1) * bar, toBeat: range!.to * bar, metronome, countInBars: 1, loop: false },
        () => void finish(),
      );
    }
  }, [levelScore, steps, mode, input, loop, tempo, metronome, range, settings.latencyMs, transport, accompany, otherSteps]); // eslint-disable-line react-hooks/exhaustive-deps

  // First line (ACT-04) starts straight away; wait mode needs no count-in.
  const started = useRef(false);
  useEffect(() => {
    if (first && steps.length && !started.current) {
      started.current = true;
      begin();
    }
  }, [first, steps.length, begin]);

  const skip = () => {
    const e = engine.current;
    if (!e || mode !== 'wait') return;
    for (const ev of e.skip(Date.now())) {
      if (ev.type === 'step') {
        setStepIdx(ev.step);
        setHeard([]);
        setHint(0);
      } else if (ev.type === 'loop') setLoopCount(ev.count);
      else if (ev.type === 'done') void finish();
    }
    detector.current?.setExpected(e.current?.pitches ?? []);
  };

  async function finish() {
    if (!song || !levelScore || !range) return;
    transport.stop();
    mic.stop();
    const now = Date.now();
    let s: Summary;
    if (mode === 'wait' && engine.current) {
      const e = engine.current;
      e.stop();
      const sum = e.summary(now);
      s = { ...sum, weak: weakestRun(sum.bars) };
    } else if (scorer.current) {
      const sum = scorer.current.summary((now - startedAt.current) / 1000);
      s = { ...sum, weak: weakestRun(sum.bars), score: sum.score, onTime: sum.onTime };
    } else return;
    setSummary(s);
    setPhase('summary');
    if (s.seconds < 20 && !first && s.expected < 8) return; // very short: no summary record (PRAC-05)
    const prev = song.best[level];
    const sections = { ...(prev?.sections ?? {}), ...sectionStars(s.bars) };
    for (const k of Object.keys(sections)) sections[k] = Math.max(sections[k]!, prev?.sections?.[k] ?? 0);
    const best: LevelBest = { stars: Math.max(prev?.stars ?? 0, s.stars), score: Math.max(prev?.score ?? 0, s.score ?? Math.round((s.hit / Math.max(1, s.expected)) * 100)), sections };
    const allSections = Array.from({ length: Math.ceil(levelScore.measures / 4) }, (_, i) => `${i * 4 + 1}-${i * 4 + 4}`);
    const mastered = allSections.every((k) => (sections[k] ?? 0) >= 2);
    await updateSong(song.id, {
      best: { ...song.best, [level]: best },
      lastPracticedAt: now,
      currentLevel: level,
      masteredLevel: mastered ? Math.max(song.masteredLevel, level) : song.masteredLevel,
      ...(loop ? { loop: { level, ...loop } } : {}),
    });
    sessionId.current = await addSession({
      songId: song.id,
      level,
      mode,
      input,
      hands,
      tempoPct: tempo,
      fromMeasure: range.from,
      toMeasure: range.to,
      startedAt: startedAt.current,
      seconds: s.seconds,
      stars: s.stars,
      accuracy: s.hit / Math.max(1, s.expected),
      notesExpected: s.expected,
      notesHit: s.hit,
      bars: s.bars,
      tip: null,
    });
    if (first) getSettings().set({ firstLineDone: true });
    // Coach line (PRAC-05): the server for sessions over a minute, a local template otherwise.
    const req = { songId: song.serverId ?? song.id, level, mode, input, hands, tempoPct: tempo, minutes: s.seconds / 60, bars: s.bars };
    const local = templateTipLocal(req);
    setTip(local);
    if (s.seconds >= 60) {
      api
        .coachTip(req)
        .then((t) => {
          setTip(t);
          if (sessionId.current) void setSessionTip(sessionId.current, t.tip);
        })
        .catch(() => undefined);
    }
    // Rating prompt after the third 3-star session.
    if (s.stars === 3) {
      const n = getSettings().threeStarSessions + 1;
      getSettings().set({ threeStarSessions: n });
      if (n >= 3 && !getSettings().ratingAsked && Platform.OS !== 'web') {
        getSettings().set({ ratingAsked: true });
        if (await StoreReview.isAvailableAsync().catch(() => false)) void StoreReview.requestReview().catch(() => undefined);
      }
    }
  }

  /* ------------------------------------------------------------ render */

  if (song === undefined) return <ActivityIndicator style={{ flex: 1 }} />;
  if (!song || !levelScore || !xml)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <EmptyState icon="note" title="Nothing to practise yet" actions={<Button title="Back" onPress={() => router.back()} />} />
      </SafeAreaView>
    );

  const close = () => {
    transport.stop();
    mic.stop();
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/song/[id]', params: { id: song.id } });
  };

  const cursorStep = mode === 'wait' ? current : playStep;
  const cursor = cursorStep ? { ...posOf(levelScore, cursorStep.at), expected: mode === 'wait' ? cursorStep.pitches : null } : phase === 'setup' && steps[0] ? { ...posOf(levelScore, steps[0].at), expected: null } : null;
  const nextName = current ? current.pitches.map((x) => noteName(x, levelScore.key, settings.noteNames === 'off' ? 'letters' : settings.noteNames)).join(' ') : '';
  const finger = current ? levelScore.rh.find((e) => Math.abs(e.start - current.at) < 1e-6)?.fingers?.[0] : null;
  const handWord = current ? (current.hands.every((h) => h === 'left') ? 'left hand' : current.hands.every((h) => h === 'right') ? 'right hand' : 'both hands') : '';

  const onTapBar = (m: number) => {
    if (picking === 'from') {
      setPickFrom(m);
      setPicking('to');
    } else if (picking === 'to' && pickFrom !== null) {
      setLoop({ from: Math.min(pickFrom, m), to: Math.max(pickFrom, m) });
      setPicking(null);
    } else if (input === 'tap' || hint === 2) skip();
  };

  const chooseInput = () =>
    showActions(
      [
        { label: 'Microphone', icon: 'mic', onPress: () => setInput('mic') },
        { label: midiSupported() ? 'MIDI keyboard' : 'MIDI keyboard (connect first)', icon: 'piano', onPress: () => (midiSupported() ? setInput('midi') : router.push('/midi')) },
        { label: 'On-screen keys', icon: 'keyboard', onPress: () => setInput('touch') },
        { label: 'Tap to move on', icon: 'tap', onPress: () => setInput('tap') },
      ],
      'How will you play?',
    );

  const firstPaywall = () => {
    if (!getSettings().firstPaywallShown) {
      getSettings().set({ firstPaywallShown: true });
      router.replace({ pathname: '/paywall', params: { context: 'first_song', songTitle: song.title, next: `/song/${song.id}` } });
    } else router.replace({ pathname: '/song/[id]', params: { id: song.id } });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom', 'left', 'right']}>
      {/* PRAC-01 top bar */}
      <Row style={{ paddingHorizontal: space.sm, height: 46 }} gap={6}>
        <IconButton name="close" label="Stop practising" onPress={close} testID="practice-close" />
        <Text variant="heading" numberOfLines={1} style={{ flex: 1 }}>
          {song.title}
        </Text>
        <Badge label={`Level ${level}`} tone="accent" />
        <Chip label={input === 'midi' && midiName ? midiName : INPUT_LABEL[input]} icon={input === 'mic' ? 'mic' : input === 'midi' ? 'piano' : input === 'touch' ? 'keyboard' : 'tap'} onPress={chooseInput} />
      </Row>

      {setupOpen && phase !== 'summary' ? (
        <View style={[styles.setup, { borderColor: colors.line, backgroundColor: colors.surface }]}>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            <Chip label="Wait for me" selected={mode === 'wait'} onPress={() => setMode('wait')} />
            <Chip label="Play along" selected={mode === 'play'} onPress={() => setMode('play')} />
            <View style={{ width: 8 }} />
            {(['right', 'left', 'both'] as Hands[]).map((h) => (
              <Chip key={h} label={h === 'right' ? 'Right' : h === 'left' ? 'Left' : 'Both'} selected={hands === h} onPress={() => setHands(h)} />
            ))}
          </Row>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            <Chip label="−" onPress={() => setTempo((t) => Math.max(40, t - 10))} />
            <Text variant="mono">Tempo {tempo}%</Text>
            <Chip label="+" onPress={() => setTempo((t) => Math.min(120, t + 10))} />
            <Chip label={loop ? `Loop bars ${loop.from}–${loop.to}` : picking ? (picking === 'from' ? 'Tap the first bar' : 'Tap the last bar') : 'Loop a part'} icon="repeat" selected={!!loop || !!picking} onPress={() => (loop ? setLoop(null) : setPicking('from'))} />
            {mode === 'play' ? <Chip label="Metronome" icon="metronome" selected={metronome} onPress={() => setMetronome(!metronome)} /> : null}
            {hands !== 'both' && otherSteps.length ? (
              <Chip label={`Play the ${hands === 'right' ? 'left' : 'right'} hand for me`} icon="headphones" selected={accompany} onPress={() => setAccompany(!accompany)} />
            ) : null}
          </Row>
          {accompany && input === 'mic' ? <Text variant="caption">Connect headphones so Keyleaf hears only you.</Text> : null}
          <Button testID="practice-start" title={mode === 'play' ? 'Start (one bar count-in)' : 'Start'} icon="play" size="md" onPress={begin} disabled={!steps.length || !!picking} />
        </View>
      ) : null}

      <View style={{ flex: 1, backgroundColor: colors.paper }}>
        <ScoreView ref={score} xml={xml} zoom={0.75} cursor={cursor} loop={loop ?? (picking === 'to' && pickFrom ? { from: pickFrom, to: pickFrom } : null)} onTapBar={onTapBar} testID="practice-score" />
        {first && phase === 'running' && stepIdx < 2 ? (
          <View style={[styles.bubble, { backgroundColor: colors.ink }]} pointerEvents="none">
            <Text color={colors.bg} variant="bodyStrong">
              Play the glowing note. Keyleaf waits for you.
            </Text>
          </View>
        ) : null}
        {countBeat !== null && countBeat > 0 ? (
          <View style={styles.count} pointerEvents="none">
            <Text variant="big" style={{ fontSize: 72, lineHeight: 80 }} color={colors.accent}>
              {countBeat}
            </Text>
            <Text variant="bodyStrong">
              Bars {range?.from} to {range?.to} · {hands === 'both' ? 'both hands' : `${hands} hand`} · {tempo}%
            </Text>
          </View>
        ) : null}
        {streak ? (
          <View style={[styles.streak, { backgroundColor: colors.success }]} pointerEvents="none">
            <Text variant="bodyStrong" color="#fff">
              {streak} in a row
            </Text>
          </View>
        ) : null}
        {wrong !== null && input !== 'mic' ? (
          <View style={[styles.streak, { backgroundColor: colors.danger }]} pointerEvents="none">
            <Text variant="bodyStrong" color="#fff">
              You played {pitchLabel(wrong, levelScore.key).replace(/-?\d+$/, '')}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Screen readers (and tests) get the expected notes in words. */}
      <Text testID="practice-expected" accessibilityLiveRegion="polite" style={styles.srOnly} accessibilityLabel={current ? `Next: ${nextName}` : ''}>
        {current ? current.pitches.join(',') : ''}
      </Text>
      {/* Feedback strip: hints (PRAC-02), loop counter (PRAC-04) */}
      {phase === 'running' && mode === 'wait' ? (
        <Row style={{ paddingHorizontal: space.lg, paddingVertical: 6, minHeight: 36 }} gap={space.sm}>
          {hint === 0 ? (
            <Text variant="caption" style={{ flex: 1 }} testID="practice-status">
              {loop ? `Loop ${loopCount + 1} · bars ${loop.from}–${loop.to}` : `Note ${Math.min(stepIdx + 1, steps.length)} of ${steps.length}`}
              {input === 'mic' ? (mic.state === 'on' ? ' · listening' : mic.state === 'denied' ? ' · microphone is off' : mic.state === 'error' ? " · couldn't start the microphone" : '') : ''}
            </Text>
          ) : (
            <Text variant="caption" color={colors.info} style={{ flex: 1, fontWeight: '600' }} testID="practice-hint">
              {hint === 1 ? `Next: ${nextName}, ${handWord}${finger ? `, finger ${finger}` : ''}` : 'Not hearing it? Tap the sheet to move on.'}
            </Text>
          )}
          {hint === 2 && input === 'mic' ? <Chip label="Sound check" onPress={() => router.push('/sound-check')} /> : null}
          {input === 'tap' || hint === 2 ? <Chip label="Move on" icon="chevronRight" onPress={skip} /> : null}
          <Chip label="Stop" icon="stop" onPress={() => void finish()} />
        </Row>
      ) : phase === 'running' || phase === 'countin' ? (
        <Row style={{ paddingHorizontal: space.lg, paddingVertical: 6 }}>
          <Text variant="caption" style={{ flex: 1 }}>
            Play along at {tempo}%
          </Text>
          <Chip label="Stop" icon="stop" onPress={() => void finish()} />
        </Row>
      ) : null}

      {mic.state === 'denied' && input === 'mic' ? (
        <Pressable onPress={() => setInput('touch')} style={[styles.banner, { backgroundColor: colors.goldSoft }]}>
          <Text variant="caption" color={colors.gold}>
            The microphone is off. Allow it in Settings, or tap here to use the on-screen keys.
          </Text>
        </Pressable>
      ) : null}

      {(input === 'touch' || (Platform.OS === 'web' && input !== 'mic')) && phase !== 'summary' ? (
        <View style={{ paddingHorizontal: space.sm, paddingBottom: space.xs }}>
          <PianoKeys
            low={keys.low}
            high={keys.high}
            height={128}
            expected={hint >= 1 && current ? current.pitches : []}
            hit={heard}
            wrong={wrong}
            octaveShift={octave}
            labels={settings.noteNames === 'solfege' ? 'solfege' : 'letters'}
            onPress={(pitch) => {
              synth.play(pitch, 0.6);
              onNote(pitch);
            }}
          />
        </View>
      ) : input === 'mic' && phase === 'running' ? (
        <Row style={{ paddingHorizontal: space.lg, paddingVertical: space.sm }} gap={space.sm}>
          <Icon name="mic" size={16} color={colors.accent} />
          <Text variant="caption" style={{ flex: 1 }}>
            Keyleaf listens for the glowing notes only. Practice audio stays on your phone.
          </Text>
          <Chip label="Move on" onPress={skip} />
        </Row>
      ) : null}

      {phase === 'summary' && summary ? (
        <SummarySheet
          summary={summary}
          first={first}
          input={input}
          tip={tip}
          level={level}
          songTitle={song.title}
          mastered={summary.stars >= 3 && level < 4}
          onLoop={() => {
            if (summary.weak) {
              setLoop(summary.weak);
              setTempo((t) => Math.max(40, Math.min(t, 70) - 10));
            }
            setPhase('setup');
            setSetupOpen(true);
          }}
          onNext={() => {
            const to = range!.to;
            if (to < levelScore.measures) router.setParams({ from: String(to + 1), to: String(Math.min(levelScore.measures, to + 4)), first: '0' });
            setLoop(null);
            setPhase('setup');
            setSetupOpen(true);
          }}
          onLevelUp={() => {
            void updateSong(song.id, { currentLevel: (level + 1) as Level });
            if (first) firstPaywall();
            else router.replace({ pathname: '/song/[id]', params: { id: song.id } });
          }}
          onKeepGoing={() => (first ? firstPaywall() : close())}
        />
      ) : null}
    </SafeAreaView>
  );
}

function SummarySheet({
  summary,
  first,
  input,
  tip,
  level,
  songTitle,
  mastered,
  onLoop,
  onNext,
  onLevelUp,
  onKeepGoing,
}: {
  summary: Summary;
  first: boolean;
  input: InputKind;
  tip: CoachTipResponse | null;
  level: Level;
  songTitle: string;
  mastered: boolean;
  onLoop: () => void;
  onNext: () => void;
  onLevelUp: () => void;
  onKeepGoing: () => void;
}) {
  const { colors } = useTheme();
  const heardWord = input === 'mic' ? 'heard' : 'hit';
  const slowest = [...summary.bars].sort((a, b) => b.waitsOver2s - a.waitsOver2s || b.meanLateMs - a.meanLateMs).slice(0, 2).map((b) => b.measure);
  return (
    <View style={[styles.summary, { backgroundColor: colors.surface, borderColor: colors.line }]} testID="practice-summary">
      <ScrollView contentContainerStyle={{ gap: space.md, padding: space.xl }}>
        {first ? (
          <>
            <Text variant="title">You played the first line of {songTitle}</Text>
            <Row gap={space.lg}>
              <View>
                <Text variant="big" style={{ fontSize: 32, lineHeight: 38 }}>
                  {summary.hit}
                </Text>
                <Text variant="caption">notes played</Text>
              </View>
              <View>
                <Text variant="big" style={{ fontSize: 32, lineHeight: 38 }}>
                  {formatClock(summary.seconds * 1000)}
                </Text>
                <Text variant="caption">time</Text>
              </View>
              <Stars value={summary.stars} size={22} />
            </Row>
            {level < 4 ? <Button testID="try-level-2" title={`Try Level ${level + 1}`} onPress={onLevelUp} /> : null}
            <Button testID="keep-going" title="Keep going" variant="secondary" onPress={onKeepGoing} />
          </>
        ) : (
          <>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="title">{summary.stars === 3 ? 'Clean run' : summary.stars === 2 ? 'Nice work' : 'Good start'}</Text>
              <Stars value={summary.stars} size={22} />
            </Row>
            <Text variant="bodyStrong" testID="summary-notes">
              Notes {heardWord} {summary.hit} of {summary.expected}
              {summary.score !== undefined ? ` · score ${summary.score}` : ''} · {formatClock(summary.seconds * 1000)}
            </Text>
            {summary.loops ? <Text variant="caption">{summary.loops === 1 ? '1 loop' : `${summary.loops} loops`}, {summary.cleanPasses ?? 0} clean</Text> : null}
            <Row gap={4} style={{ flexWrap: 'wrap' }}>
              {summary.bars.map((b) => (
                <View key={b.measure} style={[styles.barCell, { backgroundColor: slowest.includes(b.measure) && (b.waitsOver2s || b.hit < b.expected) ? colors.goldSoft : colors.surface2 }]}>
                  <Text variant="caption" color={slowest.includes(b.measure) && (b.waitsOver2s || b.hit < b.expected) ? colors.gold : colors.muted} style={{ fontWeight: '600' }}>
                    {b.measure}
                  </Text>
                </View>
              ))}
            </Row>
            {tip ? (
              <Card tone="info">
                <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
                  <Icon name="sparkles" size={16} color={colors.info} />
                  <Text style={{ flex: 1 }} testID="coach-tip">
                    {tip.tip}
                  </Text>
                </Row>
              </Card>
            ) : null}
            {summary.weak ? <Button title={`Loop bars ${summary.weak.from}–${summary.weak.to} slowly`} icon="repeat" onPress={onLoop} /> : null}
            {mastered ? <Button title={`Try Level ${level + 1}`} variant={summary.weak ? 'secondary' : 'primary'} onPress={onLevelUp} /> : <Button title="Next section" variant="secondary" onPress={onNext} />}
            <Button title="Done" variant="ghost" onPress={onKeepGoing} />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  setup: { marginHorizontal: space.sm, marginBottom: space.xs, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: space.sm, gap: space.sm },
  bubble: { position: 'absolute', left: space.lg, right: space.lg, bottom: space.md, borderRadius: radius.md, padding: space.md, alignItems: 'center' },
  count: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(251,248,241,0.75)' },
  streak: { position: 'absolute', top: space.md, right: space.md, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 6 },
  banner: { marginHorizontal: space.md, borderRadius: radius.md, padding: space.sm },
  summary: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '78%', borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth },
  srOnly: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
  barCell: { minWidth: 28, height: 26, borderRadius: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
});
