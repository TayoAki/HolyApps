import { useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';

import { useTheme } from '@/src/theme';

/**
 * ADD-05: waveform with a selected window. Drag the window to move it, the handles to resize it.
 * Values are seconds.
 */
export function Waveform({
  peaks,
  duration,
  start,
  end,
  onChange,
  minLen = 10,
  maxLen = 600,
  playhead = null,
  height = 96,
}: {
  peaks: number[];
  duration: number;
  start: number;
  end: number;
  onChange: (start: number, end: number) => void;
  minLen?: number;
  maxLen?: number;
  playhead?: number | null;
  height?: number;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const drag = useRef<{ mode: 'move' | 'left' | 'right'; s: number; e: number } | null>(null);
  const live = useRef({ start, end, width, duration });
  live.current = { start, end, width, duration };

  const toSec = (dx: number) => (dx / Math.max(1, live.current.width)) * live.current.duration;

  const responder = (mode: 'move' | 'left' | 'right') =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        drag.current = { mode, s: live.current.start, e: live.current.end };
      },
      onPanResponderMove: (_e, g) => {
        const d = drag.current;
        if (!d) return;
        const dur = live.current.duration;
        const delta = toSec(g.dx);
        let s = d.s;
        let e = d.e;
        if (d.mode === 'move') {
          const len = d.e - d.s;
          s = Math.max(0, Math.min(dur - len, d.s + delta));
          e = s + len;
        } else if (d.mode === 'left') s = Math.max(0, Math.min(d.e - minLen, Math.max(d.e - maxLen, d.s + delta)));
        else e = Math.min(dur, Math.max(d.s + minLen, Math.min(d.s + maxLen, d.e + delta)));
        onChange(Math.round(s * 10) / 10, Math.round(e * 10) / 10);
      },
      onPanResponderRelease: () => {
        drag.current = null;
      },
    });
  const moveR = useRef(responder('move')).current;
  const leftR = useRef(responder('left')).current;
  const rightR = useRef(responder('right')).current;

  const x = (sec: number) => (duration > 0 ? (sec / duration) * width : 0);
  const barW = width / Math.max(1, peaks.length);
  return (
    <View style={{ height, justifyContent: 'center' }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityLabel="Waveform with the selected part">
      <View style={StyleSheet.absoluteFill}>
        {peaks.map((p, i) => {
          const sec = ((i + 0.5) / peaks.length) * duration;
          const inside = sec >= start && sec <= end;
          const h = Math.max(3, p * (height - 16));
          return <View key={i} style={{ position: 'absolute', left: i * barW + barW * 0.2, width: Math.max(1, barW * 0.6), height: h, top: (height - h) / 2, borderRadius: 2, backgroundColor: inside ? colors.accent : colors.faint, opacity: inside ? 1 : 0.5 }} />;
        })}
      </View>
      {width > 0 ? (
        <>
          <View {...moveR.panHandlers} style={[styles.window, { left: x(start), width: Math.max(8, x(end) - x(start)), height, borderColor: colors.accent, backgroundColor: colors.accentSoft + '55' }]} />
          <View {...leftR.panHandlers} style={[styles.handle, { left: x(start) - 14, height }]} accessibilityLabel="Start handle">
            <View style={[styles.grip, { backgroundColor: colors.accent }]} />
          </View>
          <View {...rightR.panHandlers} style={[styles.handle, { left: x(end) - 14, height }]} accessibilityLabel="End handle">
            <View style={[styles.grip, { backgroundColor: colors.accent }]} />
          </View>
          {playhead !== null ? <View style={{ position: 'absolute', left: x(playhead), top: 0, width: 2, height, backgroundColor: colors.ink }} /> : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  window: { position: 'absolute', top: 0, borderWidth: 2, borderRadius: 8 },
  handle: { position: 'absolute', top: 0, width: 28, alignItems: 'center', justifyContent: 'center' },
  grip: { width: 8, height: 36, borderRadius: 4 },
});
