import { useCallback, useEffect, useImperativeHandle, useRef, type Ref } from 'react';

import type { HostMessage, ScoreHandle, ScoreViewProps } from './types';

/**
 * The app side of the score host protocol (SONG-02): queues messages until the page is ready,
 * reloads on new MusicXML, keeps cursor/loop/selection in sync, and answers SVG requests.
 */
export function useScoreBridge(props: ScoreViewProps, ref: Ref<ScoreHandle> | undefined, post: (msg: object) => void) {
  const ready = useRef(false);
  const queue = useRef<object[]>([]);
  const svgWaiters = useRef<((s: string) => void)[]>([]);
  const rendered = useRef(false);
  const latest = useRef(props);
  latest.current = props;

  const send = useCallback(
    (msg: object) => {
      if (ready.current) post(msg);
      else queue.current.push(msg);
    },
    [post],
  );

  const load = useCallback(() => {
    const p = latest.current;
    if (!p.xml) return;
    rendered.current = false;
    send({ type: 'load', xml: p.xml, zoom: p.zoom ?? 0.8, fingering: p.fingering, lyrics: p.lyrics, chords: p.chords, editMode: !!p.editMode, cursor: p.cursor ?? null });
  }, [send]);

  const onMessage = useCallback(
    (m: HostMessage) => {
      const p = latest.current;
      if (m.type === 'ready') {
        ready.current = true;
        const q = queue.current.splice(0);
        if (!q.some((x) => (x as { type: string }).type === 'load')) load();
        for (const x of q) post(x);
      } else if (m.type === 'rendered') {
        rendered.current = true;
        if (p.loop) post({ type: 'loop', ...p.loop });
        if (p.cursor) post({ type: 'cursor', ...p.cursor, instant: true });
        p.onRendered?.(m);
      } else if (m.type === 'tapBar') p.onTapBar?.(m.measure);
      else if (m.type === 'tapNote') p.onTapNote?.(m);
      else if (m.type === 'svg') svgWaiters.current.splice(0).forEach((w) => w(m.svg));
      else if (m.type === 'error') p.onError?.(m.message);
    },
    [load, post],
  );

  useEffect(() => {
    load();
  }, [props.xml, props.zoom, props.fingering, props.lyrics, props.chords, load]);

  const c = props.cursor;
  useEffect(() => {
    if (!rendered.current) return;
    send(c ? { type: 'cursor', ...c } : { type: 'cursor', measure: 0, beat: 0 });
  }, [c?.measure, c?.beat, JSON.stringify(c?.expected ?? null), send]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!rendered.current) return;
    send(props.loop ? { type: 'loop', ...props.loop } : { type: 'loop', from: 0, to: 0 });
  }, [props.loop?.from, props.loop?.to, send]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    send({ type: 'edit', enabled: !!props.editMode });
  }, [props.editMode, send]);

  const sel = props.selected;
  useEffect(() => {
    send(sel ? { type: 'select', ...sel } : { type: 'select', measure: 0 });
  }, [sel?.measure, sel?.beat, sel?.pitch, send]); // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(
    ref,
    () => ({
      mark: (m) => send({ type: 'mark', ...m }),
      clearMarks: () => send({ type: 'clearMarks' }),
      scrollTo: (measure) => send({ type: 'scrollTo', measure }),
      svg: () =>
        new Promise<string>((resolve) => {
          svgWaiters.current.push(resolve);
          send({ type: 'svg' });
          setTimeout(() => resolve(''), 4000);
        }),
    }),
    [send],
  );

  return { onMessage };
}
