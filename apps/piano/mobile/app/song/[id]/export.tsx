import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { buildLevel, toMidi, toMusicXML, type Level } from '@/src/arranger';
import { ScoreView } from '@/src/components/score/ScoreView';
import type { ScoreHandle } from '@/src/components/score/types';
import { effectiveModel, useSong } from '@/src/db/songs';
import { printHtml, shareBytes, shareHtmlAsPdf } from '@/src/lib/printHtml';
import { LEVEL_NAMES } from '@/src/lib/useLevel';
import { useEntitlement } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Chip, Icon, type IconName, Row, Text, toast } from '@/src/ui';

type Kind = 'print' | 'pdf' | 'musicxml' | 'midi';
const OPTIONS: [Kind, IconName, string, string, boolean][] = [
  ['print', 'printer', 'Print', 'Send to a printer with AirPrint', false],
  ['pdf', 'doc', 'PDF', 'Best for your teacher or a tablet', false],
  ['musicxml', 'file', 'MusicXML', 'Open in MuseScore, Sibelius or Dorico', true],
  ['midi', 'piano', 'MIDI', 'Open in GarageBand or a DAW', true],
];

function pageHtml(title: string, artist: string, pages: { level: Level; svg: string }[]): string {
  const date = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
  @page { margin: 14mm; } body { font-family: Georgia, serif; color: #111; margin: 0; }
  .page { page-break-after: always; } .page:last-child { page-break-after: auto; }
  h1 { font-size: 22pt; margin: 0 0 2mm; } h2 { font-size: 11pt; font-weight: normal; margin: 0 0 6mm; color: #444; }
  svg { width: 100% !important; height: auto !important; } footer { font-size: 8pt; color: #666; margin-top: 4mm; }
  </style></head><body>${pages
    .map(
      (p) => `<section class="page"><h1>${esc(title)}</h1><h2>${artist ? `${esc(artist)} · ` : ''}Level ${p.level}, ${LEVEL_NAMES[p.level]}</h2>${p.svg}
  <footer>Arranged with Keyleaf for personal practice · ${date}</footer></section>`,
    )
    .join('')}</body></html>`;
}

/** SONG-07 Print & export: print and PDF for everyone's own songs; MusicXML and MIDI with Plus. */
export default function ExportSheet() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id: string; level?: string }>();
  const song = useSong(params.id);
  const plus = useEntitlement((s) => s.plus);
  const noteNames = useSettings((s) => s.noteNames);
  const [scope, setScope] = useState<'current' | 'all'>('current');
  const [busy, setBusy] = useState<Kind | null>(null);
  const [renderXml, setRenderXml] = useState<string | null>(null);
  const view = useRef<ScoreHandle>(null);
  const waiter = useRef<(() => void) | null>(null);
  const level = (Number(params.level) || song?.currentLevel || 1) as Level;

  if (!song) return null;
  const model = effectiveModel(song);
  if (!model) return null;
  const levels: Level[] = scope === 'all' ? [1, 2, 3, 4] : [level];
  const scoreOf = (l: Level) => buildLevel(model, l, { noteNames: l <= 2 ? noteNames : 'off', ...(song.transpose !== null ? { transpose: song.transpose } : {}) });
  const safe = song.title.replace(/[^\w\- ]+/g, '').trim() || 'Keyleaf song';

  const renderSvg = async (l: Level): Promise<string> => {
    const xml = toMusicXML(scoreOf(l), { title: song.title });
    await new Promise<void>((resolve) => {
      waiter.current = resolve;
      setRenderXml(xml);
      setTimeout(resolve, 8000);
    });
    return (await view.current?.svg()) ?? '';
  };

  const run = async (kind: Kind) => {
    const gated = kind === 'musicxml' || kind === 'midi';
    const classicLocked = song.source === 'classic' && !plus && levels.some((l) => l >= 3);
    if ((gated && !plus) || classicLocked) {
      router.push({ pathname: '/paywall', params: { context: 'export' } });
      return;
    }
    setBusy(kind);
    try {
      if (kind === 'musicxml' || kind === 'midi') {
        for (const l of levels) {
          const score = scoreOf(l);
          if (kind === 'musicxml') await shareBytes(toMusicXML(score, { title: song.title, composer: song.artist || undefined, arranger: `Keyleaf · Level ${l}`, rights: 'Arranged with Keyleaf for personal practice' }), `${safe} - Level ${l}.musicxml`, 'application/vnd.recordare.musicxml+xml');
          else await shareBytes(toMidi(score, { title: song.title }), `${safe} - Level ${l}.mid`, 'audio/midi');
        }
      } else {
        const pages: { level: Level; svg: string }[] = [];
        for (const l of levels) pages.push({ level: l, svg: await renderSvg(l) });
        const html = pageHtml(song.title, song.artist, pages);
        if (kind === 'print') await printHtml(html);
        else await shareHtmlAsPdf(html, safe);
      }
    } catch {
      toast("Couldn't export right now. Try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md }}>
        <Text variant="title">Print & export</Text>
        <Row gap={6}>
          <Chip label={`Level ${level} only`} selected={scope === 'current'} onPress={() => setScope('current')} />
          <Chip label="All four levels" selected={scope === 'all'} onPress={() => setScope('all')} />
        </Row>
        {OPTIONS.map(([kind, icon, title, body, plusOnly]) => (
          <Pressable key={kind} testID={`export-${kind}`} accessibilityRole="button" onPress={() => void run(kind)} style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed || busy === kind ? 0.7 : 1 }]}>
            <Icon name={icon} size={20} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Row gap={6}>
                <Text variant="bodyStrong">{title}</Text>
                {plusOnly && !plus ? <Badge label="Plus" tone="gold" /> : null}
              </Row>
              <Text variant="caption">{busy === kind ? 'Preparing…' : body}</Text>
            </View>
          </Pressable>
        ))}
        <Text variant="caption">Every page says "Arranged with Keyleaf for personal practice". Please don't publish arrangements of other people's songs.</Text>
      </ScrollView>
      {renderXml ? (
        <View style={styles.offscreen} pointerEvents="none">
          <ScoreView ref={view} xml={renderXml} height={1100} zoom={0.9} onRendered={() => waiter.current?.()} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  offscreen: { position: 'absolute', left: -2000, top: 0, width: 760, opacity: 0 },
});
