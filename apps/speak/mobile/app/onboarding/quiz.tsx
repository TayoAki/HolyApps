import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import type { Area } from '@/src/api/contract';
import { OnboardingFrame, OptionCard } from '@/src/components/OnboardingFrame';
import { useT, type StringKey } from '@/src/i18n';
import { defaultSpeed, levelForCard, useSettings, type LevelCard, type TimeInUS } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Chip, Icon, Text, type IconName } from '@/src/ui';

const LEVELS: { card: LevelCard; key: StringKey; bars: number }[] = [
  { card: 'a1', key: 'quiz.level.a1', bars: 1 },
  { card: 'a2', key: 'quiz.level.a2', bars: 2 },
  { card: 'a2p', key: 'quiz.level.a2p', bars: 3 },
  { card: 'b1', key: 'quiz.level.b1', bars: 4 },
];
const US: TimeInUS[] = ['notYet', 'lt1', 'y1to3', 'gt3', 'notUS'];
const SITUATIONS: { area: Area; icon: IconName }[] = [
  { area: 'health', icon: 'health' },
  { area: 'work', icon: 'work' },
  { area: 'home', icon: 'homeArea' },
  { area: 'school', icon: 'school' },
  { area: 'money', icon: 'money' },
  { area: 'food', icon: 'food' },
  { area: 'safety', icon: 'safety' },
  { area: 'phone', icon: 'phone' },
  { area: 'social', icon: 'social' },
];

type Step = 'level' | 'us' | 'situations' | 'upcoming' | 'time' | 'reaction';
const ORDER: Step[] = ['level', 'us', 'situations', 'upcoming', 'time', 'reaction'];

/**
 * ACT-03 Level, situations & daily time. One question per screen, single-select cards that
 * advance on tap, Skip on every question, no gender, age or immigration status.
 */
export default function Quiz() {
  const { colors } = useTheme();
  const t = useT();
  const s = useSettings();
  const [step, setStep] = useState<Step>('level');
  const [upcomingOpen, setUpcomingOpen] = useState(!!s.upcoming);
  const i = ORDER.indexOf(step);
  const next = () => (i < ORDER.length - 1 ? setStep(ORDER[i + 1]!) : router.push('/onboarding/mic'));
  const back = () => (i > 0 ? setStep(ORDER[i - 1]!) : router.back());
  const progress = 0.15 + (i / ORDER.length) * 0.35;
  const skip = <Button title={t('common.skip')} variant="ghost" size="md" onPress={next} />;

  if (step === 'level')
    return (
      <OnboardingFrame progress={progress} onBack={back} footer={skip}>
        <Text variant="title">{t('quiz.level.q')}</Text>
        {LEVELS.map((l) => (
          <View key={l.card} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Bars n={l.bars} />
            <View style={{ flex: 1 }}>
              <OptionCard
                label={t(l.key)}
                selected={s.levelCard === l.card}
                onPress={() => {
                  const level = levelForCard(l.card);
                  // "I get by, but I freeze" gets A2 with more patience.
                  s.set({ levelCard: l.card, level, speed: defaultSpeed(level), wait: l.card === 'a2p' ? 'longer' : 'normal' });
                  setTimeout(next, 150);
                }}
              />
            </View>
          </View>
        ))}
      </OnboardingFrame>
    );

  if (step === 'us')
    return (
      <OnboardingFrame progress={progress} onBack={back} footer={skip}>
        <Text variant="title">{t('quiz.us.q')}</Text>
        {US.map((u) => (
          <OptionCard key={u} label={t(`quiz.us.${u}` as StringKey)} selected={s.timeInUS === u} onPress={() => (s.set({ timeInUS: u }), setTimeout(next, 150))} />
        ))}
      </OnboardingFrame>
    );

  if (step === 'situations') {
    const toggle = (a: Area) => {
      const has = s.situations.includes(a);
      if (!has && s.situations.length >= 3) return;
      s.set({ situations: has ? s.situations.filter((x) => x !== a) : [...s.situations, a] });
    };
    return (
      <OnboardingFrame
        progress={progress}
        onBack={back}
        footer={
          <>
            <Button title={t('quiz.sit.button', { n: s.situations.length })} disabled={!s.situations.length} onPress={next} />
            {skip}
          </>
        }>
        <View style={{ gap: space.xs }}>
          <Text variant="title">{t('quiz.sit.q')}</Text>
          <Text muted>{t('quiz.sit.sub')}</Text>
        </View>
        <View style={styles.chips}>
          {SITUATIONS.map((x) => (
            <Chip key={x.area} label={t(`sit.${x.area}` as StringKey)} icon={x.icon} selected={s.situations.includes(x.area)} onPress={() => toggle(x.area)} />
          ))}
        </View>
      </OnboardingFrame>
    );
  }

  if (step === 'upcoming')
    return (
      <OnboardingFrame progress={progress} onBack={back} footer={upcomingOpen ? <Button title={t('common.continue')} onPress={next} /> : skip}>
        <Text variant="title">{t('quiz.up.q')}</Text>
        <OptionCard label={t('quiz.up.yes')} icon="calendar" selected={upcomingOpen} onPress={() => setUpcomingOpen(true)} />
        {upcomingOpen ? (
          <TextInput
            value={s.upcoming ?? ''}
            onChangeText={(v) => s.set({ upcoming: v })}
            placeholder={t('quiz.up.placeholder')}
            placeholderTextColor={colors.faint}
            multiline
            style={[styles.input, { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.line }]}
          />
        ) : null}
        <OptionCard label={t('quiz.up.no')} selected={false} onPress={() => (s.set({ upcoming: undefined }), setUpcomingOpen(false), next())} />
      </OnboardingFrame>
    );

  if (step === 'time')
    return (
      <OnboardingFrame progress={progress} onBack={back} footer={skip}>
        <View style={{ gap: space.xs }}>
          <Text variant="title">{t('quiz.time.q')}</Text>
          <Text muted>{t('quiz.time.sub')}</Text>
        </View>
        {([3, 5, 10] as const).map((m) => (
          <OptionCard key={m} label={t('quiz.time.opt', { n: m })} icon="calendar" selected={s.dailyMinutes === m} onPress={() => (s.set({ dailyMinutes: m }), setTimeout(next, 150))} />
        ))}
      </OnboardingFrame>
    );

  const first = s.situations[0] ?? 'health';
  return (
    <OnboardingFrame progress={progress} onBack={back} footer={<Button title={t('common.continue')} onPress={next} />}>
      <View style={[styles.reaction, { backgroundColor: colors.accentSoft }]}>
        <Icon name="sparkles" size={26} color={colors.accent} />
        <Text variant="title">{t(`quiz.react.${first}` as StringKey)}</Text>
      </View>
    </OnboardingFrame>
  );
}

function Bars({ n }: { n: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, width: 34 }} accessibilityElementsHidden>
      {[1, 2, 3, 4].map((i) => (
        <View key={i} style={{ width: 4, height: 5 + i * 4, borderRadius: 2, backgroundColor: i <= n ? colors.accent : colors.line }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  input: { minHeight: 96, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: space.md, fontSize: 16, textAlignVertical: 'top' },
  reaction: { borderRadius: radius.xl, padding: space.xl, gap: space.md, marginTop: space.xxl },
});
