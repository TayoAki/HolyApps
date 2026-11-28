import { createElement, forwardRef, useCallback, useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';

import { scorePage } from './page';
import type { HostMessage, ScoreHandle, ScoreViewProps } from './types';
import { useScoreBridge } from './useScoreBridge';

/** SONG-02 on web: the same renderer page in an iframe, talking over postMessage. */
export const ScoreView = forwardRef<ScoreHandle, ScoreViewProps>(function ScoreView(props, ref) {
  const frame = useRef<HTMLIFrameElement | null>(null);
  const post = useCallback((msg: object) => {
    frame.current?.contentWindow?.postMessage({ __keyleafToHost: true, msg }, '*');
  }, []);
  const { onMessage } = useScoreBridge(props, ref, post);
  const handler = useRef(onMessage);
  handler.current = onMessage;
  useEffect(() => {
    const listen = (ev: MessageEvent) => {
      if (ev.source !== frame.current?.contentWindow) return;
      const d = ev.data as { __keyleaf?: boolean; msg?: HostMessage };
      if (d && d.__keyleaf && d.msg) handler.current(d.msg);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, []);
  const html = useMemo(() => scorePage(props.height !== undefined), [props.height]);
  return (
    <View style={props.height ? { height: props.height } : { flex: 1 }} testID={props.testID}>
      {createElement('iframe', {
        ref: frame,
        srcDoc: html,
        title: 'Sheet music',
        'data-testid': 'score-frame',
        style: { border: 0, width: '100%', height: '100%', background: '#FBF8F1', display: 'block' },
      })}
    </View>
  );
});
