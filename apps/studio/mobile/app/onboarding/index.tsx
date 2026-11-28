import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Clip } from '@/src/components/Clip';
import { config } from '@/src/config';
import { loadOfferings } from '@/src/services/purchases';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Row, Text } from '@/src/ui';

// Four real previews from our pipeline, and the clip that was rendered from the first one.
const STILLS = [
  require('@/assets/welcome/still-0.jpg'),
  require('@/assets/welcome/still-1.jpg'),
  require('@/assets/welcome/still-2.jpg'),
  require('@/assets/welcome/still-3.jpg'),
];
const CLIP = require('@/assets/welcome/welcome.mp4');

/**
 * ACT-01: four stills appear, a finger picks one, it fills the frame and starts moving.
 * With Reduce Motion on, the grid and the chosen still stay as a static frame.
 */
export default function Welcome() {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const [reduceMotion, setReduceMotion] = useState(false);
  const [phase, setPhase] = useState<'grid' | 'picked' | 'moving'>('grid');
  const appear = useRef(STILLS.map(() => new Animated.Value(0))).current;
  const grow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    void loadOfferings();
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      appear.forEach((a) => a.setValue(1));
      setPhase('picked');
      return;
    }
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      setPhase('grid');
      appear.forEach((a) => a.setValue(0));
      grow.setValue(0);
      Animated.stagger(260, appear.map((a) => Animated.timing(a, { toValue: 1, duration: 380, useNativeDriver: true }))).start(() => {
        if (cancelled) return;
        setTimeout(() => !cancelled && setPhase('picked'), 500);
        setTimeout(() => {
          if (cancelled) return;
          setPhase('moving');
          Animated.timing(grow, { toValue: 1, duration: 450, useNativeDriver: false }).start();
        }, 1300);
        setTimeout(run, 7200);
      });
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [reduceMotion, appear, grow]);

  const gap = 8;
  // Explicit sizes: a 2x2 grid of 9:16 stills in a 9:16 stage that fits above the copy.
  const stageH = Math.max(220, Math.min(430, height - 400));
  const stageW = Math.min(width - space.xl * 2, stageH * (9 / 16));
  const tileW = (stageW - gap) / 2;
  const tileH = (stageH - gap) / 2;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <View style={{ flex: 1, paddingHorizontal: space.xl, paddingTop: space.lg, gap: space.xl }}>
        <View style={{ width: stageW, height: stageH, alignSelf: 'center' }} accessible accessibilityLabel="Four still previews. One is picked and starts to move.">
          {STILLS.map((src, i) => (
            <Animated.View
              key={i}
              style={[
                styles.tile,
                {
                  width: tileW,
                  height: tileH,
                  left: (i % 2) * (tileW + gap),
                  top: Math.floor(i / 2) * (tileH + gap),
                  opacity: appear[i],
                  transform: [{ scale: appear[i]!.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }],
                  borderColor: phase === 'picked' && i === 0 ? colors.accent : 'transparent',
                  borderRadius: radius.md,
                },
              ]}>
              <Image source={src} style={StyleSheet.absoluteFill} contentFit="cover" />
              {phase === 'picked' && i === 0 ? (
                <View style={[styles.check, { backgroundColor: colors.accent }]}>
                  <Text variant="captionStrong" color={colors.onAccent}>
                    ✓
                  </Text>
                </View>
              ) : null}
            </Animated.View>
          ))}
          {phase === 'moving' ? (
            <Animated.View
              style={[
                styles.moving,
                {
                  opacity: grow,
                  transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }],
                },
              ]}>
              <Clip uri={CLIP} style={{ flex: 1 }} />
            </Animated.View>
          ) : null}
        </View>

        <View style={{ gap: space.sm }}>
          <Text variant="hero">Pick the shot.{'\n'}Then make it move.</Text>
          <Text muted style={{ fontSize: 17, lineHeight: 24 }}>
            Free previews first. You only spend video seconds on the one you choose.
          </Text>
        </View>
      </View>
      <View style={{ paddingHorizontal: space.xl, gap: space.xs, paddingBottom: space.sm }}>
        <Button title="Start" onPress={() => router.push('/onboarding/question')} testID="welcome-start" />
        <Button title="I already have an account" variant="ghost" onPress={() => router.push('/signin?from=welcome')} />
        <Row style={{ justifyContent: 'center' }} gap={space.lg}>
          <Text variant="caption" onPress={() => WebBrowser.openBrowserAsync(config.termsUrl)}>
            Terms
          </Text>
          <Text variant="caption">·</Text>
          <Text variant="caption" onPress={() => WebBrowser.openBrowserAsync(config.privacyUrl)}>
            Privacy
          </Text>
        </Row>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tile: { position: 'absolute', overflow: 'hidden', borderWidth: 3 },
  check: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  moving: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
});
