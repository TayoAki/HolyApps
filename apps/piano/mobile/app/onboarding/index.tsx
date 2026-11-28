import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ensureAuth } from '@/src/api/client';
import { LEVEL_SAMPLES, MiniStaff } from '@/src/components/MiniStaff';
import { loadPlans } from '@/src/services/purchases';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Text } from '@/src/ui';

/** ACT-01: one promise, one button. The loop shows a waveform turning into a Level 1 staff, then Level 2. */
export default function Welcome() {
  const { colors } = useTheme();
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    void ensureAuth().catch(() => undefined); // anonymous account in the background
    void loadPlans(); // so the paywall renders instantly later
    const loop = Animated.loop(Animated.sequence([Animated.timing(t, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' }), Animated.delay(900), Animated.timing(t, { toValue: 2, duration: 900, useNativeDriver: Platform.OS !== 'web' }), Animated.delay(1100), Animated.timing(t, { toValue: 0, duration: 400, useNativeDriver: Platform.OS !== 'web' })]));
    loop.start();
    return () => loop.stop();
  }, [t]);
  const wave = t.interpolate({ inputRange: [0, 0.6, 2], outputRange: [1, 0, 0] });
  const staff1 = t.interpolate({ inputRange: [0, 0.6, 1, 1.5, 2], outputRange: [0, 0, 1, 0, 0] });
  const staff2 = t.interpolate({ inputRange: [0, 1.4, 2], outputRange: [0, 0, 1] });
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <View style={{ flex: 1, padding: space.xl, justifyContent: 'center', gap: space.xxl }}>
        <View style={[styles.stage, { backgroundColor: colors.paper, borderColor: colors.line }]}>
          <Animated.View style={[styles.layer, { opacity: wave }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, height: 90 }}>
              {Array.from({ length: 34 }, (_, i) => (
                <View key={i} style={{ width: 5, height: 12 + Math.abs(Math.sin(i * 0.7) * 60) + (i % 5) * 4, borderRadius: 3, backgroundColor: colors.accent }} />
              ))}
            </View>
          </Animated.View>
          <Animated.View style={[styles.layer, { opacity: staff1 }]}>
            <MiniStaff treble={LEVEL_SAMPLES[1].treble} names width={230} gap={9} />
          </Animated.View>
          <Animated.View style={[styles.layer, { opacity: staff2 }]}>
            <MiniStaff treble={LEVEL_SAMPLES[2].treble} bass={LEVEL_SAMPLES[2].bass} names width={230} gap={8} />
          </Animated.View>
        </View>
        <View style={{ gap: space.md }}>
          <Text variant="display" testID="welcome-title">
            Any song. Your level. Real sheet music.
          </Text>
          <Text muted>Bring a song you love. Keyleaf writes it for your hands in about a minute.</Text>
        </View>
      </View>
      <View style={{ paddingHorizontal: space.xl, gap: space.sm }}>
        <Button testID="get-started" title="Get started" onPress={() => router.push('/onboarding/level')} />
        <Button title="I already have an account" variant="ghost" onPress={() => router.push('/settings/plan')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  stage: { height: 220, borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  layer: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
