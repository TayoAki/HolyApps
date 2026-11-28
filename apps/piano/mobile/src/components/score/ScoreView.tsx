import { forwardRef, useCallback, useMemo, useRef, type ComponentType, type Ref } from 'react';
import { View } from 'react-native';
import { WebView as RNWebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';

type WebViewHandle = { injectJavaScript(js: string): void };
// react-native-webview's class types don't line up with React 19.3's; same component, explicit props.
const WebView = RNWebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebViewHandle> }>;

import { scorePage } from './page';
import type { HostMessage, ScoreHandle, ScoreViewProps } from './types';
import { useScoreBridge } from './useScoreBridge';

/** SONG-02 on iOS and Android: OpenSheetMusicDisplay in a WebView loaded from a local bundle. */
export const ScoreView = forwardRef<ScoreHandle, ScoreViewProps>(function ScoreView(props, ref) {
  const web = useRef<WebViewHandle>(null);
  const post = useCallback((msg: object) => {
    web.current?.injectJavaScript(`window.__kl && window.__kl.receive(${JSON.stringify(msg)}); true;`);
  }, []);
  const { onMessage } = useScoreBridge(props, ref, post);
  const html = useMemo(() => scorePage(props.height !== undefined), [props.height]);
  return (
    <View style={props.height ? { height: props.height } : { flex: 1 }} testID={props.testID}>
      <WebView
        ref={web}
        originWhitelist={['*']}
        source={{ html }}
        onMessage={(e: WebViewMessageEvent) => {
          try {
            onMessage(JSON.parse(e.nativeEvent.data) as HostMessage);
          } catch {
            /* ignore */
          }
        }}
        style={{ backgroundColor: '#FBF8F1' }}
        javaScriptEnabled
        scrollEnabled
        setSupportMultipleWindows={false}
        allowsInlineMediaPlayback
      />
    </View>
  );
});
