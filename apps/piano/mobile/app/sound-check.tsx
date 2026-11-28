import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { pitchLabel } from '@/src/arranger';
import { useMicStream } from '@/src/audio/mic';
import { estimatePitch, ExpectedNoteDetector, rmsDb, tuningOffset } from '@/src/practice/detector';
import { getSettings, useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Card, IconButton, ProgressBar, Row, Text } from '@/src/ui';

type Step = 'ready' | 'quiet' | 'c' | 'chord' | 'pass' | 'fail';

/** PRAC-06: a 20-second check that sets the noise floor and tuning, and catches bad setups. */
export default function SoundCheck() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ next?: string }>();
  const sensitivity = useSettings((s) => s.sensitivity);
  const set = useSettings((s) => s.set);
  const [step, setStep] = useState<Step>('ready');
  const [level, setLevel] = useState(-90);
  const [heard, setHeard] = useState<string | null>(null);
  const [chordHits, setChordHits] = useState<number[]>([]);
  const ring = useRef<Float32Array>(new Float32Array(8192));
  const noise = useRef<number[]>([]);
  const det = useRef<ExpectedNoteDetector | null>(null);
  const cHits = useRef(0);
  const stepRef = useRef<Step>('ready');
  stepRef.current = step;
  const started = useRef(0);

  const mic = useMicStream((frame, sr) => {
    const r = ring.current;
    r.copyWithin(0, Math.min(frame.length, r.length));
    r.set(frame.subarray(Math.max(0, frame.length - r.length)), r.length - Math.min(frame.length, r.length));
    setLevel(rmsDb(frame));
    const st = stepRef.current;
    if (!det.current || det.current.sampleRate !== sr) det.current = new ExpectedNoteDetector({ sampleRate: sr, noiseFloorDb: -90, sensitivity: getSettings().sensitivity });
    if (st === 'quiet') {
      det.current.push(frame);
      noise.current.push(det.current.measure(60).db);
    } else if (st === 'c') {
      const est = estimatePitch(r, sr);
      if (est && est.db > (det.current.noiseFloorDb + 10)) setHeard(pitchLabel(est.pitch));
      for (const d of det.current.push(frame)) if (d.pitch === 60) cHits.current++;
      if (cHits.current >= 1 && est?.pitch === 60) {
        const cents = tuningOffset(r, sr, 60);
        set({ soundCheck: { noiseFloorDb: det.current.noiseFloorDb, tuningCents: Math.abs(cents) >= 15 ? cents : 0, passedAt: null, lastResult: 'fail' } });
        det.current.tuningCents = Math.abs(cents) >= 15 ? cents : 0;
        det.current.setExpected([60, 64, 67]);
        setStep('chord');
      }
    } else if (st === 'chord') {
      for (const d of det.current.push(frame)) setChordHits((h) => (h.includes(d.pitch) ? h : [...h, d.pitch]));
    }
  });

  // Timeline: 1.2 s of quiet, then middle C, then the chord; 15 s per step before failing.
  useEffect(() => {
    if (step === 'quiet') {
      noise.current = [];
      const t = setTimeout(() => {
        const sorted = [...noise.current].sort((a, b) => a - b);
        const floor = sorted.length ? sorted[Math.floor(sorted.length / 2)]! : -80;
        if (det.current) {
          det.current.noiseFloorDb = Math.max(-95, floor);
          det.current.setExpected([60]);
        }
        cHits.current = 0;
        setStep('c');
      }, 1200);
      return () => clearTimeout(t);
    }
    if (step === 'c' || step === 'chord') {
      started.current = Date.now();
      const t = setTimeout(() => setStep((s) => (s === step ? 'fail' : s)), 15_000);
      return () => clearTimeout(t);
    }
  }, [step]);

  useEffect(() => {
    if (step === 'chord' && chordHits.length >= 2) {
      const sc = getSettings().soundCheck;
      set({ soundCheck: { noiseFloorDb: sc?.noiseFloorDb ?? -70, tuningCents: sc?.tuningCents ?? 0, passedAt: Date.now(), lastResult: 'pass' } });
      setStep('pass');
      mic.stop();
    }
  }, [chordHits, step]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (step === 'fail') {
      mic.stop();
      const sc = getSettings().soundCheck;
      set({ soundCheck: { noiseFloorDb: sc?.noiseFloorDb ?? -70, tuningCents: sc?.tuningCents ?? 0, passedAt: null, lastResult: 'fail' } });
    }
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    setHeard(null);
    setChordHits([]);
    det.current = null;
    if (await mic.start()) setStep('quiet');
  };

  const done = () => (params.next ? router.replace(params.next as never) : router.canGoBack() ? router.back() : router.replace('/'));
  const title = { ready: 'Sound check', quiet: 'Stay quiet for a second', c: 'Play middle C.', chord: 'Play C, E and G together.', pass: 'Sounds good.', fail: "We couldn't hear your piano clearly" }[step];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.md, height: 48 }}>
        <IconButton name="close" label="Close" onPress={done} />
      </Row>
      <View style={{ flex: 1, padding: space.xl, gap: space.lg }}>
        <Text variant="display" testID="soundcheck-title">
          {title}
        </Text>
        {step === 'ready' ? <Text muted>Put your phone on the music stand. Keyleaf listens for 20 seconds to learn your room and your piano. Nothing is recorded.</Text> : null}
        {step === 'pass' ? <Text muted>Keyleaf can hear your piano. Practice will wait for each note.</Text> : null}
        {mic.state === 'denied' ? <Text color={colors.danger}>The microphone is off. Allow it in Settings to use the sound check.</Text> : null}
        {mic.state === 'error' ? <Text color={colors.danger}>We couldn't start the microphone. Close other apps using it and try again.</Text> : null}
        {step === 'quiet' || step === 'c' || step === 'chord' ? (
          <View style={{ gap: space.md }}>
            <ProgressBar value={Math.max(0, Math.min(1, (level + 70) / 60))} color={colors.success} height={10} />
            <Text variant="big" center style={{ fontSize: 64, lineHeight: 72 }} testID="soundcheck-heard">
              {step === 'chord' ? ['C', 'E', 'G'].map((n, i) => (chordHits.includes([60, 64, 67][i]!) ? n : '·')).join(' ') : (heard ?? '–')}
            </Text>
            <Text variant="caption" center>
              {step === 'quiet' ? 'Measuring the room…' : step === 'c' ? 'The note Keyleaf hears' : 'Hold the chord for a moment'}
            </Text>
          </View>
        ) : null}
        {step === 'fail' ? (
          <Card>
            <Text variant="bodyStrong">Try these, in order:</Text>
            <Text variant="caption">1. Put the phone on the music stand, close to the strings or speakers.</Text>
            <Text variant="caption">2. Lift the sustain pedal between notes.</Text>
            <Text variant="caption">3. Quiet the room (TV, fans, other music).</Text>
            <Text variant="caption">4. Does your piano sound out of tune? Keyleaf allows for a little.</Text>
            <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
              <Text variant="caption">Sensitivity</Text>
              <Row gap={space.sm}>
                <Button title="−" size="md" variant="secondary" onPress={() => set({ sensitivity: Math.max(0.5, Math.round((sensitivity - 0.25) * 100) / 100) })} />
                <Text variant="mono">{sensitivity.toFixed(2)}×</Text>
                <Button title="+" size="md" variant="secondary" onPress={() => set({ sensitivity: Math.min(2, Math.round((sensitivity + 0.25) * 100) / 100) })} />
              </Row>
            </Row>
          </Card>
        ) : null}
      </View>
      <View style={{ padding: space.xl, gap: space.sm }}>
        {step === 'ready' ? <Button testID="soundcheck-start" title="Start" icon="mic" onPress={start} /> : null}
        {step === 'fail' ? <Button title="Try again" icon="refresh" onPress={start} /> : null}
        {step === 'pass' || step === 'fail' ? <Button title={step === 'pass' ? 'Done' : 'Skip for now'} variant={step === 'pass' ? 'primary' : 'ghost'} onPress={done} /> : null}
      </View>
    </SafeAreaView>
  );
}
