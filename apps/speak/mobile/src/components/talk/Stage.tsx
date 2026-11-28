import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { Portrait } from '@/src/components/common';
import { useVad } from '@/src/talk/engine';
import type { TalkPhase } from '@/src/talk/turnState';
import { useTheme } from '@/src/theme';

const DOTS = 44;

/**
 * TALK-01 / TALK-02: the partner's portrait with a ring that shows state. Listening: the ring
 * breathes with the learner's voice. Pausing: it fills slowly, dot by dot ("Take your time").
 * Thinking: a soft pulse. Speaking: a wave runs around it. Muted: grey.
 */
export function Stage({ characterId, phase, muted, size = 168 }: { characterId: string; phase: TalkPhase; muted: boolean; size?: number }) {
  const { colors } = useTheme();
  const out = useVad((v) => v.out);
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const a = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 2400, easing: Easing.linear, useNativeDriver: false }));
    const p = Animated.loop(Animated.sequence([Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: false }), Animated.timing(pulse, { toValue: 0, duration: 700, useNativeDriver: false })]));
    a.start();
    p.start();
    return () => {
      a.stop();
      p.stop();
    };
  }, [spin, pulse]);

  const listening = phase === 'listening' && !muted;
  const pausing = listening && out?.phase === 'pausing';
  const fillTo = pausing ? Math.round((out?.ringProgress ?? 0) * DOTS) : 0;
  const level = listening && out?.phase === 'speaking' ? out.level : 0;
  const ring = size + 44;
  const r = ring / 2 - 6;

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, phase === 'thinking' ? 1.04 : 1] });
  return (
    <View style={{ width: ring, height: ring, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden>
      {Array.from({ length: DOTS }, (_, i) => {
        const angle = (i / DOTS) * Math.PI * 2 - Math.PI / 2;
        const x = ring / 2 + r * Math.cos(angle) - 3;
        const y = ring / 2 + r * Math.sin(angle) - 3;
        let color = colors.line;
        let dotScale: Animated.AnimatedInterpolation<number> | number = 1;
        if (muted) color = colors.faint;
        else if (pausing) color = i < fillTo ? colors.accent : colors.line;
        else if (listening) {
          color = colors.accent;
          dotScale = 0.8 + level * (0.6 + 0.6 * Math.abs(Math.sin(i * 0.9)));
        } else if (phase === 'partner') {
          color = colors.gold;
          dotScale = spin.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }).interpolate({
            inputRange: [0, 0.25, 0.5, 0.75, 1].map((v) => v),
            outputRange: [0, 1, 0, 1, 0].map((_, k) => 0.7 + 0.8 * Math.abs(Math.sin(i / 4 + k))),
          });
        } else if (phase === 'thinking') color = colors.muted;
        return <Animated.View key={i} style={[styles.dot, { left: x, top: y, backgroundColor: color, opacity: listening && !pausing ? 0.45 + level * 0.55 : 1, transform: [{ scale: dotScale }] }]} />;
      })}
      <Animated.View style={{ transform: [{ scale }], opacity: muted ? 0.5 : 1 }}>
        <Portrait characterId={characterId} size={size} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { position: 'absolute', width: 6, height: 6, borderRadius: 3 },
});
