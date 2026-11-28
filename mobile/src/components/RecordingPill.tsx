import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatClock } from '@/src/lib/util';
import { recorder, useRecording } from '@/src/services/recorder';
import { radius, space, useTheme } from '@/src/theme';
import { Icon, Text } from '@/src/ui';

/**
 * Floating recording indicator shown on every screen while a sermon records (CAP-03),
 * like Beside's floating pill and Granola's pinned bar. Tap to return; Mark without leaving.
 */
export function RecordingPill() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const status = useRecording((s) => s.status);
  const elapsed = useRecording((s) => s.elapsedMs);
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (status !== 'recording') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.3, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [status, pulse]);

  if (status === 'idle' || status === 'starting' || pathname === '/record') return null;
  const onTabs = ['/', '/notes', '/bible', '/me'].includes(pathname);

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: (onTabs ? 92 : 24) + insets.bottom }]}>
      <View style={[styles.pill, { backgroundColor: colors.ink }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Recording ${formatClock(elapsed)}. Open recorder`}
          onPress={() => router.push('/record')}
          style={styles.main}>
          <Animated.View style={[styles.dot, { backgroundColor: status === 'paused' ? colors.faint : colors.record, opacity: status === 'paused' ? 1 : pulse }]} />
          <Text variant="mono" color={colors.bg} style={{ fontWeight: '600' }}>
            {status === 'paused' ? 'Paused · ' : ''}
            {formatClock(elapsed)}
          </Text>
        </Pressable>
        {status === 'recording' ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Mark this moment" onPress={() => recorder.mark()} style={[styles.mark, { backgroundColor: colors.accent }]}>
            <Icon name="bookmark" size={14} color={colors.onAccent} />
            <Text variant="caption" color={colors.onAccent} style={{ fontWeight: '700' }}>
              Mark
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', right: space.lg, left: space.lg, alignItems: 'flex-end' },
  pill: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill, padding: 6, paddingLeft: 14, gap: space.sm, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  main: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  mark: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8 },
});
