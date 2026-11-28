import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync, useAudioRecorder } from 'expo-audio';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { useT } from '@/src/i18n';
import { useSettings } from '@/src/store/settings';
import { conversationAudioMode, TURN_RECORDING } from '@/src/talk/audio';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, Row, Text } from '@/src/ui';

type Stage = 'prime' | 'denied' | 'check';

/**
 * ACT-04 Microphone priming and denied recovery. Asked here, before any session exists, so no
 * turn is ever sent while the system dialog is up. Then a short "Say hello" level check.
 */
export default function MicPriming() {
  const { colors } = useTheme();
  const t = useT();
  const [stage, setStage] = useState<Stage>('prime');
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState(false);
  const [silent, setSilent] = useState(false);
  const recorder = useAudioRecorder(TURN_RECORDING);
  const running = useRef(false);

  useEffect(() => {
    getRecordingPermissionsAsync()
      .then((p) => {
        if (p.granted) setStage('check');
        else if (!p.canAskAgain) setStage('denied');
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (stage !== 'check') return;
    let timer: ReturnType<typeof setInterval> | null = null;
    let quietTimer: ReturnType<typeof setTimeout> | null = null;
    (async () => {
      try {
        await conversationAudioMode();
        await recorder.prepareToRecordAsync();
        recorder.record();
        running.current = true;
        const started = Date.now();
        quietTimer = setTimeout(() => setSilent(true), 5000);
        timer = setInterval(() => {
          const db = recorder.getStatus().metering ?? -160;
          const v = Math.max(0, Math.min(1, (db + 60) / 45));
          setLevel(v);
          if (db > -38 && Date.now() - started > 300) {
            setHeard(true);
            setSilent(false);
            if (quietTimer) clearTimeout(quietTimer);
          }
        }, 100);
      } catch {
        setSilent(true);
      }
    })();
    return () => {
      if (timer) clearInterval(timer);
      if (quietTimer) clearTimeout(quietTimer);
      if (running.current) {
        running.current = false;
        recorder.stop().catch(() => {});
      }
    };
  }, [stage, recorder]);

  const allow = async () => {
    const p = await requestRecordingPermissionsAsync().catch(() => null);
    setStage(p?.granted ? 'check' : 'denied');
  };

  const next = () => router.push('/onboarding/first');

  if (stage === 'denied')
    return (
      <OnboardingFrame
        progress={0.55}
        footer={
          <>
            {Platform.OS !== 'web' ? <Button title={t('mic.openSettings')} onPress={() => Linking.openSettings()} /> : null}
            <Button
              title={t('mic.typeInstead')}
              variant="secondary"
              onPress={() => {
                useSettings.getState().set({ inputMode: 'hold' });
                next();
              }}
            />
          </>
        }>
        <View style={[styles.hero, { backgroundColor: colors.recordSoft }]}>
          <Icon name="micOff" size={34} color={colors.record} />
        </View>
        <Text variant="title">{t('mic.deniedTitle')}</Text>
        <Text muted>{t('mic.deniedBody')}</Text>
      </OnboardingFrame>
    );

  if (stage === 'check')
    return (
      <OnboardingFrame progress={0.6} footer={<Button title={t('common.continue')} onPress={next} variant={heard ? 'primary' : 'secondary'} />}>
        <Text variant="title">{t('mic.checkTitle')}</Text>
        <Text muted>{t('mic.checkSub')}</Text>
        <View style={[styles.meterWrap, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Icon name="mic" size={28} color={heard ? colors.success : colors.accent} />
          <View style={styles.bars}>
            {Array.from({ length: 16 }, (_, i) => (
              <View key={i} style={{ flex: 1, borderRadius: 3, height: 8 + 40 * Math.max(0.08, level * (0.6 + 0.4 * Math.sin(i * 1.7 + level * 6) ** 2)), backgroundColor: i / 16 < level ? colors.accent : colors.line }} />
            ))}
          </View>
        </View>
        {heard ? (
          <Row gap={8}>
            <Icon name="checkCircle" size={20} color={colors.success} />
            <Text color={colors.success} style={{ fontWeight: '600' }}>
              {t('mic.checkHeard')}
            </Text>
          </Row>
        ) : silent ? (
          <Text color={colors.gold}>{t('mic.checkNone')}</Text>
        ) : null}
      </OnboardingFrame>
    );

  return (
    <OnboardingFrame progress={0.55} footer={<Button title={t('mic.allow')} icon="mic" onPress={allow} />}>
      <View style={[styles.hero, { backgroundColor: colors.accentSoft }]}>
        <Icon name="mic" size={34} color={colors.accent} />
      </View>
      <Text variant="title">{t('mic.title')}</Text>
      <View style={{ gap: space.lg, marginTop: space.sm }}>
        <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
          <Icon name="shield" size={20} color={colors.accent} />
          <Text style={{ flex: 1 }}>{t('mic.row1')}</Text>
        </Row>
        <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
          <Icon name="trash" size={20} color={colors.accent} />
          <Text style={{ flex: 1 }}>{t('mic.row2')}</Text>
        </Row>
      </View>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  hero: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginTop: space.xl },
  meterWrap: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: space.xl, gap: space.lg, alignItems: 'center', marginTop: space.lg },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 56, alignSelf: 'stretch' },
});
