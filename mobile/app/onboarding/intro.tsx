import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, type IconName, Row, Text } from '@/src/ui';

const STEPS = ['demo', 'trust', 'bridge'] as const;

/** ACT-01 slides 2–4: demo of the transformation, privacy facts as trust, then the bridge. */
export default function Intro() {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const next = () => (i < STEPS.length - 1 ? setI(i + 1) : router.push('/onboarding/quiz'));
  return (
    <OnboardingFrame
      progress={(i + 1) / 12}
      onBack={() => (i ? setI(i - 1) : router.back())}
      footer={<Button title={step === 'bridge' ? 'Let’s go' : 'Continue'} onPress={next} />}>
      {step === 'demo' ? <Demo /> : step === 'trust' ? <Trust /> : <Bridge />}
    </OnboardingFrame>
  );
}

function Demo() {
  const { colors } = useTheme();
  const bars = useRef(Array.from({ length: 28 }, () => new Animated.Value(0.2))).current;
  const reveal = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loops = bars.map((b, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(b, { toValue: 0.3 + ((idx * 37) % 70) / 100, duration: 300 + ((idx * 53) % 300), useNativeDriver: true }),
          Animated.timing(b, { toValue: 0.15, duration: 350, useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    Animated.timing(reveal, { toValue: 1, duration: 1400, delay: 900, useNativeDriver: true }).start();
    return () => loops.forEach((l) => l.stop());
  }, [bars, reveal]);
  const items: [IconName, string][] = [
    ['doc', 'Transcript you can tap to replay'],
    ['sparkles', 'Big idea and key points'],
    ['book', 'Every verse, linked and quoted from your Bible'],
    ['cards', 'Flashcards and a six-day plan'],
  ];
  return (
    <View style={{ gap: space.xl }}>
      <Text variant="display">From a sermon to something you keep</Text>
      <View style={[styles.wave, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Row gap={3} style={{ alignItems: 'center', height: 64 }}>
          {bars.map((b, idx) => (
            <Animated.View key={idx} style={{ width: 5, height: 64, borderRadius: 3, backgroundColor: colors.record, transform: [{ scaleY: b }] }} />
          ))}
        </Row>
        <Text variant="caption">Recording · 38:12</Text>
      </View>
      <Animated.View style={{ gap: space.md, opacity: reveal, transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
        {items.map(([icon, text]) => (
          <Row key={text} gap={space.md}>
            <Icon name={icon} size={18} color={colors.accent} />
            <Text>{text}</Text>
          </Row>
        ))}
      </Animated.View>
    </View>
  );
}

function Trust() {
  const { colors } = useTheme();
  const rows: [IconName, string, string][] = [
    ['lock', 'Your notes stay on your phone', 'Nothing is stored on our servers.'],
    ['shield', 'Audio goes to AI only when you ask', 'And it’s deleted after transcription.'],
    ['book', 'Scripture from a real Bible', 'Verses are never written by AI.'],
  ];
  return (
    <View style={{ gap: space.xl }}>
      <Text variant="display">Built to be trusted with your faith</Text>
      {rows.map(([icon, title, body]) => (
        <Row key={title} gap={space.lg} style={{ alignItems: 'flex-start' }}>
          <View style={[styles.trustIcon, { backgroundColor: colors.accentSoft }]}>
            <Icon name={icon} size={20} color={colors.accent} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="heading">{title}</Text>
            <Text muted>{body}</Text>
          </View>
        </Row>
      ))}
    </View>
  );
}

function Bridge() {
  return (
    <View style={{ gap: space.md, flex: 1, justifyContent: 'center' }}>
      <Text variant="display">A few questions to set up your sermon notebook</Text>
      <Text muted style={{ fontSize: 17, lineHeight: 25 }}>
        We use your answers for reminders and your weekly plan. They stay on your phone.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wave: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.sm, alignItems: 'center' },
  trustIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
