import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Image as RNImage, PanResponder, Platform, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, G, Mask, Path, Rect } from 'react-native-svg';

import { ApiError, api, friendlyError } from '@/src/api/client';
import type { EditResponse, QuoteResponse } from '@/src/api/contract';
import { plural } from '@/src/lib/format';
import { refreshMe, useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Chip, IconButton, Row, Text, toast } from '@/src/ui';

type Pt = { x: number; y: number };
type Stroke = { points: Pt[]; size: number; erase: boolean };
const SIZES = { S: 0.03, M: 0.06, L: 0.11 } as const;

const toPath = (pts: Pt[]) => (pts.length ? `M ${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L ')}${pts.length === 1 ? ' l 0.1 0.1' : ''}` : '');

/** Renders the strokes to a transparent PNG at the image's own size (the "markup" the model reads). */
async function maskPng(strokes: Stroke[], w: number, h: number, svg: ComponentRef<typeof Svg> | null): Promise<string> {
  if (Platform.OS === 'web') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of strokes) {
      ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
      ctx.strokeStyle = 'rgba(255,0,0,1)';
      ctx.lineWidth = s.size;
      ctx.beginPath();
      s.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      if (s.points.length === 1) ctx.lineTo(s.points[0]!.x + 0.1, s.points[0]!.y + 0.1);
      ctx.stroke();
    }
    return c.toDataURL('image/png');
  }
  // iOS and Android: react-native-svg renders the hidden full-size mask to a PNG.
  return new Promise((resolve) => (svg as unknown as { toDataURL: (cb: (b64: string) => void, o: { width: number; height: number }) => void }).toDataURL((b64) => resolve(`data:image/png;base64,${b64}`), { width: w, height: h }));
}

/**
 * EDT-01: paint over the part to change, say what goes there (empty removes it), Apply.
 * The result replaces the still with Undo; the original stays in the idea.
 */
export default function BrushEdit() {
  const { colors } = useTheme();
  const { id, url: urlParam } = useLocalSearchParams<{ id: string; url?: string }>();
  const { width, height } = useWindowDimensions();
  const me = useSession((s) => s.me);
  const [url, setUrl] = useState<string | null>(urlParam ?? null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [size, setSize] = useState<keyof typeof SIZES>('M');
  const [erase, setErase] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<EditResponse | null>(null);
  const [showBefore, setShowBefore] = useState(false);
  const box = useRef<ComponentRef<typeof View>>(null);
  const origin = useRef({ x: 0, y: 0 });
  const exportSvg = useRef<ComponentRef<typeof Svg>>(null);
  const strokesRef = useRef<Stroke[]>([]);
  strokesRef.current = strokes;

  useEffect(() => {
    if (!url) api.libraryItem(id).then((d) => setUrl(d.mediaUrl ?? null)).catch((e) => toast(friendlyError(e)));
  }, [id, url]);
  useEffect(() => {
    if (url) RNImage.getSize(url, (w, h) => setNatural({ w, h }), () => setNatural({ w: 720, h: 1280 }));
  }, [url]);
  const previewsNow = me?.balance.previews;
  useEffect(() => {
    api.quote({ kind: 'edit', aspect: '9:16' }).then(setQuote).catch(() => setQuote(null));
  }, [previewsNow]);

  // Fit the image in the space above the controls.
  const nat = natural ?? { w: 9, h: 16 };
  const maxW = Math.min(width, 520) - space.xl * 2;
  const maxH = height - 360;
  const scale = Math.min(maxW / nat.w, maxH / nat.h);
  const dispW = nat.w * scale;
  const dispH = nat.h * scale;
  const brush = SIZES[size] * Math.max(nat.w, nat.h);

  const toImage = (pageX: number, pageY: number): Pt => ({ x: Math.max(0, Math.min(nat.w, (pageX - origin.current.x) / scale)), y: Math.max(0, Math.min(nat.h, (pageY - origin.current.y) / scale)) });
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          box.current?.measureInWindow((x, y) => {
            origin.current = { x, y };
          });
          const p = toImage(e.nativeEvent.pageX, e.nativeEvent.pageY);
          setStrokes((s) => [...s, { points: [p], size: brush, erase }]);
        },
        onPanResponderMove: (e) => {
          const p = toImage(e.nativeEvent.pageX, e.nativeEvent.pageY);
          setStrokes((s) => {
            if (!s.length) return s;
            const last = s[s.length - 1]!;
            return [...s.slice(0, -1), { ...last, points: [...last.points, p] }];
          });
        },
      }),
    [brush, erase, scale, nat.w, nat.h],
  );

  // Where the box is on screen, for turning touches into image pixels.
  const measure = () => box.current?.measureInWindow((x, y) => (origin.current = { x, y }));

  const paint = strokes.filter((s) => !s.erase);
  const erased = strokes.filter((s) => s.erase);
  const painted = paint.length > 0;
  const allFree = quote && quote.uses.free === quote.previews;
  const applyTitle = !quote ? 'Apply' : !quote.enough ? 'Get more previews' : allFree ? 'Apply · Free today' : `Apply · ${plural(quote.previews, 'preview')}`;

  const apply = async () => {
    if (quote && !quote.enough) return router.push('/topup?kind=previews');
    if (!natural || !painted) return;
    setBusy(true);
    try {
      const png = await maskPng(strokesRef.current, natural.w, natural.h, exportSvg.current);
      const res = await api.edit({ assetId: id, op: prompt.trim() ? 'replace' : 'remove', maskPngBase64: png, ...(prompt.trim() ? { prompt: prompt.trim() } : {}) });
      setResult(res);
      void refreshMe();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : friendlyError(e));
    }
    setBusy(false);
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const shown = result && !showBefore ? result.url : url;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Row style={{ paddingHorizontal: space.md, justifyContent: 'space-between' }}>
        <IconButton name="close" label="Close" onPress={close} />
        <Text variant="heading">{result ? 'Edited' : 'Brush edit'}</Text>
        {result ? <IconButton name="undo" label="Undo the edit" onPress={() => { setResult(null); setStrokes([]); }} /> : <IconButton name="undo" label="Undo last stroke" onPress={() => setStrokes((s) => s.slice(0, -1))} />}
      </Row>
      <View style={{ flex: 1, alignItems: 'center', paddingTop: space.sm }}>
        <View ref={box} onLayout={measure} style={{ width: dispW, height: dispH, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surface2 }} testID="edit-canvas">
          {shown ? <Image source={{ uri: shown }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
          {!result ? (
            <Svg width={dispW} height={dispH} viewBox={`0 0 ${nat.w} ${nat.h}`} style={StyleSheet.absoluteFill} pointerEvents="none">
              <Defs>
                <Mask id="erase" x="0" y="0" width={nat.w} height={nat.h} maskUnits="userSpaceOnUse">
                  <Rect x="0" y="0" width={nat.w} height={nat.h} fill="white" />
                  {erased.map((s, i) => (
                    <Path key={i} d={toPath(s.points)} stroke="black" strokeWidth={s.size} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  ))}
                </Mask>
              </Defs>
              <G mask="url(#erase)" opacity={0.55}>
                {paint.map((s, i) => (
                  <Path key={i} d={toPath(s.points)} stroke="#FF2D2D" strokeWidth={s.size} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                ))}
              </G>
            </Svg>
          ) : null}
          {/* A transparent layer owns the gesture, so the browser never starts dragging the image. */}
          {!result ? <View style={[StyleSheet.absoluteFill, Platform.OS === 'web' ? ({ cursor: 'crosshair', touchAction: 'none', userSelect: 'none' } as object) : null]} {...pan.panHandlers} accessibilityLabel="Paint over the part to change" /> : null}
        </View>
        {/* Full-size, fully opaque copy of the mask, rendered off screen for the PNG on iOS and Android. */}
        {Platform.OS !== 'web' && natural && !result ? (
          <View style={{ position: 'absolute', left: -10000, top: 0 }} pointerEvents="none">
            <Svg ref={exportSvg} width={natural.w} height={natural.h} viewBox={`0 0 ${natural.w} ${natural.h}`}>
              <Defs>
                <Mask id="erase2" x="0" y="0" width={natural.w} height={natural.h} maskUnits="userSpaceOnUse">
                  <Rect x="0" y="0" width={natural.w} height={natural.h} fill="white" />
                  {erased.map((s, i) => <Path key={i} d={toPath(s.points)} stroke="black" strokeWidth={s.size} strokeLinecap="round" fill="none" />)}
                </Mask>
              </Defs>
              <G mask="url(#erase2)">{paint.map((s, i) => <Path key={i} d={toPath(s.points)} stroke="#FF0000" strokeWidth={s.size} strokeLinecap="round" fill="none" />)}</G>
            </Svg>
          </View>
        ) : null}
      </View>

      <View style={{ paddingHorizontal: space.xl, gap: space.sm, paddingTop: space.sm }}>
        {result ? (
          <>
            <Row gap={space.sm}>
              <Chip label={showBefore ? 'Showing the original' : 'Show the original'} selected={showBefore} onPress={() => setShowBefore(!showBefore)} />
            </Row>
            <Text variant="caption">The original stays in the idea. {plural(result.chargedPreviews, 'preview')} used.</Text>
            <Button
              title="Make it move"
              icon="play"
              onPress={() => {
                useSettings.getState().setDraft({ mode: 'animate', source: { assetId: result.assetId, url: result.url, role: 'start' } });
                router.navigate('/');
              }}
              testID="edit-animate"
            />
            <Button title="Done" variant="secondary" onPress={close} />
          </>
        ) : (
          <>
            <Row gap={space.xs} style={{ flexWrap: 'wrap' }}>
              {(Object.keys(SIZES) as (keyof typeof SIZES)[]).map((k) => (
                <Chip key={k} label={k === 'S' ? 'Small' : k === 'M' ? 'Medium' : 'Large'} selected={size === k} onPress={() => setSize(k)} />
              ))}
              <Chip icon="eraser" label="Erase" selected={erase} onPress={() => setErase(!erase)} />
              <Chip icon="refresh" label="Clear" onPress={() => setStrokes([])} />
            </Row>
            <TextInput
              value={prompt}
              onChangeText={setPrompt}
              placeholder="What should go here? Leave empty to remove it."
              placeholderTextColor={colors.faint}
              style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]}
              testID="edit-prompt"
            />
            <Button title={applyTitle} disabled={!painted || !natural} loading={busy} onPress={apply} testID="edit-apply" />
            <Text variant="caption" center>
              {painted ? 'Refunded if it does not come out.' : 'Paint over the part you want to change.'}
            </Text>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 15 },
});
