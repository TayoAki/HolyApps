import { useAudioRecorder } from 'expo-audio';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import type { DrillCheckResponse } from '@/src/api/contract';
import { api, friendlyError } from '@/src/api/client';
import { useT } from '@/src/i18n';
import { conversationAudioMode, TURN_RECORDING } from '@/src/talk/audio';
import { radius, space, useTheme } from '@/src/theme';
import { Icon, Text } from '@/src/ui';

/**
 * PRAC-02 / PRAC-03: hold to speak, release to check. The server transcribes without the
 * target (no bias), then marks each word heard or not. A label, never a percentage.
 */
export function SpeakCheck({ target, onResult }: { target: string; onResult: (r: DrillCheckResponse | null, error?: string) => void }) {
  const { colors } = useTheme();
  const t = useT();
  const recorder = useAudioRecorder(TURN_RECORDING);
  const [state, setState] = useState<'idle' | 'recording' | 'checking'>('idle');
  const started = useRef(0);

  const down = async () => {
    if (state !== 'idle') return;
    try {
      await conversationAudioMode();
      await recorder.prepareToRecordAsync();
      recorder.record();
      started.current = Date.now();
      setState('recording');
    } catch {
      onResult(null, t('conv.micOff'));
    }
  };
  const up = async () => {
    if (state !== 'recording') return;
    setState('checking');
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri || Date.now() - started.current < 300) {
        setState('idle');
        return;
      }
      const r = await api.drillCheck(uri, target);
      onResult(r);
    } catch (e) {
      onResult(null, friendlyError(e));
    } finally {
      setState('idle');
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('rev.hold')}
      onPressIn={down}
      onPressOut={up}
      style={[styles.btn, { backgroundColor: state === 'recording' ? colors.accent : colors.ink }]}>
      {state === 'checking' ? <ActivityIndicator color={colors.bg} /> : <Icon name="mic" size={24} color={state === 'recording' ? colors.onAccent : colors.bg} />}
      <Text variant="bodyStrong" color={state === 'recording' ? colors.onAccent : colors.bg}>
        {state === 'checking' ? t('rev.checking') : state === 'recording' ? t('rev.release') : t('rev.hold')}
      </Text>
    </Pressable>
  );
}

/** "We heard: …" with heard words dark and missing ones grey and underlined. */
export function DrillResult({ r }: { r: DrillCheckResponse }) {
  const { colors } = useTheme();
  const t = useT();
  const tone = r.label === 'clear' ? colors.success : r.label === 'almost' ? colors.gold : colors.record;
  return (
    <View style={[styles.result, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Text variant="label" color={tone}>
        {r.label === 'clear' ? t('rev.clear') : r.label === 'almost' ? t('rev.almost') : t('rev.tryAgain')}
      </Text>
      <Text style={{ fontSize: 20, lineHeight: 30 }}>
        {r.words
          .filter((w) => w.status !== 'extra')
          .map((w, i) => (
            <Text
              key={i}
              style={{ fontSize: 20, lineHeight: 30, color: w.status === 'ok' ? colors.ink : colors.faint, textDecorationLine: w.status === 'ok' ? 'none' : 'underline', fontWeight: w.status === 'ok' ? '600' : '400' }}>
              {w.text}{' '}
            </Text>
          ))}
      </Text>
      <Text variant="caption">
        {t('rev.weHeard')} {r.heard ? `“${r.heard}”` : '…'}
      </Text>
      {r.tipNative ? (
        <Text variant="caption" color={colors.accent}>
          {r.tipNative}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, borderRadius: radius.pill, paddingVertical: 20 },
  result: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.sm },
});
