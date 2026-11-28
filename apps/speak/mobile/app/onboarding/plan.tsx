import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { PlayButton } from '@/src/components/common';
import { firstFive } from '@/src/content/catalogue';
import { useT } from '@/src/i18n';
import { formatTime } from '@/src/lib/util';
import { loadPlans } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { phraseUrl } from '@/src/talk/audio';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, ProgressBar, Row, Text } from '@/src/ui';

/**
 * ACT-06 Plan summary: a short loader that ticks off the learner's real answers, with one
 * question mid-way, then "Your plan". Loads the paywall and warms phrase audio meanwhile.
 */
export default function PlanSummary() {
  const { colors } = useTheme();
  const t = useT();
  const s = useSettings();
  const five = useMemo(() => firstFive(s.uiLanguage, s.situations, s.level), [s.uiLanguage, s.situations, s.level]);
  const [ticked, setTicked] = useState(0);
  const [asked, setAsked] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    loadPlans().catch(() => {});
    for (const sc of five.slice(0, 2)) for (const p of sc.keyPhrases.slice(0, 2)) phraseUrl(p.en, 'coral', 0.85).catch(() => {});
  }, [five]);

  useEffect(() => {
    if (done) return;
    if (ticked === 2 && !asked) return; // wait for the mid-way question
    if (ticked >= 4) {
      const tm = setTimeout(() => setDone(true), 500);
      return () => clearTimeout(tm);
    }
    const tm = setTimeout(() => setTicked((n) => n + 1), 700);
    return () => clearTimeout(tm);
  }, [ticked, asked, done]);

  const time = formatTime(s.reminder.hour, s.reminder.minute, s.uiLanguage);
  const items = [
    t('plan.level', { level: s.levelCard === 'a2p' ? 'A2+' : s.level }),
    t('plan.situations', { list: five.map((x) => (x.titleNative || x.title).toLowerCase()).join(', ') }),
    t('plan.speed', { speed: s.speed < 1 ? t('plan.speedSlow') : t('plan.speedNormal') }),
    t('plan.reminder', { time }),
  ];

  if (!done)
    return (
      <OnboardingFrame progress={0.85} back={false}>
        <Text variant="title" style={{ marginTop: space.xl }}>
          {t('plan.loading')}
        </Text>
        <ProgressBar value={(ticked + 1) / 5} />
        <View style={{ gap: space.md }}>
          {items.map((it, i) => (
            <Row key={i} gap={space.md} style={{ alignItems: 'flex-start', opacity: i <= ticked ? 1 : 0.35 }}>
              <Icon name={i < ticked ? 'checkCircle' : 'circle'} size={20} color={i < ticked ? colors.success : colors.faint} />
              <Text style={{ flex: 1 }}>{it}</Text>
            </Row>
          ))}
        </View>
        {ticked === 2 && !asked ? (
          <View style={[styles.question, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Text variant="heading">{t('plan.waitQ')}</Text>
            <Row gap={space.sm}>
              <Button title={t('common.no')} variant="secondary" size="md" style={{ flex: 1 }} onPress={() => (s.set({ wait: 'normal' }), setAsked(true))} />
              <Button title={t('common.yes')} size="md" style={{ flex: 1 }} onPress={() => (s.set({ wait: s.levelCard === 'a2p' ? 'longest' : 'longer' }), setAsked(true))} />
            </Row>
          </View>
        ) : null}
      </OnboardingFrame>
    );

  return (
    <OnboardingFrame back={false} progress={0.95} footer={<Button title={t('common.continue')} onPress={() => router.push('/onboarding/paywall')} />}>
      <Text variant="display" style={{ marginTop: space.lg }}>
        {t('plan.title')}
      </Text>
      <View style={[styles.rows, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <PlanRow icon="talk" label={t('plan.rowPractise')} value={five.slice(0, 3).map((x) => x.titleNative || x.title).join(' · ')} />
        <PlanRow icon="calendar" label={t('plan.rowTime')} value={t('plan.minutesDay', { n: s.dailyMinutes })} />
        <PlanRow icon="bell" label={t('plan.rowRemind')} value={time} />
      </View>
      {s.firstPhrase ? (
        <View style={[styles.phrase, { backgroundColor: colors.goldSoft }]}>
          <Text variant="label" color={colors.gold}>
            {t('plan.learned')}
          </Text>
          <Row gap={space.md}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="caption">{s.firstPhrase.native}</Text>
              <Text variant="large">{s.firstPhrase.en}</Text>
            </View>
            <PlayButton text={s.firstPhrase.en} />
          </Row>
        </View>
      ) : null}
    </OnboardingFrame>
  );
}

function PlanRow({ icon, label, value }: { icon: 'talk' | 'calendar' | 'bell'; label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <Row gap={space.md} style={{ alignItems: 'flex-start', paddingVertical: space.sm }}>
      <Icon name={icon} size={20} color={colors.accent} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="caption">{label}</Text>
        <Text variant="bodyStrong">{value}</Text>
      </View>
    </Row>
  );
}

const styles = StyleSheet.create({
  question: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.md },
  rows: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.xs },
  phrase: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
});
