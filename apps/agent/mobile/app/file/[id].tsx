import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import type { DeckTheme, DocBlock, DocJson, FileResponse, SheetView, Source, TableJson } from '@/src/api/contract';
import { showActions } from '@/src/components/Sheets';
import { useT } from '@/src/i18n';
import { bytes, shortDate } from '@/src/lib/format';
import { openExternally, openUrl } from '@/src/services/share';
import { useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Button, EmptyState, Icon, IconButton, Row, Segmented, Text, toast } from '@/src/ui';
import { Sheet } from '@/src/ui/sheet';

/** OUT-02 viewer, with OUT-03 (tables), OUT-04 (decks) and OUT-05 (report with sources). */
export default function FileViewer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { t, locale } = useT();
  const [file, setFile] = useState<FileResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'report' | 'pages'>('pages');
  const [info, setInfo] = useState(false);

  useEffect(() => {
    api
      .file(id)
      .then((f) => {
        setFile(f);
        if (f.doc && (f.doc.sources?.length || f.file.kind === 'md')) setMode('report');
      })
      .catch((e) => setError(friendlyError(e)));
  }, [id]);

  const close = () => {
    // ACT-07: the first time a delivered file is closed, a dismissable paywall (Free users only).
    const s = useSettings.getState();
    const plan = useSession.getState().me?.plan ?? 'free';
    if (file?.file.origin === 'output' && !s.paywallAfterFirstFile && plan === 'free') {
      s.set({ paywallAfterFirstFile: true });
      router.replace({ pathname: '/paywall', params: { reason: 'first' } });
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  if (!file) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <Row style={{ padding: space.md }}>
          <IconButton name="chevronLeft" label={t('common.back')} onPress={close} />
        </Row>
        {error ? <EmptyState icon="warning" title={t('viewer.loadFailed')} body={error} /> : <EmptyState icon="doc" title={t('common.loading')} />}
      </SafeAreaView>
    );
  }
  const f = file.file;
  const isDoc = !!file.doc;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.md, paddingVertical: space.sm }}>
        <IconButton name="chevronLeft" label={t('common.back')} onPress={close} />
        <Pressable onPress={() => setInfo(true)} accessibilityRole="button" accessibilityLabel={t('viewer.info')} style={{ flex: 1, alignItems: 'center' }}>
          <Row gap={4}>
            <Text variant="heading" numberOfLines={1} style={{ flexShrink: 1 }}>
              {f.name}
            </Text>
            <Icon name="chevronDown" size={12} color={colors.muted} />
          </Row>
          {f.runVersion && f.runVersion > 1 ? <Text variant="caption">{t('task.result.version', { n: f.runVersion })}</Text> : null}
        </Pressable>
        <IconButton name="share" label={t('common.share')} onPress={() => router.push({ pathname: '/share/[id]', params: { id: f.id } })} />
      </Row>
      {isDoc && file.pages.length && f.kind !== 'md' ? (
        <View style={{ paddingHorizontal: space.xl, paddingBottom: space.sm, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
          <Segmented options={[{ value: 'report', label: t('viewer.report') }, { value: 'pages', label: t('viewer.pages') }]} value={mode} onChange={setMode} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        {f.kind === 'xlsx' || f.kind === 'csv' ? (
          file.table ? <TableView table={file.table} file={file} /> : <Pages file={file} />
        ) : f.kind === 'pptx' && file.deck ? (
          <DeckView file={file} onChange={setFile} />
        ) : isDoc && mode === 'report' ? (
          <DocView doc={file.doc!} markdown={file.markdown} createdAt={f.createdAt} />
        ) : (
          <Pages file={file} />
        )}
      </View>
      {f.kind === 'docx' && mode === 'pages' ? (
        <Text variant="caption" center style={{ paddingVertical: 4 }}>
          {t('viewer.docxNote')}
        </Text>
      ) : null}
      <Row style={[styles.bar, { borderTopColor: colors.line }]}>
        <Button title={t('common.share')} icon="share" size="md" onPress={() => router.push({ pathname: '/share/[id]', params: { id: f.id } })} style={{ flex: 1 }} />
        {f.taskId && f.origin === 'output' ? (
          <Button title={t('task.result.askChanges')} icon="pencil" size="md" variant="secondary" onPress={() => router.push({ pathname: '/plan', params: { taskId: f.taskId!, prompt: '' } })} style={{ flex: 1 }} />
        ) : null}
        <IconButton
          name="more"
          label={t('common.more')}
          filled
          onPress={() =>
            showActions([
              { label: t('viewer.openOriginal'), icon: 'external', onPress: () => void openExternally(file.url) },
              ...(file.markdown ? [{ label: t('viewer.copyAll'), icon: 'copy' as const, onPress: () => Clipboard.setStringAsync(file.markdown!).then(() => toast(t('viewer.copiedAll'))) }] : []),
              { label: t('viewer.info'), icon: 'info', onPress: () => setInfo(true) },
            ])
          }
        />
      </Row>
      <Sheet visible={info} onClose={() => setInfo(false)} title={t('viewer.info')}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text muted>{t('viewer.size')}</Text>
          <Text>{bytes(f.size)}</Text>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text muted>{t('viewer.created')}</Text>
          <Text>{shortDate(f.createdAt, locale)}</Text>
        </Row>
        {file.versions.length > 1 ? (
          <View style={{ gap: space.sm }}>
            <Text variant="label">{t('viewer.versions')}</Text>
            {[...file.versions].sort((a, b) => b.runVersion - a.runVersion).map((v) => (
              <Pressable key={v.id} onPress={() => (setInfo(false), router.replace({ pathname: '/file/[id]', params: { id: v.id } }))} style={[styles.version, { borderColor: v.id === f.id ? colors.accent : colors.line }]}>
                <Text variant="bodyStrong">{t('task.result.version', { n: v.runVersion })}</Text>
                <Text variant="caption">{shortDate(v.createdAt, locale)}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </Sheet>
    </SafeAreaView>
  );
}

/** The real file's pages as images, with a "1 of 4" pill and tap to zoom. */
function Pages({ file }: { file: FileResponse }) {
  const { colors } = useTheme();
  const { t } = useT();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState<string | null>(null);
  const w = Math.min(width, 720) - space.xl * 2;
  const ratio = file.file.kind === 'pptx' ? 9 / 16 : 792 / 612;
  const h = w * ratio + space.md;
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.min(file.pages.length, Math.max(1, Math.round(e.nativeEvent.contentOffset.y / h) + 1)));
  if (!file.pages.length) return <EmptyState icon="doc" title={file.file.name} actions={<Button title={t('viewer.openOriginal')} variant="secondary" onPress={() => openExternally(file.url)} />} />;
  return (
    <View style={{ flex: 1 }}>
      <ScrollView onScroll={onScroll} scrollEventThrottle={64} contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.md, alignItems: 'center' }} maximumZoomScale={3} minimumZoomScale={1}>
        {file.pages.map((p, i) => (
          <Pressable key={p} onPress={() => setZoom(p)} accessibilityLabel={t('viewer.pageOf', { n: i + 1, total: file.pages.length })}>
            <Image source={{ uri: p }} style={[styles.page, { width: w, height: w * ratio, borderColor: colors.line }]} contentFit="contain" transition={120} />
          </Pressable>
        ))}
      </ScrollView>
      {file.pages.length > 1 ? (
        <View style={[styles.pill, { backgroundColor: colors.ink }]} pointerEvents="none">
          <Text variant="captionStrong" color={colors.bg}>
            {t('viewer.pageOf', { n: page, total: file.file.pages ?? file.pages.length })}
          </Text>
        </View>
      ) : null}
      <Modal visible={!!zoom} transparent animationType="fade" onRequestClose={() => setZoom(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)' }}>
          <SafeAreaView style={{ flex: 1 }}>
            <Row style={{ justifyContent: 'flex-end', padding: space.md }}>
              <IconButton name="close" label={t('common.close')} color="#fff" onPress={() => setZoom(null)} />
            </Row>
            <ScrollView maximumZoomScale={4} minimumZoomScale={1} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} centerContent>
              {zoom ? <Image source={{ uri: zoom }} style={{ width: '100%', aspectRatio: 1 / ratio }} contentFit="contain" /> : null}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

/** OUT-05: the report from the document JSON: contents, numbered citations, a Sources sheet. */
function DocView({ doc, markdown, createdAt }: { doc: DocJson; markdown: string | null; createdAt: string }) {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const [source, setSource] = useState<number | null>(null);
  const [toc, setToc] = useState(false);
  const sources = doc.sources ?? [];
  const words = (markdown ?? '').split(/\s+/).length;
  const minutes = Math.max(1, Math.round(words / 220));
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Record<number, number>>({});
  return (
    <View style={{ flex: 1 }}>
      <ScrollView ref={scroll} contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge, gap: space.md, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
        <Text variant="title">{doc.title}</Text>
        {doc.subtitle ? <Text muted>{doc.subtitle}</Text> : null}
        <Text variant="caption">{t('viewer.researched', { date: shortDate(createdAt, locale), n: sources.length, min: minutes })}</Text>
        {doc.summary ? (
          <View style={[styles.summary, { backgroundColor: colors.accentSoft }]}>
            <Text>{doc.summary}</Text>
          </View>
        ) : null}
        {doc.sections.length > 2 ? (
          <Pressable onPress={() => setToc(!toc)} style={[styles.toc, { borderColor: colors.line }]} accessibilityRole="button" accessibilityState={{ expanded: toc }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="captionStrong">{t('viewer.contents')}</Text>
              <Icon name={toc ? 'chevronUp' : 'chevronDown'} size={12} color={colors.muted} />
            </Row>
            {toc
              ? doc.sections.map((s, i) => (
                  <Text key={s.heading} variant="body" color={colors.accent} onPress={() => scroll.current?.scrollTo({ y: offsets.current[i] ?? 0, animated: true })}>
                    {i + 1}. {s.heading}
                  </Text>
                ))
              : null}
          </Pressable>
        ) : null}
        {doc.sections.map((s, i) => (
          <View key={`${s.heading}-${i}`} style={{ gap: space.sm, marginTop: space.sm }} onLayout={(e) => (offsets.current[i] = e.nativeEvent.layout.y)}>
            <Text variant="heading">{s.heading}</Text>
            {s.blocks.map((b, j) => (
              <Block key={j} b={b} chartUrls={doc.chartUrls ?? {}} onCite={setSource} />
            ))}
          </View>
        ))}
        {sources.length ? (
          <View style={{ gap: space.sm, marginTop: space.lg }}>
            <Text variant="heading">{t('viewer.sources')}</Text>
            {sources.map((s) => (
              <SourceRow key={s.n} s={s} onPress={() => setSource(s.n)} />
            ))}
          </View>
        ) : null}
        {markdown ? <Button title={t('viewer.copyAll')} icon="copy" variant="secondary" size="md" onPress={() => Clipboard.setStringAsync(markdown).then(() => toast(t('viewer.copiedAll')))} /> : null}
      </ScrollView>
      <Sheet visible={source !== null} onClose={() => setSource(null)} title={t('viewer.sources')}>
        {sources.map((s) => (
          <View key={s.n} style={[styles.sourceCard, { borderColor: s.n === source ? colors.accent : colors.line, backgroundColor: colors.surface }]}>
            <Row>
              <Badge label={`${s.n}`} tone={s.n === source ? 'accent' : 'muted'} />
              <Text variant="caption" style={{ flex: 1 }}>
                {s.publisher}
              </Text>
            </Row>
            <Text variant="bodyStrong">{s.title}</Text>
            {s.quote ? <Text variant="caption">“{s.quote}”</Text> : null}
            <Button title={t('viewer.openPage')} icon="external" size="md" variant="secondary" onPress={() => openUrl(s.url)} />
          </View>
        ))}
      </Sheet>
    </View>
  );
}

function SourceRow({ s, onPress }: { s: Source; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={styles.sourceRow} accessibilityRole="button">
      <View style={[styles.citeNum, { backgroundColor: colors.accentSoft }]}>
        <Text variant="captionStrong" color={colors.accent}>
          {s.n}
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" numberOfLines={2}>
          {s.title}
        </Text>
        <Text variant="caption">{s.publisher}</Text>
      </View>
    </Pressable>
  );
}

function Cites({ ids, onCite }: { ids?: number[]; onCite: (n: number) => void }) {
  const { colors } = useTheme();
  if (!ids?.length) return null;
  return (
    <>
      {ids.map((n) => (
        <Text key={n} variant="captionStrong" color={colors.accent} onPress={() => onCite(n)} accessibilityRole="link" accessibilityLabel={`Source ${n}`}>
          {' '}[{n}]
        </Text>
      ))}
    </>
  );
}

function Block({ b, chartUrls, onCite }: { b: DocBlock; chartUrls: Record<string, string>; onCite: (n: number) => void }) {
  const { colors } = useTheme();
  switch (b.type) {
    case 'paragraph':
      return (
        <Text>
          {b.text}
          <Cites ids={b.sourceIds} onCite={onCite} />
        </Text>
      );
    case 'bullets':
      return (
        <View style={{ gap: 6 }}>
          {b.items.map((it, i) => (
            <Row key={i} style={{ alignItems: 'flex-start' }}>
              <Text color={colors.accent}>{b.ordered ? `${i + 1}.` : '•'}</Text>
              <Text style={{ flex: 1 }}>
                {it.text}
                <Cites ids={it.sourceIds} onCite={onCite} />
              </Text>
            </Row>
          ))}
        </View>
      );
    case 'table':
      return (
        <View style={{ gap: 4 }}>
          {b.caption ? <Text variant="caption">{b.caption}</Text> : null}
          <MiniTable columns={b.columns} rows={b.rows} />
        </View>
      );
    case 'callout':
      return (
        <View style={[styles.callout, { backgroundColor: colors.accentSoft, borderLeftColor: colors.accent }]}>
          {b.title ? <Text variant="bodyStrong">{b.title}</Text> : null}
          <Text>{b.text}</Text>
        </View>
      );
    case 'kpis':
      return (
        <Row style={{ flexWrap: 'wrap' }} gap={space.md}>
          {b.items.map((k) => (
            <View key={k.label} style={[styles.kpi, { backgroundColor: colors.surface, borderColor: colors.line }]}>
              <Text variant="title">{k.value}</Text>
              <Text variant="caption">{k.label}</Text>
            </View>
          ))}
        </Row>
      );
    case 'chart': {
      const url = chartUrls[b.chartId];
      return url ? (
        <View style={{ gap: 4 }}>
          <Image source={{ uri: url }} style={{ width: '100%', aspectRatio: 1.6, borderRadius: radius.md }} contentFit="contain" />
          {b.caption ? <Text variant="caption" center>{b.caption}</Text> : null}
        </View>
      ) : null;
    }
  }
}

function MiniTable({ columns, rows }: { columns: string[]; rows: (string | number | null)[][] }) {
  const { colors } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator>
      <View style={[styles.tableBox, { borderColor: colors.line }]}>
        <Row gap={0} style={{ backgroundColor: colors.ink }}>
          {columns.map((c) => (
            <Text key={c} variant="captionStrong" color={colors.bg} style={styles.cell} numberOfLines={2}>
              {c}
            </Text>
          ))}
        </Row>
        {rows.map((r, i) => (
          <Row key={i} gap={0} style={{ backgroundColor: i % 2 ? colors.surface2 : colors.surface }}>
            {r.map((v, j) => (
              <Text key={j} variant="caption" color={colors.ink} style={[styles.cell, typeof v === 'number' && { textAlign: 'right' }]} numberOfLines={3}>
                {v === null ? '' : typeof v === 'number' ? new Intl.NumberFormat().format(v) : v}
              </Text>
            ))}
          </Row>
        ))}
      </View>
    </ScrollView>
  );
}

function fmtCell(v: string | number | null, col: SheetView['columns'][number], locale: string): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v;
  try {
    if (col.type === 'currency') return new Intl.NumberFormat(locale, { style: 'currency', currency: col.currency ?? 'USD' }).format(v);
    if (col.type === 'percent') return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(v);
    return new Intl.NumberFormat(locale, { maximumFractionDigits: col.type === 'integer' ? 0 : 2 }).format(v);
  } catch {
    return String(v);
  }
}

/** OUT-03: native table: sticky header, frozen first column, totals row, tap a cell for its formula, sheet tabs. */
function TableView({ table, file }: { table: TableJson; file: FileResponse }) {
  const { colors } = useTheme();
  const { t, locale } = useT();
  const [sheetIdx, setSheetIdx] = useState(0);
  const [cell, setCell] = useState<{ value: string; formula: string | null; header: string } | null>(null);
  const sheet = table.sheets[sheetIdx]!;
  const loc = locale === 'zh-Hans' ? 'zh-CN' : 'en-US';
  const rows = useMemo(() => (sheet.totals ? [...sheet.rows, sheet.totals] : sheet.rows), [sheet]);
  const widths = sheet.columns.map((c, i) => Math.min(220, Math.max(84, c.header.length * 9 + 24, ...sheet.rows.slice(0, 50).map((r) => fmtCell(r[i] ?? null, c, loc).length * 7.5 + 24))));
  const first = widths[0] ?? 120;
  const copyText = () => {
    const lines = [sheet.columns.map((c) => c.header).join('\t'), ...rows.map((r) => r.map((v, i) => fmtCell(v, sheet.columns[i]!, loc)).join('\t'))];
    void Clipboard.setStringAsync(lines.join('\n')).then(() => toast(t('viewer.copiedText')));
  };
  const renderCell = (v: string | number | null, ri: number, ci: number) => {
    const col = sheet.columns[ci]!;
    const total = !!sheet.totals && ri === rows.length - 1;
    const text = fmtCell(v, col, loc);
    const num = typeof v === 'number';
    return (
      <Pressable
        key={ci}
        onPress={() => setCell({ value: text || '—', formula: sheet.formulas[`${ri}:${ci}`] ?? null, header: col.header })}
        style={[styles.tcell, { width: widths[ci], backgroundColor: total ? colors.accentSoft : ri % 2 ? colors.surface2 : colors.surface, borderColor: colors.line }]}>
        <Text variant={total ? 'captionStrong' : 'caption'} color={colors.ink} numberOfLines={1} style={{ textAlign: num ? 'right' : 'left' }}>
          {text}
        </Text>
      </Pressable>
    );
  };
  return (
    <View style={{ flex: 1 }}>
      <Row style={{ paddingHorizontal: space.xl, paddingBottom: space.sm, flexWrap: 'wrap' }}>
        <Text variant="caption" style={{ flex: 1 }}>
          {t('viewer.rows', { n: sheet.rows.length })}
        </Text>
        <Button title={t('viewer.copyText')} icon="copy" size="md" variant="ghost" onPress={copyText} style={{ minHeight: 34 }} />
      </Row>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: space.xl }}>
        <Row gap={0} style={{ alignItems: 'flex-start', paddingLeft: space.md }}>
          {/* Frozen first column */}
          <View style={{ zIndex: 1, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 2, height: 0 } }}>
            <View style={[styles.tcell, styles.thead, { width: first, backgroundColor: colors.ink, borderColor: colors.ink }]}>
              <Text variant="captionStrong" color={colors.bg} numberOfLines={1}>
                {sheet.columns[0]?.header}
              </Text>
            </View>
            {rows.map((r, ri) => renderCell(r[0] ?? null, ri, 0))}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator>
            <View>
              <Row gap={0}>
                {sheet.columns.slice(1).map((c, i) => (
                  <View key={c.header} style={[styles.tcell, styles.thead, { width: widths[i + 1], backgroundColor: colors.ink, borderColor: colors.ink }]}>
                    <Text variant="captionStrong" color={colors.bg} numberOfLines={1} style={{ textAlign: c.type === 'text' || c.type === 'date' ? 'left' : 'right' }}>
                      {c.header}
                    </Text>
                  </View>
                ))}
              </Row>
              {rows.map((r, ri) => (
                <Row key={ri} gap={0}>
                  {r.slice(1).map((v, ci) => renderCell(v, ri, ci + 1))}
                </Row>
              ))}
            </View>
          </ScrollView>
        </Row>
      </ScrollView>
      {table.sheets.length > 1 ? (
        <ScrollView horizontal contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.xl, paddingVertical: space.sm }}>
          {table.sheets.map((s, i) => (
            <Pressable key={s.name} onPress={() => setSheetIdx(i)} style={[styles.tab, { backgroundColor: i === sheetIdx ? colors.ink : colors.surface2 }]}>
              <Text variant="captionStrong" color={i === sheetIdx ? colors.bg : colors.ink}>
                {s.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <Sheet visible={!!cell} onClose={() => setCell(null)} title={cell?.header}>
        <Text variant="label">{t('viewer.value')}</Text>
        <Text variant="title">{cell?.value}</Text>
        {cell?.formula ? (
          <>
            <Text variant="label">{t('viewer.formula')}</Text>
            <Text variant="mono" style={{ fontSize: 16 }}>
              {cell.formula}
            </Text>
          </>
        ) : null}
      </Sheet>
    </View>
  );
}

/** OUT-04: slides as 16:9 cards with counters, full-screen swipe, and Change theme. */
function DeckView({ file, onChange }: { file: FileResponse; onChange: (f: FileResponse) => void }) {
  const { colors } = useTheme();
  const { t } = useT();
  const { width, height } = useWindowDimensions();
  const [full, setFull] = useState<number | null>(null);
  const [busy, setBusy] = useState<DeckTheme | null>(null);
  const deck = file.deck!;
  const w = Math.min(width, 720) - space.xl * 2;
  const total = file.pages.length;
  const theme = async (th: DeckTheme) => {
    setBusy(th);
    try {
      onChange(await api.theme(file.file.id, th));
      toast(t('viewer.themeChanged'));
    } catch (e) {
      toast(friendlyError(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg, alignItems: 'center' }}>
        <Row style={{ alignSelf: 'stretch', flexWrap: 'wrap' }}>
          <Icon name="palette" size={15} color={colors.muted} />
          <Text variant="caption">{t('viewer.changeTheme')}</Text>
          {(['paper', 'slate', 'cobalt'] as DeckTheme[]).map((th) => (
            <Pressable key={th} onPress={() => theme(th)} disabled={!!busy} style={[styles.themeChip, { borderColor: deck.theme === th ? colors.accent : colors.line, backgroundColor: colors.surface, opacity: busy && busy !== th ? 0.5 : 1 }]}>
              <Text variant="captionStrong">{busy === th ? '…' : t(`viewer.themes.${th}`)}</Text>
            </Pressable>
          ))}
        </Row>
        {file.pages.map((p, i) => (
          <Pressable key={`${p}-${i}`} onPress={() => setFull(i)} style={{ gap: 4 }} accessibilityLabel={t('viewer.slideOf', { n: i + 1, total })}>
            <Image source={{ uri: p }} style={[styles.slide, { width: w, height: (w * 9) / 16, borderColor: colors.line }]} contentFit="cover" transition={120} />
            <Text variant="caption">{t('viewer.slideOf', { n: i + 1, total })}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <Modal visible={full !== null} animationType="fade" onRequestClose={() => setFull(null)} supportedOrientations={['portrait', 'landscape']}>
        <View style={{ flex: 1, backgroundColor: '#000' }}>
          <SafeAreaView style={{ flex: 1 }}>
            <Row style={{ justifyContent: 'space-between', padding: space.md }}>
              <Text variant="captionStrong" color="#fff">
                {full !== null ? t('viewer.slideOf', { n: full + 1, total }) : ''}
              </Text>
              <IconButton name="close" label={t('common.close')} color="#fff" onPress={() => setFull(null)} />
            </Row>
            <ScrollView
              horizontal
              pagingEnabled
              contentOffset={{ x: (full ?? 0) * width, y: 0 }}
              onMomentumScrollEnd={(e) => setFull(Math.round(e.nativeEvent.contentOffset.x / width))}
              showsHorizontalScrollIndicator={false}>
              {file.pages.map((p, i) => (
                <View key={`${p}-f${i}`} style={{ width, height: height - 120, justifyContent: 'center' }}>
                  <Image source={{ uri: p }} style={{ width, height: (width * 9) / 16 }} contentFit="contain" />
                </View>
              ))}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, maxWidth: 720, width: '100%', alignSelf: 'center' },
  page: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 6, backgroundColor: '#fff' },
  pill: { position: 'absolute', bottom: space.lg, alignSelf: 'center', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5, opacity: 0.85 },
  summary: { borderRadius: radius.md, padding: space.lg },
  toc: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, gap: 6 },
  callout: { borderRadius: radius.sm, borderLeftWidth: 3, padding: space.md, gap: 4 },
  kpi: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, minWidth: 110 },
  tableBox: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.sm, overflow: 'hidden' },
  cell: { width: 120, paddingHorizontal: 8, paddingVertical: 6 },
  tcell: { height: 38, justifyContent: 'center', paddingHorizontal: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth },
  thead: { height: 40 },
  tab: { borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 7 },
  slide: { borderRadius: 10, borderWidth: StyleSheet.hairlineWidth },
  themeChip: { borderWidth: 1.5, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5 },
  sourceCard: { borderWidth: 1.5, borderRadius: radius.md, padding: space.md, gap: 6 },
  sourceRow: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start', paddingVertical: 4 },
  citeNum: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  version: { borderWidth: 1.5, borderRadius: radius.md, padding: space.md, flexDirection: 'row', justifyContent: 'space-between' },
});
